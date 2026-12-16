import { photoSrc, openLightbox } from "../../shared/js/lightbox.js";
import { ROOMS, CONTACT } from "./rooms.js";

const wantPlain = /[?&](plain|list)\b/.test(location.search);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const body = document.body;

if (wantPlain) {
  body.className = "plain";
  wirePlain();
  window.Pavilion = fallbackHook();
} else {
  boot();
}

function fallbackHook() {
  return {
    ready: true,
    mode: "plain",
    phase: "plain",
    skipIntro() {},
    replay() {},
    setSound() {},
    open() {},
    hover() {},
    close() {},
  };
}

function boot() {
  body.className = "pavilion is-intro";
  const video = document.getElementById("intro");
  const still = document.getElementById("still");
  const frame = document.getElementById("frame");
  const stage = document.getElementById("stage");
  const skip = document.getElementById("skip");
  const replay = document.getElementById("replay");
  const soundBtn = document.getElementById("sound");
  const overlay = document.getElementById("overlay");
  const leaders = document.getElementById("leaders");
  const preview = document.getElementById("preview");
  const sheet = document.getElementById("sheet");
  const sheetBody = document.getElementById("sheet-body");
  const grab = document.getElementById("grab");
  const ambient = document.getElementById("ambient");
  const prompt = document.getElementById("prompt");

  let phase = "intro";
  let soundOn = false;
  let current = null;
  let hoverId = null;
  let hoverTimer = 0;
  let lastOpener = document.getElementById("skip");
  let drag = null;
  let ignoreGrabClick = false;
  let tiltRaf = 0;
  let tx = 0;
  let ty = 0;
  let px = 0;
  let py = 0;

  sheet.inert = true;
  grab.setAttribute("aria-expanded", "false");

  function wide() {
    return window.innerWidth >= 900;
  }

  function setSound(on) {
    soundOn = !!on;
    video.muted = !soundOn;
    soundBtn.textContent = soundOn ? "Sound Off" : "Sound On";
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    if (soundOn) {
      if (phase === "intro") {
        ambient.pause();
        video.play().catch(() => {});
      } else {
        ambient.volume = 0.85;
        ambient.play().catch(() => {});
      }
    } else {
      ambient.pause();
      video.muted = true;
    }
  }

  function showPavilion() {
    if (phase === "pavilion") return;
    phase = "pavilion";
    body.classList.remove("is-intro");
    body.classList.add("is-pavilion");
    video.pause();
    video.classList.add("is-done");
    still.removeAttribute("hidden");
    overlay.hidden = false;
    prompt.hidden = false;
    skip.hidden = true;
    if (soundOn) {
      ambient.currentTime = 0;
      ambient.volume = 0.85;
      ambient.play().catch(() => {});
    }
    requestAnimationFrame(() => overlay.classList.add("is-in"));
  }

  function playIntro() {
    phase = "intro";
    hoverHide();
    closeSheet();
    body.classList.add("is-intro");
    body.classList.remove("is-pavilion");
    overlay.classList.remove("is-in");
    overlay.hidden = true;
    prompt.hidden = true;
    skip.hidden = false;
    video.classList.remove("is-done");
    video.currentTime = 0;
    video.muted = !soundOn;
    ambient.pause();
    video.play().catch(() => {
      showPavilion();
    });
  }

  function skipIntro() {
    showPavilion();
  }

  video.addEventListener("ended", showPavilion);
  video.addEventListener("error", showPavilion);
  skip.addEventListener("click", skipIntro);
  replay.addEventListener("click", playIntro);
  soundBtn.addEventListener("click", () => setSound(!soundOn));

  if (reduced) {
    skip.hidden = true;
    video.setAttribute("hidden", "");
    showPavilion();
  } else {
    video.muted = true;
    video.play().catch(() => showPavilion());
  }

  const hash = location.hash.replace("#", "");
  if (hash && (ROOMS.some((r) => r.id === hash) || hash === "contact")) {
    skipIntro();
    setTimeout(() => openSheet(hash), 80);
  }

  function pillHtml(room) {
    const parts = room.label.split(" & ");
    const inner =
      parts.length > 1
        ? `${parts[0]} <span class="amp">&amp;</span> ${parts[1]}`
        : room.label;
    return inner;
  }

  function mountOverlay() {
    leaders.innerHTML = ROOMS.map((r) => {
      const x1 = r.pill.x;
      const y1 = r.pill.y;
      const x2 = r.pin.x;
      const y2 = r.pin.y;
      const mx = (x1 + x2) / 2;
      return `<polyline class="lead" data-for="${r.id}" fill="none" points="${x1},${y1} ${mx},${y1} ${x2},${y2}" />
        <circle class="pin-dot" data-for="${r.id}" cx="${x2}" cy="${y2}" r="0.55" />`;
    }).join("");

    const pills = document.getElementById("pills");
    pills.innerHTML = ROOMS.map(
      (r) =>
        `<button type="button" class="pill" data-room="${r.id}" style="left:${r.pill.x}%;top:${r.pill.y}%" aria-label="${r.label}"><span>${pillHtml(r)}</span></button>`
    ).join("");

    const mobile = document.getElementById("mobile-nav");
    mobile.innerHTML = [...ROOMS, CONTACT]
      .map((r) => `<button type="button" class="mpill" data-room="${r.id}">${r.label}</button>`)
      .join("");

    pills.querySelectorAll(".pill").forEach((el) => bindHotspot(el));
    mobile.querySelectorAll(".mpill").forEach((el) => {
      el.addEventListener("click", () => openSheet(el.getAttribute("data-room")));
    });
    document.getElementById("contact-pill").addEventListener("click", () => openSheet("contact"));
  }

  function bindHotspot(el) {
    const id = el.getAttribute("data-room");
    el.addEventListener("pointerenter", () => {
      if (!coarse && wide()) hoverShow(id, el);
    });
    el.addEventListener("pointerleave", () => {
      if (!coarse) hoverLater();
    });
    el.addEventListener("focus", () => {
      if (wide()) hoverShow(id, el);
    });
    el.addEventListener("blur", () => hoverLater());
    el.addEventListener("click", () => openSheet(id));
  }

  function hoverShow(id, el) {
    clearTimeout(hoverTimer);
    hoverId = id;
    const room = ROOMS.find((r) => r.id === id);
    if (!room) {
      preview.hidden = true;
      return;
    }
    overlay.querySelectorAll(".pill").forEach((p) => p.classList.toggle("on", p.dataset.room === id));
    overlay.querySelectorAll(".lead, .pin-dot").forEach((n) => n.classList.toggle("on", n.getAttribute("data-for") === id));
    preview.hidden = false;
    preview.dataset.side = room.card;
    preview.style.left = "";
    preview.style.right = "";
    preview.style.top = "";
    preview.style.bottom = "";
    const pill = room.pill;
    if (room.card === "left") {
      preview.style.right = `${100 - pill.x + 10}%`;
      preview.style.top = `${Math.max(18, pill.y - 6)}%`;
      preview.style.transform = "translate(0, -50%)";
    } else if (room.card === "up") {
      preview.style.left = `${pill.x}%`;
      preview.style.bottom = `${100 - pill.y + 6}%`;
      preview.style.transform = "translate(-50%, 0)";
    } else {
      preview.style.left = `${pill.x}%`;
      preview.style.top = `${pill.y}%`;
      preview.style.transform = "translate(8px, -50%)";
    }
    preview.innerHTML = `
      <img class="prev-photo" src="${photoSrc(room.photo, "thumb", "../")}" alt="">
      <div class="prev-copy">
        <p class="prev-kicker">${room.kicker}</p>
        <h3>${room.label}</h3>
        <p class="prev-sum">${room.summary}</p>
        <button type="button" class="view-work" data-view="${room.id}">View Work</button>
      </div>
    `;
    preview.querySelector("[data-view]").addEventListener("click", (e) => {
      e.stopPropagation();
      openSheet(id);
    });
    preview.onpointerenter = () => clearTimeout(hoverTimer);
    preview.onpointerleave = () => hoverLater();
    void el;
  }

  function hoverLater() {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(hoverHide, 160);
  }

  function hoverHide() {
    hoverId = null;
    preview.hidden = true;
    overlay.querySelectorAll(".pill.on, .lead.on, .pin-dot.on").forEach((n) => n.classList.remove("on"));
  }

  function rememberOpener() {
    const ae = document.activeElement;
    if (ae && ae !== document.body && !sheet.contains(ae)) lastOpener = ae;
  }

  function canFocus(el) {
    if (!el || !document.contains(el)) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  }

  function setSheet(state) {
    const closed = state === "closed";
    sheet.dataset.state = state;
    sheet.setAttribute("aria-hidden", closed ? "true" : "false");
    sheet.inert = closed;
    grab.setAttribute("aria-expanded", state === "full" ? "true" : "false");
    body.classList.toggle("sheet-open", !closed);
    if (closed) {
      current = null;
      if (canFocus(lastOpener)) lastOpener.focus();
      else document.getElementById("contact-pill")?.focus();
    }
  }

  function fillRoom(room) {
    const photos = room.photos
      .map(
        (slug) =>
          `<a href="${photoSrc(slug, "full", "../")}" data-photo="${slug}" class="photo-link"><img src="${photoSrc(slug, "thumb", "../")}" alt=""></a>`
      )
      .join("");
    sheetBody.innerHTML = `
      <p class="kicker">${room.kicker}</p>
      <h2 id="sheet-title">${room.label}</h2>
      <p class="lede">${room.summary}</p>
      <p>${room.blurb}</p>
      <p class="actions">
        ${room.video ? `<a class="btn gold" href="${room.video}" target="_blank" rel="noreferrer">${room.videoLabel}</a>` : ""}
        ${room.page ? `<a class="btn" href="${room.page}">${room.pageLabel}</a>` : ""}
      </p>
      <div class="grid-photos room-grid">${photos}</div>
    `;
    sheetBody.querySelectorAll("[data-photo]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        openLightbox(room.photos, el.getAttribute("data-photo"), {
          rootRel: "../",
          video: room.video,
          videoLabel: room.videoLabel,
          opener: el,
        });
      });
    });
  }

  function fillContact() {
    sheetBody.innerHTML = `
      <p class="kicker">Contact</p>
      <h2>Let's build something extraordinary.</h2>
      <div class="contact-block">
        <p>Sarasota, FL 34240</p>
        <p><a href="${CONTACT.phoneHref}">${CONTACT.phone}</a></p>
        <p><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>
        <p>${CONTACT.blurb}</p>
      </div>
      <p class="actions">
        <a class="btn" href="../b/">Classic site</a>
        <a class="btn" href="?plain">Plain view</a>
      </p>
    `;
  }

  function openSheet(id) {
    rememberOpener();
    hoverHide();
    current = id;
    if (id === "contact") fillContact();
    else {
      const room = ROOMS.find((r) => r.id === id);
      if (!room) return;
      fillRoom(room);
    }
    overlay.querySelectorAll(".pill").forEach((p) => p.classList.toggle("on", p.dataset.room === id));
    setSheet(sheet.dataset.state === "full" ? "full" : "half");
  }

  function closeSheet() {
    overlay.querySelectorAll(".pill.on").forEach((p) => p.classList.remove("on"));
    setSheet("closed");
  }

  document.querySelector("[data-act=close]").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.dataset.state !== "closed") closeSheet();
  });

  grab.addEventListener("pointerdown", (e) => {
    drag = { y0: e.clientY, moved: false };
    grab.setPointerCapture(e.pointerId);
    sheet.classList.add("drag");
  });
  grab.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y0;
    if (Math.abs(dy) > 6) drag.moved = true;
    sheet.style.setProperty("--dy", `${dy}px`);
  });
  function endDrag() {
    if (!drag) return;
    const dy = parseFloat(sheet.style.getPropertyValue("--dy") || "0");
    sheet.classList.remove("drag");
    sheet.style.setProperty("--dy", "0px");
    if (drag.moved) {
      ignoreGrabClick = true;
      const state = sheet.dataset.state;
      if (dy > 80) {
        if (state === "full") setSheet("half");
        else closeSheet();
      } else if (dy < -80) setSheet("full");
    }
    drag = null;
  }
  grab.addEventListener("pointerup", endDrag);
  grab.addEventListener("pointercancel", endDrag);
  grab.addEventListener("click", () => {
    if (ignoreGrabClick) {
      ignoreGrabClick = false;
      return;
    }
    setSheet(sheet.dataset.state === "full" ? "half" : "full");
  });

  function tiltTick() {
    px += (tx - px) * 0.1;
    py += (ty - py) * 0.1;
    frame.style.transform = `perspective(1600px) rotateX(${py.toFixed(3)}deg) rotateY(${px.toFixed(3)}deg)`;
    if (Math.abs(tx - px) > 0.02 || Math.abs(ty - py) > 0.02) tiltRaf = requestAnimationFrame(tiltTick);
    else tiltRaf = 0;
  }

  function wakeTilt() {
    if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltTick);
  }

  if (!coarse && !reduced) {
    stage.addEventListener("pointermove", (e) => {
      if (phase !== "pavilion") return;
      const r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 5.2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * -3.4;
      wakeTilt();
    });
    stage.addEventListener("pointerleave", () => {
      tx = 0;
      ty = 0;
      wakeTilt();
    });
  }

  mountOverlay();
  wirePlain();

  window.Pavilion = {
    ready: true,
    mode: "pavilion",
    get phase() {
      return phase;
    },
    get soundOn() {
      return soundOn;
    },
    get current() {
      return current;
    },
    get hover() {
      return hoverId;
    },
    skipIntro,
    replay: playIntro,
    setSound,
    open: openSheet,
    hoverShow: (id) => {
      const el = overlay.querySelector(`.pill[data-room="${id}"]`);
      if (el) hoverShow(id, el);
    },
    close: closeSheet,
    overlaps() {
      const nodes = [...document.querySelectorAll(".pill, #contact-pill, .mpill")].filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 2 && r.height > 2;
      });
      const boxes = nodes.map((n) => n.getBoundingClientRect());
      let n = 0;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const hit = !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top);
          if (hit) n += 1;
        }
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const clipped = boxes.filter((b) => b.left < -2 || b.top < -2 || b.right > vw + 2 || b.bottom > vh + 2).length;
      return { overlaps: n, clipped };
    },
  };
}

function wirePlain() {
  document.querySelectorAll("[data-gallery] [data-photo]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const root = el.closest("[data-gallery]");
      const id = root.getAttribute("data-gallery");
      const room = ROOMS.find((r) => r.id === id) || ROOMS.find((r) => r.photos.includes(el.getAttribute("data-photo")));
      const slugs = room ? room.photos : [el.getAttribute("data-photo")];
      openLightbox(slugs, el.getAttribute("data-photo"), {
        rootRel: "../",
        video: room?.video,
        videoLabel: room?.videoLabel,
        opener: el,
      });
    });
  });
  document.querySelectorAll("[data-open-room]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (el.hasAttribute("data-photo")) return;
      e.preventDefault();
      const id = el.getAttribute("data-open-room");
      if (window.Pavilion?.mode === "pavilion") {
        window.Pavilion.skipIntro();
        window.Pavilion.open(id);
        return;
      }
      const room = ROOMS.find((r) => r.id === id);
      if (room?.photos?.length) {
        openLightbox(room.photos, room.photos[0], {
          rootRel: "../",
          video: room.video,
          videoLabel: room.videoLabel,
          opener: el,
        });
      }
    });
  });
}
