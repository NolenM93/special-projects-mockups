import { photoSrc, openLightbox } from "../../shared/js/lightbox.js";
import { wireFlythrough } from "../../shared/js/flythrough.js";

export function createUI({ pavilions, engine, labels, onWake }) {
  const body = document.body;
  const sheet = document.getElementById("sheet");
  const grab = document.getElementById("grab");
  const sheetBody = document.getElementById("sheet-body");
  const chips = document.getElementById("chips");
  let state = "closed";
  let current = null;
  let tourIdx = -1;
  let drag = null;
  let ignoreGrabClick = false;
  let lastOpener = document.querySelector("[data-act=rooms]");
  sheet.inert = true;
  grab.setAttribute("aria-expanded", "false");

  function wide() {
    return window.innerWidth >= 900;
  }

  function sheetPx() {
    if (state === "closed") return 0;
    if (wide()) return 0;
    if (state === "full") return Math.min(window.innerHeight * 0.88, 760);
    return Math.min(window.innerHeight * 0.46, 420);
  }

  function phiBoost() {
    if (wide() || !engine.isPortrait() || state === "closed") return 0;
    return state === "full" ? 0.26 : 0.14;
  }

  function syncUiBox() {
    labels.setUi({
      top: document.getElementById("topbar").offsetHeight + 8,
      dock: document.getElementById("dock").offsetHeight + 18,
      sheet: sheetPx(),
      width: window.innerWidth,
      height: window.innerHeight,
    });
    engine.setSheetBoost(phiBoost());
    onWake();
  }

  function rememberOpener() {
    const ae = document.activeElement;
    if (ae && ae !== document.body && !sheet.contains(ae)) lastOpener = ae;
  }

  function canFocus(el) {
    if (!el || !document.contains(el)) return false;
    if (el.disabled) return false;
    const style = window.getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none") return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    return true;
  }

  function restoreFocus() {
    const fallback = document.querySelector("[data-act=rooms]");
    const target = canFocus(lastOpener) ? lastOpener : fallback;
    target?.focus();
  }

  function setState(next) {
    const wasClosed = state === "closed";
    state = next;
    sheet.dataset.state = next;
    const closed = next === "closed";
    sheet.setAttribute("aria-hidden", closed ? "true" : "false");
    sheet.inert = closed;
    grab.setAttribute("aria-expanded", next === "full" ? "true" : "false");
    body.classList.toggle("sheet-open", !closed);
    if (closed) current = null;
    syncUiBox();
    if (closed && !wasClosed) restoreFocus();
  }

  function fillRoom(room, touring) {
    const photos = room.photos
      .map(
        (slug) =>
          `<a href="${photoSrc(slug, "full", "../")}" data-photo="${slug}" class="photo-link"><img src="${photoSrc(slug, "thumb", "../")}" alt=""></a>`
      )
      .join("");
    const tourBar =
      touring
        ? `<div class="tourbar"><button type="button" class="btn" data-tour="prev">Prev</button><span>Room ${tourIdx + 1} of ${pavilions.length}</span><button type="button" class="btn primary" data-tour="next">${tourIdx === pavilions.length - 1 ? "Finish" : "Next"}</button></div>`
        : "";
    const fly = room.flythrough
      ? `<figure class="flythrough room-fly" data-flythrough data-video-src="${room.flythrough}">
          <img data-poster src="${room.poster.replace(/^photos/, "../photos")}" alt="">
          <video muted loop playsinline poster="${room.poster.replace(/^photos/, "../photos")}" hidden></video>
          <figcaption class="flythrough-note">Fly-through reserved</figcaption>
        </figure>`
      : "";
    sheetBody.innerHTML = `
      ${tourBar}
      <p class="kicker">${room.kicker}</p>
      <h2 id="sheet-title">${room.label}</h2>
      <blockquote class="quote">${room.quote}</blockquote>
      <p>${room.blurb}</p>
      ${fly}
      <p class="actions">
        ${room.video ? `<a class="btn primary" href="${room.video}" target="_blank" rel="noreferrer">${room.videoLabel}</a>` : ""}
        ${room.id === "restoration" || room.id === "plaster" ? `<a class="btn" href="../fireplaces/">Fireplaces and staircases</a>` : ""}
      </p>
      <div class="grid-photos room-grid">${photos}</div>
    `;
    wireFlythrough(sheet);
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
    sheetBody.querySelectorAll("[data-tour]").forEach((el) => {
      el.addEventListener("click", () => {
        const dir = el.getAttribute("data-tour");
        if (dir === "prev") stepTour(tourIdx - 1);
        else stepTour(tourIdx + 1);
      });
    });
  }

  function fillList() {
    sheetBody.innerHTML = `
      <p class="kicker">Showcase rooms</p>
      <h2>Rooms</h2>
      <p>Tap a pavilion on the miniature, or pick one here. Photos are Rob's real SRQ Walls work.</p>
      <ul class="list">
        ${pavilions
          .map(
            (r) =>
              `<li><button type="button" class="row" data-go="${r.id}"><span class="dot" style="--c:${r.color}"></span><span>${r.label}<small>${r.kicker}</small></span></button></li>`
          )
          .join("")}
      </ul>
    `;
    sheetBody.querySelectorAll("[data-go]").forEach((el) => {
      el.addEventListener("click", () => openRoom(el.getAttribute("data-go")));
    });
  }

  function fillContact() {
    sheetBody.innerHTML = `
      <p class="kicker">Contact</p>
      <h2>Let's build something extraordinary.</h2>
      <div class="contact-block">
        <p>Sarasota, FL 34240</p>
        <p><a href="tel:+19419147736">(941) 914-7736</a></p>
        <p><a href="mailto:robert@robertwingate.com">robert@robertwingate.com</a></p>
        <p>Robert Wingate LLC. Also SRQ Walls.</p>
      </div>
    `;
  }

  function focusRoom(room) {
    const target = room._target;
    const sph = room._sph.clone();
    sph.phi += phiBoost();
    sph.phi = Math.min(engine.controls.maxPolarAngle - 0.02, sph.phi);
    engine.flyTo(target, sph, 850);
  }

  function openRoom(id, fromScene) {
    const room = pavilions.find((r) => r.id === id);
    if (!room) return;
    rememberOpener();
    if (tourIdx >= 0 && pavilions[tourIdx].id !== id) tourIdx = -1;
    current = id;
    fillRoom(room, tourIdx >= 0);
    setState(state === "full" ? "full" : "half");
    if (!fromScene) focusRoom(room);
    else focusRoom(room);
    chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.room === id));
  }

  function close() {
    tourIdx = -1;
    current = null;
    setState("closed");
    chips.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
    engine.goHome(false);
  }

  function stepTour(i) {
    if (i < 0) return;
    if (i >= pavilions.length) {
      close();
      return;
    }
    tourIdx = i;
    openRoom(pavilions[i].id);
  }

  pavilions.forEach((r) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.room = r.id;
    b.innerHTML = `<span class="cdot" style="--c:${r.color}"></span>${r.label}`;
    b.addEventListener("click", () => openRoom(r.id));
    chips.appendChild(b);
  });
  [
    ["History", "../history/"],
    ["Fireplaces", "../fireplaces/"],
    ["Classic site", "../b/"],
    ["Plain view", "?plain"],
  ].forEach(([label, href]) => {
    const a = document.createElement("a");
    a.className = "chip link";
    a.href = href;
    a.textContent = label;
    chips.appendChild(a);
  });

  document.getElementById("dock").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const act = btn.getAttribute("data-act");
    if (act === "tour") {
      rememberOpener();
      stepTour(tourIdx < 0 ? 0 : tourIdx + 1);
    }
    if (act === "rooms") {
      rememberOpener();
      tourIdx = -1;
      current = "list";
      fillList();
      setState("half");
    }
    if (act === "home") close();
    if (act === "plain") location.href = "?plain";
    if (act === "contact") {
      rememberOpener();
      tourIdx = -1;
      current = "contact";
      fillContact();
      setState("half");
    }
  });

  document.querySelector("[data-act=close]").addEventListener("click", close);

  grab.addEventListener("pointerdown", (e) => {
    drag = { y0: e.clientY, state, moved: false };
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
      if (dy > 80) {
        if (state === "full") setState("half");
        else close();
      } else if (dy < -80) {
        setState("full");
      }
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
    setState(state === "full" ? "half" : "full");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state !== "closed") close();
  });

  window.addEventListener("resize", syncUiBox);

  return {
    openRoom,
    close,
    tour: stepTour,
    setState,
    state: () => state,
    current: () => current,
    sheetPx,
    syncUiBox,
  };
}
