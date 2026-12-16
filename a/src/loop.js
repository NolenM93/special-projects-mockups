import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { WORLD_WIDTH_PORTRAIT, WORLD_WIDTH_LANDSCAPE } from "./rooms.js";

const SKY = 0xdce8ea;

export function createLoop(canvas, { lowEnd, onPaint }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.touchAction = "none";
  renderer.setClearColor(SKY, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 42, 95);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.minDistance = 4.5;
  controls.maxDistance = 36;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = Math.PI / 2 - 0.18;
  controls.target.set(0, 1.05, 0);
  controls.update();

  const dpr = Math.max(1, window.devicePixelRatio || 1);
  let restPR = Math.min(dpr, 2);
  let movePR = Math.min(dpr, lowEnd ? 1.25 : 2);
  let looping = false;
  let idleFrames = 0;
  let raf = 0;
  let movingInput = false;
  let fly = null;
  let sheetBoost = 0;
  let reduced = false;
  let renders = 0;
  let lastDrawCalls = 0;
  let lastTriangles = 0;
  const moveMs = [];
  let moveSamples = 0;
  let moveAcc = 0;

  const stats = {
    get renders() {
      return renders;
    },
    get looping() {
      return looping;
    },
    get restPR() {
      return restPR;
    },
    get movePR() {
      return movePR;
    },
    get drawCalls() {
      return lastDrawCalls;
    },
    get triangles() {
      return lastTriangles;
    },
    get pixelRatio() {
      return renderer.getPixelRatio();
    },
    avgMs: 0,
    p95Ms: 0,
    lowEnd,
    shadows: renderer.shadowMap.enabled,
  };

  function isPortrait() {
    return window.innerHeight >= window.innerWidth;
  }

  function homeFov() {
    return isPortrait() ? 42 : 32;
  }

  function homeDistance() {
    const fov = homeFov();
    const aspect = Math.max(0.2, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const width = isPortrait() ? WORLD_WIDTH_PORTRAIT : WORLD_WIDTH_LANDSCAPE;
    return width / 2 / (Math.tan((fov * Math.PI) / 180 / 2) * aspect);
  }

  function homeSpherical() {
    const sph = new THREE.Spherical(homeDistance(), 0.9, 0.28);
    sph.phi += sheetBoost;
    sph.phi = Math.min(controls.maxPolarAngle - 0.02, sph.phi);
    return sph;
  }

  function applyCam(target, sph) {
    controls.target.copy(target);
    camera.position.setFromSpherical(sph).add(target);
    camera.lookAt(target);
  }

  function goHome(instant) {
    camera.fov = homeFov();
    camera.updateProjectionMatrix();
    const target = new THREE.Vector3(0, 1.05, 0);
    const sph = homeSpherical();
    if (instant || reduced) {
      applyCam(target, sph);
      wake();
      return;
    }
    flyTo(target, sph, 900);
  }

  function flyTo(target, sph, ms) {
    const fromT = controls.target.clone();
    const fromS = new THREE.Spherical().setFromVector3(camera.position.clone().sub(fromT));
    fly = {
      t0: performance.now(),
      ms: reduced ? 1 : ms,
      fromT,
      toT: target.clone(),
      fromS,
      toS: sph.clone(),
    };
    wake();
  }

  function ease(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function lerpSph(a, b, k) {
    const out = new THREE.Spherical();
    out.radius = a.radius + (b.radius - a.radius) * k;
    out.phi = a.phi + (b.phi - a.phi) * k;
    let d = b.theta - a.theta;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    out.theta = a.theta + d * k;
    return out;
  }

  function draw(moving) {
    renderer.setPixelRatio(moving ? movePR : restPR);
    renderer.render(scene, camera);
    renders += 1;
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
    if (onPaint) onPaint(moving);
  }

  function tick(now) {
    raf = 0;
    let flying = false;
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms);
      const e = ease(k);
      applyCam(
        fly.fromT.clone().lerp(fly.toT, e),
        lerpSph(fly.fromS, fly.toS, e)
      );
      flying = k < 1;
      if (!flying) fly = null;
    }
    const damping = flying ? false : controls.update();
    const moving = movingInput || damping || flying;
    if (moving) {
      idleFrames = 0;
      const t0 = performance.now();
      draw(true);
      const dt = performance.now() - t0;
      moveMs.push(dt);
      if (moveMs.length > 90) moveMs.shift();
      moveAcc += dt;
      moveSamples += 1;
      if (moveSamples >= 30) {
        const avg = moveAcc / moveSamples;
        stats.avgMs = avg;
        const sorted = moveMs.slice().sort((a, b) => a - b);
        stats.p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
        if (avg > 26 && movePR > 1.0) {
          movePR = Math.max(1, +(movePR - 0.25).toFixed(2));
        }
        moveAcc = 0;
        moveSamples = 0;
      }
      looping = true;
      raf = requestAnimationFrame(tick);
      return;
    }
    idleFrames += 1;
    if (idleFrames === 1) {
      draw(false);
    }
    if (idleFrames <= 4) {
      looping = true;
      raf = requestAnimationFrame(tick);
      return;
    }
    looping = false;
  }

  function wake() {
    idleFrames = 0;
    if (!looping) {
      looping = true;
      raf = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    camera.aspect = w / h;
    camera.fov = homeFov();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    wake();
  }

  function setSheetBoost(v) {
    sheetBoost = v;
  }

  function setReduced(v) {
    reduced = v;
  }

  function setMoving(v) {
    movingInput = v;
    if (v) wake();
  }

  function nudgeTheta(d) {
    const t = controls.target.clone();
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(t));
    sph.theta += d;
    applyCam(t, sph);
    wake();
  }

  function camInfo() {
    const t = controls.target;
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(t));
    return {
      x: +camera.position.x.toFixed(3),
      y: +camera.position.y.toFixed(3),
      z: +camera.position.z.toFixed(3),
      tx: +t.x.toFixed(3),
      ty: +t.y.toFixed(3),
      tz: +t.z.toFixed(3),
      fov: camera.fov,
      polar: +sph.phi.toFixed(3),
      azimuth: +sph.theta.toFixed(3),
      dist: +sph.radius.toFixed(3),
    };
  }

  controls.addEventListener("start", () => setMoving(true));
  controls.addEventListener("end", () => setMoving(false));
  controls.addEventListener("change", wake);

  return {
    renderer,
    scene,
    camera,
    controls,
    stats,
    wake,
    resize,
    goHome,
    flyTo,
    homeDistance,
    homeSpherical,
    setSheetBoost,
    setReduced,
    setMoving,
    nudgeTheta,
    camInfo,
    applyCam,
    isPortrait,
  };
}
