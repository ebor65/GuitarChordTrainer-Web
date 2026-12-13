import { instruments, validateDocument } from "./music-document.mjs";
import { meterTicks, readQuarterTicks, ticksPerQuarter } from "./music-time.mjs";

export const tabExample = "Title: Porch duet\nKey: Am\nBPM: 96\nMeter: 4/4\nLength: 8\n" +
  "Section 0 Intro\nSection 4 Answer\nTrack guitar guitar\n" +
  "@0 1/2 5:0\n@1/2 1/2 3:2\n@1 1 2:1 1:0\n@2 1 4:3\n@3 1 rest\n" +
  "@4 2 4:3 3:2 2:1 1:0\n@6 1 1:0\n@7 1 1:0 tie\n" +
  "Track bass bass\n@0 1 3:0\n@1 1 2:2\n@2 2 4:1\n@4 3/2 4:1\n@6 2 3:0";

const maxSource = 1000000;
export const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random().toString(36).slice(2);

const asciiRow = /^\s*([A-Ga-g][#b]?\d*)\s*\|([\d\s|hpb~xr/\\-]+)\s*$/;
export function importDocument(input, id = newId(), asciiSubdivision = "straight") {
  if (typeof input !== "string" || input.length > maxSource) throw new Error("Choose a text or JSON file below 1 MB.");
  if (input.trimStart().startsWith("{")) {
    return validateDocument(JSON.parse(input));
  }
  if (input.split(/\r?\n/).some(line => asciiRow.test(line))) return parseAscii(input, id, asciiSubdivision);
  return parseTab(input, id);
}

export function parseAscii(source, id, subdivision) {
  const ticks = { quarter: 96, straight: 48, triplet: 32, sixteenth: 24 }[subdivision];
  if (!ticks) throw new Error("Select an ASCII timing grid.");
  const lines = source.split(/\r?\n/);
  const title = lines.find(line => /^Title:/i.test(line))?.slice(6).trim() || "Imported ASCII TAB";
  const bpm = Number(lines.find(line => /^BPM:/i.test(line))?.slice(4) ?? 96);
  const meter = lines.find(line => /^Meter:/i.test(line))?.slice(6).trim() ?? "4/4";
  const doc = { version: 1, id, meta: { title, asciiTiming: "Estimated " + subdivision + " timing" }, end: 0,
    tempos: [{ tick: 0, bpm }], meters: [{ tick: 0, meter }], sections: [], tracks: [] };
  const perBar = meterTicks(meter).bar;
  if (perBar % ticks) throw new Error("The selected ASCII timing grid does not divide a bar in this meter.");
  const rowGroups = [];
  let rows = [];
  for (const [index, line] of lines.entries()) {
    const row = asciiRow.exec(line);
    if (row) rows.push({ note: row[1].toUpperCase().replace(/\d+$/, ""), body: row[2].trimEnd(), line: index + 1 });
    else if (rows.length) {
      rowGroups.push(rows);
      rows = [];
    }
  }
  if (rows.length) rowGroups.push(rows);
  let track;
  for (const group of rowGroups) {
    const stringNames = group.map(row => row.note).join(" ");
    const instrument = stringNames === "E B G D A E" ? "guitar" : stringNames === "G D A E" ? "bass" : null;
    if (!instrument || (track && track.instrument !== instrument)) throw new Error("Line " + group[0].line +
      ": Use six guitar strings (e B G D A E) or four bass strings (G D A E), highest first. Import each part separately.");
    if (!track) {
      track = { id: instrument, instrument, name: instruments[instrument].label,
        tuning: [...instruments[instrument].tuning], capo: 0, events: [] };
      doc.tracks.push(track);
    }
    const cells = group.map(row => row.body.replace(/\|$/, "").split("|"));
    if (!cells.every(row => row.length === cells[0].length)) throw new Error("Line " + group[0].line + ": String rows must have the same number of bars.");
    for (let bar = 0; bar < cells[0].length; bar++) {
      const width = Math.max(...cells.map(row => row[bar].length), 1);
      if (cells.some(row => /[hpb~r/\\]/.test(row[bar]))) throw new Error("ASCII techniques need timed TAB notation. Use simple fret or x markers here.");
      const last = perBar - ticks;
      const barStart = doc.end;
      for (const [string, row] of cells.entries()) {
        for (const match of row[bar].matchAll(/[0-9]+|x/gi)) {
          const start = Math.min(last, Math.round(match.index * perBar / width / ticks) * ticks);
          const tick = barStart + start;
          const previous = track.events.at(-1);
          if (previous?.string === string + 1 && previous.tick === tick) throw new Error("Line " + group[string].line +
            ": Two notes map to one slot. Choose a finer grid or enter explicit TAB positions.");
          const muted = match[0].toLowerCase() === "x";
          track.events.push({ type: "note", tick, duration: ticks, string: string + 1,
            fret: muted ? 0 : Number(match[0]), ...(muted ? { muted } : {}) });
        }
      }
      doc.end += perBar;
    }
  }
  return validateDocument(doc);
}

export function parseTab(source, id) {
  const doc = { version: 1, id, meta: {}, end: 0, tempos: [{ tick: 0, bpm: 96 }],
    meters: [{ tick: 0, meter: "4/4" }], sections: [], tracks: [] };
  let track;
  let length;
  const headers = { title: "title", artist: "artist", key: "key", composer: "composer", notes: "notes", description: "description" };
  source.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    try {
      const field = /^(\w+):\s*(.+)$/.exec(line);
      if (field) {
        const key = field[1].toLowerCase();
        if (Object.hasOwn(headers, key)) doc.meta[headers[key]] = field[2];
        else if (key === "bpm") doc.tempos[0].bpm = Number(field[2]);
        else if (key === "meter") doc.meters[0].meter = field[2];
        else if (key === "length") length = readQuarterTicks(field[2]);
        else throw new Error("Unknown header " + field[1] + ".");
        return;
      }
      const [command, first, second, ...tail] = line.split(/\s+/);
      if (command === "Section" && second) {
        doc.sections.push({ tick: readQuarterTicks(first), name: [second, ...tail].join(" ") });
        return;
      }
      if ((command === "Tempo" || command === "Meter") && second && !tail.length) {
        if (command === "Tempo") doc.tempos.push({ tick: readQuarterTicks(first), bpm: Number(second) });
        else doc.meters.push({ tick: readQuarterTicks(first), meter: second });
        return;
      }
      if (command === "Track" && Object.hasOwn(instruments, second) && first) {
        track = { id: first, instrument: second, name: tail.join(" ") || instruments[second].label,
          tuning: [...instruments[second].tuning], capo: 0, events: [] };
        doc.tracks.push(track);
        return;
      }
      if (!track) throw new Error("Add a Track line first, such as Track rhythm guitar.");
      if (command === "Tuning" && first) {
        track.tuning = [first, second, ...tail].filter(value => value !== undefined).map(Number);
        return;
      }
      if (command === "Capo" && first && !second) {
        track.capo = Number(first);
        return;
      }
      if (!command.startsWith("@") || !first || !second) throw new Error("Enter @position duration string:fret, or @position duration rest.");
      const tick = readQuarterTicks(command.slice(1));
      const duration = readQuarterTicks(first);
      doc.end = Math.max(doc.end, tick + duration);
      if (second === "rest" && !tail.length) {
        track.events.push({ type: "rest", tick, duration });
        return;
      }
      const positions = [second, ...tail].filter(value => /^\d+:\d+$/.test(value));
      const flags = tail.filter(value => !positions.includes(value));
      const technique = flags.find(value => /^(hammer-on|pull-off|slide|bend|vibrato)(?:=-?\d+(?:\.\d+)?)?$/.test(value));
      if (!positions.length || flags.some(flag => !["tie", "ring", "accent", "mute", technique].includes(flag))) {
        throw new Error("Use string:fret positions and optional tie, ring, accent, mute or technique flags.");
      }
      for (const pos of positions) {
        const [string, fret] = pos.split(":").map(Number);
        const event = { type: "note", tick, duration, string, fret };
        if (flags.includes("tie")) event.tie = true;
        if (flags.includes("ring")) event.letRing = true;
        if (flags.includes("accent")) event.accent = true;
        if (flags.includes("mute")) event.muted = true;
        if (technique) {
          const [kind, semitones] = technique.split("=");
          event.articulation = { kind, ...(semitones ? { semitones: Number(semitones) } : {}) };
        }
        track.events.push(event);
      }
    } catch (error) {
      throw new Error("Line " + (index + 1) + ": " + error.message);
    }
  });
  const bar = meterTicks(doc.meters[0].meter).bar;
  doc.end = length ?? Math.max(bar, Math.ceil(doc.end / bar) * bar);
  return validateDocument(doc);
}

const quarterText = tick => tick % ticksPerQuarter === 0 ? String(tick / ticksPerQuarter) : tick + "/" + ticksPerQuarter;

export function exportTab(doc) {
  if (doc.tracks.some(track => track.events.some(event => event.type === "chord"))) {
    throw new Error("Use JSON export for documents containing chord symbols or strumming.");
  }
  const lines = ["Title: " + doc.meta.title, "BPM: " + doc.tempos[0].bpm,
    "Meter: " + doc.meters[0].meter, "Length: " + quarterText(doc.end)];
  for (const key of ["artist", "composer", "key", "description", "notes"]) {
    if (doc.meta[key]) lines.push(key + ": " + doc.meta[key]);
  }
  for (const point of doc.tempos.slice(1)) lines.push("Tempo " + quarterText(point.tick) + " " + point.bpm);
  for (const point of doc.meters.slice(1)) lines.push("Meter " + quarterText(point.tick) + " " + point.meter);
  for (const section of doc.sections) lines.push("Section " + quarterText(section.tick) + " " + section.name);
  for (const track of doc.tracks) {
    lines.push("Track " + track.id + " " + track.instrument + " " + track.name, "Tuning " + track.tuning.join(" "), "Capo " + track.capo);
    for (const event of track.events) {
      const flags = [event.tie && "tie", event.letRing && "ring", event.accent && "accent", event.muted && "mute"];
      if (event.articulation) flags.push(event.articulation.kind +
        (event.articulation.semitones === undefined ? "" : "=" + event.articulation.semitones));
      const position = event.type === "rest" ? "rest" : event.string + ":" + event.fret;
      lines.push(["@" + quarterText(event.tick), quarterText(event.duration), position, ...flags.filter(Boolean)].join(" "));
    }
  }
  return lines.join("\n");
}
