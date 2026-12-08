"use strict";

const infoDialog = document.querySelector("#info-dialog");
for (const button of document.querySelectorAll("[data-open-info]")) {
  button.addEventListener("click", () => infoDialog.showModal());
}

infoDialog.addEventListener("click", event => {
  if (event.target !== infoDialog) return;
  const bounds = infoDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) {
    infoDialog.close();
  }
});
