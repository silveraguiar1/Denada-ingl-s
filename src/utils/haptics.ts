export function triggerHaptic(type: "tap" | "success" | "celebrate" = "tap"): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    if (type === "tap") {
      navigator.vibrate(12);
    } else if (type === "success") {
      navigator.vibrate([18, 40, 28]);
    } else {
      navigator.vibrate([24, 50, 32, 50, 60]);
    }
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}
