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

export const exerciseDocuments = exercises.filter(item => !scaleStudies.some(study => study.id === item[0])).map(([id, title, topic, instrument, notes]) => {
  const events = notes.split(" ").map((note, index) => "@" + index + "/2 1/2 " + note.replaceAll("+", " "));
  return parseTab(["Title: " + title, "BPM: 72", "Meter: 4/4", "Track lead " + instrument, ...events].join("\n"), "builtin-" + id);
}).map((doc, index) => ({ ...doc, meta: { ...doc.meta, tags: [exercises.filter(item => !scaleStudies.some(study => study.id === item[0]))[index][2]], difficulty: "Starter" } })).concat(scaleStudies.map(scaleDocument));
