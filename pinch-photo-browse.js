// ============================================================
// pinch-photo-browse.js
// 捏合浏览照片：按住捏合显示当前照片，松开收回；再次捏合切换下一张。
// 独立模块，不修改原有手势识别逻辑。
// ============================================================

import { photos, gesture, bus } from "./store.js";
import { highlightPhoto } from "./main.js";

const root = document.getElementById("experience");
const viewer = document.getElementById("photo-viewer");
const viewerCard = document.getElementById("viewer-card");
const viewerImage = document.getElementById("focus-image");
const viewerTitle = document.getElementById("viewer-title");
const viewerDesc = document.getElementById("viewer-desc");
const viewerHint = viewer?.querySelector(".photo-viewer__hint");

const HINT_AUTO_HTML = '<span></span>回忆会自己收起 · 3 秒后回到星光里<span></span>';
const HINT_PINCH_HTML = '<span></span>松开捏合的手指，照片会回到树上<span></span>';

let photoIndex = -1;
let pinchHeld = false;
let previousPinch = false;
let activePhotoId = null;
let lastTriggerAt = 0;

function showToast(message, duration = 2400) {
  bus.emit("ui:toast", { msg: message, dur: duration });
}

function showPhoto(photo) {
  if (!photo || !viewer || !viewerImage) return;

  activePhotoId = photo.id;
  viewerImage.src = photo.src;
  viewerTitle.textContent = photo.caption || "圣诞回忆";
  viewerDesc.textContent = "有些光，只想与你一起收藏。";

  if (viewerHint) viewerHint.innerHTML = HINT_PINCH_HTML;

  viewer.classList.add("is-open");
  root?.classList.add("viewer-open");
  highlightPhoto(photo.id, true);

  viewerCard?.animate(
    [
      { opacity: 0, transform: "translateY(48px) scale(0.82)", filter: "blur(10px)" },
      { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0)" },
    ],
    { duration: 520, easing: "cubic-bezier(0.16,1,0.3,1)", fill: "both" }
  );
}

function hidePhoto() {
  if (!viewer) return;

  viewer.classList.remove("is-open");
  root?.classList.remove("viewer-open");

  if (viewerHint) viewerHint.innerHTML = HINT_AUTO_HTML;
  if (activePhotoId !== null) highlightPhoto(activePhotoId, false);

  activePhotoId = null;
}

function openNextPhoto() {
  if (!photos.length) {
    showToast("还没有照片：可把图片放进项目目录，或在“回忆”里上传");
    return;
  }

  const now = performance.now();
  if (now - lastTriggerAt < 250) return;
  lastTriggerAt = now;

  if (photoIndex < 0) {
    photoIndex = 0;
  } else if (photoIndex >= photos.length - 1) {
    // 看完一轮后，下一次捏合从第一张重新开始
    photoIndex = 0;
    if (photos.length > 1) {
      showToast("已经看完一轮，从第一张重新开始", 1800);
    }
  } else {
    photoIndex += 1;
  }

  const photo = photos[photoIndex];
  if (!photo) return;

  pinchHeld = true;
  showPhoto(photo);
}

function releasePhoto() {
  if (!pinchHeld) return;
  pinchHeld = false;
  hidePhoto();
}

function handlePinchEdge(pinching) {
  if (pinching === previousPinch) return;
  previousPinch = pinching;

  if (pinching) {
    if (!pinchHeld) openNextPhoto();
  } else {
    releasePhoto();
  }
}

// 手势状态由主循环持续写入；这里只做边沿检测，不参与识别算法。
function watchGesture() {
  handlePinchEdge(Boolean(gesture.pinch));
  requestAnimationFrame(watchGesture);
}

// 删除当前照片时关闭查看器，并防止序号越界。
bus.on("photo:removed", (removedId) => {
  if (pinchHeld && (removedId === undefined || removedId === activePhotoId)) {
    pinchHeld = false;
    hidePhoto();
  }

  photoIndex = Math.min(photoIndex, Math.max(photos.length - 1, -1));
});

// 按 Esc 也可以提前收起；手指松开时不会重复报错。
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !viewer?.classList.contains("is-open")) return;
  pinchHeld = false;
  hidePhoto();
});

window.addEventListener("pagehide", () => {
  pinchHeld = false;
  hidePhoto();
});

watchGesture();
