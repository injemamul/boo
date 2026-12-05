import { createRoot } from "react-dom/client";
import { App } from "./App";
import { isTauri } from "../desktop/bridge";
import "../styles/global.css";
import "../styles/menu.css";
import "../styles/settings.css";

const params = new URLSearchParams(window.location.search);
const preview = !isTauri || params.has("preview");
if (preview) {
  document.documentElement.dataset.preview = "true";
}
document.documentElement.dataset.booWindow = params.get("window") ?? "main";
document.addEventListener("contextmenu", (event) => {
  const role = document.documentElement.dataset.booWindow;
  if (role !== "main") event.preventDefault();
});

const container = document.getElementById("root");
if (!container) throw new Error("Boo could not find its root element.");

createRoot(container).render(<App />);
