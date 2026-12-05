import type { WebGLRenderer } from "three";
import type { AnimationController } from "../animation/AnimationController";
import { EMOTION_IDS } from "../shared/emotions";
import { desktop } from "../desktop/bridge";
import { useBooStore } from "../settings/SettingsStore";
import { renderMetrics } from "./renderMetrics";

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function alphaStats(canvas: HTMLCanvasElement): { coverage: number; averageAlpha: number } {
  const sample = document.createElement("canvas");
  sample.width = 96;
  sample.height = 118;
  const context = sample.getContext("2d", { willReadFrequently: true });
  if (!context) return { coverage: 0, averageAlpha: 0 };
  context.clearRect(0, 0, sample.width, sample.height);
  context.drawImage(canvas, 0, 0, sample.width, sample.height);
  const data = context.getImageData(0, 0, sample.width, sample.height).data;
  let covered = 0;
  let sum = 0;
  for (let i = 3; i < data.length; i += 4) {
    sum += data[i];
    if (data[i] > 12) covered += 1;
  }
  return {
    coverage: covered / (sample.width * sample.height),
    averageAlpha: sum / (sample.width * sample.height * 255),
  };
}

function webglInfo(gl: WebGLRenderer): Record<string, unknown> {
  const context = gl.getContext();
  const debugInfo = context.getExtension("WEBGL_debug_renderer_info");
  return {
    version: context.getParameter(context.VERSION),
    shadingLanguage: context.getParameter(context.SHADING_LANGUAGE_VERSION),
    vendor: debugInfo ? context.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : "unknown",
    renderer: debugInfo ? context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : "unknown",
    drawingBufferWidth: context.drawingBufferWidth,
    drawingBufferHeight: context.drawingBufferHeight,
    pixelRatio: gl.getPixelRatio(),
    antialias: context.getContextAttributes()?.antialias ?? false,
    alpha: context.getContextAttributes()?.alpha ?? false,
    preserveDrawingBuffer: context.getContextAttributes()?.preserveDrawingBuffer ?? false,
  };
}

/**
 * Visual/behavioural smoke test for the real WebKit runtime. Enabled with
 * BOO_SELFTEST=1 and only ever runs in a local development build.
 */
export async function runSelfTest(controller: AnimationController, gl: WebGLRenderer): Promise<void> {
  const info = webglInfo(gl);
  const started = performance.now();
  await wait(1800);

  const snapshot = async (fileName: string, report: Record<string, unknown>) => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const canvas = gl.domElement;
    const dataUrl = canvas.toDataURL("image/png");
    const stats = alphaStats(canvas);
    await desktop.selftestSave(
      fileName,
      dataUrl,
      JSON.stringify({
        ...report,
        canvasCss: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
        alphaCoverage: Math.round(stats.coverage * 1000) / 1000,
        averageAlpha: Math.round(stats.averageAlpha * 1000) / 1000,
        webgl: info,
      }),
    );
  };

  for (let index = 0; index < EMOTION_IDS.length; index += 1) {
    const emotion = EMOTION_IDS[index];
    controller.setVisible(true);
    controller.setBaseEmotion(emotion);
    await wait(1850);

    const frameStart = renderMetrics.frames;
    const measuredStart = performance.now();
    await wait(750);
    const elapsed = performance.now() - measuredStart;
    const fps = ((renderMetrics.frames - frameStart) * 1000) / Math.max(1, elapsed);
    const frame = controller.getFrame();
    const mode = controller.getRenderMode();

    await snapshot(`${String(index + 1).padStart(2, "0")}-${emotion}.png`, {
      emotion,
      index,
      fps: Math.round(fps * 10) / 10,
      targetFps: mode === "active" ? 60 : mode === "sleep" ? 12 : 30,
      renderMode: mode,
      frameTime: frame.time,
      pose: {
        eyeOpen: frame.eyeOpen,
        mouth: frame.mouth,
        blush: frame.blush,
        energy: frame.energy,
      },
    });
  }


  // Round-trip through the native command and the native -> JS event bus. If the
  // event capability or the store wiring is broken, Boo stays idle here.
  let nativeEventEmotion = "unknown";
  await desktop.setEmotion("love");
  await wait(1600);
  nativeEventEmotion = controller.getEmotion();
  await snapshot("00-native-event-love.png", {
    case: "native-event-roundtrip",
    requested: "love",
    observed: nativeEventEmotion,
    passed: nativeEventEmotion === "love",
    renderMode: controller.getRenderMode(),
  });

  const settings = useBooStore.getState().settings;
  const summary = {
    app: "Boo",
    platform: navigator.userAgent,
    totalMs: Math.round(performance.now() - started),
    emotions: EMOTION_IDS.length,
    nativeEventEmotion,
    window: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
    settings,
    webgl: info,
  };
  await desktop.selftestComplete(JSON.stringify(summary));
}