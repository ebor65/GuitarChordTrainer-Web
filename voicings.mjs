import { chords, guitarStrings } from "./music.mjs";

const key = "gct-voicings-v1";
const names = new Map();
const builtins = new Map([["Fmaj7/low-f", "Fmaj7/F"], ["C/high-g", "C high G"]]);

export function validateVoicing(value) {
  if (!value || !/^[a-z0-9-]+$/.test(value.id) || !Object.hasOwn(chords, value.chord) ||
      !Array.isArray(value.frets) || value.frets.length !== 6 ||
      !value.frets.every(fret => Number.isInteger(fret) && fret >= -1 && fret <= 24)) {
    throw new Error("Enter six fret numbers from −1 (muted) to 24.");
  }
  const pitchClasses = new Set(value.frets.flatMap((fret, index) => fret < 0 ? [] : [(fret + guitarStrings[index][1]) % 12]));
  const [formula] = chords[value.chord];
  if (!pitchClasses.has(formula[0]) || [...pitchClasses].some(pitch => !formula.includes(pitch)) ||
      pitchClasses.size < Math.min(3, formula.length)) {
    throw new Error("The voicing must include the root and use at least " + Math.min(3, formula.length) + " notes from " + value.chord + ".");
  }
  return value;
}

function register(value) {
  validateVoicing(value);
  const shape = value.frets.map(fret => fret < 0 ? "x" : fret.toString(36)).join("");
  const name = value.chord + "{" + value.id + "}";
  Object.defineProperty(chords, name, { configurable: true, value: [
    chords[value.chord][0], shape, "------",
  ] });
  names.set(name, value);
  return value;
}

export function loadVoicings(storage = localStorage) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.voicings)) throw new Error("Unsupported saved voicing library.");
  return data.voicings.map(register);
}

export function saveVoicing(value, storage = localStorage) {
  const voicing = validateVoicing(value);
  const values = loadVoicings(storage);
  if (values.some(item => item.id === value.id)) throw new Error("That voicing ID already exists.");
  storage.setItem(key, JSON.stringify({ version: 1, voicings: [...values, voicing] }));
  return register(voicing);
}

export function resolveVoicing(chord, id) {
  const name = chord + "{" + id + "}";
  return builtins.get(chord + "/" + id) ?? (names.has(name) ? name : undefined);
}

export const customVoicing = name => names.get(name);
