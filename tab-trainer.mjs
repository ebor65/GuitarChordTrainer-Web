import { showChord } from "./practice-chords.mjs";
import { exerciseDocuments } from "./exercises.mjs";
import { DocumentTimeline, appendTracks, instruments, pitchName, validateDocument } from "./music-document.mjs";
import { barAt, readQuarterTicks, ticksPerQuarter } from "./music-time.mjs";
import { exportTab, importDocument, newId, tabExample } from "./tab-format.mjs";
import { loadDocuments, saveDocuments } from "./tab-library.mjs";
import { keepScreenAwake, setupPerformance } from "./performance.mjs";
import { createTransport } from "./transport.mjs";

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const example = importDocument(tabExample, "builtin-porch-duet");
const quarterText = ticks => Number((ticks / ticksPerQuarter).toFixed(3));


function durationMark(duration, rest) {
  const mark=element("span","","tab-duration");
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 24 30");
  svg.setAttribute("aria-hidden","true");
  function shape(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;}
  const triplet=[16,32,64,128].includes(duration);
  const base=triplet?duration*1.5:duration;
  const dotted=[36,72,144,288].includes(base);
  const length=dotted?base/1.5:base;
  if(rest){
    if(length>=192)shape("rect",{x:5,y:length===384?10:15,width:12,height:4,fill:"currentColor"});
    else if(length===96)shape("path",{d:"M9 3 L15 10 L9 16 L14 22 L9 25",fill:"none",stroke:"currentColor","stroke-width":2});
    else {shape("circle",{cx:7,cy:7,r:2.5,fill:"currentColor"});shape("path",{d:"M7 7 Q13 12 16 6 L9 26",fill:"none",stroke:"currentColor","stroke-width":1.8});if(length<=24)shape("path",{d:"M6 14 Q11 18 13 13",fill:"none",stroke:"currentColor","stroke-width":1.8});}
  }else{
    shape("ellipse",{cx:8,cy:21,rx:5,ry:3.5,transform:"rotate(-20 8 21)",fill:length>=192?"none":"currentColor",stroke:"currentColor","stroke-width":1.5});
    if(length<384)shape("path",{d:"M12 20 V3",stroke:"currentColor","stroke-width":1.5,fill:"none"});
    if(length<=48)shape("path",{d:"M12 3 Q22 7 17 14",stroke:"currentColor","stroke-width":1.6,fill:"none"});
    if(length<=24)shape("path",{d:"M12 8 Q22 12 17 19",stroke:"currentColor","stroke-width":1.6,fill:"none"});
  }
  if(dotted)shape("circle",{cx:18,cy:21,r:1.6,fill:"currentColor"});
  if(triplet){const t=shape("text",{x:20,y:9,"font-size":9,"text-anchor":"middle",fill:"currentColor"});t.textContent="3";}
  if(![16,24,32,36,48,64,72,96,128,144,192,288,384].includes(duration)){mark.textContent=quarterText(duration)+"q";return mark;}
  mark.append(svg);return mark;
}
const categories = ["Scales","Triads","Arpeggio","Riffs","Techniques","Bass","Duets"];
function categoryOf(entry, personal=false) {
  if (personal) return "Personal";
  if (entry.tracks.some(t=>t.instrument==="guitar") && entry.tracks.some(t=>t.instrument==="bass")) return "Duets";
  if (entry.tracks.every(t=>t.instrument==="bass")) return "Bass";
  return ["Techniques","Scales","Triads","Arpeggio","Riffs"].find(tag=>entry.meta.tags?.includes(tag)) ?? "Other";
}
function matchesLibrary(entry, personal, filters) {
  const {category,instrument,difficulty,query}=filters;
  const instruments=new Set(entry.tracks.map(t=>t.instrument));
  const kind=instruments.size>1?"duet":instruments.values().next().value;
  return (!category || categoryOf(entry,personal)===category) &&
    (!instrument || kind===instrument) &&
    (!difficulty || (entry.meta.difficulty??(personal?"Unrated":"Starter"))===difficulty) &&
    query.toLowerCase().trim().split(/\s+/).every(word=>[entry.meta.title,entry.meta.artist,entry.meta.key,entry.meta.notes,categoryOf(entry,personal),...(entry.meta.tags??[]),...instruments].some(value=>String(value??"").toLowerCase().includes(word)));
}

export function createTabTrainer(panel) {
  const get = name => panel.querySelector("#tab-" + name);
  const player = get("player");
  const source = get("source");
  const sheet = get("sheet");
  const status = get("status");
  const picker = get("library");
  const builtins = [example, ...exerciseDocuments];
  // Create filters beside the existing search field; no HTML migration needed.
  const search = get("search");
  const controls = element("div");
  controls.style.cssText = "display:flex;flex-wrap:wrap;gap:.5rem;align-items:end;width:100%;margin-block:.5rem";
  function filterControl(label, items) {
    const wrapper = element("label", label);
    wrapper.style.cssText = "flex:1 1 8rem;min-width:0";
    const select = element("select");
    select.style.width = "100%";
    select.replaceChildren(...items.map(([name,value])=>new Option(name,value)));
    wrapper.append(select);
    controls.append(wrapper);
    return select;
  }
  const category = filterControl("Category", [["All categories",""],...categories.map(c=>[c,c]),["Personal / imported","Personal"]]);
  const instrument = filterControl("Instrument", [["All instruments",""],["Guitar only","guitar"],["Bass only","bass"],["Guitar & bass","duet"]]);
  const difficulty = filterControl("Difficulty", [["All levels",""],["Starter","Starter"],["Intermediate","Intermediate"],["Unrated","Unrated"]]);
  const clearFilters = element("button","Clear filters");
  clearFilters.type = "button";
  controls.append(clearFilters);
  const matchCount = element("p");
  matchCount.setAttribute("aria-live","polite");
  search.closest("label").after(controls,matchCount);
  function resetFilters() { search.value=category.value=instrument.value=difficulty.value=""; }

  const bpm = get("bpm");
  const soundLabel = element("label", "Guitar sound");
  const soundMode = element("select");
  soundMode.replaceChildren(new Option("Natural Guitar", "natural"), new Option("Synth Guitar", "synth"));
  try { soundMode.value = localStorage.getItem("gct-tab-guitar-sound") === "synth" ? "synth" : "natural"; } catch {}
  soundLabel.append(soundMode);
  const bassLabel = element("label", "Bass sound");
  const bassMode = element("select");
  bassMode.replaceChildren(new Option("Deep Bass","deep"),new Option("Electric Bass (synth)","electric"),new Option("Tablet Bass","tablet"));
  bassMode.value = "tablet";
  try {
    const saved = localStorage.getItem("gct-tab-bass-sound");
    if (["deep","electric","tablet"].includes(saved)) bassMode.value=saved;
  } catch {}
  bassLabel.append(bassMode);
  bassMode.onchange=()=>{
    transport.stop();
    try { localStorage.setItem("gct-tab-bass-sound",bassMode.value); } catch {}
  };
  const ringLabel=element("label","Let Ring ");
  const ring=element("input");ring.type="checkbox";ring.checked=true;ringLabel.append(ring);
  const dampLabel=element("label","Damp at chord/section ");
  const damp=element("input");damp.type="checkbox";damp.checked=true;dampLabel.append(damp);
  const sustainLabel=element("label","Sustain ");
  const sustain=element("select");
  sustain.replaceChildren(new Option("Short","0.65"),new Option("Normal","1"),new Option("Long","1.5"));
  sustain.value="1";sustainLabel.append(sustain);
  const audioSettings=[["gct-tab-let-ring",ring],["gct-tab-damping",damp],["gct-tab-sustain",sustain]];
  for(const [key,input] of audioSettings){
    try{const saved=localStorage.getItem(key);if(saved!==null){if(input.type==="checkbox")input.checked=saved==="true";else if(["0.65","1","1.5"].includes(saved))input.value=saved;}}catch{}
    input.onchange=()=>{transport.stop();try{localStorage.setItem(key,input.type==="checkbox"?String(input.checked):input.value);}catch{}};
  }
  const ringOptions=()=>({letRing:ring.checked,damping:damp.checked});
  const audioOptions=()=>({sustain:Number(sustain.value)});
  bpm.closest("label").after(soundLabel,bassLabel,ringLabel,dampLabel,sustainLabel);
  soundMode.onchange = () => {
    transport.stop();
    try { localStorage.setItem("gct-tab-guitar-sound",soundMode.value); } catch {}
  };
  const finishPerformance = setupPerformance(player, get("performance"));
  let library = [];
  let libraryError;
  let doc = example;
  let timeline;
  let pulse;
  let cursor = 0;
  let mix = [];
  let playState = "stopped";
  let selectedStep = null;
  let shownBar;
  let seekStart = null;
  let loopAnchor = null;
  let stepPositions = [];
  let tickLabels = new Map();
  let displayedTick;
  let taps = [];
  const visible = new Set();

  function announce(text) { status.textContent = text; }

  try { library = loadDocuments(); }
  catch (error) { libraryError = error; }

  const transport = createTransport({
    onFrame(frame) {
      pulse = frame;
      if (frame && !frame.countIn) cursor = frame.tick;
      renderCursor();
    },
    onState(state) {
      const wasPreview = playState === "preview";
      playState = state;
      get("play").disabled = state !== "stopped";
      get("pause").disabled = state === "loading" || state === "preview" || state === "stopped";
      get("stop").disabled = state === "stopped";
      get("pause").textContent = state === "paused" ? "Resume" : "Pause";
      keepScreenAwake(panel, state === "playing" && get("awake").checked);
      if (state === "stopped" && !wasPreview) {
        selectedStep = null;
        cursor = Number(get("a").value) ? Number(get("a").value) - 1 : 0;
        cursor = timeline.bars[cursor]?.tick ?? 0;
        renderCursor();
      }
    },
    onError: announce,
  });

  function mixer() {
    return { click: get("click").checked, volume: Number(get("click-volume").value),
      guitar: false, master: Number(get("master").value), tracks: mix };
  }

  function showLibrary() {
    const filters={category:category.value,instrument:instrument.value,difficulty:difficulty.value,query:search.value};
    const entries=[...builtins.map(entry=>({entry,personal:false})),...library.map(entry=>({entry,personal:true}))];
    const found=entries.filter(({entry,personal})=>matchesLibrary(entry,personal,filters));
    const groups=new Map();
    for(const {entry,personal} of found){
      const name=categoryOf(entry,personal);
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(entry);
    }
    const nodes=[];
    if(!found.some(({entry})=>entry.id===doc.id)){
      const current=element("optgroup");current.label="Current document";
      current.append(new Option(doc.meta.title,doc.id));nodes.push(current);
    }
    for(const name of [...categories,"Personal","Other"]){
      if(!groups.has(name))continue;
      const group=element("optgroup");group.label=name;
      group.append(...groups.get(name).map(entry=>new Option(entry.meta.title,entry.id)));
      nodes.push(group);
    }
    picker.replaceChildren(...nodes);
    picker.value=doc.id;
    matchCount.textContent=found.length+" of "+entries.length+" documents"+(found.length?"":" — clear filters to see the library");
  }

  function renderMix() {
    get("mixer-tracks").replaceChildren(...doc.tracks.map((track, i) => {
      const row = element("fieldset", "", "tab-track-mix");
      row.append(element("legend", track.name || track.id));
      for (const [label, key] of [["Volume", "volume"], ["Mute", "mute"], ["Solo", "solo"], ["Show", "show"]]) {
        const wrapper = element("label", label);
        const input = element("input");
        input.type = key === "volume" ? "range" : "checkbox";
        if (key === "volume") Object.assign(input, { min: 0, max: 1, step: 0.05, value: mix[i].volume });
        else input.checked = key === "show" ? visible.has(track.id) : mix[i][key];
        input.addEventListener("input", () => {
          if (key === "show") {
            if (input.checked) visible.add(track.id);
            else visible.delete(track.id);
            shownBar = undefined;
            renderCursor();
          } else {
            mix[i][key] = key === "volume" ? input.valueAsNumber : input.checked;
            transport.mix(mixer());
          }
        });
        wrapper.append(input);
        row.append(wrapper);
      }
      return row;
    }));
  }

  function load(docToShow) {
    transport.stop();
    doc = docToShow;
    timeline = new DocumentTimeline(doc);
    tickLabels = new Map();
    for (const track of doc.tracks) {
      for (const event of track.events) {
        if (!tickLabels.has(event.tick)) tickLabels.set(event.tick, []);
        tickLabels.get(event.tick).push({ track, event });
      }
    }
    stepPositions = [...new Set([...timeline.attacks.keys(), ...tickLabels.keys()])].sort((a, b) => a - b);
    shownBar = displayedTick = undefined;
    visible.clear();
    mix = doc.tracks.map(track => {
      visible.add(track.id);
      return { id: track.id, mute: Boolean(track.mute), solo: Boolean(track.solo), volume: track.volume ?? 0.8 };
    });
    bpm.value = doc.meta.practiceBpm ?? doc.tempos[0].bpm;
    get("title").textContent = doc.meta.title;
    get("notes").textContent = doc.meta.notes ?? "";
    get("notes").hidden = !doc.meta.notes;
    get("summary").textContent = [doc.meta.artist, doc.meta.key ? "Key " + doc.meta.key : "", doc.meters[0].meter, ...[...new Set(doc.tracks.filter(t=>t.instrument==="guitar"&&t.capo).map(t=>"Capo "+t.capo))],
      doc.tempos[0].bpm + " quarter-note BPM"].filter(Boolean).join(" · ");
    get("step-track").replaceChildren(new Option("All tracks", ""), ...doc.tracks.map(track => new Option(track.name, track.id)));
    get("note-track").replaceChildren(...doc.tracks.map(track => new Option(track.name, track.id)));
    for (const id of ["a", "b", "seek"]) get(id).max = timeline.bars.length;
    get("a").value = get("seek").value = 1;
    get("b").value = timeline.bars.length;
    get("start-tick").value = get("end-tick").value = "";
    get("section").replaceChildren(new Option("Full document", ""),
      ...doc.sections.map((entry, index) => new Option(entry.name, index)),
      ...(doc.practiceMarkers ?? []).map((entry, index) => new Option(entry.name, "marker:" + index)));
    cursor = 0;
    seekStart = loopAnchor = null;
    pulse = selectedStep = null;
    renderMix();
    renderCursor();
    showLibrary();
  }

  function drawBar(bar, index) {
    const card = element("section", "", "tab-bar");
    const startSection = doc.sections.find(item => item.tick === bar.tick);
    card.dataset.bar = index;
    const heading = element("button", "Bar " + (index + 1) + (startSection ? " · " + startSection.name : ""), "tab-bar-heading");
    heading.type = "button";
    heading.dataset.tick = bar.tick;
    const marker = element("button", "A/B", "tab-loop-marker");
    marker.type = "button";
    marker.setAttribute("aria-label", "Set loop boundary at bar " + (index + 1));
    marker.onclick = () => {
      transport.stop();
      seekStart = null;
      get("section").value = "";
      get("start-tick").value = get("end-tick").value = "";
      if (loopAnchor === null) {
        loopAnchor = index;
        get("a").value = get("b").value = index + 1;
        announce("Loop A set. Choose A/B on the final bar.");
      } else {
        get("a").value = Math.min(loopAnchor, index) + 1;
        get("b").value = Math.max(loopAnchor, index) + 1;
        get("loop").checked = true;
        loopAnchor = null;
        announce("Loop range selected. Press Play.");
      }
      renderCursor();
    };
    const header = element("div", "", "tab-bar-header");
    header.append(heading, marker);
    card.append(header);
    const tracks = doc.tracks.filter(track => visible.has(track.id));
    const ticks = new Set([bar.tick]);
    for (let tick = bar.tick; tick < bar.end; tick += bar.pulse) ticks.add(tick);
    for (const track of tracks) for (const event of track.events) {
      if (event.tick >= bar.tick && event.tick < bar.end) ticks.add(event.tick);
    }
    const ordered = [...ticks].sort((a, b) => a - b);
    const system = element("div", "", "tab-system");
    system.style.minWidth = Math.max(0, ordered.length * 18 + 40) + "px";
    if (ordered.length > 10) card.classList.add("tab-dense");
    const columns = ordered.map((tick, i) => "minmax(0," + Math.max(24, (ordered[i + 1] ?? bar.end) - tick) + "fr)");
    system.style.gridTemplateColumns = "2.5rem " + columns.join(" ");
    system.append(element("span"));
    for (const tick of ordered) {
      const label = element("span", (tick - bar.tick) % bar.pulse === 0 ? String((tick - bar.tick) / bar.pulse + 1) : "·", "tab-beat");
      label.dataset.tick = tick;
      system.append(label);
    }
    for (const track of tracks) {
      const trackLabel = element("strong", track.name || track.id, "tab-track-name");
      system.append(trackLabel);
      if(track.events.some(e=>e.letRing&&e.tick>=bar.tick&&e.tick<bar.end)){const hint=element("span","Let ring","tab-ring-label");hint.style.gridColumn="1 / -1";system.append(hint);}
      const eventGroups = new Map(ordered.map(tick => [tick, []]));
      for (const event of track.events) eventGroups.get(event.tick)?.push(event);
      system.append(element("span"));
      for (const tick of ordered) {
        const annotation = eventGroups.get(tick).find(event => event.type === "rest" || event.type === "chord");
        const label = element("span", annotation?.type === "rest" ? "rest" : annotation?.chord, "tab-annotation");
        label.dataset.tick = tick;
        if (annotation?.type === "chord" && track.instrument === "guitar") {
          label.dataset.chord = "true";
          label.onclick = event => {
            event.stopPropagation();
            showChord(label,annotation.chord,{frets:annotation.frets,seek:()=>attempt(()=>seekToTick(tick))});
          };
        }
        system.append(label);
      }
      for (const [index, pitch] of track.tuning.entries()) {
        system.append(element("span", pitchName(pitch), "tab-string"));
        for (const tick of ordered) {
          const note = eventGroups.get(tick).find(event => event.type === "note" && event.string === index + 1);
          const sign = note?.tie ? "⌒" : note?.articulation ?
            ({ "hammer-on": "h", "pull-off": "p", slide: "/", bend: "b", vibrato: "~" })[note.articulation.kind] : "";
          const value = element("span", "", "tab-cell");
          if (note) value.append(element("b", String(note.muted ? "×" : note.fret) + sign, "tab-fret"));
          if (note?.accent) value.classList.add("tab-accent");
          value.dataset.tick = tick;
          if (note) value.title = "String " + note.string + ", fret " + note.fret + ", " + quarterText(note.duration) + " quarters";
          system.append(value);
        }
      }
      system.append(element("span","Rhythm","tab-string"));
      for (const tick of ordered) {
        const events=eventGroups.get(tick);
        const durations=[...new Set(events.filter(e=>e.type==="note"||e.type==="rest").map(e=>e.duration))];
        const rhythm=element("span","","tab-rhythm");
        rhythm.dataset.tick=tick;
        for(const duration of durations) {
          const rest=events.every(e=>e.type==="rest");
          const mark=durationMark(duration,rest);
          mark.title=quarterText(duration)+" quarter notes"+(rest?" rest":"");
          rhythm.append(mark);
        }
        system.append(rhythm);
      }
      if(track.events.some(e=>e.type==="chord"&&e.lyrics)) {
        const lyrics=element("div","","tab-lyrics");
        lyrics.style.gridColumn="1 / -1";
        for(const tick of ordered) for(const event of eventGroups.get(tick)) {
          if(event.type!=="chord"||!event.lyrics)continue;
          const part=element("button",event.lyrics,"tab-lyric");
          part.type="button";part.dataset.tick=tick;lyrics.append(part);
        }
        if(lyrics.children.length)system.append(lyrics);
      }
    }
    card.append(system);
    card.addEventListener("click", event => {
      const target = event.target.closest("[data-tick]");
      if (target) attempt(() => seekToTick(Number(target.dataset.tick)));
    });
    for (const cell of system.querySelectorAll("[data-tick]")) {
      if (!cell.textContent.trim()) continue;
      cell.tabIndex = 0;
      cell.setAttribute("role", "button");
      cell.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); cell.click(); }
      });
    }
    return card;
  }

  function describeGroup(tick) {
    const labels = new Map();
    for (const { track, event } of tickLabels.get(tick) ?? []) {
      if (!visible.has(track.id)) continue;
      if (!labels.has(track.name)) labels.set(track.name, []);
      labels.get(track.name).push(event.type === "note"
        ? event.string + ":" + event.fret + (event.tie ? " tie" : "") : event.chord ?? "rest");
    }
    return [...labels].map(([name, notes]) => name + " " + notes.join(" ")).join(" · ");
  }

  function renderCursor() {
    if (!timeline) return;
    const bar = barAt(timeline.bars, cursor);
    if (shownBar === undefined) {
      sheet.replaceChildren(...timeline.bars.map((next, index) => drawBar(next, index)));
      displayedTick = undefined;
    }
    const changedBar = bar !== shownBar;
    shownBar = bar;
    const index = timeline.bars.indexOf(bar);
    let loopRange;
    try { if (get("loop").checked) loopRange = range(); } catch {}
    for (const card of sheet.children) {
      const currentBar = timeline.bars[Number(card.dataset.bar)];
      card.classList.toggle("tab-active-bar", currentBar === bar);
      card.classList.toggle("tab-loop-bar", Boolean(loopRange && currentBar.tick < loopRange[1] && currentBar.end > loopRange[0]));
      card.classList.toggle("tab-loop-anchor", Number(card.dataset.bar) === loopAnchor);
    }
    if (changedBar && playState === "playing") {
      const active = sheet.children[index];
      const rect = active?.getBoundingClientRect();
      if (rect && (rect.top < 0 || rect.bottom > window.innerHeight * .85)) active.scrollIntoView({block:"center", behavior:"auto"});
    }
    const positions = stepPositions;
    const display = Math.max(bar.tick, positions.findLast(tick => tick <= cursor) ?? 0,
      bar.tick + Math.floor((cursor - bar.tick) / bar.pulse) * bar.pulse);
    const system = sheet.children[index]?.querySelector(".tab-system");
    if (system) {
      let line = sheet.querySelector(".tab-playhead");
      if (!line) { line = element("div", "", "tab-playhead"); line.setAttribute("aria-hidden", "true"); }
      if (line.parentNode !== system) system.append(line);
      const beats = [...system.querySelectorAll(".tab-beat")];
      const first = beats.findLast(node => Number(node.dataset.tick) <= cursor) ?? beats[0];
      const next = beats.find(node => Number(node.dataset.tick) > cursor);
      const bounds = system.getBoundingClientRect();
      if (first) {
        const rect = first.getBoundingClientRect();
        const x = rect.left + rect.width / 2 - bounds.left;
        const end = next ? next.getBoundingClientRect().left + next.getBoundingClientRect().width / 2 - bounds.left : bounds.width;
        const endTick = next ? Number(next.dataset.tick) : bar.end;
        const fraction = Math.max(0, Math.min(1, (cursor - Number(first.dataset.tick)) / Math.max(1, endTick - Number(first.dataset.tick))));
        line.style.left = (x + (end-x)*fraction) + "px";
      }
    }
    displayedTick = display;
    const text = pulse?.countIn ? "Count-in" : "Bar " + (timeline.bars.indexOf(bar) + 1) +
      " · Beat " + (Math.floor((cursor - bar.tick) / bar.pulse) + 1);
    if (get("position").textContent !== text) get("position").textContent = text;
    const active = describeGroup(display);
    const next = positions.find(tick => tick > cursor);
    const upcoming = next === undefined ? "" : describeGroup(next);
    if (get("current").textContent !== active) get("current").textContent = active;
    if (get("next").textContent !== upcoming) get("next").textContent = upcoming;
  }

  function range() {
    const selected = get("section").value;
    if (selected.startsWith("marker:")) {
      const marker = doc.practiceMarkers[Number(selected.slice(7))];
      return [marker.tick, marker.end];
    }
    if (selected !== "") {
      const index = Number(selected);
      return [doc.sections[index].tick, doc.sections[index + 1]?.tick ?? doc.end];
    }
    const first = get("a").valueAsNumber;
    const last = get("b").valueAsNumber;
    if (!timeline.bars[first - 1] || !timeline.bars[last - 1] || last < first) throw new Error("Choose a valid first and last bar.");
    const lower = get("start-tick").value.trim();
    const upper = get("end-tick").value.trim();
    const from = lower ? readQuarterTicks(lower) : timeline.bars[first - 1].tick;
    const to = upper ? readQuarterTicks(upper) : timeline.bars[last - 1].end;
    if (from >= to || to > doc.end) throw new Error("B must follow A within this document.");
    return [from, to];
  }

  function play() {
    if (playState !== "stopped") return;
    try {
      if (bpm.valueAsNumber < 10 || bpm.valueAsNumber > 600 || !Number.isFinite(bpm.valueAsNumber)) throw new Error("Enter a quarter-note BPM from 10 to 600.");
      const [rangeStart, to] = range();
      const from = !get("loop").checked && seekStart !== null && seekStart >= rangeStart && seekStart < to ? seekStart : rangeStart;
      seekStart = null;
      cursor = from;
      announce("");
      const repeats = get("repeat-count").valueAsNumber;
      if (get("loop").checked && (!Number.isInteger(repeats) || repeats < 0 || repeats > 999)) throw new Error("Enter a repeat count from 0 to 999.");
      const loop = get("loop").checked && (repeats || true);
      void transport.start(new DocumentTimeline(doc, from, to, loop, get("count").checked, ringOptions()), bpm.valueAsNumber, { mix: mixer(), synthesized: soundMode.value === "synth", bassSound: bassMode.value, ...audioOptions() });
    } catch (error) { announce(error.message); }
  }

  function step(direction, preview = false) {
    if (playState !== "stopped" && playState !== "preview") transport.stop();
    const [from, to] = range();
    const track = get("step-track").value;
    const positions = [...new Set(doc.tracks.filter(item => !track || item.id === track)
      .flatMap(item => item.events.map(event => event.tick)))].filter(tick => tick >= from && tick < to).sort((a, b) => a - b);
    if (!positions.length) { announce("No events in this range."); return; }
    const last = selectedStep ?? cursor;
    const selected = direction < 0 ? positions.findLast(tick => tick < last) ?? positions[0] :
      direction > 0 && selectedStep !== null ? positions.find(tick => tick > last) ?? positions.at(-1) :
      positions.find(tick => tick >= last) ?? positions.at(-1);
    transport.stop();
    selectedStep = cursor = selected;
    renderCursor();
    if (preview || get("step-audio").checked) {
      const line = new DocumentTimeline(doc, selected, Math.min(doc.end, selected + ticksPerQuarter),false,false,ringOptions());
      const basePulse = line.pulse.bind(line);
      line.pulse = (index, time) => {
        const frame = basePulse(index, time);
        if (frame && track) frame.notes = frame.notes.filter(note => note.track === track);
        return frame;
      };
      void transport.start(line, bpm.valueAsNumber || doc.tempos[0].bpm, { mix: { ...mixer(), click: false }, synthesized: soundMode.value === "synth", bassSound: bassMode.value, ...audioOptions(), preview: true });
    }
  }

  function save(draft) {
    if (draft.meta.sourceSongId === draft.id) throw new Error("This is an arrangement preview from Songs. Duplicate it to save an editable TAB project.");
    if (libraryError) throw libraryError;
    const index = library.findIndex(item => item.id === draft.id);
    if (index >= 0 && !confirm("Replace the saved document “" + library[index].meta.title + "”?")) return;
    const now = new Date().toISOString();
    const saved = { ...draft, id: draft.id.startsWith("builtin-") ? newId() : draft.id, modified: now, created: draft.created ?? now };
    const next = index === -1 ? [...library, saved] : library.map((item, i) => i === index ? saved : item);
    saveDocuments(next);
    library = next;
    load(saved);
    announce("Document saved.");
  }

  function readDraft() {
    const draft = importDocument(source.value, doc.id.startsWith("builtin-") ? newId() : doc.id, get("ascii-grid").value);
    if (source.value.trimStart().startsWith("{")) return draft;
    return { ...draft, id: doc.id.startsWith("builtin-") ? draft.id : doc.id };
  }

  function attempt(work) {
    try { work(); } catch (error) { announce(error.message); }
  }

  function editNote() {
    const track = doc.tracks.find(item => item.id === get("note-track").value);
    const tick = readQuarterTicks(get("note-start").value);
    const duration = readQuarterTicks(get("note-length").value);
    const string = get("note-string").valueAsNumber;
    const fret = get("note-fret").valueAsNumber;
    const kind = get("note-type").value;
    const type = kind === "rest" ? "rest" : "note";
    const event = type === "rest" ? { type, tick, duration } : { type, tick, duration, string, fret };
    if (get("note-ring").checked && type === "note") event.letRing = true;
    if (get("note-tie").checked && type === "note") event.tie = true;
    const events = track.events.filter(note => note.tick !== tick || note.type !== type ||
      (type === "note" && note.string !== string));
    if (kind !== "delete") events.push(event);
    const draft = validateDocument({ ...doc, tracks: doc.tracks.map(item => item === track ? { ...track, events } : item) });
    load(draft);
    source.value = JSON.stringify(draft, null, 2);
    announce("Updated the draft. Select Save to keep the change.");
  }

  function download(name, text, type) {
    const anchor = element("a");
    anchor.href = URL.createObjectURL(new Blob([text], { type }));
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
  }

  picker.addEventListener("change", () => {
    load([...builtins, ...library].find(item => item.id === picker.value) ?? doc);
    source.value = "";
    announce("");
  });
  get("search").oninput = showLibrary;
  for(const control of [category,instrument,difficulty]) control.onchange=showLibrary;
  clearFilters.onclick=()=>{resetFilters();showLibrary();};
  get("play").onclick = play;
  get("pause").onclick = () => transport.togglePause();
  get("stop").onclick = () => { transport.stop(); pulse = null; renderCursor(); };
  get("restart").onclick = () => { seekStart = null; transport.stop(); play(); };
  get("previous").onclick = () => attempt(() => step(-1));
  get("next-step").onclick = () => attempt(() => step(1));
  get("hear-step").onclick = () => attempt(() => step(0, true));
  function seekToTick(tick) {
    if (!Number.isInteger(tick) || tick < 0 || tick >= doc.end) throw new Error("Invalid score position.");
    if (transport.ready) {
      if (!transport.seek(tick)) throw new Error("Choose a position inside the playback range.");
    } else {
      if (playState !== "stopped") transport.stop();
      seekStart = tick;
    }
    cursor = tick;
    selectedStep = null;
    pulse = null;
    get("seek").value = timeline.bars.indexOf(barAt(timeline.bars,tick)) + 1;
    renderCursor();
  }
  get("go").onclick = () => attempt(() => {
    const bar = timeline.bars[get("seek").valueAsNumber - 1];
    if (!bar) throw new Error("Enter a valid bar number.");
    seekToTick(bar.tick);
    sheet.children[get("seek").valueAsNumber - 1]?.scrollIntoView({block:"center"});
  });
  for (const id of ["a","b","loop","start-tick","end-tick"]) get(id).addEventListener("change", () => { seekStart = null; loopAnchor = null; transport.stop(); renderCursor(); });
  get("section").onchange = () => { seekStart = null; loopAnchor = null; transport.stop(); renderCursor(); };
  get("tap").onclick = () => {
    const now = performance.now();
    taps = now - (taps.at(-1) ?? 0) > 2500 ? [now] : [...taps.slice(-3), now];
    if (taps.length > 1) {
      bpm.value = Math.max(10, Math.min(600, Math.round(60000 * (taps.length - 1) / (now - taps[0]))));
      transport.setBpm(bpm.valueAsNumber);
    }
  };
  bpm.onchange = () => {
    if (bpm.valueAsNumber >= 10 && bpm.valueAsNumber <= 600) transport.setBpm(bpm.valueAsNumber);
    else bpm.value = transport.bpm ?? doc.tempos[0].bpm;
  };
  for (const id of ["click", "click-volume", "master"]) get(id).oninput = () => transport.mix(mixer());
  get("awake").onchange = () => {
    keepScreenAwake(panel, playState === "playing" && get("awake").checked);
    try { localStorage.setItem("gct-wake", String(get("awake").checked)); } catch {}
  };
  try { get("awake").checked = localStorage.getItem("gct-wake") !== "false"; } catch {}
  get("example").onclick = () => { source.value = tabExample; source.focus(); };
  get("edit").onclick = () => { source.value = JSON.stringify(doc, null, 2); source.focus(); };
  get("import").onclick = () => attempt(() => {
    const draft = readDraft();
    load(draft);
    announce(draft.meta.asciiTiming ? draft.meta.asciiTiming + ". Review positions in the preview and correct the draft before saving."
       : "Preview loaded. Select Save to add it to your library.");
  });
  get("append").onclick = () => attempt(() => {
    const incoming = importDocument(source.value, undefined, get("ascii-grid").value);
    const next = appendTracks(doc, incoming);
    load(next);
    source.value = JSON.stringify(next, null, 2);
    announce("Tracks added to the draft. Select Save to keep the duet.");
  });
  get("save").onclick = () => attempt(() => {
    save(source.value.trim() ? readDraft() : doc);
    source.value = JSON.stringify(doc, null, 2);
  });
  get("new").onclick = () => {
    const draft = { version: 1, id: newId(), meta: { title: "New TAB" }, end: 4 * ticksPerQuarter,
      tempos: [{ tick: 0, bpm: 96 }], meters: [{ tick: 0, meter: "4/4" }], sections: [],
      tracks: [{ id: "guitar", name: "Guitar", instrument: "guitar", tuning: [...instruments.guitar.tuning], capo: 0, events: [] }] };
    load(draft);
    source.value = JSON.stringify(draft, null, 2);
    source.closest("details").open = true;
    source.focus();
  };
  get("duplicate").onclick = () => attempt(() => {
    const { personalBuiltIn, chartSource, ...meta } = doc.meta;
    save({ ...doc, id: newId(), created: undefined, meta: { ...meta, title: doc.meta.title + " (copy)" } });
    source.value = JSON.stringify(doc, null, 2);
  });
  get("delete").onclick = () => attempt(() => {
    if (doc.meta.personalBuiltIn) throw new Error("This is an installed personal song. Duplicate it to make an editable copy.");
    if (!library.some(item => item.id === doc.id) || !confirm("Delete " + doc.meta.title + " from this device?")) return;
    const next = library.filter(item => item.id !== doc.id);
    saveDocuments(next);
    library = next;
    load(example);
    source.value = "";
    announce("Document deleted.");
  });
  get("json").onclick = () => download("music-document.json", JSON.stringify(doc, null, 2), "application/json");
  get("text").onclick = () => attempt(() => {
    if (confirm("TAB text omits some document data. Use JSON for a full copy. Download TAB text?")) {
      download("tab.txt", exportTab(doc), "text/plain");
    }
  });
  get("file").onchange = async () => {
    const file = get("file").files[0];
    if (!file) return;
    try {
      if (file.size > 1000000) throw new Error("Choose a file below 1 MB.");
      source.value = await file.text();
    } catch (error) { announce(error.message); }
  };
  get("note-apply").onclick = () => attempt(editNote);
  load(example);
  if (libraryError) announce("Saved TAB library could not be opened. Existing data was preserved. " + libraryError.message);
  return { refreshLibrary() {
    library = loadDocuments();
    libraryError = undefined;
    if (doc.meta.personalBuiltIn && !library.some(item => item.id === doc.id)) load(example);
    showLibrary();
  }, openExercise(topic) {
    const exercise = exerciseDocuments.find(item => item.meta.tags.includes(topic));
    if (exercise) {
      resetFilters();
      if(categories.includes(topic)) category.value=topic;
      else search.value=topic;
      load(exercise);
      source.value = "";
    }
  }, stop() { transport.stop(); finishPerformance(); }, open(draft) {
    resetFilters();
    load(draft);
    source.value = JSON.stringify(draft, null, 2);
  } };
}
