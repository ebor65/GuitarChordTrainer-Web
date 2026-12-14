import { validateDocument } from "./music-document.mjs";
import { validateVoicing } from "./voicings.mjs";
import { validatePattern } from "./pattern-library.mjs";

const collections = {
  "guitar-chord-trainer-music-v1": ["documents", validateDocument],
  "gct-voicings-v1": ["voicings", validateVoicing],
  "gct-pattern-library-v1": ["patterns", validatePattern],
  "guitar-chord-trainer-song-library-v2": ["songs", song => {
    if (typeof song?.id !== "string" || typeof song.source !== "string") throw new Error("Invalid saved song.");
  }],
  "guitar-chord-trainer-v1": ["history", run => {
    if (!Array.isArray(run?.pair) || typeof run.date !== "string") throw new Error("Invalid practice run.");
  }],
};
const keys = [...Object.keys(collections), "guitar-chord-trainer-song-v1", "guitar-chord-trainer-theme", "gct-wake", "gct-tab-guitar-sound", "gct-tab-bass-sound", "gct-tab-let-ring", "gct-tab-damping", "gct-tab-sustain"];

export function backupData(storage = localStorage) {
  return { version: 1, data: Object.fromEntries(keys.flatMap(key => {
    const value = storage.getItem(key);
    return value === null ? [] : [[key, value]];
  })) };
}

export function readBackup(source) {
  if (typeof source !== "string" || source.length > 8000000) throw new Error("Backup exceeds the 8 MB input limit.");
  const backup = JSON.parse(source);
  if (backup?.version !== 1 || !backup.data || typeof backup.data !== "object" || Array.isArray(backup.data)) {
    throw new Error("Unsupported backup format.");
  }
  for (const [key, value] of Object.entries(backup.data)) {
    if (!keys.includes(key) || typeof value !== "string") throw new Error("Unknown or invalid backup item.");
    if (key === "guitar-chord-trainer-theme") {
      if (!["light", "dark"].includes(value)) throw new Error("Invalid theme.");
      continue;
    }
    if (key === "gct-tab-guitar-sound" || key === "gct-tab-bass-sound") {
      const allowed=key==="gct-tab-guitar-sound"?["natural","synth"]:["deep","electric","tablet"];
      if(!allowed.includes(value))throw new Error("Invalid instrument sound.");
      continue;
    }
    if (key === "gct-tab-sustain") {
      if (!["0.65","1","1.5"].includes(value)) throw new Error("Invalid sustain.");
      continue;
    }
    if (["gct-wake","gct-tab-let-ring","gct-tab-damping"].includes(key)) {
      if (!["true", "false"].includes(value)) throw new Error("Invalid screen setting.");
      continue;
    }
    const data = JSON.parse(value);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid data for " + key + ".");
    if (Object.hasOwn(collections, key)) {
      const [list, validate] = collections[key];
      if (!Array.isArray(data[list])) throw new Error("Invalid saved " + list + ".");
      data[list].forEach(validate);
    } else if (typeof data.source !== "string") {
      throw new Error("Invalid legacy song.");
    }
  }
  return backup;
}

export function restoreBackup(backup, replace, storage = localStorage) {
  readBackup(JSON.stringify(backup));
  const previous = backupData(storage).data;
  const next = replace ? { ...backup.data } : { ...previous };
  if (!replace) {
    for (const [key, incoming] of Object.entries(backup.data)) {
      if (!Object.hasOwn(next, key)) next[key] = incoming;
      else if (Object.hasOwn(collections, key)) {
        const [list] = collections[key];
        const installed = JSON.parse(next[key]);
        const additions = JSON.parse(incoming);
        const identity = item => item.id ?? JSON.stringify(item);
        const entries = new Map((installed[list] ?? []).map(item => [identity(item), item]));
        for (const item of additions[list]) if (!entries.has(identity(item))) entries.set(identity(item), item);
        next[key] = JSON.stringify({ ...installed, [list]: [...entries.values()] });
      }
    }
  }
  const touched = keys.filter(key => previous[key] !== next[key]);
  try {
    for (const key of touched) {
      if (!Object.hasOwn(next, key)) storage.removeItem(key);
      else storage.setItem(key, next[key]);
    }
  } catch (error) {
    for (const key of touched) storage.removeItem(key);
    for (const key of touched) if (Object.hasOwn(previous, key)) storage.setItem(key, previous[key]);
    throw error;
  }
}
