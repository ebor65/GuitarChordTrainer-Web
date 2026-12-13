import { gridOptions, meterKey, readPattern } from "./rhythm.mjs";

export const practicePatterns = [
  ["basic-quarter", "Basic Quarter", 4, "quarter", "DDDD", 80],
  ["basic-eighth", "Basic Eighth", 4, "straight", "D-D-D-D-", 80],
  ["straight-eighth", "Straight Eighth", 4, "straight", "DUDUDUDU", 80],
  ["pop-rock", "Pop Rock", 4, "straight", "D-DU-UDU", 84],
  ["folk-eighth", "Folk", 4, "straight", "D-DUD-DU", 84],
  ["rock-sixteenth", "Rock Sixteenth", 4, "sixteenth", "D-DUD-DU-UD-D-DU", 72],
  ["dotted-a", "Dotted Rhythm A", 4, "sixteenth", "D--UD-D--UD-D-DU", 72],
  ["dotted-b", "Dotted Rhythm B", 4, "sixteenth", "D--UD-D--UD-DUDU", 72],
  ["blues-shuffle", "Blues Shuffle", 4, "triplet", "D-UD-UD-UD-U", 72],
  ["waltz-eighth", "Waltz (down–up)", 3, "straight", "D-DUDU", 72],
].map(([id, name, meter, kind, pattern, bpm]) => ({ id, name, meter, kind, pattern, bpm }));

const key = "gct-pattern-library-v1";
export function validatePattern(value) {
  const meter = meterKey(value?.meter);
  if (!value?.id || typeof value.name !== "string" || !value.name.trim() || /[:\r\n]/.test(value.name) ||
      meter === null || !gridOptions(meter).some(grid => grid.kind === value.kind) || !Number.isInteger(value.bpm) || value.bpm < 40 || value.bpm > 150) {
    throw new Error("Enter a pattern name and valid meter and tempo.");
  }
  return { ...value, meter, pattern: readPattern(value.pattern, meter, value.kind) };
}

export function loadPatterns(storage = localStorage) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  const record = JSON.parse(raw);
  if (record.version !== 1 || !Array.isArray(record.patterns)) throw new Error("Unsupported saved pattern library.");
  return record.patterns.map(validatePattern);
}

export function savePatterns(patterns, storage = localStorage) {
  const checked = patterns.map(validatePattern);
  if (new Set(checked.map(pattern => pattern.id)).size !== checked.length) throw new Error("Duplicate pattern IDs.");
  storage.setItem(key, JSON.stringify({ version: 1, patterns: checked }));
}
