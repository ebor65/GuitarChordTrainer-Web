import { parseTab } from "./tab-format.mjs";

const exercises = [
  ["arpeggio-am", "Open Am arpeggio", "Arpeggio",
    "guitar", "5:0 4:2 3:2 2:1 1:0 2:1 3:2 4:2"],
  ["scale-am", "A minor pentatonic", "Scales",
    "guitar", "6:5 6:8 5:5 5:7 4:5 4:7 3:5 3:7"],
  ["scale-em", "E minor pentatonic", "Scales",
    "guitar", "6:0 6:3 5:0 5:2 4:0 4:2 3:0 3:2"],
  ["scale-c", "C major pentatonic", "Scales",
    "guitar", "5:3 4:0 4:2 3:0 3:2 2:1 2:3 1:0"],
  ["blues", "A blues scale", "Scales",
    "guitar", "6:5 6:8 5:5 5:6 5:7 4:5 4:7 4:5"],
  ["triads", "C major and A minor on GBE", "Triads",
    "guitar", "3:5+2:5+1:3 rest 3:9+2:8+1:8 rest 3:9+2:10+1:8 rest 3:2+2:1+1:0 rest"],
  ["riff-rock", "Power-chord bursts", "Riffs",
    "guitar", "6:0+5:2 rest 6:0+5:2 6:0+5:2 6:3+5:5 rest 6:5+5:7 rest"],
  ["riff-blues", "Blues-rock answer", "Riffs",
    "guitar", "6:5 6:8 5:5 5:6 5:7 rest 4:5+3:5 rest"],
  ["bass-roots", "Root, fifth and octave", "Bass",
    "bass", "3:0 2:2 1:2 2:2 4:1 3:3 2:3 3:3"],
  ["bass-walk", "Walking bass in A", "Bass",
    "bass", "3:0 3:2 3:4 2:2 2:0 3:4 3:2 4:4"],
  ["bass-groove", "Eighth-note bass groove", "Bass",
    "bass", "4:0 rest 4:0 3:2 2:2 rest 3:2 4:3"],
];


/* Full-position scale studies. Two eighth notes per string; return without
   repeating the turning note, then rest to complete four bars. */
const amPositions = [
  [[5,8],[5,7],[5,7],[5,7],[5,8],[5,8]],
  [[8,10],[7,10],[7,10],[7,9],[8,10],[8,10]],
  [[10,12],[10,12],[10,12],[9,12],[10,13],[10,12]],
  [[12,15],[12,15],[12,14],[12,14],[13,15],[12,15]],
  [[15,17],[15,17],[14,17],[14,17],[15,17],[15,17]],
];
const toPath = shape => shape.flatMap((frets, index) => frets.map(fret => (6-index) + ":" + fret));
const roundTrip = path => [...path, ...path.slice(0,-1).reverse()];
const scaleStudies = [
  ...amPositions.map((shape, index) => ({
    id: index === 0 ? "scale-am" : "scale-am-position-" + (index+1),
    title: "A minor pentatonic — position " + (index+1),
    key: "Am", pcs: [9,0,2,4,7], path: roundTrip(toPath(shape)),
    notes: "Ascend and descend across all six strings. Alternate pick, keep each note even, and identify A (root). Repeat at 60 BPM before increasing toward 100 BPM.",
  })),
  {id:"scale-em",title:"E minor pentatonic — open position",key:"Em",pcs:[4,7,9,11,2],path:roundTrip(toPath([[0,3],[0,2],[0,2],[0,2],[0,3],[0,3]])),notes:"Use open strings and relaxed alternate picking. Target 100 BPM."},
  {id:"scale-c",title:"C major pentatonic — two octaves",key:"C",pcs:[0,2,4,7,9],path:roundTrip("5:3 4:0 4:2 3:0 3:2 2:1 2:3 1:0 1:3 1:5 1:8".split(" ")),notes:"Start and finish on C. Shift smoothly on the first string; target 90 BPM."},
  {id:"blues",title:"A blues scale — two octaves",key:"Am",pcs:[9,0,2,3,4,7],path:roundTrip("6:5 6:8 5:5 5:6 5:7 4:5 4:7 3:5 3:7 3:8 2:5 2:8 1:5".split(" ")),notes:"Notice the flat fifth E-flat (A string fret 6 and G string fret 8). Target 90 BPM."},
  {id:"scale-am-connect",title:"A minor pentatonic — connect positions 1 and 2",key:"Am",pcs:[9,0,2,4,7],path:roundTrip("6:5 6:8 5:5 5:7 5:10 4:7 4:10 3:7 3:9 2:8 2:10 1:8 1:10".split(" ")),notes:"Shift from fret 5 to fret 7–10 without stopping the pulse. Target 90 BPM."},
  ...[2,3].map(size=>({id:"scale-am-groups-"+size,title:"A minor pentatonic — groups of "+size,key:"Am",pcs:[9,0,2,4,7],path:toPath(amPositions[0]).flatMap((_,i,a)=>i+size<=a.length?a.slice(i,i+size):[]),notes:"Accent the first note of each melodic group. Keep straight eighth notes; target 100 BPM."})),
  {id:"scale-am-phrase",title:"A minor pentatonic — melodic question and answer",key:"Am",pcs:[9,0,2,4,7],path:"4:7 3:5 3:7 2:5 rest 3:7 3:5 rest 4:7 4:5 5:7 5:5 6:8 6:5 rest rest 4:7 3:5 3:7 2:8 2:5 rest 3:7 3:5 4:7 rest 4:5 5:7 5:5 6:8 6:5 rest".split(" "),notes:"Hear the two phrases as a question and answer. Leave the rests silent. Target 90 BPM."},
];

function scaleDocument(study) {
  const tuning = [64,59,55,50,45,40];
  for (const pos of study.path) {
    if (pos === "rest") continue;
    const [string,fret] = pos.split(":").map(Number);
    if (!study.pcs.includes((tuning[string-1]+fret)%12)) throw new Error("Wrong scale pitch: "+study.id+" "+pos);
  }
  const slots = Math.max(32, Math.ceil(study.path.length/8)*8);
  const events = Array.from({length:slots},(_,i)=>"@"+i+"/2 1/2 "+(study.path[i]??"rest"));
  const doc = parseTab(["Title: "+study.title,"Key: "+study.key,"BPM: 60","Meter: 4/4","Length: "+slots/2,"Track lead guitar",...events].join("\n"),"builtin-"+study.id);
  return {...doc,meta:{...doc.meta,tags:["Scales","Pentatonic"],difficulty:study.id.includes("connect")||study.id.includes("groups")?"Intermediate":"Starter",notes:study.notes}};
}


/* GBE triads: generate compact playable shapes and verify inversion by
   sounding pitch, not by fret order. Each bar is a complete triad study. */
const triadRoots = {C:0,D:2,E:4,G:7,A:9};
const triadTuning = [55,59,64];
const mod12 = n => (n+120)%12;
function triadShape(root, minor, inversion, near=5) {
  const tones = [root,mod12(root+(minor?3:4)),mod12(root+7)];
  const order = [0,1,2].map(i=>tones[(i+inversion)%3]);
  const choices = [];
  for(let g=0;g<=17;g++) for(let b=0;b<=17;b++) for(let e=0;e<=17;e++){
    const shape=[g,b,e], pitches=shape.map((f,i)=>f+triadTuning[i]);
    if(Math.max(...shape)-Math.min(...shape)>4 || pitches[0]>=pitches[1] || pitches[1]>=pitches[2]) continue;
    if(pitches.every((p,i)=>mod12(p)===order[i])) choices.push(shape);
  }
  choices.sort((a,b)=>a.reduce((s,f)=>s+Math.abs(f-near),0)-b.reduce((s,f)=>s+Math.abs(f-near),0));
  if(!choices.length) throw Error("No triad voicing");
  return choices[0];
}
const triadSpec = (name,minor=false,inversion=0,near=5)=>({name,minor,inversion,near});
const inversionNames = ["root position","first inversion","second inversion"];
const triadStudies = [
  ...[false,true].flatMap(minor=>[0,1,2].map(inversion=>({
    id:"triad-"+(minor?"minor":"major")+"-"+inversion,
    title:(minor?"Minor":"Major")+" GBE triads — "+inversionNames[inversion],
    key:minor?"Am":"C", chords:["C","G","D","A","E","A","G","C"].map(n=>triadSpec(n,minor,inversion)),
    notes:"Play only G, B and high E. Listen for the lowest note. Keep the shape relaxed; target 90 BPM.",
  }))),
  {id:"triads",title:"C major and A minor — all GBE inversions",key:"C",chords:[0,1,2,2,1,0,0,0].map((inv,i)=>triadSpec(i%2?"A":"C",i%2===1,inv)),notes:"Compare C major (C E G) with A minor (A C E). Name the bass note of each triad."},
  {id:"triad-g-progression",title:"GBE triads — G major I V vi IV",key:"G",chords:[triadSpec("G",false,1),triadSpec("D",false,0),triadSpec("E",true,0),triadSpec("C",false,0),triadSpec("G",false,2),triadSpec("D",false,0),triadSpec("E",true,1),triadSpec("C",false,0)],notes:"Practice the four-chord sequence twice, keeping the notes close together."},
  {id:"triad-voice-leading",title:"GBE triads — close voice leading in C",key:"C",chords:[triadSpec("C",false,1),triadSpec("G",false,0),triadSpec("A",true,0),{name:"F",minor:false,inversion:1,near:5},triadSpec("C",false,1),triadSpec("G",false,0),{name:"F",minor:false,inversion:1,near:5},triadSpec("C",false,1)],notes:"Keep common tones under the same finger when possible. Move each voice independently."},
  {id:"triad-arpeggios",title:"GBE triads — picked inversions",key:"Am",chords:[triadSpec("A",true,0),triadSpec("A",true,1),triadSpec("A",true,2),triadSpec("C",false,0),triadSpec("C",false,1),triadSpec("C",false,2),triadSpec("E",false,1),triadSpec("A",true,0)],picked:true,notes:"Pick G B E B, then G B E B again. Listen for the three chord tones separately; target 90 BPM."},
];
function triadDocument(study) {
  const events=[], descriptions=[];
  const roots={...triadRoots,B:11,F:5};
  study.chords.forEach((c,bar)=>{
    const root=roots[c.name], shape=triadShape(root,c.minor,c.inversion,c.near);
    const expected=[root,mod12(root+(c.minor?3:4)),mod12(root+7)];
    const pitches=shape.map((f,i)=>mod12(f+triadTuning[i]));
    if(new Set(pitches).size!==3 || !pitches.every(p=>expected.includes(p)) || pitches[0]!==expected[c.inversion]) throw Error("Invalid triad "+study.id);
    const pos=shape.map((f,i)=>(3-i)+":"+f);
    const name=c.name+(c.minor?"m":"");
    const names=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
    descriptions.push(name+" ("+inversionNames[c.inversion]+"; "+pitches.map(p=>c.name==="E" && !c.minor && p===8?"G#":names[p]).join("-")+")");
    if(study.picked) [0,1,2,1,0,1,2,1].forEach((s,i)=>events.push("@"+(bar*8+i)+"/2 1/2 "+pos[s]));
    else [0,2].forEach(beat=>events.push("@"+(bar*4+beat)+" 2 "+pos.join(" ")));
  });
  const doc=parseTab(["Title: "+study.title,"Key: "+study.key,"BPM: 60","Meter: 4/4","Length: "+study.chords.length*4,"Track lead guitar",...events].join("\n"),"builtin-"+study.id);
  return {...doc,meta:{...doc.meta,tags:["Triads","GBE"],difficulty:study.id==="triad-voice-leading"||study.picked?"Intermediate":"Starter",notes:study.notes+" Bars: "+descriptions.join("; ")}};
}


const arpShapes = {
 Am:[5,4,[0,1,2,2,0,-1],[9,0,4]], C:[5,6,[0,1,0,2,3,3],[0,4,7]],
 Em:[6,5,[0,0,0,2,2,0],[4,7,11]], G:[6,4,[3,0,0,0,2,3],[7,11,2]],
 F:[4,5,[1,1,2,3,3,-1],[5,9,0]], Dm:[4,5,[1,3,2,0,0,-1],[2,5,9]],
 E:[6,5,[0,0,1,2,2,0],[4,8,11]]
};
const arpStudies = [
 ["arpeggio-am","Open Am arpeggio — P I M A","Am","Am Am Am Am","basic",60,"Thumb P on bass, index I on G, middle M on B, ring A on high E. Target 90 BPM."],
 ["arpeggio-c","Open C major arpeggio","C","C C C C","basic",60,"Keep high E open. Target 90 BPM."],
 ["arpeggio-em","Open Em arpeggio","Em","Em Em Em Em","basic",60,"Relax the thumb and sustain the treble notes. Target 90 BPM."],
 ["arpeggio-major-progression","Major progression — C G Am F","C","C G Am F C G Am F","basic",65,"One chord per bar. Prepare the next shape early. Target 90 BPM."],
 ["arpeggio-minor-progression","Minor progression — Am Dm E Am","Am","Am Dm E Am Am Dm E Am","basic",65,"Listen to E major resolving to Am. Target 90 BPM."],
 ["arpeggio-alternating-bass","Fingerpicking — alternating root and fifth","C","C G Am F C G Am F","alternating",60,"Thumb plays root and fifth on alternate beats; treble on offbeats. For C use low E fret 3; for F use A fret 3. Target 85 BPM."],
 ["arpeggio-let-ring","Let ring — sustained chord tones","Am","Am C Em Am","ring",55,"Pick four notes over the first two beats; sustain each to the bar line. Target 75 BPM."],
 ["arpeggio-mixed","Arpeggio and strumming — Am C G Em","Am","Am Am C C G G Em Em","mixed",70,"Alternate picked and chord-attack bars. TAB shows grouped attacks, not exact strum direction. Target 95 BPM."]
];
function arpeggioDocument([id,title,key,progression,mode,bpm,notes]) {
 const events=[], tuning=[64,59,55,50,45,40], bars=progression.split(" ");
 bars.forEach((name,bar)=>{
  const [root,fifth,frets,pcs]=arpShapes[name], shape=[...frets];
  if(mode!=="alternating"){if(name==="C")shape[5]=-1;if(name==="F"||name==="Dm")shape[4]=-1;}
  if(mode==="alternating" && mod12(tuning[fifth-1]+shape[fifth-1])!==mod12(pcs[0]+7)) throw Error("Invalid alternating bass "+name);
  let attacks;
  if(mode==="mixed" && bar%2){
   const strings=[6,5,4,3,2,1].filter(s=>shape[s-1]>=0);
   attacks=[0,2,3,4,6,7].map(slot=>({slot,strings}));
  }else{
   const path=mode==="ring"?[root,3,2,1]:mode==="alternating"?[root,2,fifth,1,root,3,fifth,2]:[root,3,2,1,2,3,2,1];
   attacks=path.map((s,slot)=>({slot,strings:[s]}));
  }
  attacks.forEach((a,i)=>a.strings.forEach(string=>{
   const fret=shape[string-1];
   if(!Number.isInteger(fret)||fret<0||!pcs.includes(mod12(tuning[string-1]+fret))) throw Error("Invalid arpeggio "+id+" "+name);
   const next=attacks.slice(i+1).find(x=>x.strings.includes(string));
   events.push("@"+(bar*8+a.slot)+"/2 "+((next?.slot??8)-a.slot)+"/2 "+string+":"+fret);
  }));
 });
 const doc=parseTab(["Title: "+title,"Key: "+key,"BPM: "+bpm,"Meter: 4/4","Length: "+bars.length*4,"Track lead guitar",...events].join("\n"),"builtin-"+id);
 return {...doc,meta:{...doc.meta,tags:["Arpeggio","Fingerpicking"],difficulty:["alternating","mixed"].includes(mode)?"Intermediate":"Starter",notes:notes+" Chords: "+bars.join(" | ")}};
}

const legacyExercises = exercises.filter(item => !scaleStudies.some(study => study.id === item[0]) && !triadStudies.some(study => study.id === item[0]) && !arpStudies.some(study => study[0] === item[0]));
export const exerciseDocuments = legacyExercises.map(([id, title, topic, instrument, notes]) => {
  const events = notes.split(" ").map((note, index) => "@" + index + "/2 1/2 " + note.replaceAll("+", " "));
  return parseTab(["Title: " + title, "BPM: 72", "Meter: 4/4", "Track lead " + instrument, ...events].join("\n"), "builtin-" + id);
}).map((doc, index) => ({ ...doc, meta: { ...doc.meta, tags: [legacyExercises[index][2]], difficulty: "Starter" } })).concat(scaleStudies.map(scaleDocument),triadStudies.map(triadDocument),arpStudies.map(arpeggioDocument));
