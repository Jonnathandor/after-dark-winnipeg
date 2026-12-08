"use strict";

(() => {
  const { artists, validGenre, artistsInGenre, readSavedIds, overlapPairs, clockLabel } = AfterDarkCatalog;
  const grid = document.querySelector("#artists");
  const dialog = document.querySelector("#lineup-dialog");
  const savedSets = document.querySelector("#saved-sets");
  const conflictBox = document.querySelector("#conflicts");
  const status = document.querySelector("#planner-status");
  const resultCount = document.querySelector("#results-count");
  const chips = [...document.querySelectorAll("[data-genre]")];
  const lookup = new Map(artists.map(artist => [artist.id, artist]));
  const storageKey = "after-dark-winnipeg:2027:lineup";
  const audio = window.AfterDarkAudio;
  const labels = { all: "All", electronic: "Electronic", indie: "Indie", soul: "Soul" };
  let activeGenre = validGenre(new URLSearchParams(location.search).get("genre"));
  let saved = new Set();
  let useStorage = true;
  const previewControls = new Map();

  try {
    saved = new Set(readSavedIds(localStorage.getItem(storageKey)));
  } catch {
    useStorage = false;
  }

  const paths = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m4.5 12 5 5 10-10"/>',
    play: '<path fill="currentColor" stroke="none" d="m8 4 13 8-13 8z"/>',
    pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
    remove: '<path d="m6 6 12 12M18 6 6 18"/>'
  };

  function icon(type) {
    return `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"
      fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[type]}</svg>`;
  }

  function announce(message) {
    if (status) status.textContent = message;
  }

  function timestamp(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
  }

  function waveform(id) {
    const recording = window.AfterDarkWaveforms?.[id];
    if (!recording) return "";
    const path = recording.bars.map((value, index) => {
      const height = Math.max(1, value / 100 * 18);
      return `M${index * 4 + 2},${(10 - height / 2).toFixed(1)}v${height.toFixed(1)}`;
    }).join("");
    return `<div class="artist-wave" aria-hidden="true">
      <svg class="wave-bars" viewBox="0 0 ${recording.bars.length * 4} 20" preserveAspectRatio="none" focusable="false">
        <g stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round">
          <path class="wave-track" d="${path}"/>
          <path class="wave-played" d="${path}"/>
        </g>
      </svg>
      <span class="wave-time"><span class="wave-elapsed">0:00</span> / ${timestamp(recording.duration)}</span>
    </div>`;
  }

  function card(artist) {
    // Artist text is curated in catalog.js. URL and storage inputs are validated IDs.
    return `<article class="artist-card" data-artist="${artist.id}">
      <div class="artist-photo">
        <img src="assets/images/${artist.id}.jpg" alt="" loading="lazy" decoding="async">
        <span class="artist-genre" data-style="${artist.genre}">${artist.genreLabel}</span>
        <button type="button" class="preview-button" data-preview="${artist.id}" aria-label="Play ${artist.name} preview">${icon("play")}</button>
      </div>
      ${waveform(artist.id)}
      <div class="artist-body">
        <div class="artist-heading"><h3 class="artist-name">${artist.name}</h3>
          <button type="button" class="save-button" data-save="${artist.id}" aria-label="Save ${artist.name}" aria-pressed="false">${icon("plus")}</button>
        </div>
        <p class="artist-description">${artist.description}</p>
        <div class="artist-slot"><span class="set-time">${artist.timeLabel}</span><span class="set-stage">${artist.stage}</span></div>
      </div>
    </article>`;
  }

  function renderPreview(state) {
    for (const [id, control] of previewControls) {
      const { button, wave, elapsed } = control;
      const current = state?.slug === id ? state.status : "idle";
      const changed = button.dataset.audioStatus !== current;
      if (!changed && current === "idle") continue;
      if (changed) {
        button.dataset.audioStatus = current;
        const active = current === "playing" || current === "loading";
        button.innerHTML = icon(active ? "pause" : "play");
        const label = `${active ? "Pause" : "Play"} ${lookup.get(id).name} preview`;
        button.setAttribute("aria-label", label);
        button.title = label;
        if (wave) wave.dataset.audioStatus = current;
        if (current === "error") announce("Preview unavailable. Select play to try again.");
      }
      if (!wave) continue;
      const duration = current !== "idle" && state.duration > 0 ? state.duration : window.AfterDarkWaveforms[id].duration;
      let position = 0;
      if (current === "ended") position = duration;
      else if (current !== "idle") position = Math.min(duration, Math.max(0, state.currentTime || 0));
      const progress = duration ? position / duration * 100 : 0;
      wave.style.setProperty("--wave-progress", `${progress.toFixed(2)}%`);
      const time = timestamp(position);
      if (elapsed.textContent !== time) elapsed.textContent = time;
    }
  }

  function refreshSaveControls() {
    for (const button of grid.querySelectorAll("[data-save]")) {
      const artist = lookup.get(button.dataset.save);
      const selected = saved.has(artist.id);
      button.setAttribute("aria-pressed", String(selected));
      button.title = selected ? `Remove ${artist.name} from my lineup` : `Add ${artist.name} to my lineup`;
      button.innerHTML = icon(selected ? "check" : "plus");
    }
  }

  function renderGrid() {
    const matches = artistsInGenre(activeGenre);
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.genre === activeGenre));
    if (resultCount) resultCount.textContent = `${matches.length} ${matches.length === 1 ? "act" : "acts"}`;
    grid.innerHTML = matches.map(card).join("");
    previewControls.clear();
    for (const button of grid.querySelectorAll("[data-preview]")) {
      const wave = button.closest(".artist-card").querySelector(".artist-wave");
      previewControls.set(button.dataset.preview, { button, wave, elapsed: wave?.querySelector(".wave-elapsed") });
    }
    refreshSaveControls();
    renderPreview(audio?.getState());
  }

  function refreshLineup() {
    const selected = artists.filter(artist => saved.has(artist.id));
    const conflicts = overlapPairs(selected);
    for (const badge of document.querySelectorAll("[data-saved-count]")) badge.textContent = String(selected.length);
    savedSets.innerHTML = selected.length ? selected.map(artist => `<div class="saved-row">
      <div class="saved-info"><p class="saved-name">${artist.name}</p>
      <p class="saved-meta">${artist.dateLabel} · ${artist.timeLabel} · ${artist.stage}</p></div>
      <button type="button" class="remove-button" data-remove="${artist.id}" aria-label="Remove ${artist.name} from my lineup" title="Remove set">${icon("remove")}</button>
    </div>`).join("") : '<p class="empty-lineup">Your lineup is empty. Use the + beside an artist to save a set.</p>';
    const scheduleNotice = document.querySelector("#schedule-notice");
    if (scheduleNotice) {
      scheduleNotice.hidden = conflicts.length === 0;
      scheduleNotice.textContent = conflicts.map(({ first, other, minutes }) =>
        `${first.name} and ${other.name} overlap for ${minutes} minutes.`
      ).join(" ");
    }
    conflictBox.hidden = conflicts.length === 0;
    conflictBox.innerHTML = conflicts.map(({ first, other, start, end, minutes }) =>
      `<p class="conflict-item"><strong>${first.name} &amp; ${other.name}</strong> overlap for ${minutes} minutes, ${clockLabel(start)} – ${clockLabel(end)}.</p>`
    ).join("");
    return conflicts;
  }

  function setSaved(id, keep) {
    if (!lookup.has(id)) return;
    // Merge the latest saved IDs before editing so another tab's choices survive.
    if (useStorage) {
      try {
        saved = new Set(readSavedIds(localStorage.getItem(storageKey)));
      } catch {
        useStorage = false;
      }
    }
    if (keep) saved.add(id);
    else saved.delete(id);
    if (useStorage) {
      try {
        localStorage.setItem(storageKey, JSON.stringify([...saved]));
      } catch {
        useStorage = false;
      }
    }
    refreshSaveControls();
    const conflicts = refreshLineup();
    const relevant = conflicts.filter(pair => pair.first.id === id || pair.other.id === id);
    let message = `${lookup.get(id).name} ${keep ? "added to" : "removed from"} your lineup.`;
    for (const pair of relevant) {
      const other = pair.first.id === id ? pair.other : pair.first;
      message += ` Overlaps with ${other.name} for ${pair.minutes} minutes.`;
    }
    if (!useStorage) message += " Your choices are available in this tab for this visit.";
    announce(message);
  }

  function setGenre(genre, updateLink) {
    const next = validGenre(genre);
    if (next === activeGenre) return;
    activeGenre = next;
    const playing = lookup.get(audio?.getState().slug);
    if (playing && next !== "all" && playing.genre !== next) audio.pause();
    if (updateLink && location.protocol !== "file:") {
      const url = new URL(location.href);
      if (next === "all") url.searchParams.delete("genre");
      else url.searchParams.set("genre", next);
      history.replaceState(null, "", url);
    }
    renderGrid();
    announce(`Showing ${labels[next].toLowerCase()} acts.`);
  }

  for (const chip of chips) {
    chip.addEventListener("click", () => setGenre(chip.dataset.genre, true));
  }
  grid.addEventListener("click", event => {
    const preview = event.target.closest("[data-preview]");
    if (preview) {
      audio?.toggle(preview.dataset.preview);
      return;
    }
    const save = event.target.closest("[data-save]");
    if (save) setSaved(save.dataset.save, !saved.has(save.dataset.save));
  });
  for (const opener of document.querySelectorAll("[data-open-lineup]")) {
    opener.addEventListener("click", () => {
      refreshLineup();
      dialog.showModal();
    });
  }
  dialog.querySelector("[data-close-lineup]").addEventListener("click", () => dialog.close());
  savedSets.addEventListener("click", event => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    const index = [...savedSets.querySelectorAll("[data-remove]")].indexOf(button);
    setSaved(button.dataset.remove, false);
    const remaining = [...savedSets.querySelectorAll("[data-remove]")];
    (remaining[Math.min(index, remaining.length - 1)] || dialog.querySelector("[data-close-lineup]")).focus();
  });
  window.addEventListener("storage", event => {
    if (!useStorage || (event.key !== storageKey && event.key !== null)) return;
    saved = new Set(readSavedIds(event.newValue));
    refreshSaveControls();
    refreshLineup();
  });
  window.addEventListener("pageshow", () => setGenre(new URLSearchParams(location.search).get("genre"), false));
  window.addEventListener("afterdark:audio", event => renderPreview(event.detail));
  renderGrid();
  refreshLineup();
})();
