import { chordDiagram, showChord } from "./practice-chords.mjs";
import { arrangement, RhythmTimeline } from "./rhythm.mjs";
import { createTransport } from "./transport.mjs";
import { songDocument } from "./music-document.mjs";
import { formatPattern, gridOptions, meterKey, slotLabel, strokeAt } from "./rhythm.mjs";
import { createRhythmPanel } from "./rhythm-ui.mjs";
import { formatGuide, metadataHeaders, parseSongText, updateMetadataHeaders, updateTimingHeaders } from "./song-format.mjs";

export { parseSong } from "./song-format.mjs";

const morning = {
  id: "builtin-morning",
  source: `Title: Morning Walk
Timing: Original educational demo
Meter: 4/4
BPM: 84
Pattern Folk: D - D U - U D U

[G]Morning rolls across the hill
[C]Windows catch the light
[Em]I can hear the city waking
[D]After all the night
[G]Take the road beside the river
[C]Leave the rush behind
[Em]Let the open strings keep ringing
[D]One more bar in time
[G]Bring it home`,
};
const dreamId = "builtin-dream";
const chartFiles = [
  [dreamId, "dream-a-little-dream.txt"],
  ["builtin-let-it-be", "let-it-be.txt"],
  ["builtin-blowin-in-the-wind", "blowin-in-the-wind.txt"],
  ["builtin-stand-by-me", "stand-by-me.txt"],
];
const libraryKey = "guitar-chord-trainer-song-library-v2";
const legacyKey = "guitar-chord-trainer-song-v1";

export function loadLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(libraryKey));
    if (saved && Array.isArray(saved.songs)) {
      const ids = new Set();
      const songs = saved.songs.filter(entry => {
        if (typeof entry?.id !== "string" || entry.id.startsWith("builtin-") || ids.has(entry.id)) return false;
        try { parseSongText(entry.source, entry.fallback); } catch { return false; }
        ids.add(entry.id);
        return true;
      });
      const unavailable = saved.songs.filter(entry => !songs.includes(entry));
      return { songs, selected: saved.selected, ...(unavailable.length ? { unavailable } : {}) };
    }
    const legacy = JSON.parse(localStorage.getItem(legacyKey));
    if (legacy) {
      const { source, ...fallback } = legacy;
      fallback.title = "Previously saved song";
      parseSongText(source, fallback);
      return { songs: [{ id: "saved-legacy", source, fallback }], selected: "saved-legacy" };
    }
  } catch {
    // If storage is unavailable, the built-in songs remain playable.
  }
  return { songs: [], selected: morning.id };
}

export function saveLibrary(library) {
  const { unavailable, ...data } = library;
  localStorage.setItem(libraryKey, JSON.stringify(unavailable?.length
    ? { ...data, songs: [...data.songs, ...unavailable] } : data));
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function beatCount(slots, subdivision) {
  return Number((slots / subdivision).toFixed(3));
}

function scheduledPattern(song, row, start, end) {
  return formatPattern(Array.from({ length: end - start }, (_, index) => strokeAt(song, start + index, row)).join(""));
}

function renderChart(song, target, preview = false, actions = {}) {
  const metadata = song.meta;
  const heading = node("div", "", "song-summary");
  heading.append(node("h3", metadata.title));
  if (metadata.artist) heading.append(node("p", metadata.artist));
  const details = [
    `${song.grid.name} ${song.kind} · ${song.bpm} BPM`,
    ...[["key", "Key"], ["tuning", "Tuning"], ["capo", "Capo"]].flatMap(([key, label]) =>
      metadata[key] ? [`${label} ${metadata[key]}`] : []),
  ];
  heading.append(node("p", details.join(" · "), "message"));
  if (metadata.timing) heading.append(node("p", metadata.timing, "message"));
  if (metadata["chart url"]) {
    const link = node("a", "Open reference chart");
    link.href = metadata["chart url"];
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    heading.append(link);
  }
  if (preview) {
    const patterns = node("ul", "", "song-pattern-preview");
    for (const { name, value } of song.patterns) {
      patterns.append(node("li", `${name}${name === song.defaultPattern ? " (default)" : ""} · ${value}`));
    }
    heading.append(patterns);
    const timing = node("details");
    timing.append(node("summary", "Chord timing and patterns"));
    const events = node("ol");
    for (const [row, event] of song.changes.entries()) {
      const position = slotLabel(event.slot, song.barSlots, song.grid.subdivision);
      const duration = beatCount(event.duration, song.grid.subdivision);
      const end = Math.min(event.slot + event.duration, event.slot + song.barSlots);
      const pattern = scheduledPattern(song, row, event.slot, end);
      events.append(node("li", event.chord + " · " + position + " · " + duration + " beats · " +
        (event.localPattern ? "Local " + event.localPattern + " · " : "") + pattern +
        (end < event.slot + event.duration ? " …" : "")));
    }
    timing.append(events);
    heading.append(timing);
    heading.append(node("p", "Default chord: " + beatCount(song.defaultSlots, song.grid.subdivision) +
      " beats · " + song.patternMode, "message"));
  }

  const chords = [];
  const phrases = [];
  const items = song.sections.map(section => {
    const block = node("section", "", "song-section");
    if (section.title) block.append(node("h4", section.title));
    for (const pieces of section.phrases) {
      const phrase = node("div", "", "song-phrase");
      if (pieces.every(piece => !piece.text.trim())) phrase.classList.add("song-phrase-chords");
      for (const { text, change } of pieces) {
        if (change === undefined) {
          phrase.append(node("span", text, "song-unmarked"));
          continue;
        }
        const fragment = node("span", "", "song-fragment");
        const chord = node("strong", song.changes[change].symbol ?? song.changes[change].chord);
        const lyric = node("span", text || " ");
        if (!preview) {
          chord.tabIndex = 0;
          chord.setAttribute("role","button");
          const event = song.changes[change];
          const open = () => showChord(chord, event.chord, {label:event.symbol ?? event.chord, seek:()=>actions.seek?.(event.slot),pin:actions.pin});
          chord.onclick = open;
          chord.onkeydown = e => { if (e.key==="Enter"||e.key===" ") {e.preventDefault();open();} };
          lyric.onclick = () => actions.seek?.(event.slot);
          lyric.tabIndex = 0;
          lyric.setAttribute("role","button");
          lyric.onkeydown = e => {if(e.key==="Enter"||e.key===" "){e.preventDefault();actions.seek?.(event.slot);}};
        }
        fragment.append(chord, lyric);
        phrase.append(fragment);
        chords[change] = chord;
        phrases[change] = phrase;
      }
      block.append(phrase);
    }
    return block;
  });
  target.replaceChildren(heading, ...items);
  return { chords, phrases };
}

export function createSongPractice(container, beforeStart, openTab, personal = [], changeInstalled = () => { throw new Error('Installed song management unavailable.'); }) {
  const get = id => container.querySelector(`#song-${id}`);
  const picker = get("picker");
  const editor = get("editor");
  const editButton = get("edit");
  const player = get("player");
  const source = get("source");
  const sheet = get("sheet");
  const patternPicker = get("pattern");
  const range = get("section");
  const firstBar = get("first");
  const seekBar = get("seek");
  const eventText = get("event");
  const metadata = get("metadata");
  const metadataInputs = metadataHeaders.map(name => {
    const label = node("label", name);
    const input = node("input");
    input.type = name === "Chart URL" ? "url" : "text";
    label.append(input);
    metadata.append(label);
    return input;
  });
  const syncMetadata = () => {
    try {
      const current = parseSongText(source.value, editing?.entry?.fallback);
      metadataInputs.forEach((input, index) => {
        input.value = current.meta[metadataHeaders[index].toLowerCase()] ?? "";
      });
    } catch { /* Leave the currently typed values available while chart text is invalid. */ }
  };
  metadataInputs.forEach(input => input.addEventListener("change", () => {
    source.value = updateMetadataHeaders(source.value, metadataInputs.map(field => field.value));
    closeTiming();
  }));
  source.addEventListener("change", syncMetadata);
  const timing = get("timing-fields");
  const timingButton = get("timing");
  const timingInputs = ["meter", "bpm", "division", "beats", "pattern", "mode"].map(name => get("timing-" + name));
  const [timingMeter, timingBpm, timingDivision, timingBeats, timingPattern, timingMode] = timingInputs;
  let timingDraft;
  const lastBar = get("last");
  const personalEntry = doc => ({ id: doc.id, source: doc.meta.chartSource, doc });
  const builtins = [morning, ...personal.map(personalEntry)];
  let library = loadLibrary();
  let song = parseSongText(morning.source);
  let selected = morning.id;
  let editing;
  let countSelections = 0;
  let rows = { chords: [], phrases: [] };
  let activeRow = -1;
  let pendingSlot = null;
  let patternButton;
  const patternTransport=createTransport({
    onState(state) { if(patternButton) patternButton.textContent=state==="stopped"?"Listen to pattern":"Stop pattern"; },
    onError(message) { get("status").textContent=message; }
  });
  const pinned = new Map();
  const pins = node("div","","practice-chord-pins");
  function pin(name,frets,label) {
    if(pinned.has(name)) return;
    const diagram=chordDiagram(name,frets); if(!diagram)return;
    const item=node("div","","practice-chord-pin");
    const remove=node("button",label+" ×");remove.type="button";remove.onclick=()=>{pinned.delete(name);item.remove();};
    item.append(remove,diagram);pinned.set(name,item);pins.append(item);
  }
  function seekSlot(slot) {
    if(!get("seek-go").disabled) { controls.seek(slot); return; }
    pendingSlot=slot;
    seekBar.value=Math.floor(slot/song.barSlots)+1;
    rows.chords[activeRow]?.classList.remove("active");
    activeRow=song.changes.findLastIndex(c=>c.slot<=slot);
    rows.chords[activeRow]?.classList.add("active");
  }
  get("format").textContent = formatGuide;

  const rhythm = get("rhythm");
  const settings = get("settings");
  const performance = get("performance");
  const tools = get("performance-tools");
  const toolbar = () => rhythm.querySelector(".rhythm-toolbar");
  let playbackOrigin;

  function openPerformance(isDemo) {
    const actions = toolbar().querySelector(".rhythm-actions");
    const cues = rhythm.querySelector(".rhythm-chords");
    const status = rhythm.querySelector('[data-rhythm="status"]');
    playbackOrigin = actions.querySelector(isDemo ? '[data-rhythm="demo"]' : '[data-rhythm="practice"]');
    get("performance-title").textContent = song.meta.title;
    tools.open = false;
    get("performance-controls").append(actions);
    get("performance-cues").append(cues, status);
    tools.append(toolbar().querySelector(".rhythm-tempo"), settings.querySelector("[data-rhythm=slots]"), settings.querySelector(".song-beats"));
    get("performance-chart").append(sheet);
    sheet.scrollTop = 0;
    if (performance.showModal) performance.showModal();
    else performance.setAttribute("open", "");
    actions.querySelector('[data-rhythm="stop"]').focus({ preventScroll: true });
  }

  function closePerformance() {
    if (!playbackOrigin) return;
    toolbar().append(tools.querySelector(".rhythm-tempo"), get("performance-controls").firstElementChild);
    rhythm.append(...get("performance-cues").children);
    settings.insertBefore(tools.querySelector("[data-rhythm=slots]"), settings.querySelector(".rhythm-settings"));
    settings.insertBefore(tools.querySelector(".song-beats"), settings.querySelector(".rhythm-settings"));
    settings.after(sheet);
    if (performance.close) performance.close();
    else performance.removeAttribute("open");
    playbackOrigin.focus({ preventScroll: true });
    playbackOrigin = undefined;
  }

  const controls = createRhythmPanel(rhythm, {
    meter: song.meter, kind: song.kind, pattern: song.pattern, bpm: song.bpm, fixedMeter: true,
    demoLabel: "Listen", practiceLabel: "Play Along",
    beforeStart() {
      ++countSelections;
      beforeStart();
    },
    onStart: openPerformance, onStop: closePerformance,
    locked: [range, get("repeat"), firstBar, lastBar, patternPicker],
    custom() {
      if (!patternPicker.querySelector('[value=""]')) patternPicker.add(new Option("Custom", ""));
      patternPicker.value = "";
    },
    onReady(ready) { get("seek-go").disabled = !ready; },
    read({ pattern }, preview) {
      const arranged = { ...song, pattern };
      const repeat = get("repeat").checked;
      if (preview || range.value === "all") {
        const from = preview || repeat ? 0 : (pendingSlot ?? 0);
        if(!preview) pendingSlot=null;
        return { song: arranged, from, to: arranged.slots, loop: !preview && repeat };
      }
      if (range.value !== "bars") {
        const section = song.sections[Number(range.value)];
        return { song: arranged, from: section.start, to: section.end, loop: repeat };
      }
      const size = song.barSlots;
      const bars = Math.ceil(song.slots / size);
      const first = firstBar.valueAsNumber;
      const last = lastBar.valueAsNumber;
      if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > bars) {
        throw new Error(`Choose a range from bar 1 through ${bars}.`);
      }
      return { song: arranged, from: (first - 1) * size, to: Math.min(last * size, song.slots), loop: repeat };
    },
    onPulse(pulse, played) {
      const row = pulse && !pulse.countIn ? pulse.row : -1;
      eventText.hidden = row < 0;
      if (row >= 0) {
        const { barSlots, grid: { subdivision } } = played;
        const event = played.changes[row];
        const from = Math.max(event.slot, pulse.slot - pulse.beat);
        const to = Math.min(event.slot + event.duration, pulse.slot - pulse.beat + barSlots);
        const timing = slotLabel(pulse.slot, barSlots, subdivision);
        const text = event.chord + " · Bar/beat " + timing + " · " + beatCount(pulse.duration, subdivision) +
          " beats, " + beatCount(pulse.remaining, subdivision) + " remaining · " +
          (from > event.slot ? "… " : "") + scheduledPattern(played, row, from, to) +
          (to < event.slot + event.duration ? " …" : "");
        if (eventText.textContent !== text) eventText.textContent = text;
      }
      if (row === activeRow) return;
      rows.chords[activeRow]?.classList.remove("active");
      rows.chords[activeRow]?.removeAttribute("aria-current");
      const previousPhrase = rows.phrases[activeRow];
      activeRow = row;
      const phrase = rows.phrases[row];
      if (phrase !== previousPhrase) {
        previousPhrase?.classList.remove("active");
        phrase?.classList.add("active");
      }
      if (phrase) {
        rows.chords[row].classList.add("active");
        rows.chords[row].setAttribute("aria-current", "true");
        if (phrase === previousPhrase) return;
        const lineTop = phrase.getBoundingClientRect().top - sheet.getBoundingClientRect().top - sheet.clientTop;
        const height = sheet.clientHeight;
        if (lineTop < 0 || lineTop > height * 0.25) {
          sheet.scrollTop += lineTop - Math.min(height * 0.12, phrase.offsetHeight);
        }
      }
    },
  });

  settings.append(...rhythm.querySelectorAll("[data-rhythm=slots], .song-beats, .rhythm-settings, .rhythm-mix"));
  performance.addEventListener("cancel", event => {
    event.preventDefault();
    controls.stop();
  });

  function displaySelected(id, saveSelection = false) {
    const available = [...builtins, ...library.songs];
    const entry = available.find(item => item.id === id) ?? available[0];
    controls.stop();
    selected = entry.id;
    song = parseSongText(entry.source, entry.fallback);
    pendingSlot = null;
    pinned.clear(); pins.replaceChildren();
    rows = renderChart(song, sheet, false, {seek:seekSlot,pin});
    const overview=node("details","","practice-chord-overview");
    overview.open=true;
    overview.append(node("summary","Chords used in this song"));
    const gallery=node("div","","practice-chord-gallery");
    const unique=new Set();
    for(const event of song.changes) {
      if(unique.has(event.chord))continue;
      unique.add(event.chord);
      const diagram=chordDiagram(event.chord);
      if(!diagram)continue;
      const button=node("button","","practice-chord-thumb");
      button.type="button";
      button.append(node("strong",event.symbol??event.chord),diagram);
      button.onclick=()=>showChord(button,event.chord,{label:event.symbol??event.chord,pin,seek:()=>seekSlot(event.slot)});
      gallery.append(button);
    }
    overview.append(gallery);
    patternTransport.stop();
    const rhythmPreview=node("details","","practice-pattern-overview");
    rhythmPreview.open=true;
    rhythmPreview.append(node("summary","Strumming patterns"));
    const patternSelect=node("select");
    patternSelect.setAttribute("aria-label","Pattern to preview");
    patternSelect.replaceChildren(...song.patterns.map(p=>new Option(p.name,p.name)));
    patternSelect.value=song.defaultPattern;
    const patternGrid=node("div","","practice-pattern-grid");
    function renderPattern() {
      const pattern=song.patterns.find(p=>p.name===patternSelect.value)?.value??song.pattern;
      patternGrid.replaceChildren(...Array.from({length:Math.max(song.barSlots,pattern.length)},(_,i)=>{
        const cell=node("span","","practice-pattern-cell");
        const stroke=pattern[i%pattern.length];
        cell.append(node("strong",({"D":"↓","U":"↑","Ð":"↓","Ú":"↑","X":"×","×":"×","-":"–"})[stroke]??stroke),node("small",song.grid.labels[i%song.barSlots]));
        return cell;
      }));
      return pattern;
    }
    patternSelect.onchange=()=>{patternTransport.stop();renderPattern();};
    patternButton=node("button","Listen to pattern");
    patternButton.type="button";
    patternButton.onclick=()=>{
      if(patternTransport.timeline){patternTransport.stop();return;}
      const pattern=renderPattern();
      const chord=song.changes[0].chord;
      const length=Math.ceil(Math.max(song.barSlots,pattern.length)/song.barSlots)*song.barSlots;
      const demo=arrangement(pattern,[{slot:0,chord}],song.meter,{kind:song.kind,endSlot:length});
      void patternTransport.start(new RhythmTimeline(demo,0,length,true,false),controls.config().bpm,{mix:{click:false,volume:.65,guitar:true}});
    };
    rhythmPreview.append(patternSelect,patternGrid,patternButton);
    renderPattern();
    sheet.prepend(overview,rhythmPreview,pins);
    sheet.scrollTop = 0;
    activeRow = -1;
    patternPicker.replaceChildren(...song.patterns.map(({ name }) => new Option(name, name)));
    patternPicker.value = song.defaultPattern;
    range.replaceChildren(new Option("Full song", "all"));
    const seen = new Map();
    song.sections.forEach((item, index) => {
      if (!item.title) return;
      const number = (seen.get(item.title) ?? 0) + 1;
      seen.set(item.title, number);
      range.add(new Option(number === 1 ? item.title : `${item.title} (${number})`, index));
    });
    range.add(new Option("Bar range", "bars"));
    get("bars").hidden = true;
    const bars = Math.ceil(song.slots / song.barSlots);
    firstBar.value = seekBar.value = 1;
    seekBar.max = bars;
    firstBar.max = lastBar.max = bars;
    lastBar.value = bars;
    get("repeat").checked = false;
    controls.setPattern(song.meter, song.pattern, song.kind);
    controls.setBpm(entry.doc?.meta.practiceBpm ?? song.bpm);
    picker.value = entry.id;
    updateSongAction();
    get("status").textContent = "";
    if (saveSelection) {
      const next = { ...library, selected: entry.id };
      try {
        saveLibrary(next);
        library = next;
      } catch {
        get("status").textContent = "The selection could not be saved on this device.";
      }
    }
  }

  function showPicker() {
    const groups = [["Built-in songs", builtins.filter(entry=>!entry.doc)], ["Installed personal songs", builtins.filter(entry=>entry.doc)], ["Saved songs", library.songs]];
    picker.replaceChildren(...groups.map(([label, entries]) => {
      const group = node("optgroup");
      group.label = label;
      const seen = new Map();
      for (const entry of entries) {
        const { meta } = parseSongText(entry.source, entry.fallback);
        const title = meta.title + (/chord-only practice arrangement/i.test(meta.timing ?? "") ? " (Chord exercise)" : entry.id === morning.id ? " (Demo)" : "");
        const label = meta.artist ? `${title} · ${meta.artist}` : title;
        const count = (seen.get(label) ?? 0) + 1;
        seen.set(label, count);
        group.append(new Option(count > 1 ? `${label} (${count})` : label, entry.id));
      }
      return group;
    }));
    picker.value = selected;
  }

  function selectedSavedSong() {
    return library.songs.find(entry => entry.id === picker.value);
  }

  function updateSongAction() {
    editButton.textContent = selectedSavedSong() ? "Edit song" : "Customize copy";
    get("tab").disabled = editButton.disabled = Boolean(editing) || !picker.value;
    get("manage").disabled=Boolean(editing);
    get("delete-song").disabled=Boolean(editing)||!(selectedSavedSong()||builtins.find(entry=>entry.id===picker.value&&entry.doc));
  }

  function openEditor(entry, copy = false) {
    ++countSelections;
    controls.stop();
    closeTiming();
    editing = { entry: copy ? undefined : entry, original: entry?.source ?? "" };
    source.value = editing.original;
    for (const input of metadataInputs) input.value = "";
    syncMetadata();
    player.hidden = true;
    editor.hidden = false;
    picker.disabled = get("add").disabled = get("import-files").disabled = true;
    updateSongAction();
    get("editor-heading").textContent = copy ? "Customize copy" : entry ? "Edit song" : "Add song";
    get("editor-error").textContent = "";
    get("preview-sheet").replaceChildren();
    get("preview-sheet").hidden = true;
    source.focus();
  }

  function closeEditor(focus = true) {
    closeTiming();
    editing = undefined;
    editor.hidden = true;
    player.hidden = false;
    picker.disabled = get("add").disabled = get("import-files").disabled = false;
    updateSongAction();
    if (focus) picker.focus();
  }

  function readEditor() {
    const status = get("editor-error");
    try {
      const draft = parseSongText(source.value, editing.entry?.fallback);
      status.textContent = "";
      return draft;
    } catch (error) {
      status.textContent = error.message;
      get("preview-sheet").hidden = true;
      return null;
    }
  }

  function closeTiming() {
    timingDraft = undefined;
    timing.hidden = true;
    timingButton.setAttribute("aria-expanded", "false");
  }

  function chooseSubdivisions(preferred) {
    const meter = meterKey(timingMeter.value.trim());
    if (meter === null) return;
    timingDivision.replaceChildren(...gridOptions(meter).map(option => new Option(option.kind)));
    if ([...timingDivision.options].some(option => option.value === preferred)) timingDivision.value = preferred;
  }

  timingButton.addEventListener("click", () => {
    if (!timing.hidden) {
      closeTiming();
      return;
    }
    timingDraft = readEditor();
    if (!timingDraft) return;
    timingMeter.value = timingDraft.grid.name;
    timingBpm.value = timingDraft.bpm;
    chooseSubdivisions(timingDraft.kind);
    timingBeats.value = timingDraft.meta["default chord beats"] ?? "";
    timingPattern.replaceChildren(...timingDraft.patterns.map(({ name }) => new Option(name)));
    timingPattern.value = timingDraft.defaultPattern;
    timingMode.value = timingDraft.patternMode;
    timing.hidden = false;
    timingButton.setAttribute("aria-expanded", "true");
    timingMeter.focus();
  });
  timingMeter.addEventListener("change", () => chooseSubdivisions(timingDivision.value));
  source.addEventListener("input", closeTiming);
  get("timing-apply").addEventListener("click", () => {
    if (!timingDraft) return;
    const values = timingInputs.map(input => input.value);
    if (!values[0].trim() || !values[1].trim()) {
      get("editor-error").textContent = "Enter a meter and saved BPM.";
      return;
    }
    const next = updateTimingHeaders(source.value, timingDraft, values);
    try {
      parseSongText(next, editing.entry?.fallback);
    } catch (error) {
      get("editor-error").textContent = error.message;
      return;
    }
    source.value = next;
    get("preview-sheet").hidden = true;
    get("editor-error").textContent = "";
    closeTiming();
    source.focus();
  });

  get("tab").addEventListener("click", () => {
    try { openTab(builtins.find(entry => entry.id === selected)?.doc ?? songDocument(song, selected)); }
    catch (error) { get("status").textContent = error.message; }
  });
  get("add").addEventListener("click", () => openEditor());
  const manager=get("manage-dialog"), manageList=get("manage-list"), manageStatus=get("manage-status");
  const checked=new Set();
  function personalEntries(){return [...library.songs,...builtins.filter(e=>e.doc)];}
  function titleOf(entry){return parseSongText(entry.source,entry.fallback).meta.title;}
  function renamedSource(entry,title){
    const meta=parseSongText(entry.source,entry.fallback).meta;
    return updateMetadataHeaders(entry.source,metadataHeaders.map(name=>name==="Title"?title:meta[name.toLowerCase()]??""));
  }
  function applyManagement(ids, action, title){
    if(editing)throw new Error("Finish the current edit first.");
    const entries=personalEntries().filter(e=>ids.includes(e.id));
    if(!entries.length)return;
    const saved=entries.filter(e=>!e.doc);
    const installed=entries.filter(e=>e.doc);
    const next={...library,songs:[...library.songs]};
    let target=selected;
    const updates=[];
    if(action==="delete"){
      next.songs=next.songs.filter(e=>!ids.includes(e.id));
      for(const entry of installed)updates.push({id:entry.id,doc:null});
      if(ids.includes(selected))target=next.songs[0]?.id??morning.id;
    }else{
      const entry=entries[0];
      const chart=renamedSource(entry,title);
      parseSongText(chart,entry.fallback);
      if(action==="rename"&&entry.doc){
        updates.push({id:entry.id,doc:{...entry.doc,meta:{...entry.doc.meta,title,chartSource:chart}}});
      }else if(action==="copy"&&entry.doc){
        const id="builtin-personal-"+(globalThis.crypto?.randomUUID?.()??Date.now()+"-"+Math.random());
        updates.push({id,doc:{...entry.doc,id,meta:{...entry.doc.meta,title,chartSource:chart}}});target=id;
      }else if(action==="rename"){
        next.songs=next.songs.map(e=>e.id===entry.id?{...e,source:chart}:e);
      }else{
        const id="saved-"+(globalThis.crypto?.randomUUID?.()??Date.now()+"-"+Math.random());
        next.songs.push({id,source:chart,fallback:entry.fallback});target=id;
      }
    }
    next.selected=target;
    controls.stop();patternTransport.stop();
    // Two libraries are stored separately. Roll back the chart library if the TAB write fails.
    const previous=library;
    saveLibrary(next);
    try{if(updates.length)changeInstalled(updates);}
    catch(error){saveLibrary(previous);throw error;}
    library=next;
    for(const update of updates){
      const index=builtins.findIndex(e=>e.id===update.id);
      if(update.doc){if(index>=0)builtins[index]=personalEntry(update.doc);else builtins.push(personalEntry(update.doc));}
      else if(index>=0)builtins.splice(index,1);
    }
    ++countSelections;
    showPicker();displaySelected(target);
    checked.clear();
    renderManager();
    const message=action==="delete"?"Deleted "+entries.length+" personal song(s).":action==="copy"?"Song duplicated.":"Song renamed.";
    manageStatus.textContent=get("status").textContent=message;
  }
  function manageAction(ids,action){
    try{
      const entries=personalEntries().filter(e=>ids.includes(e.id));
      if(!entries.length)return;
      if(action==="delete"){
        const extra=entries.some(e=>e.doc)?" Associated installed TAB arrangements will also be deleted.":"";
        if(!confirm("Delete "+entries.map(titleOf).join(", ")+" from this device?"+extra))return;
        applyManagement(ids,action);
      }else{
        const title=prompt(action==="rename"?"New song title":"Title of the copy",titleOf(entries[0])+(action==="copy"?" (copy)":""));
        if(title===null||!title.trim())return;
        if(/[\r\n]/.test(title))throw new Error("Use a single-line title.");
        applyManagement(ids,action,title.trim());
      }
    }catch(error){manageStatus.textContent=get("status").textContent=error.message;}
  }
  function renderManager(){
    const entries=personalEntries();
    manageList.replaceChildren();
    for(const entry of entries){
      const row=node("div","","song-manage-row");
      const label=node("label");
      const box=node("input");box.type="checkbox";box.checked=checked.has(entry.id);
      box.onchange=()=>{if(box.checked)checked.add(entry.id);else checked.delete(entry.id);get("delete-selected").disabled=!checked.size;};
      label.append(box,node("span",titleOf(entry)+(entry.doc?" · TAB":"")));
      row.append(label);
      for(const [action,text] of [["rename","Rename"],["copy","Duplicate"],["delete","Delete"]]){
        const b=node("button",text);b.type="button";b.onclick=()=>manageAction([entry.id],action);row.append(b);
      }
      manageList.append(row);
    }
    if(!entries.length)manageList.append(node("p","No personal songs."));
    get("delete-selected").disabled=!checked.size;
  }
  get("manage").onclick=()=>{checked.clear();manageStatus.textContent="";renderManager();manager.showModal();};
  get("manage-close").onclick=()=>manager.close();
  get("delete-selected").onclick=()=>manageAction([...checked],"delete");
  get("delete-song").onclick=()=>manageAction([picker.value],"delete");

  const importFiles=get("import-files");
  const exportSongs=get("export-library");
  importFiles.addEventListener("change",async()=>{
    const files=[...importFiles.files];
    importFiles.value="";
    if(!files.length)return;
    if(editing){get("status").textContent="Finish or cancel the current edit first.";return;}
    importFiles.disabled=true;
    const errors=[];
    const incoming=[];
    try {
      for(const file of files){
        try {
          if(file.size>2000000)throw new Error("File exceeds 2 MB.");
          const content=await file.text();
          let entries;
          if(file.name.toLowerCase().endsWith(".json")){
            const data=JSON.parse(content);
            if(data.version!==1||data.format!=="gct-song-library"||!Array.isArray(data.songs))throw new Error("Choose a Guitar Trainer song library JSON, or a TXT chord sheet.");
            entries=data.songs;
          }else entries=[{source:content}];
          const validated=entries.map(entry=>{
            if(typeof entry?.source!=="string")throw new Error("Missing song text.");
            parseSongText(entry.source,entry.fallback);
            return {source:entry.source,fallback:entry.fallback};
          });
          incoming.push(...validated);
        }catch(error){errors.push(file.name+": "+error.message);}
      }
      const current=loadLibrary();
      const songs=[...current.songs];
      let added=0,duplicates=0,first;
      for(const entry of incoming){
        if(songs.some(item=>item.source===entry.source&&JSON.stringify(item.fallback??{})===JSON.stringify(entry.fallback??{}))){duplicates++;continue;}
        const id="saved-"+(globalThis.crypto?.randomUUID?.()??Date.now()+"-"+Math.random());
        songs.push({...entry,id});first??=id;added++;
      }
      if(added){
        const next={...current,songs,selected:first};
        saveLibrary(next);
        library=next;
        ++countSelections;
        showPicker();
        displaySelected(first);
      }
      get("status").textContent="Imported "+added+" song(s); skipped "+duplicates+" duplicate(s)."+(errors.length?" Errors: "+errors.join("; "):"");
    }catch(error){get("status").textContent="Import could not be saved: "+error.message;}
    finally{importFiles.disabled=false;}
  });
  exportSongs.addEventListener("click",()=>{
    try{
      const data=loadLibrary();
      const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,format:"gct-song-library",songs:data.songs},null,2)],{type:"application/json"}));
      Object.assign(document.createElement("a"),{href:url,download:"guitar-trainer-songs-"+new Date().toISOString().slice(0,10)+".json"}).click();
      setTimeout(()=>URL.revokeObjectURL(url),5000);
      get("status").textContent="Export prepared: "+data.songs.length+" personal song(s).";
    }catch(error){get("status").textContent=error.message;}
  });

  editButton.addEventListener("click", () => {
    const saved = selectedSavedSong();
    if (saved) openEditor(saved);
    else {
      const builtIn = builtins.find(entry => entry.id === picker.value);
      if (builtIn) openEditor(builtIn, true);
    }
  });
  get("cancel").addEventListener("click", () => closeEditor());
  get("preview").addEventListener("click", () => {
    const draft = readEditor();
    if (draft) {
      renderChart(draft, get("preview-sheet"), true);
      get("preview-sheet").hidden = false;
    }
  });
  get("save").addEventListener("click", () => {
    if (!readEditor()) return;
    const previous = editing.entry;
    const id = previous?.id ?? (`saved-${globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random()}`);
    const entry = { id, source: source.value, fallback: previous?.fallback };
    const songs = previous ? library.songs.map(item => item.id === id ? entry : item) : [...library.songs, entry];
    const next = { ...library, songs, selected: id };
    try {
      saveLibrary(next);
    } catch {
      get("editor-error").textContent = "Could not save the song. Your previous songs are still available.";
      return;
    }
    library = next;
    closeEditor(false);
    showPicker();
    displaySelected(id);
    get("status").textContent = "Song saved.";
    picker.focus();
  });
  picker.addEventListener("change", () => {
    ++countSelections;
    displaySelected(picker.value, true);
  });
  range.addEventListener("change", () => { get("bars").hidden = range.value !== "bars"; });
  patternPicker.addEventListener("change", () => {
    const pattern = song.patterns.find(({ name }) => name === patternPicker.value);
    if (pattern) controls.setPattern(song.meter, pattern.value, song.kind);
  });
  get("seek-go").addEventListener("click", () => controls.seek((seekBar.valueAsNumber - 1) * song.barSlots));
  seekBar.addEventListener("keydown", event => {
    if (event.key === "Enter") get("seek-go").click();
  });
  get("song-speed").addEventListener("click", () => controls.setBpm(song.bpm));

  const initial = library.selected;
  showPicker();
  displaySelected(initial);
  Promise.allSettled(chartFiles.map(async ([id, file]) => {
    const response = await fetch(new URL(`./assets/songs/${file}`, import.meta.url));
    if (!response.ok) throw new Error(`Could not load ${file}.`);
    const source = await response.text();
    parseSongText(source);
    return { id, source };
  })).then(results => {
    const failures = [];
    for (const result of results) {
      if (result.status === "fulfilled") builtins.push(result.value);
      else { console.warn(result.reason); failures.push(result.reason?.message ?? String(result.reason)); }
    }
    showPicker();
    if (countSelections === 0 && builtins.some(entry => entry.id === initial)) displaySelected(initial);
    if (failures.length) get("status").textContent = "Some built-in songs could not load: " + failures.join("; ");
    const text = builtins.find(entry => entry.id === dreamId)?.source;
    const example = get("example");
    if (!text) {
      example.title = "The built-in example could not be loaded.";
      return;
    }
    example.disabled = false;
    example.addEventListener("click", () => {
      if (source.value.trim() && source.value !== editing.original && source.value !== text &&
          !window.confirm("Replace the unsaved text with the example?")) return;
      source.value = text;
      syncMetadata();
      closeTiming();
      get("preview-sheet").hidden = true;
      get("editor-error").textContent = "";
      source.focus();
    });
  });

  return {
    ...controls,
    addPersonal(doc, show) {
      const index = builtins.findIndex(entry => entry.id === doc.id);
      if (index >= 0) builtins[index] = personalEntry(doc);
      else builtins.push(personalEntry(doc));
      showPicker();
      if (show) displaySelected(doc.id, true);
      else if (countSelections === 0 && library.selected === doc.id && selected !== doc.id) displaySelected(doc.id);
    },
    stop() { controls.stop(); closePerformance(); },
    usePattern(pattern) {
      if (!editing) {
        const saved = selectedSavedSong();
        openEditor(saved ?? builtins.find(item => item.id === selected), !saved);
      }
      const draft = readEditor();
      if (!draft) return;
      if (draft.meter !== pattern.meter || draft.kind !== pattern.kind) {
        get("editor-error").textContent = "Set the song meter and subdivision to match the practice pattern first.";
        return;
      }
      const base = pattern.name.replace(/[:\r\n]/g, " ").trim() || "Practice";
      let name = base.toLowerCase() === "mode" ? "Practice Mode" : base;
      while (draft.patterns.some(item => item.name === name)) name += " copy";
      const annotated = updateTimingHeaders(source.value, draft, [
        draft.grid.name, String(draft.bpm), draft.kind, draft.meta["default chord beats"] ?? "",
        draft.defaultPattern, draft.patternMode,
      ]);
      source.value = "Pattern " + name + ": " + formatPattern(pattern.pattern) + "\n" +
        annotated.replace(/^Default Pattern:.*$/mi, "Default Pattern: " + name);
      get("preview").click();
    },
  };
}
