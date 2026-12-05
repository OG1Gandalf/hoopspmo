import { toast } from "sonner";

export const XP_EVENT = "hoops:xp";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Confetti burst (skipped for people who prefer reduced motion). */
export async function confettiBurst() {
  if (prefersReducedMotion()) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#7C3AED", "#EC4899", "#38BDF8", "#F59E0B", "#22C55E"];
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 }, colors, disableForReducedMotion: true });
  window.setTimeout(() => {
    confetti({ particleCount: 40, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
    confetti({ particleCount: 40, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
  }, 180);
}

// --- Sounds (off unless the workspace turns them on in Settings) ---------------

let soundsEnabled = false;
let audio: AudioContext | null = null;

export function setSoundsEnabled(on: boolean) {
  soundsEnabled = on;
}

const TUNES = {
  done: [523.25, 659.25, 783.99],
  xp: [880],
  badge: [523.25, 659.25, 783.99, 1046.5],
} as const;

/** A short synthesized chime. No audio files to load. */
export function playSound(kind: keyof typeof TUNES) {
  if (!soundsEnabled || typeof window === "undefined") return;
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    TUNES[kind].forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Audio is a nicety; ignore browsers that block it.
  }
}

/** Floating "+N XP" near the bottom of the screen. */
export function showXp(amount: number) {
  window.dispatchEvent(new CustomEvent<number>(XP_EVENT, { detail: amount }));
}

/** A task moved into a "done" column: confetti, a toast and a floating "+XP". */
export function celebrateTaskDone(taskKey: string, xp = 10) {
  void confettiBurst();
  playSound("done");
  toast.success(`Nice! ${taskKey} is done`);
  showXp(xp);
}
