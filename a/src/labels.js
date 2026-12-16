const PAD = 8;

export function createLabels(root, camera, anchors) {
  const els = new Map();
  const size = new Map();
  let uiBox = { top: 88, dock: 78, sheet: 0, width: 0, height: 0 };
  let lastOverlaps = 0;
  anchors.forEach((a) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pin";
    btn.dataset.id = a.id;
    btn.setAttribute("aria-label", a.label);
    btn.tabIndex = -1;
    btn.setAttribute("aria-hidden", "true");
    btn.innerHTML = `<span class="dot" style="--c:${a.color}"></span><span class="nm">${a.label}</span>`;
    btn.style.background = "";
    root.appendChild(btn);
    els.set(a.id, btn);
  });

  function measure() {
    size.clear();
    els.forEach((el, id) => {
      const compact = el.classList.contains("compact");
      if (compact) el.classList.remove("compact");
      size.set(id, { w: el.offsetWidth || 120, h: el.offsetHeight || 24 });
      if (compact) el.classList.add("compact");
    });
  }

  function setUi(box) {
    uiBox = { ...uiBox, ...box };
    measure();
  }

  function project(pos, w, h) {
    const v = pos.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      z: v.z,
      vis: v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.15 && v.y < 1.15,
    };
  }

  function overlap(a, b) {
    return !(a.x + a.w + PAD < b.x || b.x + b.w + PAD < a.x || a.y + a.h + PAD < b.y || b.y + b.h + PAD < a.y);
  }

  function inChrome(x, y, bw, bh) {
    if (x < 6 || y < uiBox.top || x + bw > uiBox.width - 6) return true;
    if (y + bh > uiBox.height - uiBox.dock - uiBox.sheet) return true;
    return false;
  }

  function paint(selected) {
    const w = uiBox.width || window.innerWidth;
    const h = uiBox.height || window.innerHeight;
    const placed = [];
    lastOverlaps = 0;
    const order = anchors.slice().sort((a, b) => {
      if (a.id === selected) return -1;
      if (b.id === selected) return 1;
      return 0;
    });
    order.forEach((a) => {
      const el = els.get(a.id);
      const p = project(a.pos, w, h);
      const full = size.get(a.id) || { w: 120, h: 24 };
      let compact = false;
      let hide = !p.vis;
      let bw = full.w;
      let bh = full.h;
      let x = p.x - bw / 2;
      let y = p.y - bh - 6;
      if (!hide && inChrome(x, y, bw, bh)) {
        compact = true;
        bw = 24;
        bh = 24;
        x = p.x - 12;
        y = p.y - 28;
        if (inChrome(x, y, bw, bh)) hide = true;
      }
      if (!hide) {
        const box = { x, y, w: bw, h: bh };
        const hit = placed.find((q) => overlap(box, q));
        if (hit) {
          if (!compact) {
            compact = true;
            bw = 24;
            bh = 24;
            x = p.x - 12;
            y = p.y - 28;
            box.x = x;
            box.y = y;
            box.w = bw;
            box.h = bh;
          }
          if (placed.find((q) => overlap(box, q)) || inChrome(x, y, bw, bh)) hide = true;
        }
        if (!hide) {
          if (placed.some((q) => overlap(box, q))) lastOverlaps += 1;
          placed.push(box);
        }
      }
      const tf = hide ? "translate3d(-9999px,0,0)" : `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
      if (el.dataset.tf !== tf) {
        el.style.transform = tf;
        el.dataset.tf = tf;
      }
      const cls = `${hide ? "off" : ""} ${compact ? "compact" : ""} ${a.id === selected ? "sel" : ""}`.trim();
      if (el.dataset.cls !== cls) {
        el.className = `pin ${cls}`.trim();
        el.dataset.cls = cls;
      }
      el.tabIndex = hide ? -1 : 0;
      el.setAttribute("aria-hidden", hide ? "true" : "false");
    });
    return lastOverlaps;
  }

  return { paint, setUi, measure, overlaps: () => lastOverlaps, els };
}
