import { ERAS, MARQUEES } from "./timeline-data.js";
import { hydrateSlots } from "../../shared/js/slots.js";

const list = document.getElementById("timeline");
const eraNav = document.getElementById("era-nav");

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slotMarkup(entry) {
  if (!entry.slot) return "";
  const klass = entry.slotClass || "tex-gold";
  const alt = `${entry.title}, ${entry.year}`;
  return `
    <figure class="photo-slot" data-slot-src="${esc(entry.slot)}" data-slot-alt="${esc(alt)}">
      <span class="slot-mark">Artwork reserved</span>
      <div class="slot-fallback ${klass}">
        <p class="slot-title">${esc(entry.title)}</p>
        <p class="slot-place">${esc(entry.place || entry.year)}</p>
        <p class="slot-hint">Drop a file at history/${esc(entry.slot)}</p>
      </div>
    </figure>`;
}

function renderMarquees() {
  const root = document.getElementById("marquees");
  if (!root) return;
  root.innerHTML = MARQUEES.map((m) => {
    const body = m.body ? `<p>${esc(m.body)}</p>` : "";
    return `<a class="marquee-card" href="#${esc(m.id)}">
      <figure class="photo-slot" data-slot-src="${esc(m.slot)}" data-slot-alt="${esc(m.title)}">
        <span class="slot-mark">Artwork reserved</span>
        <div class="slot-fallback ${esc(m.slotClass || "tex-gold")}">
          <p class="slot-title">${esc(m.title)}</p>
          <p class="slot-place">${esc(m.place)}, ${esc(m.year)}</p>
          <p class="slot-hint">Drop a file at history/${esc(m.slot)}</p>
        </div>
      </figure>
      <div class="marquee-copy">
        <p class="kicker">${esc(m.year)}</p>
        <h2>${esc(m.title)}</h2>
        ${body}
      </div>
    </a>`;
  }).join("");
}

function render() {
  renderMarquees();
  eraNav.innerHTML = ERAS.map(
    (era) => `<a href="#${era.id}">${esc(era.label)}</a>`
  ).join("");

  list.innerHTML = ERAS.map((era) => {
    const kicker = era.kicker ? `<p class="kicker">${esc(era.kicker)}</p>` : "";
    const items = era.entries
      .map((e) => {
        const mid = e.marquee ? ` id="${e.marquee}"` : "";
        const klass = e.marquee ? "tl-item is-marquee" : "tl-item";
        const body = e.body ? `<p>${esc(e.body)}</p>` : "";
        return `<li class="${klass}"${mid}${e.marquee ? ' tabindex="-1"' : ""}>
          <p class="tl-year">${esc(e.year)}</p>
          <h3>${esc(e.title)}</h3>
          ${body}
          ${slotMarkup(e)}
        </li>`;
      })
      .join("");
    return `<section class="era-block" id="${era.id}" data-era="${era.id}" tabindex="-1">
      ${kicker}
      <h2>${esc(era.label)}</h2>
      <ol class="tl">${items}</ol>
    </section>`;
  }).join("");
}

function watchReveal() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = [...list.querySelectorAll(".tl-item")];
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  items.forEach((el) => io.observe(el));
}

function watchEras() {
  const links = [...eraNav.querySelectorAll("a")];
  const blocks = [...list.querySelectorAll(".era-block")];
  function mark() {
    const bar = eraNav.getBoundingClientRect().bottom;
    let current = blocks[0];
    for (const el of blocks) {
      if (el.getBoundingClientRect().top <= bar + 12) current = el;
    }
    if (!current) return;
    links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + current.id));
  }
  window.addEventListener("scroll", mark, { passive: true });
  mark();
}

function pinHeader() {
  const header = document.querySelector(".page-header");
  if (!header) return;
  const set = () => {
    document.documentElement.style.setProperty("--header-h", `${header.offsetHeight}px`);
  };
  set();
  if ("ResizeObserver" in window) new ResizeObserver(set).observe(header);
  window.addEventListener("resize", set, { passive: true });
}

render();
pinHeader();
watchReveal();
watchEras();
hydrateSlots();
