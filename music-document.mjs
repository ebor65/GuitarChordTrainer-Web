import { barAt, barMap, meterTicks, quarterBpm, TempoMap, ticksPerQuarter } from "./music-time.mjs";
import { chords, fretValue, guitarStrings } from "./music.mjs";
import { customVoicing } from "./voicings.mjs";
import { isAccent, meterGrid, meterKey, strokeType } from "./rhythm.mjs";

export const instruments = {
  guitar: { label: "Guitar", tuning: guitarStrings.map(([, pitch]) => pitch).reverse() },
  bass: { label: "Bass", tuning: [43, 38, 33, 28] },
};

const noteNames = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
export const pitchName = pitch => noteNames[pitch % 12] + (Math.floor(pitch / 12) - 1);
export const notePitch = (track, note) => track.tuning[note.string - 1] + note.fret + track.capo;
const techniques = new Set(["hammer-on", "pull-off", "slide", "bend", "vibrato"]);
const validTick = tick => Number.isSafeInteger(tick) && tick >= 0;
const maxTicks = 96 * 4000;

export function validateDocument(doc) {
  const check = (valid, message) => { if (!valid) throw new Error(message); };
  check(doc?.version === 1 && typeof doc.id === "string" && doc.id.length > 0, "Invalid music document version or ID.");
  check(typeof doc.meta?.title === "string" && doc.meta.title.trim(), "Enter a title.");
  check(validTick(doc.end) && doc.end > 0 && doc.end <= maxTicks, "Document must be 1 tick to 4000 quarter notes long.");
  function map(entries, name) {
    check(Array.isArray(entries) && entries[0]?.tick === 0 &&
      entries.every((x, i) => validTick(x?.tick) && x.tick < doc.end && (!i || entries[i - 1].tick < x.tick)),
    name + " must start at zero and use increasing positions.");
  }
  map(doc.tempos, "Tempo map");
  check(doc.tempos.every(({ bpm }) => Number.isFinite(bpm) && bpm >= 10 && bpm <= 600), "Quarter-note BPM must be between 10 and 600.");
  map(doc.meters, "Meter map");
  barMap(doc.end, doc.meters);
  check(Array.isArray(doc.sections) && doc.sections.every((section, index) =>
    typeof section?.name === "string" && section.name.trim() && validTick(section.tick) && section.tick < doc.end &&
    (!index || section.tick > doc.sections[index - 1].tick)), "Sections must have names and increasing positions.");
  check(Array.isArray(doc.tracks) && doc.tracks.length > 0 && doc.tracks.length <= 8, "Include 1–8 tracks.");
  const ids = new Set();
  for (const track of doc.tracks) {
    check(typeof track?.id === "string" && track.id.trim() && !ids.has(track.id), "Track IDs must be unique.");
    ids.add(track.id);
    const instrument = Object.hasOwn(instruments, track.instrument) && instruments[track.instrument];
    check(instrument && Array.isArray(track.tuning) && track.tuning.length === instrument.tuning.length &&
      track.tuning.every(pitch => Number.isInteger(pitch) && pitch >= 12 && pitch <= 96), "Invalid tuning for track " + track.id + ".");
    check(Number.isInteger(track.capo) && track.capo >= 0 && track.capo <= 12, "Invalid capo for track " + track.id + ".");
    check(Array.isArray(track.events) && track.events.length <= 10000, "Invalid or oversized event list for " + track.id + ".");
    const occupied = new Map();
    for (const event of [...track.events].sort((a, b) => a.tick - b.tick)) {
      const location = track.id + " at tick " + event?.tick;
      check(validTick(event?.tick) && validTick(event.duration) && event.duration > 0 && event.tick + event.duration <= doc.end,
        "Invalid event time or duration in " + location + ".");
      check(["note", "rest", "chord"].includes(event.type), "Unsupported event in " + location + ".");
      if (event.type === "chord") {
        check(Object.hasOwn(chords, event.chord), "Unsupported chord in " + location + ".");
        if (event.frets !== undefined) check(Array.isArray(event.frets) && event.frets.length === track.tuning.length &&
          event.frets.every((fret, index) => Number.isInteger(fret) && fret >= -1 && fret <= 24 &&
            track.tuning[index] + track.capo + fret <= 127), "Invalid custom chord voicing in " + location + ".");
      }
      if (event.type !== "note") continue;
      check(Number.isInteger(event.string) && event.string >= 1 && event.string <= track.tuning.length &&
        Number.isInteger(event.fret) && event.fret >= 0 && event.fret <= 24 && notePitch(track, event) <= 127,
      "Invalid string or fret in " + location + ".");
      check(event.velocity === undefined || (Number.isFinite(event.velocity) && event.velocity > 0 && event.velocity <= 1),
        "Velocity must be greater than zero and at most one in " + location + ".");
      check(!event.articulation || (techniques.has(event.articulation.kind) &&
        (event.articulation.semitones === undefined || (Number.isFinite(event.articulation.semitones) &&
          Math.abs(event.articulation.semitones) <= 24))), "Invalid articulation in " + location + ".");
      const prior = occupied.get(event.string);
      check(!prior || prior.tick + prior.duration <= event.tick, "Overlapping notes on string " + event.string + " in " + location + ".");
      if (event.tie) check(prior && prior.fret === event.fret && prior.tick + prior.duration === event.tick,
        "A tie must continue the same fret and string in " + location + ".");
      occupied.set(event.string, event);
    }
  }
  return doc;
}

export function appendTracks(base, incoming) {
  function equalMap(first, second, key) {
    return first.length === second.length && first.every((event, index) =>
      event.tick === second[index].tick && event[key] === second[index][key]);
  }
  if (!equalMap(base.tempos, incoming.tempos, "bpm") || !equalMap(base.meters, incoming.meters, "meter")) {
    throw new Error("Both documents must have the same tempo and meter maps before adding tracks.");
  }
  const ids = new Set(base.tracks.map(track => track.id));
  const added = incoming.tracks.map(track => {
    let id = track.id;
    for (let number = 2; ids.has(id); number++) id = track.id + "-" + number;
    ids.add(id);
    return { ...track, id };
  });
  return validateDocument({ ...base, end: Math.max(base.end, incoming.end), tracks: [...base.tracks, ...added] });
}

export function songDocument(song, id, options = {}) {
  const factor = meterTicks(song.grid.name).pulse / song.grid.subdivision;
  const standard = instruments.guitar.tuning;
  const namedStrings = song.meta.tuning?.trim().split(/\s+/).reverse() ?? [];
  const tuning = namedStrings.length === standard.length ? namedStrings.map((name, index) => {
    const match = /^([A-G])([#b♯♭]?)(\d?)$/i.exec(name);
    if (!match) return standard[index];
    const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1].toUpperCase()];
    const accidental = match[2] === "#" || match[2] === "♯" ? 1 : match[2] ? -1 : 0;
    const pitchClass = natural + accidental;
    const octave = match[3] ? Number(match[3]) + 1 : Math.round((standard[index] - pitchClass) / 12);
    return octave * 12 + pitchClass;
  }) : [...standard];
  const capo = /^\d+$/.test(song.meta.capo ?? "") ? Number(song.meta.capo) : 0;
  return validateDocument({
    version: 1, id, meta: { ...song.meta, sourceSongId: id },
    end: song.slots * factor,
    tempos: [{ tick: 0, bpm: quarterBpm(song.bpm, song.grid) }],
    meters: [{ tick: 0, meter: song.grid.name }],
    sections: song.sections.filter(section => section.title).map(section => ({ name: section.title, tick: section.start * factor })),
    tracks: [{
      id: "guitar", instrument: "guitar", name: "Guitar", tuning, capo,
      events: song.changes.map(chord => ({
        type: "chord", tick: chord.slot * factor, duration: chord.duration * factor,
        chord: chord.symbol ?? chord.chord, lyrics: chord.lyrics, localPattern: chord.localPattern, section: chord.section,
        frets: customVoicing(chord.chord)?.frets ?? (chord.chord !== chord.symbol ? [...chords[chord.chord][1]].map(fretValue) : undefined),
      })),
      pattern: song.pattern, restart: song.restart, subdivision: song.kind, sectionPatterns: song.sectionPatterns,
      barPatterns: song.barPatterns, sectionStarts: song.sections.map(section => section.start * factor),
    }],
    ...options,
  });
}

function addChordAttacks(doc, track, chord, events, groups) {
  // Explicit notes and rests take precedence over a chord's generated rhythm.
  if (track.instrument !== "guitar") return;
  const meter = doc.meters.findLast(point => point.tick <= chord.tick).meter;
  const grid = meterGrid(meterKey(meter), track.subdivision);
  const slot = meterTicks(meter).pulse / grid.subdivision;
  const barSize = meterTicks(meter).bar;
  const shape = [...(chord.frets ?? [...chords[chord.chord][1]].map(fretValue))].reverse();
  const end = chord.tick + chord.duration;
  const explicit = events.filter(event => event.type !== "chord" && event.tick < end &&
    (event.letRing || event.tick + event.duration > chord.tick));
  for (let index = 0; index * slot < chord.duration; index++) {
    const tick = chord.tick + index * slot;
    const bar = Math.floor(tick / barSize);
    const barPattern = track.barPatterns?.[bar];
    const sectionPattern = track.sectionPatterns?.[chord.section];
    const pattern = chord.localPattern ?? barPattern ?? sectionPattern ?? track.pattern ?? "D";
    const anchor = barPattern ? bar * barSize : sectionPattern ? track.sectionStarts[chord.section] : 0;
    const phase = chord.localPattern ? index : Math.floor((tick - (track.restart ? Math.max(chord.tick, anchor) : anchor)) / slot);
    const token = chord.localPattern ? pattern[phase] : pattern[phase % pattern.length];
    const stroke = strokeType(token);
    if (!stroke || stroke === "-" || explicit.some(note => note.tick <= tick && (note.letRing || tick < note.tick + note.duration))) continue;
    const strings = shape.map((_, i) => i);
    if (stroke === "D") strings.reverse();
    const stop = Math.min(end, tick + slot * 1.5, ...explicit.filter(note => note.tick > tick).map(note => note.tick));
    if (!groups.has(tick)) groups.set(tick, []);
    strings.forEach((i, order) => {
      if (shape[i] < 0) return;
      const note = { string: i + 1, fret: shape[i] };
      groups.get(tick).push({ ...note, track: track.id, instrument: track.instrument,
        pitch: notePitch(track, note), end: stop, spread: order * 0.0035, accent: isAccent(token), muted: stroke === "X" });
    });
  }
}

function collectAttacks(doc, { letRing = true, damping = false } = {}) {
  const groups = new Map();
  for (const track of doc.tracks) {
    const ringing = new Map();
    const events = [...track.events].sort((a, b) => a.tick - b.tick);
    const boundaries = [...new Set([0, ...doc.sections.map(s=>s.tick), ...events.filter(e=>e.type === 'chord').map(e=>e.tick)])].sort((a,b)=>a-b);
    function ringEnd(event){
      const limit = damping ? boundaries.find(t=>t>event.tick) ?? doc.end : doc.end;
      return letRing && event.letRing ? Math.min(doc.end, Math.max(event.tick+event.duration,limit)) : event.tick+event.duration;
    }
    for (const event of events) {
      if (event.type === "chord") {
        addChordAttacks(doc, track, event, events, groups);
        continue;
      }
      if (!groups.has(event.tick)) groups.set(event.tick, []);
      const group = groups.get(event.tick);
      if (event.type === "rest") {
        for (const note of ringing.values()) note.end = Math.min(note.end, event.tick);
        ringing.clear();
        continue;
      }
      const prior = ringing.get(event.string);
      if (event.tie && prior) {
        prior.end = ringEnd(event);
        continue;
      }
      if (prior) prior.end = Math.min(prior.end, event.tick);
      const note = { ...event, track: track.id, instrument: track.instrument,
        pitch: notePitch(track, event), end: ringEnd(event) };
      ringing.set(event.string, note);
      group.push(note);
    }
  }
  return groups;
}

export class DocumentTimeline {
  constructor(doc, from = 0, to = doc.end, loop = false, countIn = false, options = {}) {
    if (!validTick(from) || !validTick(to) || from >= to || to > doc.end) throw new Error("Choose a valid playback range.");
    Object.assign(this, { doc, from, to, loop });
    const cycles = loop === true ? Infinity : Number.isInteger(loop) && loop > 0 ? loop : 1;
    this.limit = (to - from) * cycles;
    this.bars = barMap(doc.end, doc.meters);
    this.attacks = collectAttacks(doc, options);
    this.tempo = new TempoMap(doc.tempos);
    this.initialBpm = doc.tempos[0].bpm;
    this.countBpm = this.tempo.points.findLast(point => point.tick <= from).bpm;
    this.countBar = barAt(this.bars, from);
    this.first = countIn ? -meterTicks(this.countBar.meter).bar : 0;
    this.startSeconds = this.tempo.secondsAt(from);
    this.cycle = this.tempo.secondsAt(to) - this.startSeconds;
  }

  beatAt(index) {
    if (index < 0) return index / ticksPerQuarter * this.initialBpm / this.countBpm;
    const length = this.to - this.from;
    const cycles = Math.floor(index / length);
    return (cycles * this.cycle + this.tempo.secondsAt(this.from + index % length) - this.startSeconds) * this.initialBpm / 60;
  }

  indexAt(beat) {
    if (beat < 0) return beat * ticksPerQuarter / this.initialBpm * this.countBpm;
    const seconds = beat * 60 / this.initialBpm;
    const cycles = Math.floor(seconds / this.cycle);
    return cycles * (this.to - this.from) + this.tempo.tickAt(this.startSeconds + seconds - cycles * this.cycle) - this.from;
  }

  pulse(index, time) {
    const length = this.to - this.from;
    if (index < this.first || (index >= this.limit)) return null;
    const countIn = index < 0;
    const tick = countIn ? index - this.first : this.from + index % length;
    const bar = countIn ? this.countBar : barAt(this.bars, tick);
    const beat = countIn ? tick : tick - bar.tick;
    const notes = countIn ? [] : (this.attacks.get(tick) ?? []);
    return { time, index, tick, countIn, bar, beat, mainBeat: beat % bar.pulse === 0, notes, stroke: "-" };
  }
}
