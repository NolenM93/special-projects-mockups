import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pavilionList, DECK_Y } from "./rooms.js";

const GOLD = 0xc4a35a;
const SAND = 0xe6d3b4;
const LIME = 0xd7c4a4;
const LIME_D = 0xc4b089;
const IVORY = 0xefe4d2;
const WOOD = 0x6b4a2e;
const FABRIC = 0x5c4a38;
const LEAF = 0x3d6b46;
const TRUNK = 0x7a5a38;
const STEEL = 0x8a8680;

function lambert(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

function texMat(map) {
  return new THREE.MeshLambertMaterial({ map, flatShading: true });
}

class Baker {
  constructor() {
    this.bins = new Map();
  }
  add(mat, geo, matrix) {
    const g = geo.clone();
    g.applyMatrix4(matrix);
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat).push(g);
  }
  box(mat, x, y, z, w, h, d, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4();
    m.makeRotationY(ry);
    m.setPosition(x, y, z);
    this.add(mat, g, m);
    g.dispose();
  }
  cyl(mat, x, y, z, rTop, rBot, h, seg = 12, open = false) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open);
    const m = new THREE.Matrix4();
    m.setPosition(x, y, z);
    this.add(mat, g, m);
    g.dispose();
  }
  build(scene, shadows) {
    let meshes = 0;
    for (const [mat, list] of this.bins) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      scene.add(mesh);
      meshes += 1;
    }
    return meshes;
  }
}

function waterGeometry() {
  const g = new THREE.CircleGeometry(46, 64);
  g.rotateX(-Math.PI / 2);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const pos = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i)) / 46;
    col[i * 3] = 0.12 + r * 0.02;
    col[i * 3 + 1] = 0.52 + r * -0.18;
    col[i * 3 + 2] = 0.58 + r * -0.16;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function palmFrond() {
  const g = new THREE.ConeGeometry(0.28, 1.15, 3, 1);
  g.rotateX(1.25);
  g.translate(0, -0.05, 0.52);
  return g;
}

export async function loadTextures(loader) {
  const files = {
    logo: "../shared/logo.png",
    wall_theming: "../blender/textures/wall_theming.jpg",
    frame_theming: "../blender/textures/frame_theming.jpg",
    wall_mural: "../blender/textures/wall_mural.jpg",
    frame_mural: "../blender/textures/frame_mural.jpg",
    wall_restoration: "../blender/textures/wall_restoration.jpg",
    wall_framing: "../blender/textures/wall_framing.jpg",
    wall_residential: "../blender/textures/wall_residential.jpg",
    frame_residential: "../blender/textures/frame_residential.jpg",
    tex_turquoise: "../blender/textures/tex_turquoise.jpg",
    tex_gold: "../blender/textures/tex_gold.jpg",
    tex_marble: "../blender/textures/tex_marble.jpg",
    tex_blue: "../blender/textures/tex_blue.jpg",
    tex_polished: "../blender/textures/tex_polished.jpg",
    tex_ocean: "../blender/textures/tex_ocean.jpg",
    tex_mica: "../blender/textures/tex_mica.jpg",
    tex_venetian: "../blender/textures/tex_venetian.jpg",
    wall_ornamental: "../blender/textures/wall_ornamental.jpg",
  };
  const out = {};
  await Promise.all(
    Object.entries(files).map(async ([k, url]) => {
      const t = await loader.loadAsync(url);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      out[k] = t;
    })
  );
  return out;
}

export function buildWorld(scene, textures, { lowEnd }) {
  const shadows = !lowEnd;
  const pavilions = pavilionList();
  const baker = new Baker();
  const mats = {
    gold: lambert(GOLD),
    sand: lambert(SAND),
    lime: lambert(LIME),
    limeD: lambert(LIME_D),
    ivory: lambert(IVORY),
    wood: lambert(WOOD),
    fabric: lambert(FABRIC),
    steel: lambert(STEEL),
  };

  const hemi = new THREE.HemisphereLight(0xffe6c2, 0xc4b089, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.28);
  sun.position.set(14, 20, 9);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0004;
  }
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xb7d4dc, 0.32);
  fill.position.set(-12, 8, -10);
  scene.add(fill);

  const water = new THREE.Mesh(
    waterGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false })
  );
  water.position.y = 0.42;
  water.receiveShadow = shadows;
  scene.add(water);

  baker.cyl(mats.limeD, 0, 0.28, 0, 6.05, 6.42, 0.58, 48, true);
  baker.cyl(mats.lime, 0, 0.72, 0, 5.95, 6.12, 0.36, 48, true);
  baker.cyl(mats.sand, 0, 1.04, 0, 5.85, 5.98, 0.3, 48, false);
  baker.cyl(mats.gold, 0, DECK_Y + 0.01, 0, 5.9, 5.9, 0.04, 48, true);
  baker.cyl(mats.sand, 0, DECK_Y + 0.04, 0, 5.72, 5.72, 0.06, 48, false);
  baker.cyl(mats.gold, 0, DECK_Y + 0.06, 0, 1.42, 1.42, 0.03, 32, false);
  baker.cyl(mats.ivory, 0, DECK_Y + 0.08, 0, 1.22, 1.22, 0.02, 24, false);
  baker.cyl(mats.gold, 0, 0.44, 0, 6.22, 6.22, 0.05, 48, true);

  for (let i = 0; i < 4; i++) {
    const z = 5.95 + i * 0.3;
    const y = DECK_Y - 0.1 - i * 0.13;
    const bw = 1.85 - i * 0.14;
    baker.box(mats.lime, 0, y, z, bw, 0.11, 0.28);
    baker.box(mats.gold, 0, y + 0.06, z, bw + 0.04, 0.02, 0.3);
  }

  baker.box(mats.gold, 0, DECK_Y + 0.38, 5.55, 0.88, 0.88, 0.07);
  const logoGeo = new THREE.CircleGeometry(0.38, 32);
  const logoMat = new THREE.MeshLambertMaterial({ map: textures.logo, flatShading: true });
  const logo = new THREE.Mesh(logoGeo, logoMat);
  logo.position.set(0, DECK_Y + 0.38, 5.6);
  scene.add(logo);

  baker.box(mats.wood, 0, DECK_Y + 0.12, 0, 1.15, 0.08, 0.42);
  const samples = [
    ["tex_turquoise", -0.34],
    ["tex_gold", -0.12],
    ["tex_marble", 0.12],
    ["tex_ocean", 0.34],
  ];
  samples.forEach(([key, x]) => {
    const g = new THREE.BoxGeometry(0.2, 0.14, 0.02);
    const m = new THREE.Mesh(g, texMat(textures[key]));
    m.position.set(x, DECK_Y + 0.22, 0.12);
    scene.add(m);
  });

  const hit = [];
  const anchors = [];
  const w = 2.35,
    d = 1.95,
    h = 1.78;

  pavilions.forEach((spec) => {
    const a = spec.angle;
    const cx = Math.sin(a) * spec.radius;
    const cz = Math.cos(a) * spec.radius;
    const y0 = DECK_Y;
    const local = (lx, ly, lz) => {
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      return {
        x: cx + lx * ca + lz * sa,
        y: y0 + ly,
        z: cz - lx * sa + lz * ca,
      };
    };
    const put = (mat, lx, ly, lz, bw, bh, bd) => {
      const p = local(lx, ly, lz);
      baker.box(mat, p.x, p.y, p.z, bw, bh, bd, a);
    };

    put(mats.ivory, 0, 0.04, 0, w + 0.08, 0.08, d + 0.08);
    put(mats.ivory, 0, h / 2, -d / 2, w + 0.1, h, 0.08);
    put(mats.ivory, -w / 2, h / 2, 0, 0.08, h, d);
    put(mats.ivory, w / 2, h / 2, 0, 0.08, h, d);
    put(mats.ivory, 0, h + 0.03, -d * 0.18, w + 0.1, 0.07, d * 0.64);
    put(mats.gold, 0, 0.03, d / 2, w + 0.12, 0.05, 0.1);
    put(mats.gold, 0, h + 0.07, 0.02, w + 0.12, 0.05, 0.08);

    const wallKey = spec.walls.wall.replace(".jpg", "");
    const frameKey = spec.walls.frame.replace(".jpg", "");
    const sideKey = spec.walls.side.replace(".jpg", "");
    const back = local(0, h * 0.52, -d / 2 + 0.05);
    const plane = new THREE.PlaneGeometry(w * 0.9, h * 0.82);
    const backMesh = new THREE.Mesh(plane, texMat(textures[wallKey]));
    backMesh.position.set(back.x, back.y, back.z);
    backMesh.rotation.y = a;
    scene.add(backMesh);

    const sideL = local(-w / 2 + 0.05, h * 0.52, -0.08);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.72, h * 0.7), texMat(textures[sideKey]));
    side.position.set(sideL.x, sideL.y, sideL.z);
    side.rotation.y = a + Math.PI / 2;
    scene.add(side);

    const frameP = local(0.42, h * 0.55, 0.15);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.72), texMat(textures[frameKey]));
    frame.position.set(frameP.x, frameP.y, frameP.z);
    frame.rotation.y = a;
    scene.add(frame);

    if (spec.id === "theming") {
      put(mats.fabric, 0, 0.22, -0.45, 1.35, 0.28, 0.42);
      put(mats.gold, 0, 0.18, 0.2, 0.55, 0.08, 0.55);
    } else if (spec.id === "plaster") {
      put(mats.gold, 0, 0.28, -0.62, 0.7, 0.42, 0.28);
      put(mats.ivory, 0, 0.22, -0.72, 0.38, 0.28, 0.12);
    } else if (spec.id === "restoration") {
      for (let i = 0; i < 5; i++) put(mats.steel, -0.8 + i * 0.4, h * 0.45, -0.7, 0.06, h * 0.8, 0.06);
      put(mats.wood, 0, h * 0.78, -0.2, w * 0.8, 0.08, 0.1);
    } else if (spec.id === "residential") {
      put(mats.fabric, -0.25, 0.2, -0.15, 1.05, 0.26, 0.48);
      put(mats.wood, 0.55, 0.16, 0.2, 0.5, 0.12, 0.4);
    } else {
      put(mats.wood, 0, 0.18, 0.05, 1.2, 0.1, 0.38);
    }

    const front = local(0, h * 0.62, d / 2 + 0.15);
    anchors.push({
      id: spec.id,
      label: spec.label,
      color: spec.color,
      pos: new THREE.Vector3(front.x, front.y, front.z),
      room: spec,
    });
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    const mid = local(0, h / 2, 0);
    hitMesh.position.set(mid.x, mid.y, mid.z);
    hitMesh.rotation.y = a;
    hitMesh.userData.roomId = spec.id;
    scene.add(hitMesh);
    hit.push(hitMesh);
  });

  baker.build(scene, shadows);

  const colGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.72, 8);
  const colMesh = new THREE.InstancedMesh(colGeo, mats.gold, pavilions.length * 4 + 4);
  colMesh.castShadow = shadows;
  let ci = 0;
  const dummy = new THREE.Object3D();
  pavilions.forEach((spec) => {
    const a = spec.angle;
    const cx = Math.sin(a) * spec.radius;
    const cz = Math.cos(a) * spec.radius;
    const corners = [
      [-w / 2, d / 2],
      [w / 2, d / 2],
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
    ];
    corners.forEach(([lx, lz]) => {
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      dummy.position.set(cx + lx * ca + lz * sa, DECK_Y + 0.86, cz - lx * sa + lz * ca);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      colMesh.setMatrixAt(ci++, dummy.matrix);
    });
  });
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + 0.4;
    dummy.position.set(Math.sin(t) * 1.05, DECK_Y + 0.7, Math.cos(t) * 1.05);
    dummy.scale.set(0.7, 0.78, 0.7);
    dummy.updateMatrix();
    colMesh.setMatrixAt(ci++, dummy.matrix);
    dummy.scale.set(1, 1, 1);
  }
  colMesh.instanceMatrix.needsUpdate = true;
  scene.add(colMesh);

  const palmSpot = [
    [0.62, 5.35, 1],
    [1.22, 5.5, 0.82],
    [1.95, 5.32, 1.1],
    [2.55, 5.48, 0.9],
    [3.65, 5.28, 0.98],
    [4.22, 5.42, 1.12],
    [4.95, 5.3, 0.8],
    [5.55, 5.4, 1],
    [6.12, 5.5, 0.88],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.04, 0.075, 2.05, 6);
  const frondGeo = palmFrond();
  const trunkMat = lambert(TRUNK);
  const leafMat = lambert(LEAF);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpot.length);
  const fronds = new THREE.InstancedMesh(frondGeo, leafMat, palmSpot.length * 6);
  trunks.castShadow = shadows;
  fronds.castShadow = shadows;
  let fi = 0;
  palmSpot.forEach((p, i) => {
    const x = Math.sin(p[0]) * p[1];
    const z = Math.cos(p[0]) * p[1];
    dummy.position.set(x, DECK_Y + 1.0 * p[2], z);
    dummy.scale.set(p[2], p[2], p[2]);
    dummy.rotation.set(0.08, p[0], 0.05);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 6; k++) {
      dummy.position.set(x, DECK_Y + 1.95 * p[2], z);
      dummy.rotation.set(0.35, p[0] + k * 1.047, 0.2);
      dummy.scale.set(p[2], p[2] * 0.85, p[2]);
      dummy.updateMatrix();
      fronds.setMatrixAt(fi++, dummy.matrix);
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  fronds.instanceMatrix.needsUpdate = true;
  scene.add(trunks);
  scene.add(fronds);

  return { pavilions, hit, anchors };
}
