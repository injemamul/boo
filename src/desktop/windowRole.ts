export type WindowRole = "ghost" | "menu" | "settings";

export function detectWindowRole(): WindowRole {
  if (typeof window === "undefined") return "ghost";
  const role = new URLSearchParams(window.location.search).get("window");
  if (role === "menu" || role === "settings") return role;
  return "ghost";
}

export const windowRole = detectWindowRole();
export const isPreview = typeof window !== "undefined" &&
  (!("__TAURI_INTERNALS__" in window) || new URLSearchParams(window.location.search).has("preview"));
