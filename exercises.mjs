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

export const exerciseDocuments = exercises.map(([id, title, topic, instrument, notes]) => {
  const events = notes.split(" ").map((note, index) => "@" + index + "/2 1/2 " + note.replaceAll("+", " "));
  return parseTab(["Title: " + title, "BPM: 72", "Meter: 4/4", "Track lead " + instrument, ...events].join("\n"), "builtin-" + id);
}).map((doc, index) => ({ ...doc, meta: { ...doc.meta, tags: [exercises[index][2]], difficulty: "Starter" } }));
