# Boo 👻

**A tiny living ghost for your Mac desktop.**

Boo is a transparent, always-on-top 3D desktop companion built with **Tauri 2, React, TypeScript, Three.js, React Three Fiber, Drei, Framer Motion and Vite**. Boo's body, face and every effect are generated procedurally at runtime — there are no downloaded character models, textures, paid assets or external APIs.

![Boo on the desktop](docs/boo-hero.png)

> Boo contains **no microphone, speech-to-text, voice recording, transcription, AI or chat features**. It is only an animated character that lives on your desktop.

## Highlights

- **A genuinely 3D cloth ghost**, built from one continuous subdivided body with a narrower rounded dome head (no tuft), deep drape folds, a slightly taller flared wavy skirt and a thick solid hem with no hollow underside. The silhouette is completely armless: there are no sleeves, armholes, shoulder lobes or underarm geometry. The face is unchanged, and the body is fully matte — no aura, clearcoat or colored rim glow. The skirt has real cloth secondary motion: an underdamped spring-damper makes the hem lag and overshoot after motion or lean, a gentle breeze keeps it alive while idle, and a traveling ripple runs through the hem. The simulation is a handful of vertex-shader uniforms, so there is no CPU vertex loop.
- **15 emotions** with distinct faces, body language and secondary motion: Idle, Happy, Excited, Curious, Surprised, Shy, Sad, Angry, Sleepy, Sleeping, Laughing, Love, Confused, Dizzy and Mischievous.
- **Responsive interactions**: single click, double click, hold to squish, drag anywhere, right-click menu, pointer eye-tracking, touch/pointer support, repeated-tap escalation and swipe spins.
- **A personality of its own**: weighted idle glances, blinks, stretches, yawns, full 360° idle spins, floating higher, looking back at you, and drifting off to sleep after a long quiet stretch.
- **Native macOS feel**: a borderless transparent window, floating window level, no Dock icon, menu-bar item, a compact context menu, a beautiful settings window with native window effects, remembered position and optional launch at login.
- **Built for a quiet desktop**: 60 fps while playing, a 30 fps idle float and 12 fps gentle sleep, with no React state updates per frame and only a slow heartbeat when Boo is hidden.

## Requirements

- macOS 11 or newer (tested on macOS 27.2, Apple Silicon)
- Xcode Command Line Tools (**xcode-select --install**)
- Node.js **20.19+** (tested with Node 26.14.0)
- Rust stable **1.77+** (tested with rustc 1.100.1)
- No Accessibility, Screen Recording or Microphone permission is required by the app.

> This checkout was set up with Node in **~/.boo-tools/node** and Rust in **~/.cargo**. The helper script detects those paths automatically.

## Quick start

~~~bash
# from the project folder
./scripts/boo.sh dev

# or manually:
export PATH="$HOME/.boo-tools/node/bin:$HOME/.cargo/bin:$PATH"
npm install
npm run tauri:dev
~~~

The first Rust build takes a few minutes. Once the window appears, Boo is floating above your other windows. Right-click Boo for the menu, or find the little ghost in the macOS menu bar.

## Building the app

~~~bash
# Builds the app, ad-hoc signs it, and creates the DMG:
./scripts/boo.sh build

# App only (no DMG):
npm run tauri:build

# DMG from an existing app build:
./scripts/package-dmg.sh
~~~

The DMG is created with **hdiutil** rather than Tauri's Finder-automation DMG
bundler, so it works in environments where Finder automation is unavailable.

Outputs:

- **App:** **src-tauri/target/release/bundle/macos/Boo.app**
- **Disk image:** **src-tauri/target/release/bundle/dmg/Boo_0.1.0_aarch64.dmg**

Open the built app with:

~~~bash
open src-tauri/target/release/bundle/macos/Boo.app
~~~

The app is an **agent application** (LSUIElement): it has no Dock icon. Quit from the menu-bar item, the right-click menu, or Settings.

### Signing

The repository does not contain an Apple Developer ID. The packaging script ad-hoc signs the complete bundle, which is enough to run it locally on your own Mac. To distribute Boo to other Macs, configure a Developer ID Application certificate and notarization. Gatekeeper may require **right-click → Open** on an unsigned or unnotarized copy.

## Using Boo

| Action | What Boo does |
| --- | --- |
| Single click | Happy little bounce |
| Double click | Excited hop and spin |
| Triple / repeated taps | Escalating laughter |
| Press and hold | Soft cloth squish |
| Release | Spring-back with overshoot |
| Drag | Boo follows your cursor around the desktop |
| Fast touch swipe | A playful dizzy spin |
| Hover / move mouse | Eyes and head follow the pointer |
| Right-click | Compact menu: mood, size, animation, position, always on top, launch at login, settings, quit |
| Long idle | Boo entertains itself, gets sleepy, then drifts off |
| Click while asleep | Boo wakes up |
| Menu-bar ghost | Show/hide Boo, change mood, centre, settings, always on top, launch at login, quit |

Boo's compact right-click menu and the full mood picker:

<p align="center">
  <img src="docs/context-menu.png" width="300" alt="Boo's compact context menu" />
  <img src="docs/moods.png" width="300" alt="Boo's 15-mood picker" />
</p>

### Settings

<img src="docs/settings.png" width="360" align="right" alt="Boo settings window" />

The separate Settings window contains:

- **Size** — 140–300 px wide, with Small / Medium / Large shortcuts; proportions are preserved.
- **Animation** — Gentle, Balanced or Lively.
- **Always on top** — Boo's floating window level.
- **Launch at login** — writes a per-user LaunchAgent (takes effect at your next login).
- **Sleep when idle** — let Boo nod off after a long quiet stretch.
- **Placement** — centre on screen or come to the cursor.
- **About / Quit**.

<br clear="right" />

Boo's preferences live in:

~~~text
~/Library/Application Support/com.boo.ghost/settings.json
~~~

The optional login item is:

~~~text
~/Library/LaunchAgents/com.boo.ghost.plist
~~~

The position is stored in physical screen coordinates and clamped back onto a visible work area if a monitor disappears or resolution changes.

## Emotion gallery

| Mood | Personality |
| --- | --- |
| Idle | Gentle floating, soft breathing, occasional blinks |
| Happy | Big crescent smile, bouncy hops, rosy cheeks |
| Excited | Rapid bouncing, squash and sparkles |
| Curious | Head tilt, wide gaze, one brow raised |
| Surprised | Huge eyes, round mouth, startled jump and an exclamation mark |
| Shy | Looks down, blushes hard, tiny hands hide the cheeks |
| Sad | Slumped body, worried brows, a tiny tear |
| Angry | Furrowed brows, frown, little stomps and a tremble |
| Sleepy | Half-lidded eyes, slow drift, drowsy little mouth |
| Sleeping | Closed eyes, deep breathing, floating Zs |
| Laughing | Squinted eyes, wide grin, body-shaking giggles |
| Love | Glossy heart eyes, strong blush and floating hearts |
| Confused | Asymmetric brows, tilted head, lopsided mouth |
| Dizzy | Spiral eyes, orbiting stars, wobbling float |
| Mischievous | Side-eye, smirk, one raised brow and a sly wiggle |

Each mood has an entry impulse, a looping motion/expression, secondary animation (gaze, wobble, particles) and an eased exit via the spring system. Picking a mood from the menu makes it the base mood; quick reactions temporarily layer on top and then melt away.

## Architecture

~~~text
src/
├── app/           App routing, ghost window, self-test, frame metrics
├── animation/     Central controller, emotion state machine, springs, idle personality
├── character/     Procedural geometry, shaders, materials, ghost components, canvas
├── desktop/       Tauri bridge, native events, window manager, drag + pointer controllers
├── interaction/   Unified Pointer Events interaction manager
├── menu/          Compact context menu window
├── settings/      Settings window + persisted store
├── shared/        Emotion definitions
├── styles/        Glass menu, settings and transparent-window CSS
├── ui/            Small line icons
└── types/         Debug API typings

src-tauri/
├── src/           Rust: window behaviour, tray, click-through, persistence, self-test
├── capabilities/  Minimal Tauri permissions
├── Info.plist     LSUIElement agent configuration
├── icons/         Procedurally generated app + menu-bar icons
└── tauri.conf.json
~~~

### Character

- The body is a **custom indexed BufferGeometry** (132 radial segments, 92 body rings plus a thick closed hem base) built from a Catmull-Rom profile, with a slightly taller skirt section, five wavy skirt lobes and sculpted vertical cloth pleats that fade in below the face. A spring-damper cloth layer displaces the lower rings in the vertex shader: the hem trails the body's motion and lean, settles with a soft overshoot, and carries a slow idle breeze. The side walls are a clean closed surface — there is no armhole, sleeve, arm mesh or tuft.
- A **matte cloth MeshPhysicalMaterial** (high roughness, low specular, restrained sheen) is extended with **onBeforeCompile** for a gentle vertex wobble and narrow crease shading. No clearcoat, emissive or colored fresnel rim.
- Eyes are glossy black squashed spheres with layered highlights; brows are tapered curved tubes. With the arms removed, the body keeps its narrow dome, cheek volume, sculpted folds and flared skirt as one uninterrupted cloth silhouette.
- The face features are laid on the **analytic front surface of the body**, not guessed, so the brows, blush and mouth sit flush. The face and its 15 expressions are unchanged by the cloth pass.
- The melt-in-the-middle **mouth is a fragment shader**: smile curvature, openness, width, tilt, roundness and vertical offset are uniforms driven by the animation controller.
- Lighting is a neutral procedural Lightformer studio with a warm key, soft fill and low back light. There are no texture files and no colored neon rim or bloom.

### Animation

- **AnimationController** owns every channel and computes a reusable AnimationFrame object each rendered frame. Nothing per-frame touches React state.
- A small damped-spring system drives eyes, brows, mouth, cheek intensity, gaze, head, squash and impacts. Fixed substeps keep the springs stable at any frame rate.
- **EmotionController** manages base moods vs. transient reactions and reports changes to the native layer.
- **IdleBehaviour** runs a weighted scheduler with no-repeat selection, fades actions in and out, and avoids over-animating.
- Rendering uses **frameloop="demand"** plus a ticker: **60 fps** when active, **30 fps** while idly floating, **12 fps** while asleep, and a slow heartbeat while hidden. The renderer dpr is capped at 2.

### Native macOS integration

- **Transparent, frameless, non-activating window.** The main window is focusable=false so clicking Boo never steals focus from your editor. The NSWindow and WKWebView backings are explicitly cleared, and Boo's body carries no aura or background glow, so no light rectangle appears around the character.
- **Background liveness.** WebKit normally suspends a page when its app is in the background; Boo explicitly sets the inactive scheduling policy to None, disables WebKit's window-occlusion heuristic, holds an NSProcessInfo activity to prevent App Nap, and sets backgroundThrottling to disabled. This was verified by running the full 15-emotion native self-test while Boo was not frontmost.
- **Always-on-top floating level.** The window layer is 5 (normal app windows are 0), verified with **CGWindowListCopyWindowInfo**.
- **Transparent-area click-through.** A 30 Hz native cursor loop computes the cursor's normalised position inside the window and toggles **set_ignore_cursor_events**. The interactive region is the ghost's silhouette ellipse plus a small hysteresis margin; the corners and outside pass clicks through to the desktop. A lock keeps the window interactive during a press/drag so releases are never lost.
- **Drag with native coordinates.** Dragging uses the macOS cursor position and window origin (not CSS deltas), so Retina scaling and multiple monitors behave correctly. Positions are clamped to the visible work area on release.
- **Position persistence** is stored in physical coordinates and restored on launch.
- **Tray / menu bar** with live show/hide, mood submenu, position actions, always-on-top and login checkmarks, Settings and Quit.
- **Launch at login** writes a com.boo.ghost LaunchAgent that opens the app bundle. It is loaded at the next login, avoiding an immediate duplicate launch.
- **Single instance** via tauri-plugin-single-instance.
- **Native window effects** use Liquid Glass on macOS 26+ with a popover fallback on older versions, layered under a custom glass CSS panel.
- **Self-test mode** (**BOO_SELFTEST=1**) captures every mood from inside the real WKWebView and reports WebGL renderer, FPS and alpha coverage. The final signed release app passed the complete 15-emotion + native-event run while in the background, at 60 FPS active and 12 FPS asleep. No Screen Recording permission is needed.

## Performance

Measured in the real Tauri app on an Apple M-series Mac (WebKit, Apple GPU, 360×440 backing store at dpr 2):

| State | Render target | Measured |
| --- | --- | --- |
| Active (Happy/Excited/Love/Dizzy etc.) | 60 fps | **59.8–60.0 fps** |
| Idle float | 30 fps | **28–33 fps** |
| Sleeping | 12 fps | **12.0 fps** |

The idle loop uses setTimeout-scheduled invalidations rather than a continuous rAF, and Sleep drops to 12 Hz. Hiding Boo stops normal rendering. No per-frame allocations of React elements, no CSS transitions on the canvas, no continuous React re-renders, and no leaked listeners (all subscriptions are disposed).

## Testing

### Native self-test

Build and run it with:

~~~bash
./scripts/boo.sh self-test
~~~

It writes screenshots and JSON reports to **/tmp/boo-selftest/** (or **BOO_SELFTEST_DIR**). The test captures all 15 moods, measures FPS, verifies the canvas is transparent, and performs a **native command → native event → React → animation controller** round trip. It exits automatically.

### Other verification performed

- Native window metadata: 180×220 logical size, window layer 5, agent app, position restore, off-screen clamping, runtime resize to 240×293, single-instance behaviour.
- LaunchAgent generation was exercised from a debug app bundle path and the generated plist was inspected (then removed).
- The context menu and settings windows were rendered and inspected in Playwright WebKit at their exact native sizes.
- Pointer interactions (click, double-click, hold, drag, pointer eye-tracking) were exercised against the real WebKit frontend with synthetic Pointer Events.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for measured results and testing notes.

## Limitations / notes

- **Screen capture permission is not requested and not needed.** The screenshots for verification are taken from the WebGL canvas inside the app, not by recording the screen.
- Native pointer delivery and the right-click menu could not be automated in this environment because macOS Accessibility/UI scripting is disabled. The window is non-focusable but accepts the first mouse; the hit region is an ellipse; the interaction code was verified in WebKit.
- The click-through silhouette is an analytic ellipse, not a per-pixel alpha mask. A few pixels immediately around Boo's silhouette remain interactive; the window is never made uniformly click-through, nor is it permanently interactive.
- **Mixed-DPI multi-monitor dragging** uses physical native cursor coordinates; the off-screen clamp path was tested, but this machine has a single display, so a true mixed-scale multi-monitor drag was not hardware-tested.
- Launch at login takes effect at the next login by design (no launchctl bootstrap, to avoid opening a second Boo while you toggle the setting).
- The build is ad-hoc signed, not notarized. See **Signing** above for distribution.
- Liquid Glass visuals require macOS 26+; Tauri falls back to the standard popover material on older macOS versions.

## What is intentionally absent

No speech-to-text, voice recording, microphone use, AI, chat, transcription, analytics or network services. Boo is a small, self-contained desktop character.

## Credits

Boo's character, geometry, shaders, animations and UI are original and generated in this project. Built with Tauri, React, Three.js, React Three Fiber, Drei and Framer Motion. System fonts only.
