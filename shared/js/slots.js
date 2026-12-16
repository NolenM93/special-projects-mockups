// Swappable artwork slots. Drop a real file at data-slot-src.
// Until then the typographic / texture placeholder stays.
// Never invent a photograph of a building Rob has not sent.

export async function hydrateSlots(root = document) {
  const slots = root.querySelectorAll("[data-slot-src]");
  await Promise.all([...slots].map(fillSlot));
}

function probeImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

async function fillSlot(el) {
  const src = el.getAttribute("data-slot-src");
  if (!src) return;
  const ok = await probeImage(src);
  if (!ok) return;
  const img = document.createElement("img");
  img.src = src;
  img.alt = el.getAttribute("data-slot-alt") || "";
  img.width = 1200;
  img.height = 800;
  el.replaceChildren(img);
  el.classList.add("has-photo");
}
