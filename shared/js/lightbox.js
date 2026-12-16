import { PHOTOS } from "./catalog.js";

export function photoSrc(slug, kind, rootRel) {
  const folder = kind === "thumb" ? "thumbs" : "full";
  const prefix = rootRel ? `${rootRel.replace(/\/$/, "")}/` : "../";
  return `${prefix}photos/${folder}/${slug}.webp`;
}

export function openLightbox(slugs, start, { rootRel = "../", video, videoLabel } = {}) {
  closeLightbox();
  const i0 = Math.max(0, slugs.indexOf(start));
  const overlay = document.createElement("div");
  overlay.className = "lb";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <button class="lb-close" type="button" aria-label="Close gallery">Close</button>
    <button class="lb-prev" type="button" aria-label="Previous photo">‹</button>
    <button class="lb-next" type="button" aria-label="Next photo">›</button>
    <figure class="lb-figure">
      <img class="lb-img" alt="">
      <figcaption class="lb-cap"></figcaption>
    </figure>
    <p class="lb-count"></p>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add("lb-open");
  let idx = i0 < 0 ? 0 : i0;
  const img = overlay.querySelector(".lb-img");
  const cap = overlay.querySelector(".lb-cap");
  const count = overlay.querySelector(".lb-count");

  function show(i) {
    idx = (i + slugs.length) % slugs.length;
    const slug = slugs[idx];
    const meta = PHOTOS[slug] || {};
    img.src = photoSrc(slug, "full", rootRel);
    img.alt = meta.caption || slug;
    const yt = video || meta.video;
    const label = videoLabel || "Watch the source video on YouTube";
    cap.innerHTML = `${meta.caption || ""}`;
    if (yt) {
      cap.innerHTML += ` <a href="${yt}" target="_blank" rel="noreferrer">${label}</a>`;
    }
    count.textContent = `${idx + 1} / ${slugs.length}`;
    overlay.querySelector(".lb-prev").hidden = slugs.length < 2;
    overlay.querySelector(".lb-next").hidden = slugs.length < 2;
  }

  function onKey(e) {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") show(idx + 1);
    if (e.key === "ArrowLeft") show(idx - 1);
  }
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.classList.contains("lb-close")) closeLightbox();
  });
  overlay.querySelector(".lb-prev").addEventListener("click", (e) => {
    e.stopPropagation();
    show(idx - 1);
  });
  overlay.querySelector(".lb-next").addEventListener("click", (e) => {
    e.stopPropagation();
    show(idx + 1);
  });
  document.addEventListener("keydown", onKey);
  overlay._onKey = onKey;
  show(idx);
  overlay.querySelector(".lb-close").focus();
}

export function closeLightbox() {
  const overlay = document.querySelector(".lb");
  if (!overlay) return;
  document.removeEventListener("keydown", overlay._onKey);
  overlay.remove();
  document.body.classList.remove("lb-open");
}

export function bindGallery(root, slugs, opts = {}) {
  root.querySelectorAll("[data-photo]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openLightbox(slugs, el.getAttribute("data-photo"), opts);
    });
  });
}
