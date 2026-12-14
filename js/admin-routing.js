// Share the exact dashboard route allowlist between navigation and login.
const panels = new Set(["overview", "clients", "projects", "subscriptions", "invoices", "files", "messages", "notifications", "hosting"]);
const supportsPanel = (panel, spanish) => panels.has(panel) || (!spanish && panel === "crm");

export function adminPanelPath(panel, spanish = false) {
  const root = spanish ? "/es/admin" : "/admin";
  return panel !== "overview" && supportsPanel(panel, spanish) ? `${root}/${panel}` : root;
}

export function adminRoute(location) {
  const match = /^(\/es)?\/(admin-dashboard(?:\.html)?|admin(?:\/([a-z]+))?)\/?$/.exec(location.pathname);
  if (!match) return null;
  const spanish = Boolean(match[1]);
  const section = match[3];
  if (section && !supportsPanel(section, spanish)) return null;

  // A real section path takes priority. Old #section bookmarks still open
  // the matching panel; #main-content stays an accessibility anchor.
  const legacy = (location.hash || "").slice(1);
  const panel = section || (supportsPanel(legacy, spanish) ? legacy : "overview");
  return { panel, spanish, path: adminPanelPath(panel, spanish) };
}
