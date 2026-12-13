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


/* Original blues and rock studies. All times are in quarter-note units. */
const bluesForm = ["I","I","I","I","IV","IV","I","I","V","IV","I","V"];
const bluesStudies = [
 ["blues-12-a","12-bar blues in A — shuffle rhythm","A",72,"Blues","Starter","Play the root/fifth and root/sixth dyads with a long-short shuffle. The last V bar leads back to I."],
 ["blues-12-e","12-bar blues in E — shuffle rhythm","E",76,"Blues","Starter","Keep the lower string steady. The final B bar leads back to E."],
 ["blues-shuffle","Blues shuffle — A and D","A",65,"Blues","Starter","Count triplets: play on the first and third subdivisions of each beat."],
 ["blues-slow","Slow blues — phrasing in A","Am",55,"Blues","Starter","Leave space between phrases; hold the longer notes."],
 ["blues-turnaround","Blues turnaround — E","E",66,"Blues","Intermediate","Descending chromatic bass notes with an E pedal, then B5 to lead back to E."],
 ["blues-response","Blues call and response — A","Am",65,"Blues","Intermediate","Play a two-bar question and a two-bar answer, then repeat with variation."],
 ["riff-blues","Blues-rock pentatonic riff — A","Am",80,"Blues Rock","Starter","Use alternate picking and let the rests remain silent."],
 ["blues-double-stops","Blues-rock double stops — A","Am",75,"Blues Rock","Intermediate","Pick both strings together. These double stops use A minor pentatonic tones."],
 ["riff-rock","Power-chord progression — E G A","E",78,"Hard Rock","Starter","Move the two-note power-chord shape and mute unused strings."],
 ["rock-palm-mute","Hard rock — palm-muted pulse","E",80,"Hard Rock","Intermediate","Lightly palm mute the repeated low E attacks; accents are open power chords. Audio muting is an approximation."],
 ["rock-alternate-pick","Hard rock — sixteenth-note alternate picking","Em",65,"Hard Rock","Intermediate","Use D U alternation at an even sixteenth-note pulse."],
 ["rock-syncopation","Hard rock — syncopated power chords","E",82,"Hard Rock","Intermediate","Count every eighth note, including rests; emphasize offbeat attacks."]
];
function bluesRockDocument([id,title,key,bpm,topic,difficulty,notes]){
 const events=[], sections=[];
 const add=(bar,slot,duration,pos,flags="")=>events.push("@"+(bar*96+slot)+"/24 "+duration+"/24 "+pos+(flags?" "+flags:""));
 // One bar = 96 local units, a quarter = 24. Shuffle attacks use 16+8.
 const pair=(s,f,upper)=>s+":"+f+" "+(s-1)+":"+upper;
 const boogie=(bar,s,f)=>{for(let beat=0;beat<4;beat++){const p=pair(s,f,f+2+(beat%2)*2);add(bar,beat*24,16,p);add(bar,beat*24+16,8,p);}};
 const shapesA={I:[5,0],IV:[4,0],V:[5,2]},shapesE={I:[6,0],IV:[5,0],V:[5,2]};
 const riffBar=(bar,pattern,unit=12)=>{if(pattern.length*unit!==96)throw Error("Invalid bar "+id);pattern.forEach((p,i)=>{if(p!=="rest")add(bar,i*unit,unit,p);else add(bar,i*unit,unit,"rest");});};
 const phrase=(bar,items)=>{let slot=0;for(const [p,d] of items){add(bar,slot,d,p);slot+=d;}if(slot!==96)throw Error("Invalid phrase "+id);};
 let bars=8;
 if(id==="blues-12-a"||id==="blues-12-e"){
  bars=12;const shapes=id.endsWith("-a")?shapesA:shapesE;
  // A blues V is E, on low E; E blues V is B, on A2.
  if(id.endsWith("-a"))shapes.V=[6,0];
  bluesForm.forEach((degree,bar)=>boogie(bar,...shapes[degree]));
  sections.push("Section 0 I — opening","Section 16 IV — middle","Section 32 V — turnaround");
 }else if(id==="blues-shuffle"){
  for(let b=0;b<bars;b++)boogie(b,...(b%4<2?[5,0]:[4,0]));
 }else if(id==="blues-slow"){
  const p=[[["4:7",24],["3:5",24],["3:7",24],["rest",24]],[["2:5",48],["3:7",24],["rest",24]],[["3:5",24],["4:7",48],["rest",24]],[["5:7",24],["6:8",24],["6:5",48]]];
  for(let b=0;b<bars;b++)phrase(b,p[b%4]);
 }else if(id==="blues-turnaround"){
  for(let b=0;b<bars;b++){if(b%4===2)riffBar(b,["4:2 1:0","4:1 1:0","4:0 1:0","5:4 1:0"],24);else if(b%4===3)riffBar(b,["5:2 4:4","rest","5:2 4:4","rest"],24);else boogie(b,6,0);}
 }else if(id==="blues-response"){
  const p=["6:5 6:8 5:5 5:7 rest 4:5 4:7 rest","3:5 3:7 2:5 rest 3:7 3:5 4:7 rest","2:8 2:5 3:7 3:5 rest 4:7 4:5 rest","5:7 5:6 5:5 6:8 6:5 rest rest rest"];
  for(let b=0;b<bars;b++)riffBar(b,p[b%4].split(" "));
  sections.push("Section 0 Question","Section 8 Answer","Section 16 Question repeat","Section 24 Answer repeat");
 }else if(id==="riff-blues"){
  const p=["6:5 6:8 5:5 5:6 5:7 rest 4:5 4:7","3:5 3:7 2:5 rest 3:7 3:5 4:7 rest","6:5 6:8 5:5 5:7 4:5 4:7 3:5 rest","3:7 3:5 4:7 4:5 5:7 5:5 6:8 6:5"];
  for(let b=0;b<bars;b++)riffBar(b,p[b%4].split(" "));
 }else if(id==="blues-double-stops"){
  const p=[["3:5 2:5","rest","3:7 2:8","rest"],["2:5 1:5","rest","2:8 1:8","rest"],["3:5 2:5","3:7 2:8","3:5 2:5","rest"],["4:7 3:5","rest","4:7 3:5","rest"]];
  for(let b=0;b<bars;b++)riffBar(b,p[b%4],24);
 }else if(id==="riff-rock"){
  for(let b=0;b<bars;b++){const f=[0,3,5,0][b%4],p=pair(6,f,f+2);riffBar(b,[p,"rest",p,p,"rest",p,"rest",p]);}
 }else if(id==="rock-palm-mute"){
  for(let b=0;b<bars;b++){const f=[0,3,5,0][b%4];for(let i=0;i<8;i++){if(i===0||i===4)add(b,i*12,12,pair(6,f,f+2),"accent");else add(b,i*12,12,"6:"+f,"mute");}}
 }else if(id==="rock-alternate-pick"){
  const p=["6:0","6:3","6:0","5:2","6:0","5:0","5:2","5:5","4:2","5:5","5:2","5:0","6:3","6:0","6:3","6:0"];
  for(let b=0;b<bars;b++)riffBar(b,p,6);
 }else if(id==="rock-syncopation"){
  for(let b=0;b<bars;b++){const f=[0,3,5,0][b%4],p=pair(6,f,f+2);riffBar(b,["rest",p,p,"rest",p,"rest","rest",p]);}
 }else throw Error("Unknown rock study");
 const doc=parseTab(["Title: "+title,"Key: "+key,"BPM: "+bpm,"Meter: 4/4","Length: "+bars*4,...sections,"Track lead guitar",...events].join("\n"),"builtin-"+id);
 return {...doc,meta:{...doc.meta,tags:["Riffs",topic],difficulty,notes}};
}


/* Technique studies use the existing timed TAB articulation syntax.
   Each two-bar phrase is repeated twice. Slides and bends begin at the
   written fret; hammer-ons and pull-offs mark the destination attack. */
const techniqueStudies = [
 ["technique-hammer-on","Hammer-on — clean ascending pairs","Am",55,"Starter",
  "Pick the first note of each pair only. Hammer the higher fret with the fretting hand. Keep the volume even; target 85 BPM.",
  ["3:5","3:7 hammer-on","2:5","2:8 hammer-on","1:5","1:8 hammer-on","rest","rest",
   "4:5","4:7 hammer-on","3:5","3:7 hammer-on","2:5","2:8 hammer-on","rest","rest"]],
 ["technique-pull-off","Pull-off — controlled descending pairs","Am",55,"Starter",
  "Fret both notes before picking the higher one. Release with a small sideways motion to sound the lower note; target 85 BPM.",
  ["1:8","1:5 pull-off","2:8","2:5 pull-off","3:7","3:5 pull-off","rest","rest",
   "4:7","4:5 pull-off","5:7","5:5 pull-off","6:8","6:5 pull-off","rest","rest"]],
 ["technique-legato","Legato — hammer-on and pull-off","Am",60,"Intermediate",
  "Pick only the first note of each three-note group; hammer the second and pull off to the third. Keep all eighth notes even; target 90 BPM.",
  ["3:5","3:7 hammer-on","3:5 pull-off","rest","2:5","2:8 hammer-on","2:5 pull-off","rest",
   "1:5","1:8 hammer-on","1:5 pull-off","rest","4:5","4:7 hammer-on","4:5 pull-off","rest"]],
 ["technique-slide","Slide — ascending and descending","Am",55,"Intermediate",
  "Pick the starting fret and slide to the target by the next eighth-note position. Keep the finger in contact with the string; target 80 BPM.",
  ["3:5 slide=2","3:7","3:7 slide=-2","3:5","rest","2:5 slide=3","2:8","rest",
   "4:5 slide=2","4:7","4:7 slide=-2","4:5","2:8 slide=-3","2:5","rest","rest"]],
 ["technique-bend","Blues bends — half and whole step","Am",50,"Intermediate",
  "First match the target pitch by playing it normally. Then bend the lower fret to that pitch without releasing until the note ends. Rest and reset between bends.",
  ["3:8","rest","3:7 bend=1","rest","2:10","rest","2:8 bend=2","rest",
   "3:9","rest","3:7 bend=2","rest","1:8","rest","1:7 bend=1","rest"]],
 ["technique-vibrato","Vibrato — sustained blues notes","Am",55,"Intermediate",
  "Play the note in tune first. Add controlled, even vibrato without squeezing the neck. Compare a straight held note with vibrato.",
  ["2:5","2:5 vibrato","3:7","3:7 vibrato","1:5","1:5 vibrato","rest","rest",
   "4:7","4:7 vibrato","2:8","2:8 vibrato","1:8","1:8 vibrato","rest","rest"]]
];
function techniqueDocument([id,title,key,bpm,difficulty,notes,phrase]){
 const events=[];
 // Bend/vibrato need enough time for pitch motion: use quarter notes,
 // other techniques use eighth notes.
 const unit=id==="technique-bend"||id==="technique-vibrato"?1:0.5;
 const path=[...phrase,...phrase];
 path.forEach((item,i)=>events.push("@"+(i*unit)+" "+unit+" "+item));
 const length=path.length*unit;
 const doc=parseTab(["Title: "+title,"Key: "+key,"BPM: "+bpm,"Meter: 4/4","Length: "+length,
  "Section 0 Technique phrase","Section "+(length/2)+" Repeat","Track lead guitar",...events].join("\n"),"builtin-"+id);
 return {...doc,meta:{...doc.meta,tags:["Techniques","Riffs"],difficulty,notes:notes+" Audio is a synthesized approximation: h/p use a softer attack; slides and bends glide in pitch; vibrato modulates pitch."}};
}


/* Bass studies: standard four-string EADG tuning, string 1 is G.
   Each cell is an explicit attack or rest on a quarter/eighth-note grid. */
const bassStudies = [
 ["bass-roots","Bass — roots, fifths and octaves","A",60,"Starter","A, D, E and A. Play root, fifth, octave, fifth. Alternate index and middle fingers.",
 ["3:0 2:2 1:2 2:2","2:0 1:2 1:7 1:2","4:0 3:2 2:2 3:2","3:0 2:2 1:2 2:2"],1],
 ["bass-root-groove","Bass — root-note chord changes","C",65,"Starter","Follow C G Am F; four quarter notes per chord. Keep each attack even.",
 ["3:3 3:3 3:3 3:3","4:3 4:3 4:3 4:3","3:0 3:0 3:0 3:0","4:1 4:1 4:1 4:1"],1],
 ["bass-pentatonic","Bass — A minor pentatonic","Am",60,"Starter","Ascend A C D E G A, descend, then repeat. Shift only when necessary.",
 ["4:5 4:8 3:5 3:7 2:5 2:7 2:5 3:7","3:5 4:8 4:5 rest 3:0 3:3 2:0 2:2","1:0 1:2 1:0 2:2 2:0 3:3 3:0 rest","3:0 3:3 2:0 2:2 1:0 2:2 3:3 3:0"],0.5],
 ["bass-blues-scale","Bass — A blues scale","Am",65,"Starter","The added E-flat is the blue note. Hear the tension resolving to E or D.",
 ["4:5 4:8 3:5 3:6 3:7 2:5 2:7 2:5","3:7 3:6 3:5 4:8 4:5 rest 4:5 rest","3:0 3:3 2:0 2:1 2:2 1:0 1:2 1:0","2:2 2:1 2:0 3:3 3:0 rest 3:0 rest"],0.5],
 ["bass-walk","Bass — 12-bar walking blues in A","A",72,"Intermediate","Four quarter notes per bar. Outline A7 D7 E7 using root, third, fifth and flat seventh. Last bar leads back to A.",
 ["3:0 3:4 2:2 2:5","3:0 3:4 2:2 2:5","3:0 3:4 2:2 2:5","3:0 3:4 2:2 2:5","2:0 2:4 1:2 1:5","2:0 2:4 1:2 1:5","3:0 3:4 2:2 2:5","3:0 3:4 2:2 2:5","4:0 4:4 3:2 3:5","2:0 2:4 1:2 1:5","3:0 3:4 2:2 2:5","4:0 4:4 3:2 3:5"],1],
 ["bass-groove","Bass — eighth-note rock groove","Em",80,"Starter","Keep the eighth-note pulse through rests; mute unused strings.",
 ["4:0 4:0 rest 4:0 3:2 4:0 4:3 rest","4:3 4:3 rest 4:3 3:5 4:3 4:5 rest","3:0 3:0 rest 3:0 2:2 3:0 3:3 rest","4:0 4:0 3:2 4:0 4:3 4:0 rest 4:0"],0.5],
 ["bass-syncopation","Bass — syncopated groove in Am","Am",70,"Intermediate","Count 1 and 2 and 3 and 4 and. Keep the offbeat attacks precise.",
 ["3:0 rest 3:0 3:3 rest 2:2 rest 3:0","rest 3:0 2:0 rest 2:2 2:0 rest 3:3","3:0 rest 3:3 2:0 rest 2:2 rest 1:0","1:2 rest 1:0 2:2 rest 2:0 3:3 3:0"],0.5],
 ["bass-shuffle","Bass — shuffle blues in E","E",70,"Intermediate","Use a 2:1 long-short subdivision. Follow E A B in the 12-bar blues form.",[],0.5]
];
function bassStudyDocument([id,title,key,bpm,difficulty,notes,patterns,unit]){
 const events=[],sections=[];
 let bars=patterns.length===12?12:8;
 if(id==="bass-shuffle"){
  bars=12;
  const roots={I:["4:0","4:4","3:2","3:4"],IV:["3:0","3:4","2:2","2:4"],V:["3:2","3:6","2:4","2:6"]};
  bluesForm.forEach((degree,b)=>roots[degree].forEach((p,q)=>{
   events.push("@"+(b*12+q*3)+"/3 2/3 "+p,"@"+(b*12+q*3+2)+"/3 1/3 "+p);
  }));
 }else{
  for(let b=0;b<bars;b++){
   const path=patterns[b%patterns.length].split(" ");
   if(path.length*unit!==4)throw Error("Invalid bass bar "+id);
   path.forEach((p,i)=>events.push("@"+(b*4+i*unit)+" "+unit+" "+p));
  }
 }
 if(bars===12)sections.push("Section 0 I — opening","Section 16 IV — middle","Section 32 V — turnaround");
 else sections.push("Section 0 First phrase","Section 16 Repeat");
 const doc=parseTab(["Title: "+title,"Key: "+key,"BPM: "+bpm,"Meter: 4/4","Length: "+bars*4,...sections,"Track lead bass Bass",...events].join("\n"),"builtin-"+id);
 return {...doc,meta:{...doc.meta,tags:["Bass",id.includes("blues")||id.includes("walk")||id.includes("shuffle")?"Blues":"Bass technique"],difficulty,notes}};
}


/* Duets share one tempo and meter map. Existing studies supply validated
   parts where possible; new bass lines follow the guitar harmony. */
function duetBass(progression,bpm,id,style="quarters"){
 const shapes={Am:["3:0","2:2"],C:["3:3","2:5"],G:["4:3","3:5"],F:["4:1","3:3"],E:["4:0","3:2"],A:["3:0","2:2"]};
 const events=[];
 progression.forEach((name,b)=>{
  const [root,fifth]=shapes[name];
  const path=style==="rock"?[root,root,root,fifth,root,root,fifth,root]:[root,root,fifth,root];
  const unit=4/path.length;
  path.forEach((p,i)=>events.push("@"+(b*4+i*unit)+" "+unit+" "+p));
 });
 return parseTab(["Title: Bass accompaniment","BPM: "+bpm,"Meter: 4/4","Length: "+progression.length*4,"Track bass bass Bass",...events].join("\n"),id);
}
function duetDocument(id,title,guitar,bass,notes,difficulty="Starter"){
 if(guitar.end!==bass.end || JSON.stringify(guitar.meters)!==JSON.stringify(bass.meters)) throw Error("Duet length or meter mismatch "+id);
 return {...guitar,id:"builtin-"+id,meta:{title,key:guitar.meta.key,tags:["Duets","Guitar","Bass"],difficulty,notes},
 tracks:[{...guitar.tracks[0],id:"guitar",name:"Guitar"},{...bass.tracks[0],id:"bass",name:"Bass"}]};
}
function makeDuets(docs){
 const get=id=>{const doc=docs.find(d=>d.id==="builtin-"+id);if(!doc)throw Error("Missing part "+id);return doc;};
 const acoustic=get("arpeggio-major-progression"),lead=get("blues-response"),rock=get("riff-rock");
 return [
  duetDocument("duet-blues-a","Guitar & bass — 12-bar blues in A",get("blues-12-a"),get("bass-walk"),"Guitar: shuffle dyads. Bass: walking quarters. Both follow A D E; repeat the final V bar into the opening. Use Solo to learn each part."),
  duetDocument("duet-blues-e","Guitar & bass — shuffle blues in E",get("blues-12-e"),get("bass-shuffle"),"Both parts use the same 2:1 shuffle grid and E A B blues form. Practice separately before combining.", "Intermediate"),
  duetDocument("duet-acoustic","Guitar & bass — acoustic fingerpicking",acoustic,duetBass("C G Am F C G Am F".split(" "),65,"bass-acoustic"),"Guitar: sustained fingerpicked chords. Bass: roots and fifths on quarters. Keep bass volume below the treble melody."),
  duetDocument("duet-pentatonic","Guitar & bass — pentatonic call and response",lead,duetBass(Array(8).fill("Am"),65,"bass-pentatonic-pedal"),"Guitar plays two-bar questions and answers in A minor blues; bass holds a steady A minor root/fifth foundation.", "Intermediate"),
  duetDocument("duet-rock","Guitar & bass — power chords and rock groove",rock,duetBass("E G A E E G A E".split(" "),78,"bass-rock-duet","rock"),"Guitar: syncopated E5 G5 A5 power chords. Bass: steady eighth notes and fifths. Keep both parts locked to the beat.")
 ];
}

const legacyExercises = exercises.filter(item => !scaleStudies.some(study => study.id === item[0]) && !triadStudies.some(study => study.id === item[0]) && !arpStudies.some(study => study[0] === item[0]) && !bluesStudies.some(study => study[0] === item[0]) && !bassStudies.some(study => study[0] === item[0]));
const soloExerciseDocuments = legacyExercises.map(([id, title, topic, instrument, notes]) => {
  const events = notes.split(" ").map((note, index) => "@" + index + "/2 1/2 " + note.replaceAll("+", " "));
  return parseTab(["Title: " + title, "BPM: 72", "Meter: 4/4", "Track lead " + instrument, ...events].join("\n"), "builtin-" + id);
}).map((doc, index) => ({ ...doc, meta: { ...doc.meta, tags: [legacyExercises[index][2]], difficulty: "Starter" } })).concat(scaleStudies.map(scaleDocument),triadStudies.map(triadDocument),arpStudies.map(arpeggioDocument),bluesStudies.map(bluesRockDocument),techniqueStudies.map(techniqueDocument),bassStudies.map(bassStudyDocument));

export const exerciseDocuments = [...soloExerciseDocuments,...makeDuets(soloExerciseDocuments)];
