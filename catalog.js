"use strict";

// After midnight, festival minutes continue past 1440 so Saturday's sets sort last.
function festivalMinute(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours < 6 ? hours + 24 : hours) * 60 + minutes;
}

function clockLabel(minutes) {
  const hours = Math.floor(minutes / 60) % 24;
  const clockMinutes = String(minutes % 60).padStart(2, "0");
  return `${hours % 12 || 12}:${clockMinutes} ${hours < 12 ? "AM" : "PM"}`;
}

const genreNames = Object.freeze({
  electronic: "Electronic",
  indie: "Indie",
  soul: "Soul"
});

const festivalArtists = [
  {
    id: "vela", name: "Vela", genre: "electronic", stage: "Signal Hall",
    startTime: "18:30", endTime: "19:30",
    description: "Glass-bright synths and a kick that builds from the floor up."
  },
  {
    id: "northline", name: "Northline", genre: "indie", stage: "Echo Room",
    startTime: "19:05", endTime: "20:00",
    description: "Chiming guitars meet the restless pulse of a prairie road trip."
  },
  {
    id: "lume", name: "Lume", genre: "soul", stage: "The Terrace",
    startTime: "20:00", endTime: "21:00",
    description: "Warm keys and a pocket so deep the whole room leans in."
  },
  {
    id: "solara", name: "Solara", genre: "indie", stage: "Echo Room",
    startTime: "21:15", endTime: "22:15",
    description: "Sun-bleached guitar lines spill into a bright, driving chorus."
  },
  {
    id: "nightbus", name: "Nightbus", genre: "electronic", stage: "Signal Hall",
    startTime: "23:15", endTime: "00:20",
    description: "A late ride through broken beats, low bass and flickering synths."
  },
  {
    id: "afterglow", name: "Afterglow", genre: "soul", stage: "The Terrace",
    startTime: "00:05", endTime: "01:00",
    description: "A slow-burning blend of electric keys and loose, unhurried drums."
  }
].map(artist => {
  const start = festivalMinute(artist.startTime);
  const end = festivalMinute(artist.endTime);
  return Object.freeze({
    ...artist, start, end, genreLabel: genreNames[artist.genre],
    timeLabel: `${clockLabel(start)} – ${clockLabel(end)}`,
    dateLabel: start >= 1440 ? "Sat, Aug 21" : "Fri, Aug 20"
  });
});

function validGenre(value) {
  return Object.hasOwn(genreNames, value) ? value : "all";
}

function artistsInGenre(genre) {
  const filter = validGenre(genre);
  return festivalArtists.filter(artist => filter === "all" || artist.genre === filter);
}

function readSavedIds(raw) {
  let ids;
  try {
    ids = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(ids)) return [];
  return festivalArtists.filter(artist => ids.includes(artist.id)).map(artist => artist.id);
}

function overlapPairs(selected) {
  const conflicts = [];
  for (let i = 0; i < selected.length; i += 1) {
    for (const other of selected.slice(i + 1)) {
      const first = selected[i];
      const start = Math.max(first.start, other.start);
      const end = Math.min(first.end, other.end);
      if (end > start) conflicts.push({ first, other, start, end, minutes: end - start });
    }
  }
  return conflicts;
}

const AfterDarkCatalog = Object.freeze({
  artists: Object.freeze(festivalArtists), genreNames, validGenre, artistsInGenre,
  readSavedIds, overlapPairs, clockLabel
});

if (typeof module !== "undefined" && module.exports) module.exports = AfterDarkCatalog;
