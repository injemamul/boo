import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useBooStore } from "./SettingsStore";
import {
  SIZE_MAX,
  SIZE_MIN,
  heightForWidth,
  intensityLabel,
} from "../desktop/types";
import {
  CenterIcon,
  CloseIcon,
  CursorIcon,
  GhostMark,
  LoginIcon,
  PinIcon,
  QuitIcon,
  SizeIcon,
  SparkIcon,
} from "../ui/Icons";

const SIZE_STOPS = [150, 180, 220] as const;
const INTENSITY_STOPS = [
  { label: "Gentle", value: 0.7 },
  { label: "Balanced", value: 1 },
  { label: "Lively", value: 1.35 },
] as const;

export function Settings() {
  const settings = useBooStore((state) => state.settings);
  const boot = useBooStore((state) => state.boot);
  const error = useBooStore((state) => state.error);
  const updateSettings = useBooStore((state) => state.updateSettings);
  const closeSettings = useBooStore((state) => state.closeSettings);
  const centerOnScreen = useBooStore((state) => state.centerOnScreen);
  const comeToCursor = useBooStore((state) => state.comeToCursor);
  const quit = useBooStore((state) => state.quit);

  const [sizeDraft, setSizeDraft] = useState(settings.size);
  const focusedRef = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const commitTimer = useRef(0);

  useEffect(() => {
    if (!focusedRef.current && pendingRef.current === null) setSizeDraft(settings.size);
  }, [settings.size]);

  useEffect(() => {
    return () => {
      if (commitTimer.current) window.clearTimeout(commitTimer.current);
    };
  }, []);

  const queueSize = (value: number) => {
    setSizeDraft(value);
    pendingRef.current = value;
    if (commitTimer.current) window.clearTimeout(commitTimer.current);
    commitTimer.current = window.setTimeout(() => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      commitTimer.current = 0;
      if (pending !== null) void updateSettings({ size: pending });
    }, 110);
  };

  const commitSize = () => {
    if (commitTimer.current) {
      window.clearTimeout(commitTimer.current);
      commitTimer.current = 0;
    }
    const value = pendingRef.current ?? sizeDraft;
    pendingRef.current = null;
    void updateSettings({ size: value });
  };

  const fillPercent = ((sizeDraft - SIZE_MIN) / (SIZE_MAX - SIZE_MIN)) * 100;

  return (
    <div className="settings-panel">
      <header className="settings-header" data-tauri-drag-region="deep">
        <span className="settings-mark">
          <GhostMark size={30} />
        </span>
        <div className="settings-heading">
          <h1>Boo</h1>
          <p>Small ghost. Big feelings.</p>
        </div>
        <button
          type="button"
          className="settings-close"
          onClick={() => void closeSettings()}
          aria-label="Close settings"
        >
          <CloseIcon size={14} />
        </button>
      </header>

      <div className="settings-scroll">
        <motion.section
          className="settings-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="settings-section-title">Appearance</h2>

          <div className="settings-block">
            <div className="settings-row-line">
              <span className="settings-label">
                <SizeIcon size={15} />
                Size
              </span>
              <span className="settings-value">
                {sizeDraft} px · {heightForWidth(sizeDraft)} px tall
              </span>
            </div>
            <input
              className="boo-range"
              type="range"
              min={SIZE_MIN}
              max={SIZE_MAX}
              step={1}
              value={sizeDraft}
              style={{ "--fill": `${fillPercent}%` } as CSSProperties}
              aria-label="Boo's size"
              onFocus={() => {
                focusedRef.current = true;
              }}
              onChange={(event) => queueSize(Number(event.target.value))}
              onPointerUp={commitSize}
              onKeyUp={commitSize}
              onBlur={() => {
                focusedRef.current = false;
                commitSize();
              }}
            />
            <div className="range-labels">
              {SIZE_STOPS.map((stop) => (
                <button
                  key={stop}
                  type="button"
                  className={sizeDraft === stop ? "is-active" : ""}
                  onClick={() => {
                    setSizeDraft(stop);
                    void updateSettings({ size: stop });
                  }}
                >
                  {stop === 150 ? "Small" : stop === 180 ? "Medium" : "Large"}
                </button>
              ))}
            </div>
            <p className="settings-help">Boo keeps their proportions at every size.</p>
          </div>

          <div className="settings-divider" />

          <div className="settings-block">
            <div className="settings-row-line">
              <span className="settings-label">
                <SparkIcon size={15} />
                Animation
              </span>
              <span className="settings-value">{intensityLabel(settings.intensity)}</span>
            </div>
            <div className="segmented settings-segmented" role="group" aria-label="Animation intensity">
              {INTENSITY_STOPS.map((preset) => {
                const active = Math.abs(settings.intensity - preset.value) < 0.05;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    className={active ? "is-active" : ""}
                    aria-pressed={active}
                    onClick={() => void updateSettings({ intensity: preset.value })}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="settings-help">How much bounce, wiggle and fuss Boo brings.</p>
          </div>
        </motion.section>

        <motion.section
          className="settings-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="settings-section-title">Behaviour</h2>
          <SettingToggle
            icon={<PinIcon size={15} />}
            label="Always on top"
            description="Boo floats above your other windows."
            checked={settings.alwaysOnTop}
            onChange={(checked) => void updateSettings({ alwaysOnTop: checked })}
          />
          <div className="settings-divider" />
          <SettingToggle
            icon={<LoginIcon size={15} />}
            label="Launch at login"
            description={
              boot.autostartAvailable
                ? "Boo will be waiting when you log in."
                : "Available in the installed app."
            }
            checked={settings.launchAtLogin}
            onChange={(checked) => void updateSettings({ launchAtLogin: checked })}
          />
          <div className="settings-divider" />
          <SettingToggle
            icon={<GhostMark size={17} />}
            label="Sleep when idle"
            description="Boo drifts off after a long quiet stretch."
            checked={settings.autoSleep}
            onChange={(checked) => void updateSettings({ autoSleep: checked })}
          />
        </motion.section>

        <motion.section
          className="settings-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="settings-section-title">Placement</h2>
          <div className="placement-grid">
            <button type="button" className="placement-button" onClick={() => void centerOnScreen()}>
              <CenterIcon size={16} />
              <span>Center on screen</span>
            </button>
            <button type="button" className="placement-button" onClick={() => void comeToCursor()}>
              <CursorIcon size={16} />
              <span>Come to cursor</span>
            </button>
          </div>
          <p className="settings-help">Boo remembers the last spot you drag them to.</p>
        </motion.section>

        <motion.section
          className="settings-card about-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.09, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="about-line">
            <span className="about-mark"><GhostMark size={22} /></span>
            <div>
              <p className="about-title">Boo {boot.appVersion}</p>
              <p className="about-sub">A tiny friend for your desktop.</p>
            </div>
            <button type="button" className="quit-button" onClick={() => void quit()}>
              <QuitIcon size={14} />
              Quit Boo
            </button>
          </div>
        </motion.section>

      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            className="settings-error"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SettingToggle({
  icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="settings-toggle-row">
      <span className="settings-row-icon">{icon}</span>
      <div className="settings-toggle-copy">
        <span className="settings-label">{label}</span>
        <span className="settings-help">{description}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={"toggle settings-toggle" + (checked ? " is-on" : "")}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-thumb" />
      </button>
    </div>
  );
}
