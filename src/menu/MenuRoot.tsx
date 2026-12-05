import { EMOTIONS, EMOTION_MAP, type EmotionId } from "../shared/emotions";
import { INTENSITY_OPTIONS, SIZE_PRESETS, sizeLabel } from "../desktop/types";
import { useBooStore } from "../settings/SettingsStore";
import {
  ChevronLeft,
  ChevronRight,
  CenterIcon,
  CursorIcon,
  GhostMark,
  LoginIcon,
  MoodIcon,
  MoveIcon,
  PinIcon,
  QuitIcon,
  SettingsIcon,
  SizeIcon,
  SparkIcon,
} from "../ui/Icons";

interface MenuRootProps {
  view: "root" | "mood" | "position";
  onViewChange: (view: "root" | "mood" | "position") => void;
}

export function MenuRoot({ view, onViewChange }: MenuRootProps) {
  const settings = useBooStore((state) => state.settings);
  const emotion = useBooStore((state) => state.emotion);
  const boot = useBooStore((state) => state.boot);
  const updateSettings = useBooStore((state) => state.updateSettings);
  const chooseEmotion = useBooStore((state) => state.chooseEmotion);
  const closeMenu = useBooStore((state) => state.closeMenu);
  const openSettings = useBooStore((state) => state.openSettings);
  const centerOnScreen = useBooStore((state) => state.centerOnScreen);
  const comeToCursor = useBooStore((state) => state.comeToCursor);
  const quit = useBooStore((state) => state.quit);

  const meta = EMOTION_MAP[emotion] ?? EMOTION_MAP.idle;

  const chooseMood = async (next: EmotionId) => {
    await chooseEmotion(next);
    await closeMenu();
  };

  const openSettingsWindow = async () => {
    await closeMenu();
    await openSettings();
  };

  if (view === "mood") {
    return (
      <div className="menu-content">
        <BackRow label="Moods" onClick={() => onViewChange("root")} />
        <div className="mood-grid" role="group" aria-label="Choose Boo's mood">
          {EMOTIONS.map((mood) => (
            <button
              key={mood.id}
              type="button"
              className={"mood-chip" + (mood.id === emotion ? " is-active" : "")}
              onClick={() => void chooseMood(mood.id)}
              title={mood.description}
            >
              <span className="mood-chip-dot" style={{ background: mood.accent }} />
              <span>{mood.menuLabel ?? mood.label}</span>
            </button>
          ))}
        </div>
        <p className="menu-caption">Boo will stay in this mood until you change it.</p>
        <MenuSpacer />
        <FooterRows onSettings={openSettingsWindow} onQuit={quit} />
      </div>
    );
  }

  if (view === "position") {
    return (
      <div className="menu-content">
        <BackRow label="Position" onClick={() => onViewChange("root")} />
        <button type="button" className="menu-row action-row" onClick={() => void centerOnScreen()}>
          <span className="row-icon"><CenterIcon size={15} /></span>
          <span className="row-label">Center on screen</span>
          <span className="row-value">Snap</span>
        </button>
        <button type="button" className="menu-row action-row" onClick={() => void comeToCursor()}>
          <span className="row-icon"><CursorIcon size={15} /></span>
          <span className="row-label">Come to cursor</span>
          <span className="row-value">Here</span>
        </button>
        <p className="menu-caption">Boo remembers where you leave them, even after a restart.</p>
        <MenuSpacer />
        <FooterRows onSettings={openSettingsWindow} onQuit={quit} />
      </div>
    );
  }

  return (
    <div className="menu-content">
      <header className="menu-header">
        <span className="menu-mark"><GhostMark size={26} /></span>
        <div className="menu-heading">
          <span className="menu-name">Boo</span>
          <span className="menu-subtitle">Feeling {meta.label.toLowerCase()}</span>
        </div>
        <span className="menu-mood-dot" style={{ background: meta.accent }} />
      </header>

      <div className="menu-list">
        <button type="button" className="menu-row" onClick={() => onViewChange("mood")}>
          <span className="row-icon"><MoodIcon size={15} /></span>
          <span className="row-label">Mood</span>
          <span className="row-value">{meta.label}</span>
          <span className="row-chevron"><ChevronRight size={13} /></span>
        </button>

        <div className="menu-row control-row">
          <span className="row-icon"><SizeIcon size={15} /></span>
          <span className="row-label">Size</span>
          <div className="segmented segmented-small" role="group" aria-label="Boo's size">
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={sizeLabel(settings.size) === preset.label ? "is-active" : ""}
                onClick={() => void updateSettings({ size: preset.width })}
                aria-pressed={sizeLabel(settings.size) === preset.label}
              >
                {preset.label.slice(0, 1)}
              </button>
            ))}
          </div>
        </div>

        <div className="menu-row control-row">
          <span className="row-icon"><SparkIcon size={15} /></span>
          <span className="row-label">Animation</span>
          <div className="segmented" role="group" aria-label="Animation intensity">
            {INTENSITY_OPTIONS.map((option, index) => (
              <button
                key={option.label}
                type="button"
                className={Math.abs(settings.intensity - option.value) < 0.05 ? "is-active" : ""}
                onClick={() => void updateSettings({ intensity: option.value })}
                aria-pressed={Math.abs(settings.intensity - option.value) < 0.05}
              >
                {["Low", "Normal", "Lively"][index]}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="menu-row" onClick={() => onViewChange("position")}>
          <span className="row-icon"><MoveIcon size={15} /></span>
          <span className="row-label">Position</span>
          <span className="row-value">Remembered</span>
          <span className="row-chevron"><ChevronRight size={13} /></span>
        </button>

        <button
          type="button"
          className="menu-row toggle-row"
          onClick={() => void updateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
          role="switch"
          aria-checked={settings.alwaysOnTop}
        >
          <span className="row-icon"><PinIcon size={15} /></span>
          <span className="row-label">Always on top</span>
          <span className={"toggle" + (settings.alwaysOnTop ? " is-on" : "")} aria-hidden="true">
            <span className="toggle-thumb" />
          </span>
        </button>

        <button
          type="button"
          className="menu-row toggle-row"
          onClick={() => void updateSettings({ launchAtLogin: !settings.launchAtLogin })}
          role="switch"
          aria-checked={settings.launchAtLogin}
          title={boot.autostartAvailable ? "Open Boo when you log in" : "Available in the installed app"}
        >
          <span className="row-icon"><LoginIcon size={15} /></span>
          <span className="row-label">Launch at login</span>
          <span className={"toggle" + (settings.launchAtLogin ? " is-on" : "")} aria-hidden="true">
            <span className="toggle-thumb" />
          </span>
        </button>
      </div>

      <div className="menu-divider" />
      <FooterRows onSettings={openSettingsWindow} onQuit={quit} />
      <MenuSpacer />
      <p className="menu-hint">Drag Boo anywhere · right-click for this menu</p>
    </div>
  );
}

function BackRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="menu-back" onClick={onClick}>
      <ChevronLeft size={14} />
      <span>{label}</span>
    </button>
  );
}

function FooterRows({ onSettings, onQuit }: { onSettings: () => void; onQuit: () => void }) {
  return (
    <div className="menu-footer">
      <button type="button" className="menu-row" onClick={() => void onSettings()}>
        <span className="row-icon"><SettingsIcon size={15} /></span>
        <span className="row-label">Settings…</span>
        <span className="row-chevron"><ChevronRight size={13} /></span>
      </button>
      <button type="button" className="menu-row danger-row" onClick={() => void onQuit()}>
        <span className="row-icon"><QuitIcon size={15} /></span>
        <span className="row-label">Quit Boo</span>
      </button>
    </div>
  );
}

function MenuSpacer() {
  return <div className="menu-spacer" />;
}

export function MoodAccentDot({ emotion }: { emotion: EmotionId }) {
  return <span className="mood-chip-dot" style={{ background: EMOTION_MAP[emotion].accent }} />;
}
