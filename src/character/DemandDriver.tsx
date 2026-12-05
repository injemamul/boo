import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import type { AnimationController } from "../animation/AnimationController";

/**
 * R3F renders on demand. This driver decides how often Boo actually needs a new
 * frame: 60fps while reacting, 30fps for the gentle idle float, 12fps while
 * asleep and a slow heartbeat while hidden. When the page is not visible, the
 * loop sleeps entirely.
 */
export function DemandDriver({ controller }: { controller: AnimationController }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let stopped = false;
    let raf = 0;
    let timer = 0;

    const cancel = () => {
      if (raf) cancelAnimationFrame(raf);
      if (timer) window.clearTimeout(timer);
      raf = 0;
      timer = 0;
    };

    const schedule = () => {
      if (stopped) return;
      if (typeof document !== "undefined" && document.hidden) {
        timer = window.setTimeout(schedule, 600);
        return;
      }
      const mode = controller.getRenderMode();
      if (mode === "active") {
        raf = requestAnimationFrame(tick);
      } else if (mode === "sleep") {
        timer = window.setTimeout(tick, 1000 / 12);
      } else if (mode === "paused") {
        timer = window.setTimeout(tick, 800);
      } else {
        timer = window.setTimeout(tick, 1000 / 30);
      }
    };

    const tick = () => {
      if (stopped) return;
      invalidate();
      schedule();
    };

    const onVisibilityChange = () => {
      cancel();
      schedule();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cancel();
    };
  }, [controller, invalidate]);

  return null;
}
