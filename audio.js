(() => {
  "use strict";

  const audioDirectory = new URL("assets/audio/", document.currentScript.src);
  const artists = new Set(["vela", "northline", "lume", "nightbus", "solara", "afterglow"]);
  let active = null;
  let slug = null;
  let status = "idle";
  let request = 0;

  function getState() {
    return {
      slug,
      status,
      currentTime: active?.currentTime || 0,
      duration: Number.isFinite(active?.duration) ? active.duration : 0
    };
  }

  function announce(next) {
    status = next;
    window.dispatchEvent(new CustomEvent("afterdark:audio", { detail: getState() }));
  }

  function pause() {
    if (!active || (status !== "loading" && status !== "playing")) return;
    request++;
    active.pause();
    announce("paused");
  }

  function choose(nextSlug) {
    const old = active;
    active = null;
    if (old) {
      old.pause();
      old.removeAttribute("src");
      old.load();
    }

    slug = nextSlug;
    const player = new Audio();
    active = player;
    player.preload = "none";
    player.src = new URL(nextSlug + ".ogg", audioDirectory).href;

    player.addEventListener("timeupdate", () => {
      if (player === active && status === "playing") announce("playing");
    });
    player.addEventListener("ended", () => {
      if (player === active) announce("ended");
    });
    player.addEventListener("error", () => {
      if (player === active) announce("error");
    });
    player.addEventListener("pause", () => {
      if (player === active && status === "playing" && player.paused && !player.ended) {
        announce("paused");
      }
    });
  }

  async function toggle(nextSlug) {
    if (!artists.has(nextSlug)) return;
    if (nextSlug === slug && (status === "loading" || status === "playing")) {
      pause();
      return;
    }
    if (nextSlug !== slug || status === "error") choose(nextSlug);
    if (status === "ended") active.currentTime = 0;

    const id = ++request;
    announce("loading");
    try {
      await active.play();
      if (id === request && !active.ended && !active.paused) announce("playing");
    } catch {
      if (id === request) announce("error");
    }
  }

  function subscribe(listener) {
    const handler = event => listener(event.detail);
    window.addEventListener("afterdark:audio", handler);
    listener(getState());
    return () => window.removeEventListener("afterdark:audio", handler);
  }

  // Avoid duplicate playback after back/forward navigation or app switching.
  window.addEventListener("pagehide", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });

  window.AfterDarkAudio = Object.freeze({ toggle, pause, getState, subscribe });
})();
