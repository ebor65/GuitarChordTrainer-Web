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

export function setScreenAwake(activity, active) {
  if (active) activities.add(activity);
  else activities.delete(activity);
  void updateWakeLock();
}

document.addEventListener("visibilitychange", updateWakeLock);
