const activities = new Set();
let lock;
let requesting = false;

function wantsScreenAwake() {
  return activities.size > 0 && document.visibilityState === "visible";
}

async function updateWakeLock() {
  if (!wantsScreenAwake()) {
    const previous = lock;
    lock = undefined;
    if (previous) await previous.release().catch(() => {});
    return;
  }
  if (!navigator.wakeLock || requesting || (lock && !lock.released)) return;

  requesting = true;
  try {
    const requested = await navigator.wakeLock.request("screen");
    if (!wantsScreenAwake()) {
      void requested.release().catch(() => {});
      return;
    }
    lock = requested;
    requested.addEventListener("release", () => {
      if (lock === requested) lock = undefined;
    }, { once: true });
  } catch {
    // Playback and input still work when the browser declines the request.
  } finally {
    requesting = false;
  }
}

export function keepScreenAwake(activity, active) {
  if (active) activities.add(activity);
  else activities.delete(activity);
  void updateWakeLock();
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", updateWakeLock);

let immersive;

export function setupPerformance(panel, button) {
  const close = () => {
    panel.classList.remove("performance-mode");
    button.textContent = "Performance mode";
    if (immersive === panel) immersive = undefined;
    if (document.fullscreenElement === panel) void document.exitFullscreen().catch(() => {});
  };
  button.addEventListener("click", () => {
    if (immersive === panel) close();
    else {
      immersive = panel;
      panel.classList.add("performance-mode");
      button.textContent = "Exit performance";
      void panel.requestFullscreen?.().catch(() => {});
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === panel) panel.dataset.nativeFull = "true";
    else if (panel.dataset.nativeFull) {
      delete panel.dataset.nativeFull;
      close();
    }
  });
  panel.addEventListener("keydown", event => { if (event.key === "Escape" && immersive === panel) close(); });
  return close;
}
