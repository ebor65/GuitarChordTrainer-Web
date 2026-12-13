import { songDocument, validateDocument } from "./music-document.mjs";
import { parseSongText } from "./song-format.mjs";

const key = "guitar-chord-trainer-music-v1";

export function loadDocuments(storage = localStorage) {
  const raw = storage.getItem(key);
  if (!raw) return [];
  const library = JSON.parse(raw);
  if (library.version !== 1 || !Array.isArray(library.documents)) throw new Error("This music library format is unsupported.");
  return library.documents.map(validateDocument);
}

export function saveDocuments(documents, storage = localStorage) {
  const ids = new Set();
  for (const doc of documents) {
    validateDocument(doc);
    if (ids.has(doc.id)) throw new Error("Duplicate music document ID.");
    ids.add(doc.id);
  }
  storage.setItem(key, JSON.stringify({ version: 1, documents }));
}


export function installPersonalSong(doc, storage = localStorage) {
  validateDocument(doc);
  if (!doc.id.startsWith("builtin-") || doc.meta.personalBuiltIn !== true || typeof doc.meta.chartSource !== "string") {
    throw new Error("Choose a personal song document with a built-in ID and chord chart.");
  }
  const chart = songDocument(parseSongText(doc.meta.chartSource), doc.id);
  if (chart.end !== doc.end || chart.meta.title !== doc.meta.title ||
      chart.tempos[0].bpm !== doc.tempos[0].bpm || chart.meters[0].meter !== doc.meters[0].meter ||
      JSON.stringify(chart.sections) !== JSON.stringify(doc.sections)) {
    throw new Error("The chord chart and TAB arrangement must share a title, meter, tempo and section timeline.");
  }
  const library = loadDocuments(storage);
  const existing = library.find(item => item.id === doc.id);
  if (existing && existing.meta.personalBuiltIn !== true) throw new Error("A different project already uses this ID.");
  if (existing && JSON.stringify(existing) === JSON.stringify(doc)) return existing;
  saveDocuments([...library.filter(item => item.id !== doc.id), doc], storage);
  return doc;
}

export function personalSongs(storage = localStorage) {
  return loadDocuments(storage).filter(item => item.meta.personalBuiltIn === true);
}
