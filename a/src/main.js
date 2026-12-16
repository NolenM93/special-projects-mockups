import * as THREE from "three";
import { pavilionList, DECK_Y } from "./rooms.js";
import { createLoop } from "./loop.js";
import { loadTextures, buildWorld } from "./world.js";
import { createLabels } from "./labels.js";
import { createUI } from "./ui.js";
import { wireFlythrough } from "../../shared/js/flythrough.js";
import { openLightbox } from "../../shared/js/lightbox.js";
import { ROOMS } from "../../shared/js/catalog.js";

const body = document.body;
const wantPlain = /[?&](plain|list)\b/.test(location.search);
let webgl = false;
try {
  const c = document.createElement("canvas");
  webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
} catch {
  webgl = false;
}

wireFlythrough();
wirePlainGalleries();

if (!webgl || wantPlain || body.className === "plain") {
  body.className = "plain";
  window.SP3D = fallbackHook();
} else {
  boot().catch((err) => {
    console.error(err);
    body.className = "plain";
    window.SP3D = fallbackHook();
  });
}

function fallbackHook() {
  return {
    ready: true,
    mode: "plain",
    info: () => ({ renders: 0, drawCalls: 0, triangles: 0, idle: true }),
    home: () => {},
    cam: () => ({}),
    idleRenders: async () => 0,
    sampleMove: async () => ({ avgMs: 0, p95Ms: 0 }),
  };
}

async function boot() {
  const lowEnd =
    matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = document.getElementById("stage");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Special Projects coastal miniature");
  stage.appendChild(canvas);

  let labels;
  let ui;
  const engine = createLoop(canvas, {
    lowEnd,
    onPaint: () => {
      if (labels) labels.paint(ui?.current());
    },
  });
  engine.setReduced(reduced);

  const loader = new THREE.TextureLoader();
  const textures = await loadTextures(loader);
  const world = buildWorld(engine.scene, textures, { lowEnd });

  world.pavilions.forEach((spec) => {
    const cx = Math.sin(spec.angle) * spec.radius;
    const cz = Math.cos(spec.angle) * spec.radius;
    spec._target = new THREE.Vector3(cx, DECK_Y + 0.85, cz);
    const sph = new THREE.Spherical();
    sph.radius = 6.4;
    sph.phi = 1.02;
    sph.theta = spec.angle;
    spec._sph = sph;
  });

  labels = createLabels(document.getElementById("labels"), engine.camera, world.anchors);
  ui = createUI({
    pavilions: world.pavilions,
    engine,
    labels,
    onWake: () => engine.wake(),
  });

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!down) return;
    const dt = performance.now() - down.t;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (dt > 450 || dist > 8) return;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, engine.camera);
    const hit = ray.intersectObjects(world.hit, false)[0];
    if (hit?.object.userData.roomId) ui.openRoom(hit.object.userData.roomId, true);
  });

  labels.els.forEach((el, id) => {
    el.addEventListener("click", () => ui.openRoom(id));
  });

  engine.resize();
  ui.syncUiBox();
  engine.goHome(true);
  engine.wake();
  window.__islandReady = true;
  body.className = "ready";
  document.getElementById("loader")?.setAttribute("hidden", "");

  const hash = location.hash.replace("#", "");
  const deepLink = hash && pavilionList().some((r) => r.id === hash);
  const teaserTimers = [];
  function cancelTeaser() {
    while (teaserTimers.length) clearTimeout(teaserTimers.pop());
  }
  if (!reduced && !navigator.webdriver && !deepLink) {
    teaserTimers.push(
      setTimeout(() => {
        engine.nudgeTheta(0.55);
        teaserTimers.push(setTimeout(() => engine.goHome(false), 900));
      }, 600)
    );
  }
  ["pointerdown", "wheel", "keydown", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, cancelTeaser, { passive: true });
  });
  const openRoom = ui.openRoom.bind(ui);
  ui.openRoom = (id, fromScene) => {
    cancelTeaser();
    openRoom(id, fromScene);
  };

  window.addEventListener("resize", () => {
    engine.resize();
    ui.syncUiBox();
    labels.measure();
    engine.wake();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) engine.wake();
  });

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    body.className = "plain";
  });

  if (deepLink) {
    setTimeout(() => ui.openRoom(hash), 50);
  }

  window.SP3D = {
    ready: true,
    mode: "gl",
    info() {
      return {
        ...engine.stats,
        drawCalls: engine.stats.drawCalls,
        triangles: engine.stats.triangles,
        restPR: engine.stats.restPR,
        movePR: engine.stats.movePR,
        pixelRatio: engine.stats.pixelRatio,
        looping: engine.stats.looping,
        lowEnd,
        shadows: engine.stats.shadows,
        labelOverlaps: labels.overlaps(),
        avgMs: engine.stats.avgMs,
        p95Ms: engine.stats.p95Ms,
        renders: engine.stats.renders,
      };
    },
    home(instant = false) {
      ui.close();
      engine.goHome(instant);
    },
    cam() {
      return engine.camInfo();
    },
    openRoom(id) {
      ui.openRoom(id);
    },
    tour(i) {
      ui.tour(i);
    },
    closeSheet() {
      ui.close();
    },
    sheet(state) {
      ui.setState(state);
    },
    wake: () => engine.wake(),
    async idleRenders(ms = 2000) {
      const start = engine.stats.renders;
      await new Promise((r) => setTimeout(r, ms));
      return engine.stats.renders - start;
    },
    async sampleMove(n = 40) {
      const times = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        engine.nudgeTheta(0.045);
        await new Promise((r) => requestAnimationFrame(r));
        times.push(performance.now() - t0);
      }
      engine.setMoving(false);
      times.sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      return {
        avgMs: +avg.toFixed(2),
        p95Ms: +times[Math.min(times.length - 1, Math.floor(times.length * 0.95))].toFixed(2),
        frames: times.length,
        ...window.SP3D.info(),
      };
    },
  };
}

function wirePlainGalleries() {
  ROOMS.forEach((room) => {
    document.querySelectorAll(`[data-gallery="${room.id}"] [data-photo]`).forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        openLightbox(room.photos, el.getAttribute("data-photo"), {
          rootRel: "../",
          video: room.video,
          videoLabel: room.videoLabel,
        });
      });
    });
  });
  document.querySelectorAll("[data-open-room]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (el.hasAttribute("data-photo")) return;
      e.preventDefault();
      const id = el.getAttribute("data-open-room");
      if (window.SP3D?.openRoom && window.SP3D.mode === "gl" && body.classList.contains("ready")) {
        window.SP3D.openRoom(id);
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
