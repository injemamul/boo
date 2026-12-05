import { useEffect } from "react";
import { useBooStore, initBooStore } from "./SettingsStore";
import { Settings } from "./Settings";

export function SettingsApp() {
  useEffect(() => {
    void initBooStore();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void useBooStore.getState().closeSettings();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="settings-window">
      <Settings />
    </div>
  );
}
