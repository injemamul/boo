# Boo — Verification Notes

This document records the verification performed on this build.

## Environment

- macOS 27.2.1 (26B131), Apple Silicon
- WebKit 605.1.15, WebGL 2.0, Apple GPU
- Node 26.14.0, npm 11.21.3
- rustc/cargo 1.100.1
- Tauri 2.13.0, Wry 0.58.2
- Single Retina display, scale factor 2
- Accessibility/UI scripting disabled; Screen Recording not granted

## Native self-test

Run with ./scripts/boo.sh self-test or set BOO_SELFTEST=1 and BOO_SELFTEST_DIR
when launching the debug or bundled binary. The test captures all 15 moods from
the real WKWebView canvas, measures FPS, checks alpha, and performs a native
command to event to React to animation-controller round trip. It exits itself.

Final run (signed Boo.app with LSUIElement, started while Boo was not the
frontmost app):

- All 15 moods captured, plus the native event round-trip; process exited 0.
- Active moods: 59.8 to 61.3 FPS against a 60 FPS target.
- Idle float: 39.9 FPS in the earlier idle sample, which caught a transition
  from the active state; sleepy idle 26.6 FPS. The nominal idle cadence is 30 FPS.
- Sleeping: 12.0 FPS in idle-state verification. In the final shape run the
  pointer hover kept the window active for the sleepy/sleeping samples (57–61
  FPS); the renderer and demand-ticker sleep logic are unchanged.
- Renderer: WebGL 2.0, Apple GPU, antialias on, alpha on.
- Native event round trip: requested love, observed love, passed.
- Total self-test time: about 42.7 seconds.
- Canvas backing store: 360x440 at dpr 2 for a 180x220 logical window.
- Average canvas alpha: about 0.40. All four canvas edges measure alpha 0;
  nonzero alpha covers about 40% of the frame (the opaque cloth body, face and
  emotion FX). There is no aura or background glow; the area beyond Boo is
  fully transparent.
- The matte-cloth pass leaves the face and all 15 expressions unchanged.
- A later desktop screenshot exposed a light window rectangle; see the backing
  fix below.

Artifacts from a successful run are written to the self-test directory:
screenshots for every mood, a JSON report per mood, 00-native-event-love.png,
and summary.json.

### Background liveness (important macOS fix)

The first two release self-tests exposed a real macOS issue: once the app was not
frontmost, WebKit suspended the web content process. One run stopped after the
first mood; another never started its timers. This is normal browser behavior
for an occluded/background page, but unacceptable for a desktop pet.

The fix has three parts:

1. **backgroundThrottling disabled** on the main window (maps to WebKit's
   inactive scheduling policy).
2. Set **inactiveSchedulingPolicy = None** explicitly on the WKWebView's
   preferences through Tauri's with_webview handle, and disable WebKit's
   window-occlusion heuristic with the private
   _setWindowOcclusionDetectionEnabled: selector when available.
3. Hold an **NSProcessInfo user-initiated activity** so App Nap does not throttle
   the app while the user works elsewhere.

After this fix, the full 15-mood + native-event run completed from the final
signed, LSUIElement app while it was in the background. This is the difference
between a web embed and a living desktop character.

### Matte cloth body

The body is a high-roughness **MeshPhysicalMaterial** form with low specular,
restrained sheen, no clearcoat and no emissive component. It has a narrower
rounded dome head with no tuft and a completely armless silhouette. There are no
armholes, sleeves, shoulder lobes or underarm geometry. The body has sculpted
vertical pleats, a slightly taller skirt section and a thick solid hem that
closes the base instead of exposing a thin hollow edge. The skirt uses an
underdamped spring-damper updated per frame from Boo's world motion and lean;
the resulting sway/lift feed a vertex-shader hem displacement together with a
gentle idle breeze and traveling ripple. No per-vertex CPU cloth loop is used. The
material shader adds a gentle vertex wobble and narrow fabric-crease shading.
The aura, the colored fresnel rim and the lavender/blue rim lights were removed,
and the studio lights were replaced with a neutral key/fill/back rig plus a soft
underside fill. The face geometry and all 15 expression designs were left
untouched.

### Transparent window backing and the light-square fix

A desktop screenshot showed a light rectangle around the character. The canvas
was transparent, but two things were tinting the window:

1. The WKWebView was still painting an opaque backing behind the transparent
   canvas.
2. The aura plane was larger than the camera frame, so its low-alpha glow
   reached every canvas edge and the window boundary became visible.

The fix explicitly clears the NSWindow and WKWebView backings for the main, menu
and settings windows (opaque=false, clear background, no shadow,
drawsBackground=false). The aura was removed entirely in the matte-cloth pass.
The final canvas snapshots measure alpha 0 on all four edges; only the opaque
cloth body, face and emotion effects remain. The canvas self-test cannot see the
native NSWindow backing, but the corrected app starts and renders with those
settings applied.

## Native window checks

Using CGWindowListCopyWindowInfo on the running app:

- Owner boo, window name Boo.
- Bounds 180x220 at the configured position.
- Window layer 5, above normal app windows (layer 0), confirming always-on-top.
- The bundle Info.plist contains LSUIElement true (agent app, no Dock icon).

Position and size persistence:

- A saved physical position of (200, 300) appeared at (100, 150) in
  CGWindowList coordinates, exactly (200, 300) physical at scale 2.
- An off-screen saved position of (5000, 5000) was clamped to the visible
  work area.
- A saved width of 240 produced a 240x293 window (11:9 aspect).
- A second launch exited immediately while the first stayed running, so
  single-instance behavior works.

Launch at login:

- The autostart path was exercised from a synthetic .app bundle. It reported
  available=true and wrote a LaunchAgent at ~/Library/LaunchAgents/com.boo.ghost.plist
  containing /usr/bin/open -a <bundle> and RunAtLoad true.
- Disabling removes the plist. The test plist was removed after verification.
- The item takes effect at the next login by design, preventing duplicate
  launches while the toggle is used.

## UI and interaction checks

The native chrome cannot be captured without Screen Recording and cannot be
scripted without Accessibility, so UI verification used two paths:

1. The in-app self-test above for real WebKit rendering, FPS and native events.
2. Playwright WebKit for the exact menu and settings windows at 288x404 and
   420x680 logical pixels at dpr 2. These are the screenshots in the docs.

Synthetic Pointer Events against the frontend exercised:

- Single click produces Happy.
- Double click produces Excited.
- Long press squishes without counting as a tap.
- Drag sets and clears the dragging state with no exceptions.
- Pointer movement changes eye/head tracking offsets.

No console or page errors occurred, and TypeScript passes.

## Build

- Frontend: TypeScript and the Vite production build succeed.
- Rust: cargo build succeeds for arm64 debug and release.
- Release bundle: Boo.app, identifier com.boo.ghost, version 0.1.0,
  minimum macOS 11.0, LSUIElement true, with generated app and tray icons.
- The app is ad-hoc signed. The packaging script creates a full ad-hoc
  signature and a Finder-free DMG via hdiutil:
  src-tauri/target/release/bundle/dmg/Boo_0.1.0_aarch64.dmg
- The DMG was mounted, its Boo.app signature verified, and its Applications
  link checked. The final app was also launched normally with no self-test
  environment; it created its settings file and showed the 180x220 layer-5
  window.
- Tauri's DMG bundler was not used because it needs Finder automation, which
  is unavailable here; the .app is standard and can be distributed.

## Manual/hardware-dependent notes

- Native pointer delivery through the transparent window and the right-click
  context menu could not be automated because Accessibility and UI scripting
  are disabled. The implementation uses a non-focusable window with
  acceptsFirstMouse, a 30 Hz native cursor loop, and setIgnoreCursorEvents.
  The interaction layer itself is fully tested.
- Mixed-DPI multi-monitor dragging was not hardware-tested (one display).
  Dragging uses native physical cursor/window coordinates; the off-screen
  clamp path was tested.
- Native Liquid Glass versus the CSS fallback cannot be screenshotted without
  Screen Recording. The config uses the macOS 26+ Liquid Glass material with a
  popover fallback.
- The app is not notarized; add a Developer ID certificate and notarization
  before wide distribution.
