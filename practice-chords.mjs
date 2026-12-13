import { createTransport } from "./transport.mjs";
import { DocumentTimeline } from "./music-document.mjs";
import { chords, fretValue, guitarStrings } from "./music.mjs";

const ns = "http://www.w3.org/2000/svg";
function svg(tag, attrs, value) {
  const el = document.createElementNS(ns, tag);
  for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val);
  if (value !== undefined) el.textContent = value;
  return el;
}
export function chordShape(name, frets) {
  const entry = chords[name];
  const shape = frets ?? (entry && [...entry[1]].map(fretValue));
  if (!shape || shape.length !== 6) return null;
  return { frets: shape, fingers: entry && shape.every((f,i)=>f===fretValue(entry[1][i])) ? entry[2] : "" };
}
export function chordDiagram(name, frets) {
  const shape = chordShape(name, frets);
  if (!shape) return null;
  const positive = shape.frets.filter(f=>f>0);
  const start = positive.length && Math.max(...positive)>4 ? Math.min(...positive) : 1;
  const rows = Math.max(4, ...positive.map(f=>f-start+1));
  const root = svg("svg",{viewBox:"0 0 180 "+(65+rows*25),role:"img","aria-label":name+" chord diagram",class:"practice-chord-svg"});
  for(let f=0;f<=rows;f++) root.append(svg("line",{x1:25,x2:150,y1:30+f*25,y2:30+f*25,stroke:"currentColor","stroke-width":f===0&&start===1?4:1}));
  if(start>1) root.append(svg("text",{x:2,y:46,fill:"currentColor","font-size":10},start+"fr"));
  shape.frets.forEach((f,i)=>{
    const x=25+i*25;
    root.append(svg("line",{x1:x,x2:x,y1:30,y2:30+rows*25,stroke:"currentColor"}));
    if(f<0) root.append(svg("text",{x,y:20,"text-anchor":"middle",fill:"currentColor"},"×"));
    else if(f===0) root.append(svg("circle",{cx:x,cy:15,r:5,fill:"none",stroke:"currentColor"}));
    else {
      const y=30+(f-start+.5)*25;
      root.append(svg("circle",{cx:x,cy:y,r:9,fill:"currentColor"}));
      if(shape.fingers[i] && shape.fingers[i]!=="-") root.append(svg("text",{x,y:y+3.5,"text-anchor":"middle",fill:"var(--tile, white)","font-size":10},shape.fingers[i]));
    }
    root.append(svg("text",{x,y:47+rows*25,"text-anchor":"middle",fill:"currentColor","font-size":11},["E","A","D","G","B","e"][i]));
  });
  return root;
}
export function showChord(anchor, name, {frets, label=name, seek, pin}={}) {
  let selectedFrets=frets;
  const diagram=chordDiagram(name,selectedFrets);
  if(!diagram) return;
  const dialog=document.createElement("dialog");
  dialog.className="practice-chord-dialog";
  const title=document.createElement("h3");title.textContent=label;
  const actions=document.createElement("div");actions.className="practice-chord-actions";
  function button(label, fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;actions.append(b);}
  const audition=createTransport({onError:message=>{status.textContent=message;}});
  const status=document.createElement("p");status.setAttribute("role","status");
  const alternatives=[chordShape(name,frets).frets];
  const known={ "F#m":[2,4,4,2,2,2], F:[-1,-1,3,2,1,1], Am:[5,7,7,5,5,5], C:[-1,3,5,5,5,3], G:[3,5,5,4,3,3] };
  if(known[name] && known[name].join()!==alternatives[0].join()) alternatives.push(known[name]);
  let choice=0;
  if(alternatives.length>1) button("Next voicing",()=>{
    audition.stop();
    choice=(choice+1)%alternatives.length;
    selectedFrets=alternatives[choice];
    dialog.querySelector("svg").replaceWith(chordDiagram(name,selectedFrets));
    status.textContent="Voicing "+(choice+1)+" of "+alternatives.length;
  });
  button("Listen to chord",()=>{
    audition.stop();
    const shape=chordShape(name,selectedFrets);
    const events=shape.frets.flatMap((fret,i)=>fret<0?[]:[{type:"note",tick:i*3,duration:192-i*3,string:6-i,fret}]);
    const doc={version:1,id:"chord-audition",meta:{title:label},end:192,tempos:[{tick:0,bpm:96}],meters:[{tick:0,meter:"4/4"}],sections:[],tracks:[{id:"guitar",instrument:"guitar",name:"Guitar",tuning:guitarStrings.map(x=>x[1]).reverse(),capo:0,events}]};
    void audition.start(new DocumentTimeline(doc),96,{mix:{click:false,guitar:false,master:.8,tracks:[{id:"guitar",volume:.8,mute:false,solo:false}]}});
  });
  const close=()=>dialog.close();
  if(seek) button("Go to position",()=>{close();seek();});
  if(pin) button("Pin chord",()=>{pin(name,selectedFrets,label);close();});
  button("Close",close);
  dialog.append(title,diagram,actions,status);
  const parent=anchor.closest("dialog[open]")??document.body;
  parent.append(dialog);
  dialog.addEventListener("close",()=>{audition.stop();dialog.remove();anchor.focus({preventScroll:true});},{once:true});
  dialog.showModal();
}
