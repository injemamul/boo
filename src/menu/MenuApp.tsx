import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useBooStore, initBooStore } from "../settings/SettingsStore";
import { MenuRoot } from "./MenuRoot";

export function MenuApp() {
  const ready = useBooStore((state) => state.ready);
  const [view, setView] = useState<"root" | "mood" | "position">("root");

  useEffect(() => {
    void initBooStore();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (view === "root") void useBooStore.getState().closeMenu();
        else setView("root");
      }
      if (event.key === "ArrowLeft" && view !== "root") setView("root");
    };
    const onBlur = () => setView("root");
    const onFocus = () => setView("root");
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [view]);

  return (
    <div className="context-window">
      <div className="context-panel">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            className="menu-view"
            initial={{ opacity: 0, x: view === "root" ? -8 : 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: view === "root" ? -8 : 10 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {ready ? (
              <MenuRoot view={view} onViewChange={setView} />
            ) : (
              <div className="menu-loading">
                <span className="menu-loading-dot" />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <MenuError />
      </div>
    </div>
  );
}

function MenuError() {
  const error = useBooStore((state) => state.error);
  return (
    <AnimatePresence>
      {error && (
        <motion.div
          className="menu-error"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
        >
          {error}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
