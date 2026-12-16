// Pre-rendered orbit frames, drag to spin, in WebGL2.
// Adapted from Nolen's Camper Island (NolenM93/NolenM93.github.io island/).
// Rule: a frame is only ever drawn after it is fully decoded.
import { TRACK } from "./track-data.js";
import { MANIFEST } from "../media/manifest.js";
import { ROOMS } from "../../shared/js/catalog.js";
import { wireFlythrough } from "../../shared/js/flythrough.js";
import { openLightbox, photoSrc } from "../../shared/js/lightbox.js";

const body = document.body;
if (body.className !== "booting") {
  window.__islandReady = true;
} else {
  try {
    boot();
  } catch (err) {
    console.error(err);
    body.className = "plain";
  }
}

wireFlythrough();
wirePageGalleries();

function boot() {
  const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = reduceMQ.matches;
  const smallMQ = matchMedia("(max-width: 760px)");
  const phone = smallMQ.matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const hint = document.querySelector(".hint-text");
  if (coarse && hint) hint.textContent = "drag to rotate, tap a room";

  const N = TRACK.n;
  const LAST = N - 1;
  const wrap = (p) => ((p % N) + N) % N;
  const circDist = (a, b) => {
    const d = Math.abs(wrap(a) - wrap(b));
    return Math.min(d, N - d);
  };
  const pairAt = (p) => {
    const q = wrap(p);
    const a = Math.floor(q);
    return { a, b: (a + 1) % N, f: q - a, q };
  };
  const fully = () => loadedMax >= LAST || !!(blobs && blobs[LAST]);
  const SET = phone ? MANIFEST.m : MANIFEST.d;
  const FW = SET.w;
  const FH = SET.h;
  const POOL = phone ? 10 : 14;
  const AHEAD = phone ? 16 : 18;
  const BEHIND = phone ? 6 : 8;
  const MAXDEC = phone ? 3 : 4;
  const MAXV = phone ? 90 : 110;
  const PACK_WORKERS = 2;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

  const stage = document.getElementById("stage");
  const canvas = document.createElement("canvas");
  stage.appendChild(canvas);
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: "high-performance",
    desynchronized: true,
    preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error("no webgl2");
  gl.clearColor(197 / 255, 213 / 255, 216 / 255, 1);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    body.className = "plain";
  });

  const vs = `#version 300 es
    in vec2 p; out vec2 vS;
    void main(){ vS = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const fs = `#version 300 es
    precision highp float;
    in vec2 vS; out vec4 o;
    uniform sampler2D uA, uB, uStill;
    uniform float uMix, uStillMix, uFade, uSharpF, uSharpS;
    uniform vec2 uC, uS;
    vec3 sharp(sampler2D t, vec2 uv, float k){
      vec2 px = 1.0 / vec2(textureSize(t, 0));
      vec3 c = texture(t, uv).rgb;
      if (k <= 0.0) return c;
      vec3 b = 0.25 * (texture(t, uv + vec2(px.x, 0.0)).rgb + texture(t, uv - vec2(px.x, 0.0)).rgb
                     + texture(t, uv + vec2(0.0, px.y)).rgb + texture(t, uv - vec2(0.0, px.y)).rgb);
      return c + (c - b) * k;
    }
    void main(){
      vec2 s = vec2(vS.x, 1.0 - vS.y);
      vec2 uv = uC + (s - 0.5) * uS;
      vec3 col;
      if (uStillMix > 0.999) {
        col = sharp(uStill, uv, uSharpS);
      } else {
        vec3 f = sharp(uA, uv, uSharpF);
        if (uMix > 0.001) f = mix(f, sharp(uB, uv, uSharpF), uMix);
        col = uStillMix < 0.001 ? f : mix(f, sharp(uStill, uv, uSharpS), uStillMix);
      }
      float a = 1.0;
      if (uFade > 0.0) {
        a = smoothstep(0.0, uFade, uv.y) * (1.0 - smoothstep(1.0 - uFade * 0.6, 1.0, uv.y));
        a *= smoothstep(0.0, 0.015, uv.x) * (1.0 - smoothstep(0.985, 1.0, uv.x));
      }
      vec3 haze = vec3(0.773, 0.835, 0.847);
      o = vec4(mix(haze, clamp(col, 0.0, 1.0), a), 1.0);
    }`;
  function sh(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ["uA", "uB", "uStill", "uMix", "uStillMix", "uFade", "uSharpF", "uSharpS", "uC", "uS"]) {
    U[n] = gl.getUniformLocation(prog, n);
  }
  gl.uniform1i(U.uA, 0);
  gl.uniform1i(U.uB, 1);
  gl.uniform1i(U.uStill, 2);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

  function newTex() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function texFromBitmap(bm) {
    const t = newTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bm);
    return t;
  }
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const t = newTex();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, FW, FH);
    pool.push({ t, frame: -1, used: 0 });
  }
  const blank = newTex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([197, 213, 216, 255]));
  let useClock = 0;

  const blobs = new Array(N).fill(null);
  const bitmaps = new Array(N).fill(null);
  const decoding = new Set();
  let loadedMax = -1; // used by fully() / wrap once the whole orbit is in
  let packsDone = 0;
  let uploadsThisFrame = 0;
  const perf = { dragDt: [], uploads: 0, holds: 0, drawMs: [] };
  const progress = document.getElementById("progress");

  async function fget(u) {
    for (let k = 0; ; k++) {
      try {
        const r = await fetch(u);
        if (!r.ok) throw new Error(u);
        return r;
      } catch (e) {
        if (k >= 2) throw e;
        await new Promise((res) => setTimeout(res, 400 * (k + 1)));
      }
    }
  }
  async function ingestPack(pk, count = true) {
    try {
      const buf = await (await fget(pk.u)).arrayBuffer();
      let off = 0;
      for (let k = 0; k < pk.len.length; k++) {
        blobs[pk.first + k] = new Blob([buf.slice(off, off + pk.len[k])], { type: "image/webp" });
        off += pk.len[k];
      }
      while (loadedMax + 1 < N && blobs[loadedMax + 1]) loadedMax++;
      if (blobs.every(Boolean)) loadedMax = LAST;
      if (count) {
        packsDone++;
        if (progress) {
          const total = SET.packs.length || 1;
          progress.firstElementChild.textContent = `Loading the model ${Math.round((packsDone / total) * 100)}%`;
          progress.classList.toggle("done", SET.packs.length === 0 || packsDone >= SET.packs.length);
        }
      }
      dirty = true;
      return true;
    } catch (e) {
      console.warn("pack failed", pk.u);
      return false;
    }
  }
  async function loadPacks() {
    const packs = SET.packs;
    if (!packs.length) return;
    const failed = [];
    // First pack with the still so the spin can start from the home angle.
    if (!(await ingestPack(packs[0]))) failed.push(packs[0]);
    dirty = true;
    let next = 1;
    const worker = async () => {
      while (next < packs.length) {
        const pk = packs[next++];
        if (!(await ingestPack(pk))) failed.push(pk);
      }
    };
    await Promise.all(Array.from({ length: PACK_WORKERS }, () => worker()));
    for (let attempt = 0; attempt < 3 && failed.length; attempt++) {
      await new Promise((res) => setTimeout(res, 500 * (attempt + 1)));
      const leftover = [];
      for (const pk of failed) {
        if (!(await ingestPack(pk))) leftover.push(pk);
      }
      failed.splice(0, failed.length, ...leftover);
    }
    if (progress && failed.length) {
      progress.classList.add("done");
    }
  }
  function manageBitmaps(center, dirn) {
    const c = Math.round(wrap(center));
    const behind = dirn >= 0 ? BEHIND : AHEAD;
    const ahead = dirn >= 0 ? AHEAD : BEHIND;
    const keep = new Set();
    for (let d = -behind - 4; d <= ahead + 4; d++) keep.add(wrap(c + d));
    for (let i = 0; i < N; i++) {
      if (bitmaps[i] && !keep.has(i)) {
        bitmaps[i].close();
        bitmaps[i] = null;
      }
    }
    if (decoding.size >= MAXDEC) return;
    const order = [];
    for (let d = -behind; d <= ahead; d++) {
      const i = wrap(c + d);
      if (blobs[i] && !bitmaps[i] && !decoding.has(i)) order.push(i);
    }
    order.sort((a, b) => circDist(a, c) - circDist(b, c));
    for (const i of order) {
      if (decoding.size >= MAXDEC) break;
      decoding.add(i);
      createImageBitmap(blobs[i], { premultiplyAlpha: "none" })
        .then((bm) => {
          decoding.delete(i);
          if (circDist(i, pos) > AHEAD + BEHIND + 6) bm.close();
          else bitmaps[i] = bm;
          dirty = true;
        })
        .catch(() => {
          decoding.delete(i);
        });
    }
  }
  function slotFor(i, keep, force) {
    i = wrap(i);
    let s = pool.find((x) => x.frame === i);
    if (s) {
      s.used = ++useClock;
      return s;
    }
    if (!bitmaps[i]) return null;
    const budget = dragging ? 1 : 2;
    if (!force && uploadsThisFrame >= budget) return null;
    s = null;
    for (const x of pool) {
      if (x.frame === keep) continue;
      if (!s || x.used < s.used) s = x;
    }
    gl.bindTexture(gl.TEXTURE_2D, s.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bitmaps[i]);
    s.frame = i;
    uploadsThisFrame++;
    perf.uploads++;
    s.used = ++useClock;
    return s;
  }
  const poolHas = (i) => pool.some((x) => x.frame === wrap(i));
  const hasFrame = (i) => !!(bitmaps[wrap(i)] || poolHas(i));
  function showable(p) {
    const { a, b } = pairAt(p);
    return hasFrame(a) || hasFrame(b);
  }
  function nextShowable(from, dir, maxDist) {
    const step = 0.25;
    const lim = Math.max(step, maxDist);
    for (let d = step; d <= lim + 1e-6; d += step) {
      const t = from + dir * d;
      if (showable(t)) return t;
    }
    return null;
  }
  function pickDrawable(p) {
    const { a, b, f } = pairAt(p);
    if (hasFrame(a) && hasFrame(b) && a !== b) return { a, b, mix: f, shown: wrap(p) };
    if (hasFrame(a)) return { a, b: a, mix: 0, shown: a };
    if (hasFrame(b)) return { a: b, b: b, mix: 0, shown: b };
    return null;
  }

  let stillTex = blank;
  let stillReady = false;
  async function fetchBitmap(u) {
    const r = await fget(u);
    return createImageBitmap(await r.blob(), { premultiplyAlpha: "none" });
  }
  async function loadStill() {
    const bm = await fetchBitmap(SET.still);
    stillTex = texFromBitmap(bm);
    bm.close();
    stillReady = true;
    dirty = true;
    if (!phone && MANIFEST.stillHi && MANIFEST.stillHi !== SET.still && canvas.width > 1600) {
      fetchBitmap(MANIFEST.stillHi)
        .then((hi) => {
          const t = texFromBitmap(hi);
          hi.close();
          stillTex = t;
          dirty = true;
        })
        .catch(() => {});
    }
  }

  let target = 0;
  let pos = 0;
  let vel = 0;
  let dragging = false;
  let sm = 1;
  let lastInteract = performance.now();
  const view = { cx: 0.5, cy: 0.5, z: 1 };
  let dirty = true;
  let shownPos = 0;
  let busy = false;
  let userActed = false;
  let W = innerWidth;
  let H = innerHeight;
  const tall = () => W / H < 0.9;
  const PADZ = 0.975;

  function visible() {
    const va = W / H;
    const ia = 16 / 9;
    if (tall()) {
      const sx = 0.82;
      return { sx, sy: (sx * ia) / va };
    }
    const f = va >= ia ? { sx: 1, sy: ia / va } : { sx: va / ia, sy: 1 };
    return { sx: f.sx * PADZ, sy: f.sy * PADZ };
  }
  function islandX(p) {
    if (!TRACK.islandX) return 0.5;
    const { a, b, f } = pairAt(p);
    return lerp(TRACK.islandX[a], TRACK.islandX[b], f);
  }
  function homeView() {
    return { cx: tall() ? islandX(pos) : 0.5, cy: tall() ? 0.52 : 0.48, z: 1 };
  }
  function effective() {
    const v = visible();
    const sx = v.sx / view.z;
    const sy = v.sy / view.z;
    let cx = view.cx;
    let cy = view.cy;
    if (!tall()) {
      cx = sx < 1 ? clamp(cx, sx / 2, 1 - sx / 2) : 0.5;
      cy = sy < 1 ? clamp(cy, sy / 2, 1 - sy / 2) : 0.5;
    }
    return { cx, cy, sx, sy };
  }
  function toScreen(p, e = effective()) {
    return [((p[0] - e.cx) / e.sx + 0.5) * W, ((p[1] - e.cy) / e.sy + 0.5) * H];
  }

  const OFF = {
    theming: { d: [-80, -90], m: [-40, -70] },
    plaster: { d: [20, -120], m: [0, -80] },
    restoration: { d: [90, -70], m: [50, -64] },
    residential: { d: [100, 20], m: [40, 50] },
    textures: { d: [-90, 40], m: [-20, 60] },
  };
  const spots = {};
  const svg = document.getElementById("leaders");
  const NS = "http://www.w3.org/2000/svg";
  document.querySelectorAll("[data-hotspot]").forEach((el) => {
    const id = el.dataset.hotspot;
    const line = document.createElementNS(NS, "line");
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("r", "3.5");
    svg.append(line, dot);
    spots[id] = { id, el, line, dot, vis: true };
    el.addEventListener("click", () => activate(id));
    el.addEventListener("mouseenter", () => {
      el.classList.add("is-hot");
      touch();
    });
    el.addEventListener("mouseleave", () => el.classList.remove("is-hot"));
    el.addEventListener("focus", touch);
  });
  function spotPos(id, p = shownPos) {
    const t = TRACK.hotspots[id];
    if (!t) return { p: [0.5, 0.5], vis: false };
    const { a, b, f, q } = pairAt(p);
    const visArr = t.vis || [];
    return {
      p: [lerp(t.pts[a][0], t.pts[b][0], f), lerp(t.pts[a][1], t.pts[b][1], f)],
      vis: visArr.length ? !!visArr[Math.round(q) % N] : true,
    };
  }
  let frameNo = 0;
  function updateLabels() {
    const e = effective();
    const small = smallMQ.matches;
    for (const id in spots) {
      const s = spots[id];
      const sp = spotPos(id);
      let [ax, ay] = toScreen(sp.p, e);
      if (!s.size || frameNo % 90 === 0) s.size = [s.el.offsetWidth || s.size?.[0] || 90, s.el.offsetHeight || s.size?.[1] || 42];
      const o = (OFF[id] || { d: [0, -70], m: [0, -50] })[small ? "m" : "d"];
      let lx = ax + o[0];
      let ly = ay + o[1];
      const mx = s.size[0] / 2 + 10;
      const my = s.size[1] / 2 + 8;
      lx = clamp(lx, mx, W - mx);
      ly = clamp(ly, my + 70, H - my - 80);
      const off = ax < -20 || ax > W + 20 || ay < -20 || ay > H + 20;
      const hidden = !sp.vis || off;
      if (hidden !== s.hid) {
        s.hid = hidden;
        s.el.hidden = hidden;
        s.line.style.display = s.dot.style.display = hidden ? "none" : "";
      }
      if (hidden) continue;
      s.el.style.transform = `translate(${Math.round(lx - s.size[0] / 2)}px, ${Math.round(ly - s.size[1] / 2)}px)`;
      s.line.setAttribute("x1", ax);
      s.line.setAttribute("y1", ay);
      s.line.setAttribute("x2", lx);
      s.line.setAttribute("y2", ly);
      s.dot.setAttribute("cx", ax);
      s.dot.setAttribute("cy", ay);
    }
  }
  function hitTest(x, y) {
    const e = effective();
    let best = null;
    let bd = 1e9;
    for (const id in spots) {
      const sp = spotPos(id);
      if (!sp.vis) continue;
      const [sx, sy] = toScreen(sp.p, e);
      const r = (0.05 / e.sx) * W;
      const d = Math.hypot(sx - x, sy - y);
      if (d < r && d < bd) {
        bd = d;
        best = id;
      }
    }
    return best;
  }
  function touch() {
    lastInteract = performance.now();
  }

  const tweens = [];
  function tween(dur, fn, ez = ease, kind = "") {
    return new Promise((res) => {
      if (reduced || dur <= 0) {
        fn(1);
        dirty = true;
        res();
        return;
      }
      tweens.push({ t0: performance.now(), dur, fn, res, ez, kind });
    });
  }
  function cancelTweens(kind) {
    for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].kind === kind) {
      tweens[i].res();
      tweens.splice(i, 1);
    }
  }
  function runTweens(now) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = Math.min(1, (now - tw.t0) / tw.dur);
      tw.fn(tw.ez(k));
      dirty = true;
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.res();
      }
    }
  }
  function viewTo(t, dur = 900, ez = ease) {
    const s = { ...view };
    return tween(dur, (k) => {
      view.cx = lerp(s.cx, t.cx, k);
      view.cy = lerp(s.cy, t.cy, k);
      view.z = lerp(s.z, t.z, k);
    }, ez, "view");
  }
  async function spinTo(f, dur = 900) {
    cancelTweens("home");
    cancelTweens("teaser");
    const s = target;
    let f2 = fully() ? wrap(f) : clamp(f, 0, Math.max(0, loadedMax));
    if (fully() && f2 - s > N / 2) f2 -= N;
    if (fully() && s - f2 > N / 2) f2 += N;
    await tween(dur, (k) => {
      target = lerp(s, f2, k);
    }, ease, "spin");
  }

  let down = null;
  let lastX = 0;
  let lastT = 0;
  function startDrag(e, fromLabel) {
    if (busy) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), fromLabel };
    lastX = e.clientX;
    lastT = down.t;
    dragging = true;
    vel = 0;
    userActed = true;
    touch();
    cancelTweens("home");
    cancelTweens("teaser");
    if (!fromLabel) canvas.setPointerCapture(e.pointerId);
  }
  canvas.addEventListener("pointerdown", (e) => startDrag(e, false));
  document.getElementById("labels").addEventListener("pointerdown", (e) => {
    if (e.target.closest(".hotspot") && e.isPrimary) startDrag(e, true);
  });
  function onMove(e) {
    if (down && down.fromLabel && !down.cap) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return;
      down.cap = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {}
      lastX = down.x;
      lastT = performance.now();
    }
    if (e.pointerType === "mouse") {
      if (!down) {
        const id = hitTest(e.clientX, e.clientY);
        stage.classList.toggle("hovering", !!id);
        for (const k in spots) spots[k].el.classList.toggle("is-hot", k === id);
        if (id) touch();
      }
    }
    if (!down || !dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    // Drag right advances the orbit (into frames that load first). Wrap handles the other way.
    const k = (LAST * 1.15) / Math.max(W, 360);
    const d = dx * k;
    target += d;
    const dt = Math.max(1, now - lastT) / 1000;
    vel = lerp(vel, d / dt, 0.4);
    lastX = e.clientX;
    lastT = now;
    touch();
    dirty = true;
  }
  canvas.addEventListener("pointermove", onMove);
  const endDrag = (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    const fromLabel = down.fromLabel;
    down = null;
    dragging = false;
    dirty = true;
    if (performance.now() - lastT > 90) vel = 0;
    vel = clamp(vel, -150, 150);
    touch();
    if (moved < 7 && dt < 600) {
      vel = 0;
      if (fromLabel) return;
      const id = hitTest(e.clientX, e.clientY);
      if (id) activate(id);
    }
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  document.getElementById("labels").addEventListener("pointerup", endDrag);
  document.getElementById("labels").addEventListener("pointercancel", endDrag);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeRoom();
    if (!document.body.classList.contains("room-open") && document.activeElement === document.body) {
      if (e.key === "ArrowLeft") {
        touch();
        spinTo(fully() ? target - 10 : clamp(target - 10, 0, LAST), 600);
      }
      if (e.key === "ArrowRight") {
        touch();
        spinTo(fully() ? target + 10 : clamp(target + 10, 0, LAST), 600);
      }
    }
  });

  function bestFrameFor(id) {
    const t = TRACK.hotspots[id];
    if (!t) return 0;
    let best = 0;
    let score = -1;
    for (let i = 0; i < t.pts.length; i++) {
      if (t.vis && !t.vis[i]) continue;
      const p = t.pts[i];
      const s = 1 - Math.hypot(p[0] - 0.5, p[1] - 0.48);
      if (s > score) {
        score = s;
        best = i;
      }
    }
    return best;
  }

  async function activate(id) {
    if (busy) return;
    busy = true;
    vel = 0;
    userActed = true;
    touch();
    cancelTweens("home");
    cancelTweens("teaser");
    if (!spotPos(id).vis) await spinTo(bestFrameFor(id), 1100);
    openRoom(id);
    await viewTo({ ...spotPos(id).p && { cx: spotPos(id).p[0], cy: spotPos(id).p[1], z: 1.18 } }, 700);
    busy = false;
  }

  function render() {
    const e = effective();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const q = wrap(pos);
    const effStill = userActed ? 0 : sm * clamp(1 - q / 0.6, 0, 1);
    let mix = 0;
    let sharpF = 0;
    if (effStill < 0.999) {
      const pick = pickDrawable(pos);
      if (!pick) return false;
      shownPos = pick.shown;
      const sa = slotFor(pick.a, pick.b, true);
      if (!sa) return false;
      const sb = pick.mix > 0.001 ? slotFor(pick.b, pick.a, true) : sa;
      if (!sb) return false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sa.t);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, sb.t);
      mix = pick.mix;
      // Unsharp at rest for retina. Skip it while spinning so the larger backing store stays at 60fps.
      sharpF = dragging || Math.abs(vel) > 12 ? 0 : 0.3;
    } else {
      shownPos = pos;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, blank);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, blank);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, stillTex);
    gl.uniform1f(U.uMix, mix);
    gl.uniform1f(U.uStillMix, effStill);
    gl.uniform1f(U.uFade, tall() ? 0.14 : 0);
    gl.uniform1f(U.uSharpF, sharpF);
    gl.uniform1f(U.uSharpS, 0.12);
    gl.uniform2f(U.uC, e.cx, e.cy);
    gl.uniform2f(U.uS, e.sx, e.sy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
  function resize() {
    W = innerWidth;
    H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr);
    const ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    body.classList.toggle("small-screen", smallMQ.matches);
    body.classList.toggle("tall", tall());
    if (!busy) Object.assign(view, homeView());
    if (stillReady) {
      if (render()) {
        updateLabels();
        dirty = false;
      } else dirty = true;
    } else dirty = true;
  }
  addEventListener("resize", resize);
  reduceMQ.addEventListener?.("change", (e) => {
    reduced = e.matches;
    dirty = true;
  });

  let raf = 0;
  let last = performance.now();
  let ready = false;
  let teased = false;
  let skip = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    const frameDtMs = now - last;
    last = now;
    frameNo++;
    uploadsThisFrame = 0;
    if (dragging) {
      perf.dragDt.push(frameDtMs);
      if (perf.dragDt.length > 240) perf.dragDt.shift();
    }
    runTweens(now);
    if (!busy) {
      if (!dragging && Math.abs(vel) > 0.3) {
        target += vel * dt;
        vel *= Math.exp(-dt * 4.2);
        touch();
      }
    }
    while (target - pos > N / 2) target -= N;
    while (pos - target > N / 2) target += N;
    let delta = target - pos;
    if (Math.abs(delta) > 0.002) {
      delta *= dragging ? damp(28, dt) : damp(16, dt);
      const mx = MAXV * dt;
      delta = clamp(delta, -mx, mx);
      let cand = pos + delta;
      let ok = false;
      for (const f of [1, 0.6, 0.3]) {
        cand = pos + delta * f;
        if (showable(cand)) {
          ok = true;
          break;
        }
      }
      if (ok) {
        pos = cand;
        dirty = true;
      } else {
        const dir = Math.sign(delta) || 1;
        const skip = nextShowable(pos, dir, Math.max(8, Math.abs(target - pos)));
        if (skip != null) {
          pos = skip;
          dirty = true;
        } else perf.holds++;
      }
    } else if (pos !== target && showable(target)) {
      pos = target;
      dirty = true;
    }
    pos = wrap(pos);
    const dirn = vel !== 0 ? Math.sign(vel) : Math.sign(target - pos);
    manageBitmaps(pos, dirn || 1);
    const qNow = wrap(pos);
    const wantStill = !userActed && !dragging && !busy && qNow < 0.8;
    const canLeave = showable(pos) || sm < 1;
    const want = wantStill ? 1 : canLeave ? 0 : 1;
    if (Math.abs(sm - want) > 0.001) {
      sm = clamp(sm + Math.sign(want - sm) * dt * (want ? 4.5 : 8), 0, 1);
      dirty = true;
    }
    if (!reduced && !userActed && !teased && ready && loadedMax >= Math.min(20, LAST) && !tweens.length && now > 1800) {
      teased = true;
      const amp = Math.min(12, LAST * 0.2);
      tween(2800, (k) => {
        target = amp * Math.sin(Math.PI * k) * (1 - 0.2 * k);
      }, (k) => k, "teaser");
    }
    // Stay where the visitor left the orbit. No snap-back to frame 0.
    if (tall() && !busy) {
      const hx = islandX(pos);
      if (Math.abs(view.cx - hx) > 0.0004) {
        view.cx = lerp(view.cx, hx, damp(4, dt));
        dirty = true;
      }
    }
    const restOnly = !dragging && !tweens.length && Math.abs(pos - target) < 0.01 && sm >= 0.999;
    if (!(restOnly && (skip++ & 1)) && dirty && stillReady) {
      const t0 = performance.now();
      if (render()) {
        if (!dragging || frameNo % 2 === 0) updateLabels();
        dirty = false;
        perf.drawMs.push(performance.now() - t0);
        if (perf.drawMs.length > 120) perf.drawMs.shift();
        if (!ready) {
          ready = true;
          onReady();
        }
      }
    }
    // After the required frame has used the upload budget, fill leftover slots.
    const nxt = Math.round(pos) + (dirn || 1);
    for (const k of [0, 1, 2, 3, 4]) {
      const i = wrap(nxt + (dirn || 1) * k);
      if (bitmaps[i] && !poolHas(i)) {
        slotFor(i, Math.round(wrap(pos)), false);
        break;
      }
    }
  }
  function onReady() {
    window.__islandReady = true;
    body.className = "island" + (smallMQ.matches ? " small-screen" : "") + (tall() ? " tall" : "");
  }
  function payloadBytes() {
    return SET.packs.reduce((n, p) => n + p.len.reduce((a, b) => a + b, 0), 0);
  }
  window.__orbitStats = () => {
    const dts = perf.dragDt;
    const avg = dts.length ? dts.reduce((a, b) => a + b, 0) / dts.length : 0;
    const draw = perf.drawMs;
    const drawAvg = draw.length ? draw.reduce((a, b) => a + b, 0) / draw.length : 0;
    return {
      texture: [FW, FH],
      canvas: [canvas.width, canvas.height],
      css: [W, H],
      dpr: devicePixelRatio || 1,
      phone,
      payloadBytes: payloadBytes(),
      dragFrames: dts.length,
      dragAvgMs: +avg.toFixed(2),
      dragOver18ms: dts.filter((x) => x > 18).length,
      fpsEst: avg ? +(1000 / avg).toFixed(1) : 0,
      drawAvgMs: +drawAvg.toFixed(2),
      uploads: perf.uploads,
      holds: perf.holds,
      decoded: bitmaps.filter(Boolean).length,
      poolHot: pool.filter((x) => x.frame >= 0).length,
    };
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      last = performance.now();
      dirty = true;
      raf = requestAnimationFrame(frame);
    }
  });

  document.querySelectorAll("[data-open-room]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const id = el.getAttribute("data-open-room");
      if (body.classList.contains("island")) activate(id);
      else openRoom(id);
    });
  });

  const navRooms = { theming: "theming", finishes: "textures", craft: "restoration" };
  document.querySelectorAll(".nav a[href^='#']").forEach((el) => {
    el.addEventListener("click", (e) => {
      const island = body.classList.contains("island") || body.classList.contains("booting");
      if (!island) return;
      const id = (el.getAttribute("href") || "").replace("#", "");
      if (id === "about" || id === "contact") {
        e.preventDefault();
        location.href = "?plain#" + id;
        return;
      }
      const room = navRooms[id];
      if (room) {
        e.preventDefault();
        activate(room);
      }
    });
  });

  resize();
  loadPacks().catch((e) => console.warn(e));
  loadStill()
    .then(() => {
      dirty = true;
      raf = requestAnimationFrame(frame);
    })
    .catch((e) => {
      console.error(e);
      body.className = "plain";
    });
}

function roomById(id) {
  return ROOMS.find((r) => r.id === id);
}

function openRoom(id) {
  const room = roomById(id);
  const panel = document.getElementById("room-panel");
  if (!room || !panel) return;
  fillRoomPanel(panel, room);
  document.body.classList.add("room-open");
  panel.hidden = false;
  const back = document.getElementById("room-backdrop");
  if (back) back.hidden = false;
  panel.querySelector(".room-close")?.focus();
  wireFlythrough(panel);
}

function closeRoom() {
  const panel = document.getElementById("room-panel");
  document.body.classList.remove("room-open");
  if (panel) panel.hidden = true;
  const back = document.getElementById("room-backdrop");
  if (back) back.hidden = true;
}

function fillRoomPanel(panel, room) {
  const photos = room.photos;
  const thumbs = photos
    .map(
      (slug) =>
        `<a href="${photoSrc(slug, "full", "../")}" data-photo="${slug}" class="photo-link"><img src="${photoSrc(slug, "thumb", "../")}" alt=""></a>`
    )
    .join("");
  panel.innerHTML = `
    <div class="room-head">
      <p class="kicker">${room.kicker}</p>
      <h2 id="room-title">${room.label}</h2>
      <button type="button" class="room-close btn" aria-label="Close gallery">Close</button>
    </div>
    <div class="room-body">
      <figure class="flythrough room-fly" data-flythrough data-video-src="${room.flythrough}">
        <img data-poster src="${room.poster.replace(/^photos/, "../photos")}" alt="">
        <video muted loop playsinline poster="${room.poster.replace(/^photos/, "../photos")}" hidden></video>
        <figcaption class="flythrough-note">Fly-through reserved</figcaption>
      </figure>
      <blockquote class="quote">${room.quote}</blockquote>
      <p><a class="btn" href="${room.video}" target="_blank" rel="noreferrer">${room.videoLabel}</a></p>
      <div class="grid-photos room-grid">${thumbs}</div>
    </div>
  `;
  panel.querySelector(".room-close").addEventListener("click", closeRoom);
  panel.querySelectorAll("[data-photo]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openLightbox(photos, el.getAttribute("data-photo"), {
        rootRel: "../",
        video: room.video,
        videoLabel: room.videoLabel,
      });
    });
  });
}

function wirePageGalleries() {
  document.getElementById("room-backdrop")?.addEventListener("click", closeRoom);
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
}

window.__spRooms = { openRoom, closeRoom };
