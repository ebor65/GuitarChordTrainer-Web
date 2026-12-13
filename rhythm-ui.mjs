import { gridOptions, meterGrid, meterKey, meters, strokeAt, strokes, strokeType, isAccent, normalizePattern, formatPattern, presets, readPattern, resizePattern, arrangement, clampBpm, validBpm,
  RhythmTimeline } from "./rhythm.mjs";
import { keepScreenAwake } from "./performance.mjs";
import { createTransport } from "./transport.mjs";

import { loadPatterns, practicePatterns, savePatterns, validatePattern } from "./pattern-library.mjs";
import { newId } from "./tab-format.mjs";
import { readChartPattern } from "./song-format.mjs";

const strokeName = stroke => (isAccent(stroke) ? "Accented " : "") + strokeNames[strokeType(stroke)];
const strokeNames = { D: "downstroke", U: "upstroke", X: "muted strum", "-": "sustain" };

export function createRhythmPanel(container, options) {
  container.append(document.getElementById("rhythm-controls").content.cloneNode(true));
  const get = (name) => container.querySelector(`[data-rhythm="${name}"]`);
  const meter = get("meter");
  const division = get("subdivision");
  const unit = get("unit");
  const pattern = get("pattern");
  const bpm = get("bpm");
  const click = get("click");
  const volume = get("volume");
  const guitar = get("guitar");
  const sound = get("sound");
  const countIn = get("count");
  const demo = get("demo");
  const practice = get("practice");
  const pause = get("pause");
  const stopButton = get("stop");
  const grid = get("grid");
  const slotCount = get("slots");
  const message = get("status");
  const position = get("position");
  const currentChord = get("current");
  const nextChord = get("next");
  const locked = [meter, division, pattern, countIn, sound, ...options.locked];
  const buttons = [];
  let demoPlayback = false;
  let displayedBar;
  const transport = createTransport({
    onFrame: show,
    onState(state) {
      displayedBar = undefined;
      playing(state !== "stopped");
      let wake = true;
      try { wake = localStorage.getItem("gct-wake") !== "false"; } catch {}
      keepScreenAwake(container, state === "playing" && wake);
      if (state !== "stopped") pause.disabled = state === "loading";
      pause.textContent = state === "paused" ? "Resume" : "Pause";
      options.onReady?.(state === "playing" || state === "paused");
      if (state === "loading") options.onStart?.(demoPlayback);
      else message.textContent = "";
      if (state === "stopped") options.onStop?.();
    },
    onError(error) { message.textContent = error; },
  });
  let kind = options.kind;
  let previousPulse;
  let previousBar;
  let taps = [];

  const offeredMeters = options.strumming || options.fixedMeter ? Object.keys(meters) : [4, 3];
  meter.replaceChildren(...offeredMeters.map(value => new Option(meters[value].name, value)));
  meter.value = options.meter;
  function setMeter(value) {
    if (![...meter.options].some(option => option.value === String(value))) {
      meter.add(new Option(meterGrid(value).name, value));
    }
    meter.value = value;
    division.replaceChildren(...gridOptions(value).map(grid => new Option(grid.kind, grid.kind)));
    kind = meterGrid(value, kind).kind;
    division.value = kind;
  }
  setMeter(options.meter);
  meter.disabled = division.disabled = Boolean(options.fixedMeter);
  pattern.value = formatPattern(options.pattern);
  bpm.value = options.bpm;
  demo.textContent = options.demoLabel;
  practice.textContent = options.practiceLabel;

  function settings() {
    const selected = meterKey(meter.value);
    const value = options.fixedMeter ? readChartPattern(pattern.value) : readPattern(pattern.value, selected, kind);
    return { meter: selected, kind, pattern: value };
  }

  function updateGrid() {
    const selectedMeter = meterKey(meter.value);
    const definition = meterGrid(selectedMeter, kind);
    const { labels, subdivision, unit: bpmUnit } = definition;
    const size = labels.length;
    const raw = normalizePattern(pattern.value).replace(/[^DUXÐÚ×-]/g, "-");
    const value = options.fixedMeter ? raw || "-" : resizePattern(pattern.value, selectedMeter, kind);
    slotCount.textContent = options.fixedMeter ? raw.length + " pattern slots · " + size + " slots per bar"
      : raw.length + " of " + size + " slots";
    unit.textContent = bpmUnit;
    bpm.setAttribute("aria-label", `Practice BPM (${bpmUnit.toLowerCase()})`);
    while (buttons.length !== size) {
      if (buttons.length > size) {
        buttons.pop().remove();
      } else {
        const index = buttons.length;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "song-beat";
        button.append(document.createElement("small"), document.createElement("strong"));
        button.addEventListener("click", () => {
          let next;
          try {
            next = [...(options.fixedMeter ? settings().pattern :
              resizePattern(pattern.value, meterKey(meter.value), kind))];
          }
          catch (error) { message.textContent = error.message; return; }
          const step = index % next.length;
          const order = "DUX-ÐÚ×";
          next[step] = order[(order.indexOf(next[step]) + 1) % order.length];
          pattern.value = formatPattern(next);
          options.custom?.();
          preview(true);
        });
        buttons.push(button);

      }
    }
    if (grid.dataset.grouping !== size + "/" + subdivision) {
      grid.dataset.grouping = size + "/" + subdivision;
      grid.replaceChildren();
      for (let index = 0; index < size; index += subdivision) {
        const group = document.createElement("div");
        group.className = "beat-group";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", "Beat " + (index / subdivision + 1));
        group.style.setProperty("--group-size", subdivision);
        group.append(...buttons.slice(index, index + subdivision));
        grid.append(group);
      }
    }
    grid.classList.toggle("extended-grid", size > 12);
    buttons.forEach((button, index) => {
      const stroke = value[index % value.length];
      button.firstChild.textContent = labels[index];
      button.lastChild.textContent = strokes[stroke];
      const beat = subdivision !== 2 ? `Slot ${index + 1}` :
        index % 2 ? `and after beat ${Math.floor(index / 2) + 1}` : `Beat ${labels[index]}`;
      button.setAttribute("aria-label", `${beat}, ${strokeName(stroke)}. Change stroke`);
      button.disabled = Boolean(transport.timeline);
    });
  }

  function preview(save) {
    updateGrid();
    try {
      const config = settings();
      const { song } = options.read(config, true);
      options.render?.(song);
      message.textContent = "";
      if (save) {
        try { options.save?.(config); }
        catch { message.textContent = "Your changes could not be saved on this device."; }
      }
      return song;
    } catch (error) {
      message.textContent = error.message;
      return null;
    }
  }

  function show(pulse) {
    const beat = pulse?.beat ?? -1;
    if (beat !== previousPulse) {
      buttons[previousPulse]?.classList.remove("active");
      buttons[previousPulse]?.removeAttribute("aria-current");
      buttons[beat]?.classList.add("active");
      buttons[beat]?.setAttribute("aria-current", "step");
      previousPulse = beat;
    }
    const size = buttons.length;
    const barStart = pulse && !pulse.countIn ? pulse.slot - pulse.beat : null;
    if (transport.timeline && barStart !== displayedBar) {
      displayedBar = barStart;
      const { song, from, to } = transport.timeline;
      buttons.forEach((button, index) => {
        const slot = barStart === null ? -1 : barStart + index;
        const stroke = slot >= from && slot < to ? strokeAt(song, slot) : "-";
        button.lastChild.textContent = strokes[stroke];
        button.setAttribute("aria-label", song.grid.labels[index] + ", " + strokeName(stroke));
      });
    }
    if (beat >= 0 && size > 12) {
      const button = buttons[beat];
      grid.scrollTop = Math.max(0, button.offsetTop - buttons[0].offsetTop - button.offsetHeight);
    } else if (beat >= 0) {
      grid.scrollTop = 0;
    }
    const label = !pulse ? "" : pulse.countIn ? "Count-in" :
      `Bar ${Math.floor(pulse.slot / size) + 1} of ${Math.ceil(transport.timeline.song.slots / size)}`;
    if (label !== previousBar) {
      position.textContent = label;
      previousBar = label;
    }
    const [first, second] = !pulse && options.idleChords ? options.idleChords() : ["—", "—"];
    const chord = pulse?.chord ?? first;
    const next = pulse ? pulse.nextChord ?? "—" : second;
    if (currentChord.textContent !== chord) currentChord.textContent = chord;
    if (nextChord.textContent !== next) nextChord.textContent = next;
    options.onPulse?.(pulse, transport.timeline?.song);
  }

  function playing(on) {
    for (const field of locked) field.disabled = on;
    division.disabled = meter.disabled = on || Boolean(options.fixedMeter);
    demo.disabled = practice.disabled = on;
    pause.disabled = stopButton.disabled = !on;
    pause.textContent = "Pause";
    updateGrid();
  }

  function stop() {
    transport.stop();
    displayedBar = undefined;
  }

  function setBpm(value) {
    bpm.value = clampBpm(value);
    transport.setBpm(bpm.valueAsNumber);
  }

  function mix() {
    return { click: click.checked, volume: volume.valueAsNumber / 100, guitar: demoPlayback || guitar.checked };
  }

  function updateMix() {
    transport.mix(mix());
  }

  function start(isDemo) {
    if (transport.timeline) return;
    try {
      const { song, from, to, loop } = options.read(settings(), false);
      if (!validBpm(bpm.valueAsNumber)) throw new Error("Choose a practice tempo between 40 and 150 BPM.");
      options.render?.(song);
      options.beforeStart?.();
      demoPlayback = isDemo;
      displayedBar = undefined;
      message.textContent = "Starting audio…";
      void transport.start(new RhythmTimeline(song, from, to, loop, countIn.checked), bpm.valueAsNumber,
        { synthesized: sound.value === "synthesized", mix: mix() });
    } catch (error) {
      message.textContent = error.message;
    }
  }

  demo.addEventListener("click", () => start(true));
  practice.addEventListener("click", () => start(false));
  stopButton.addEventListener("click", stop);
  pause.addEventListener("click", () => transport.togglePause());
  for (const input of [click, guitar, volume]) input.addEventListener("input", updateMix);
  for (const delta of [-5, 5]) {
    get(delta < 0 ? "slower" : "faster").addEventListener("click", () =>
      setBpm((bpm.valueAsNumber || 84) + delta));
  }
  bpm.addEventListener("change", () => {
    if (Number.isFinite(bpm.valueAsNumber)) setBpm(bpm.valueAsNumber);
    else bpm.value = transport.bpm ?? options.bpm;
  });
  get("tap").addEventListener("click", () => {
    const now = performance.now();
    if (now - taps.at(-1) > 1600) taps = [];
    taps.push(now);
    if (taps.length > 5) taps.shift();
    if (taps.length > 1 && now > taps[0]) setBpm(60000 * (taps.length - 1) / (now - taps[0]));
  });
  meter.addEventListener("change", () => {
    const selected = meterKey(meter.value);
    kind = undefined;
    setMeter(selected);
    const preset = options.onMeter?.(selected);
    if (preset) {
      pattern.value = formatPattern(preset[1]);
      setBpm(preset[2]);
    } else {
      // Keep the previous text and validate its length for the new meter.
      options.custom?.();
    }
    preview(true);
  });
  division.addEventListener("change", () => {
    kind = division.value;
    // Keep the text until the player explicitly edits it for the new grid.
    options.custom?.();
    preview(true);
  });
  pattern.addEventListener("change", () => { options.custom?.(); preview(true); });
  pattern.addEventListener("input", () => {
    if (options.strumming) {
      options.custom();
      preview(false);
    } else updateGrid();
  });
  preview(false);
  show(null);
  return {
    stop, preview, setBpm,
    config() { return { ...settings(), bpm: bpm.valueAsNumber }; },
    fillPattern(action) {
      if (transport.timeline) return;
      const selected = meterKey(meter.value);
      const grid = meterGrid(selected, kind);
      const original = resizePattern(pattern.value, selected, kind);
      pattern.value = formatPattern(grid.labels.map((_, slot) => action(slot, grid.subdivision, original)));
      options.custom?.();
      preview(true);
    },
    pastePattern(text) {
      if (transport.timeline) return;
      pattern.value = formatPattern(readPattern(text, meterKey(meter.value), kind));
      options.custom?.();
      preview(true);
    },
    seek(slot) {
      if (!transport.seek(slot)) message.textContent = "Choose a bar that starts inside the current playback range.";
    },
    refreshChords() { if (!transport.timeline) show(null); },
    setPattern(nextMeter, nextPattern, nextKind) {
      kind = nextKind;
      setMeter(nextMeter);
      pattern.value = formatPattern(nextPattern);
      preview(false);
    },
  };
}

export function createStrumming(container, beforeStart, chordPair, useInSong) {
  const get = id => container.querySelector("#strum-" + id);
  const preset = get("preset");
  const nameInput = get("name");
  const status = get("library-status");
  let library = [];
  let libraryError;
  let currentPreset;
  try { library = loadPatterns(); } catch (error) {
    libraryError = error;
    status.textContent = "Could not read the saved presets. Existing data was preserved.";
  }
  const muted = container.querySelector("#strum-muted");
  const repeat = container.querySelector("#strum-repeat");
  const [meter, pattern, bpm] = presets["Even downstrokes"];
  function showPresets(selectedMeter, selected) {
    const original = Object.entries(presets).map(([name, [meter, pattern, bpm]]) => ({ id: name, name, meter, pattern, bpm, kind: meterGrid(meter).kind }));
    const all = [...original, ...practicePatterns, ...library];
    const options = [...all.filter(item => item.meter === selectedMeter), { id: "Custom", name: "Custom" },
      ...all.filter(item => item.meter !== selectedMeter)];
    preset.replaceChildren(...options.map(item => new Option(item.name, item.id)));
    preset.value = selected;
    return all;
  }

  let entries = showPresets(meter, "Even downstrokes");
  const controls = createRhythmPanel(container.querySelector("#strum-rhythm"), {
    meter, pattern, bpm, beforeStart, strumming: true,
    demoLabel: "Hear Pattern", practiceLabel: "Start Practice",
    locked: [preset, muted, repeat],
    custom() { preset.value = "Custom"; },
    onMeter(meter) {
      const name = meter === 2 ? "2/4 Basic" : meter === 6 ? "6/8 Basic" : "Custom";
      entries = showPresets(meter, name);
      currentPreset = undefined;
      return presets[name];
    },
    idleChords() { return muted.checked ? ["Muted strings", "—"] : chordPair(); },
    read({ meter, kind, pattern }) {
      const names = muted.checked ? ["Muted strings"] : chordPair();
      const song = arrangement(pattern, names.map((chord, index) => ({ slot: index * pattern.length, chord })), meter, { kind });
      return { song, from: 0, to: song.slots, loop: repeat.checked };
    },
  });
  preset.addEventListener("change", () => {
    const selected = entries.find(item => item.id === preset.value);
    currentPreset = library.find(item => item.id === preset.value)?.id;
    if (!selected) return;
    nameInput.value = selected.name;
    entries = showPresets(selected.meter, selected.id);
    controls.setPattern(selected.meter, selected.pattern, selected.kind);
    controls.setBpm(selected.bpm);
  });

  async function act(work) {
    try { await work(); }
    catch (error) { status.textContent = error.message; }
  }

  const operation = {
    clear: () => "-",
    fill: (slot, beat) => slot % beat === 0 ? "D" : "-",
    alternate: slot => slot % 2 ? "U" : "D",
    "duplicate-beat": (slot, beat, pattern) => pattern[slot % beat],
  };
  for (const [id, fill] of Object.entries(operation)) get(id).onclick = () => controls.fillPattern(fill);
  get("copy").onclick = () => act(() => navigator.clipboard.writeText(formatPattern(controls.config().pattern)));
  get("paste").onclick = () => act(async () => controls.pastePattern(await navigator.clipboard.readText()));

  function save(replace) {
    if (libraryError) throw libraryError;
    if (replace && !currentPreset) throw new Error("Select a saved preset first.");
    const id = replace ? currentPreset : newId();
    const item = validatePattern({ ...controls.config(), id, name: nameInput.value.trim() });
    const next = replace ? library.map(value => value.id === id ? item : value) : [...library, item];
    savePatterns(next);
    library = next;
    currentPreset = id;
    entries = showPresets(item.meter, id);
    status.textContent = "Preset saved.";
  }

  get("save").onclick = () => act(() => save(false));
  get("update").onclick = () => act(() => save(true));
  get("delete").onclick = () => act(() => {
    if (!currentPreset) throw new Error("Select a saved preset first.");
    if (!confirm("Delete this preset? Copies already placed in songs will remain available.")) return;
    const value = library.find(item => item.id === currentPreset);
    const next = library.filter(item => item.id !== currentPreset);
    savePatterns(next);
    library = next;
    currentPreset = undefined;
    entries = showPresets(value.meter, "Custom");
    status.textContent = "Preset deleted.";
  });
  get("use-song").onclick = () => act(() => useInSong({ ...controls.config(), name: nameInput.value.trim() || "Practice" }));
  muted.addEventListener("change", controls.refreshChords);
  return controls;
}
