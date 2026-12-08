"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const catalog = require("../catalog.js");
const { artists, validGenre, artistsInGenre, readSavedIds, overlapPairs, clockLabel } = catalog;

function select(...ids) {
  return artists.filter(artist => ids.includes(artist.id));
}

test("each ad genre resolves to its two artists", () => {
  for (const genre of Object.keys(catalog.genreNames)) {
    const url = new URL(`../index.html?genre=${genre}#lineup`, "https://example.org/after-dark-winnipeg/ad/");
    const matches = artistsInGenre(url.searchParams.get("genre"));
    assert.equal(url.pathname, "/after-dark-winnipeg/index.html");
    assert.equal(matches.length, 2);
    assert(matches.every(artist => artist.genre === genre));
  }
});

test("unknown and prototype keys show the complete lineup", () => {
  for (const value of ["", null, "punk", "constructor", "__proto__"]) {
    assert.equal(validGenre(value), "all");
    assert.equal(artistsInGenre(value).length, 6);
  }
});

test("stored selections recover safely and restore in festival order", () => {
  for (const raw of [null, "invalid JSON", "false", '{"vela":true}', '"vela"']) {
    assert.deepEqual(readSavedIds(raw), []);
  }
  assert.deepEqual(readSavedIds('["afterglow", "northline", "vela", "vela", "__proto__", 2]'), ["vela", "northline", "afterglow"]);
});

test("first overlap is 25 minutes and preserves both saved sets", () => {
  const saved = select("northline", "vela");
  const [pair] = overlapPairs(saved);
  assert.equal(pair.minutes, 25);
  assert.equal(clockLabel(pair.start), "7:05 PM");
  assert.equal(clockLabel(pair.end), "7:30 PM");
  assert.deepEqual(saved.map(artist => artist.name), ["Vela", "Northline"]);
});

test("a set ending when the next one begins causes no warning", () => {
  assert.deepEqual(overlapPairs(select("northline", "lume")), []);
});

test("Saturday's after-midnight set follows the Friday acts and conflicts through 12:20 AM", () => {
  const [nightbus, afterglow] = select("nightbus", "afterglow");
  assert.equal(afterglow.dateLabel, "Sat, Aug 21");
  assert(nightbus.start < afterglow.start);
  assert.equal(overlapPairs([nightbus, afterglow])[0].minutes, 15);
  assert.equal(nightbus.timeLabel, "11:15 PM – 12:20 AM");
  assert.equal(clockLabel(1440), "12:00 AM");
  assert.equal(overlapPairs(artists).length, 2);
});

test("each published artist has a unique id and a feasible slot on the stage", () => {
  assert.equal(new Set(artists.map(a => a.id)).size, artists.length);
  for (const artist of artists) {
    assert(artist.start >= 18 * 60 && artist.start < artist.end);
    const sameStage = artists.filter(other => other.stage === artist.stage);
    assert.equal(overlapPairs(sameStage).length, 0);
  }
});

function plannerFixture() {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  class Control extends EventTarget {
    constructor() {
      super();
      this.dataset = {};
      this.innerHTML = "";
      this.textContent = "";
      this.hidden = false;
    }
    querySelectorAll() { return []; }
    focus() {}
  }
  const nodes = new Map();
  function getNode(selector) {
    if (!nodes.has(selector)) nodes.set(selector, new Control());
    return nodes.get(selector);
  }
  const dialog = getNode("#lineup-dialog");
  dialog.querySelector = getNode;
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  const source = fs.readFileSync(path.join(__dirname, "../planner.js"), "utf8");
  const context = {
    AfterDarkCatalog: catalog, URLSearchParams,
    window: new EventTarget(), localStorage: storage, location: { search: "" },
    document: { querySelector: getNode, querySelectorAll: () => [] }
  };
  const grid = getNode("#artists");
  const preview = getNode("preview-vela");
  const wave = getNode("wave-vela");
  const elapsed = getNode("elapsed-vela");
  preview.dataset.preview = "vela";
  preview.closest = () => ({querySelector: () => wave});
  preview.setAttribute = (name, value) => { preview[name] = value; };
  wave.querySelector = () => elapsed;
  wave.style = {setProperty: (name, value) => { wave.style[name] = value; }};
  grid.querySelectorAll = selector => selector === "[data-preview]" ? [preview] : [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../waveforms.js"), "utf8"), context);
  vm.runInNewContext(source, context);
  return {getNode, values, window: context.window, preview, wave, elapsed};
}

test("saving sets refreshes the lineup and overlap notice, and removing one resolves the conflict", () => {
  const { getNode, values } = plannerFixture();
  const status = getNode("#planner-status");
  const savedSets = getNode("#saved-sets");
  function clickAction(node, attribute, id) {
    const event = new Event("click");
    Object.defineProperty(event, "target", { value: {
      closest: selector => selector === `[data-${attribute}]` ? { dataset: { [attribute]: id } } : null
    } });
    node.dispatchEvent(event);
  }
  clickAction(getNode("#artists"), "save", "vela");
  clickAction(getNode("#artists"), "save", "northline");
  assert.match(savedSets.innerHTML, /Vela/);
  assert.match(savedSets.innerHTML, /Northline/);
  assert.equal(getNode("#conflicts").hidden, false);
  assert.match(getNode("#schedule-notice").textContent, /Vela and Northline overlap for 25 minutes/);
  assert.match(status.textContent, /Overlaps with Vela/);
  assert.deepEqual(JSON.parse([...values.values()][0]), ["vela", "northline"]);

  clickAction(savedSets, "remove", "vela");
  assert.doesNotMatch(savedSets.innerHTML, /Vela/);
  assert.match(savedSets.innerHTML, /Northline/);
  assert(getNode("#conflicts").hidden);
  assert(getNode("#schedule-notice").hidden);
  assert.deepEqual(JSON.parse([...values.values()][0]), ["northline"]);
});

test("waveform follows media time, holds while paused, fills on completion and resets when another artist plays", () => {
  const { window, wave, elapsed, preview } = plannerFixture();
  function audioState(slug, status, currentTime) {
    window.dispatchEvent(new CustomEvent("afterdark:audio", {
      detail: {slug, status, currentTime, duration: 8}
    }));
  }
  assert.equal(elapsed.textContent, "0:00");
  audioState("vela", "playing", 2.5);
  assert.equal(elapsed.textContent, "0:02");
  assert.equal(wave.style["--wave-progress"], "31.25%");
  assert.equal(preview["aria-label"], "Pause Vela preview");
  audioState("vela", "paused", 2.5);
  assert.equal(elapsed.textContent, "0:02");
  assert.equal(wave.dataset.audioStatus, "paused");
  audioState("vela", "ended", 8);
  assert.equal(wave.style["--wave-progress"], "100.00%");
  audioState("northline", "playing", 1);
  assert.equal(elapsed.textContent, "0:00");
  assert.equal(wave.style["--wave-progress"], "0.00%");
});
