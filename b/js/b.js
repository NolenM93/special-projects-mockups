import { ROOMS } from "../../shared/js/catalog.js";
import { wireFlythrough } from "../../shared/js/flythrough.js";
import { openLightbox } from "../../shared/js/lightbox.js";

wireFlythrough();

const rootRel = "../";

document.querySelectorAll("[data-photo]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const slug = el.getAttribute("data-photo");
    const section = el.closest("[data-gallery]");
    const id = el.getAttribute("data-gallery") || section?.getAttribute("data-gallery");
    const room = ROOMS.find((r) => r.id === id) || ROOMS.find((r) => r.photos.includes(slug));
    const photos = room ? room.photos : [slug];
    openLightbox(photos, slug, {
      rootRel,
      video: room?.video,
      videoLabel: room?.videoLabel,
    });
  });
});

const filters = document.querySelectorAll("[data-filter]");
const cards = document.querySelectorAll("[data-cat]");
filters.forEach((btn) => {
  btn.addEventListener("click", () => {
    const f = btn.getAttribute("data-filter");
    filters.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
    cards.forEach((c) => {
      const show = f === "all" || c.getAttribute("data-cat") === f;
      c.classList.toggle("card-hidden", !show);
    });
  });
});
