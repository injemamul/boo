/** Lightweight, allocation-free render statistics for diagnostics and self-tests. */
export const renderMetrics = {
  frames: 0,
  lastFrameAt: 0,
  lastDelta: 0,
};

export function resetRenderMetrics(): void {
  renderMetrics.frames = 0;
  renderMetrics.lastFrameAt = 0;
  renderMetrics.lastDelta = 0;
}

export function measureFps(elapsedMs: number, startFrame: number): number {
  if (elapsedMs <= 0) return 0;
  return ((renderMetrics.frames - startFrame) * 1000) / elapsedMs;
}
