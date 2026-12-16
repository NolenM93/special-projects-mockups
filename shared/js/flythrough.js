// Reserved drone fly-through slots.
// Drop a real MP4 at data-video-src. Until then the poster still is shown.
// Playback: muted, autoplay, loop, playsinline, poster.

export function wireFlythrough(root = document) {
  const slots = root.querySelectorAll("[data-flythrough]");
  slots.forEach((el) => activateSlot(el));
}

async function activateSlot(el) {
  const src = el.getAttribute("data-video-src");
  const video = el.querySelector("video");
  if (!src || !video) return;
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  try {
    const r = await fetch(src, { method: "HEAD" });
    if (!r.ok) return;
    const type = r.headers.get("content-type") || "";
    if (type && !type.includes("video") && !type.includes("octet-stream")) return;
  } catch {
    return;
  }
  video.src = src;
  video.hidden = false;
  const poster = el.querySelector("[data-poster]");
  if (poster) poster.hidden = true;
  const play = () => video.play().catch(() => {});
  video.addEventListener("canplay", play, { once: true });
  play();
}
