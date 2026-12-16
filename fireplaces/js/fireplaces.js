import { hydrateSlots } from "../../shared/js/slots.js";
import { openLightbox } from "../../shared/js/lightbox.js";

hydrateSlots();

const header = document.querySelector(".page-header");
if (header) {
  const set = () => {
    document.documentElement.style.setProperty("--header-h", `${header.offsetHeight}px`);
  };
  set();
  if ("ResizeObserver" in window) new ResizeObserver(set).observe(header);
}

const FIRE = ["ornamental-fireplace", "ornamental-volume"];
const STAIR = ["lobby-stair"];

document.querySelectorAll("[data-photo]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const slug = el.getAttribute("data-photo");
    const set = el.getAttribute("data-set") === "stair" ? STAIR : FIRE;
    const photos = set.includes(slug) ? set : [slug];
    openLightbox(photos, slug, { rootRel: "../", opener: el });
  });
});
