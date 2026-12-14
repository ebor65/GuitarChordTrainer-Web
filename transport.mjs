import { RhythmAudio, RhythmClock } from "./rhythm.mjs";

let active;
let sharedContext;

export function createTransport({ onFrame, onState, onError, contextFactory } = {}) {
  let session;
  const state = value => onState?.(value);
  const getContext = contextFactory ?? (() => sharedContext ??= new AudioContext({ latencyHint: "interactive" }));

  function stop(message = "") {
    if (!session) return;
    const current = session;
    session = undefined;
    if (active === stop) active = undefined;
    clearInterval(current.timer);
    current.load.abort();
    current.audio?.cancel(current.context.currentTime, true);
    onFrame?.(null);
    state("stopped");
    if (message) onError?.(message);
  }

  function fill(current) {
    const { context, clock, audio, timeline } = current;
    const now = context.currentTime;
    const output = context.getOutputTimestamp?.()?.contextTime;
    const audible = output > 0 ? Math.min(output, now) : now;
    const frame = clock.presentation(audible);
    clock.schedule(now, now + 0.12, pulse => audio.play(pulse, clock));
    const limit = timeline.limit ?? (timeline.loop ? Infinity : timeline.to - timeline.from);
    if (!frame.paused && frame.phase >= limit && audible >= audio.audibleUntil()) {
      stop();
      return;
    }
    onFrame?.(frame.pulse);
  }

  async function start(timeline, bpm, { synthesized = false, bassSound = "tablet", sustain = 1, mix, preview = false } = {}) {
    if (session) return;
    active?.();
    active = stop;
    const current = { timeline, load: new AbortController() };
    session = current;
    state("loading");
    try {
      const context = getContext();
      current.context = context;
      await context.resume();
      if (session !== current) return;
      const audio = new RhythmAudio(context, synthesized, bassSound, sustain);
      current.audio = audio;
      if (timeline.song) await audio.prepare(timeline.song, current.load.signal);
      else {
        audio.prepareTracks(timeline.doc.tracks);
        await audio.prepareTabSamples(timeline, current.load.signal);
      }
      if (session !== current) return;
      current.clock = new RhythmClock(timeline, context.currentTime + 0.07, bpm);
      audio.mix(mix ?? { click: true, volume: 0.65, guitar: true });
      if (preview) {
        const pulse = timeline.pulse(0, context.currentTime + 0.015);
        if (pulse) audio.play(pulse, current.clock);
        onFrame?.(pulse);
        state("preview");
        current.timer = setTimeout(() => {
          if (session === current) stop();
        }, Math.max(50, (audio.audibleUntil() - context.currentTime) * 1000 + 40));
        return;
      }
      state("playing");
      fill(current);
      if (session === current) current.timer = setInterval(() => fill(current), 20);
    } catch (error) {
      if (session === current) stop("Could not start playback. " + error.message);
    }
  }

  function retime(bpm, paused, target, clear) {
    const current = session;
    if (!current?.clock) return;
    const now = current.context.currentTime;
    current.audio.cancel(now, clear);
    current.clock.retime(now, bpm, paused, 0.04, target);
    if (!paused) current.context.resume().catch(() => {
      if (session === current) stop("Audio was interrupted.");
    });
    fill(current);
  }

  return {
    start, stop,
    get ready() { return Boolean(session?.clock); },
    get bpm() { return session?.clock?.bpm; },
    get timeline() { return session?.timeline; },
    mix(value) { session?.audio?.mix(value); },
    togglePause() {
      if (!session?.clock) return;
      const { bpm, paused } = session.clock;
      state(paused ? "playing" : "paused");
      retime(bpm, !paused, undefined, true);
    },
    setBpm(bpm) {
      if (session?.clock && bpm !== session.clock.bpm) retime(bpm, session.clock.paused, undefined, Boolean(session.timeline.doc));
    },
    seek(slot) {
      const line = session?.timeline;
      if (!session?.clock || !Number.isInteger(slot) || slot < line.from || slot >= line.to) return false;
      retime(session.clock.bpm, session.clock.paused, slot - line.from, true);
      return true;
    },
  };
}
