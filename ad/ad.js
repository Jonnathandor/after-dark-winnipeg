"use strict";

(() => {
  const samples = {
    electronic: { artist: "Vela", slug: "vela" },
    indie: { artist: "Northline", slug: "northline" },
    soul: { artist: "Lume", slug: "lume" }
  };
  const player = window.AfterDarkAudio;
  if (!player) return;

  const form = document.querySelector("form");
  const listen = document.querySelector(".listen");
  const label = document.querySelector(".listen-text");
  const feedback = document.getElementById("feedback");

  function selection() {
    return samples[form.elements.genre.value];
  }

  function render() {
    const sample = selection();
    const { slug, status } = player.getState();
    const active = slug === sample.slug && (status === "loading" || status === "playing");
    listen.setAttribute("aria-pressed", String(active));
    listen.setAttribute("aria-label", `${active ? "Pause" : "Listen to"} the ${sample.artist} preview`);
    label.textContent = active ? "Pause" : "Listen";
    if (slug === sample.slug && status === "error") {
      feedback.textContent = "Preview unavailable. You can still explore the lineup.";
    }
  }

  form.addEventListener("change", () => {
    player.pause();
    feedback.textContent = "";
    render();
  });
  listen.addEventListener("click", () => {
    feedback.textContent = "";
    player.toggle(selection().slug);
  });
  window.addEventListener("afterdark:audio", render);
  window.addEventListener("pageshow", render);
  window.addEventListener("pagehide", () => player.pause());
  listen.hidden = false;
  render();
})();
