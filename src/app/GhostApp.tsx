import { useEffect, useState } from "react";
import { listenNative, desktop, NATIVE_EVENTS } from "../desktop/bridge";
import { windowManager } from "../desktop/WindowManager";
import type { CursorPayload } from "../desktop/types";
import { InteractionManager } from "../interaction/InteractionManager";
import { useBooStore, initBooStore } from "../settings/SettingsStore";
import type { AnimationController } from "../animation/AnimationController";
import { AnimationController as Controller } from "../animation/AnimationController";
import { BooCanvas } from "../character/BooCanvas";
import { EMOTION_IDS, isEmotionId } from "../shared/emotions";
import { renderMetrics } from "./renderMetrics";
import { runSelfTest } from "./selfTest";
import type { WebGLRenderer } from "three";

/**
 * The transparent ghost window. There is deliberately no visible UI here: Boo is
 * the entire interface. All native events are wired into the single animation
 * controller, and all DOM listeners are disposed on unmount.
 */
export function GhostApp() {
  const ready = useBooStore((state) => state.ready);
  const boot = useBooStore((state) => state.boot);
  const settings = useBooStore((state) => state.settings);
  const visible = useBooStore((state) => state.visible);

  const [controller] = useState<AnimationController>(() => new Controller());
  const [renderer, setRenderer] = useState<WebGLRenderer | null>(null);

  useEffect(() => {
    void initBooStore();
  }, []);

  useEffect(() => {
    controller.setSettings({ intensity: settings.intensity, autoSleep: settings.autoSleep });
  }, [controller, settings.intensity, settings.autoSleep]);

  useEffect(() => {
    controller.setVisible(visible);
  }, [controller, visible]);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listenNative<CursorPayload>(NATIVE_EVENTS.cursor, (payload) => controller.setPointer(payload)).then(
      (fn) => {
        if (disposed) fn();
        else unlisten = fn;
      },
    );
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [controller]);

  useEffect(() => {
    const unsubscribe = useBooStore.subscribe((state, previous) => {
      if (state.settings.intensity !== previous.settings.intensity || state.settings.autoSleep !== previous.settings.autoSleep) {
        controller.setSettings({
          intensity: state.settings.intensity,
          autoSleep: state.settings.autoSleep,
        });
      }
      if (state.visible !== previous.visible) {
        controller.setVisible(state.visible);
      }
      // Reports from this window are never echoed back, so any emotion event
      // that reaches this window is an intentional external mood change.
      if (state.emotion !== previous.emotion && state.emotion !== controller.getEmotion()) {
        controller.setBaseEmotion(state.emotion);
      }
    });
    return unsubscribe;
  }, [controller]);

  useEffect(() => {
    controller.onEmotionChange = (emotion) => {
      void desktop.reportEmotion(emotion);
    };
    return () => {
      controller.onEmotionChange = undefined;
    };
  }, [controller]);

  useEffect(() => {
    const interactions = new InteractionManager(controller, {
      onOpenMenu: () => {
        void windowManager.openContextMenu();
      },
    });
    interactions.attach();
    return () => interactions.dispose();
  }, [controller]);

  useEffect(() => {
    if (!boot.selfTest || !renderer) return;
    let cancelled = false;
    void runSelfTest(controller, renderer).catch(async (error) => {
      console.error("[boo] self-test failed", error);
      if (!cancelled) {
        await desktop.selftestComplete(JSON.stringify({ error: String(error) })).catch(() => {});
      }
    });
    return () => {
      cancelled = true;
    };
  }, [boot.selfTest, controller, renderer]);

  useEffect(() => {
    if (!import.meta.env.DEV && !new URLSearchParams(window.location.search).has("preview")) return;
    window.__boo = {
      setEmotion: (emotion) => {
        if (isEmotionId(emotion)) controller.setBaseEmotion(emotion);
      },
      tap: (streak = 1) => controller.tap(streak),
      getEmotions: () => [...EMOTION_IDS],
      getFrame: () => ({ ...controller.getFrame() }),
      getMetrics: () => ({ ...renderMetrics, mode: controller.getRenderMode() }),
      getRenderer: () => renderer,
    };
    return () => {
      delete window.__boo;
    };
  }, [controller, renderer]);

  if (!ready) {
    return <main className="boo-root" aria-hidden="true" />;
  }

  return (
    <main className="boo-root" aria-label="Boo, your desktop ghost" data-ready={renderer ? "true" : "false"}>
      <BooCanvas
        controller={controller}
        preserveDrawingBuffer={boot.selfTest}
        onRendererReady={(gl) => setRenderer(gl)}
      />
    </main>
  );
}
