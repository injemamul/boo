import { windowRole } from "../desktop/windowRole";
import { GhostApp } from "./GhostApp";
import { MenuApp } from "../menu/MenuApp";
import { SettingsApp } from "../settings/SettingsApp";

export function App() {
  if (windowRole === "menu") return <MenuApp />;
  if (windowRole === "settings") return <SettingsApp />;
  return <GhostApp />;
}
