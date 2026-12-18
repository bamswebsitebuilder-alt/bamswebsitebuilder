// Visibility of recipient pickers only; not a permission or a deletion.
export const canSelectAdminClient = (client) =>
  Boolean(client?.id) && client.adminHideFileUpload !== true && client.adminListArchived !== true;
export const canReceiveAdminUpload = canSelectAdminClient;

// Match the active clients available when creating a project, quote, or invoice.
export const countActiveAdminClients = (clients) => clients.filter(canSelectAdminClient).length;

export function projectsForAdminView(projects, clients, inactiveHistory = false) {
  const activeClientIds = new Set(clients.filter(canSelectAdminClient).map(({id}) => id));
  return projects.filter(({userId}) => activeClientIds.has(userId) !== inactiveHistory);
}


const closedProjectStatuses = new Set(["completed", "complete", "finished", "cancelled", "canceled", "archived", "closed"]);

// Use the document owner's ID, not editable project fields, to join the two lists.
export function countOpenAdminProjects(clients, projectsByClient, loaded, errors) {
  const active = clients.filter(canSelectAdminClient);
  if (errors.has("clients") || active.some(({id}) => !loaded.has(id) || errors.has(id))) return null;
  return active.filter(({id}) => {
    const project = projectsByClient.get(id);
    return project && !closedProjectStatuses.has(String(project.status || "").trim().toLowerCase());
  }).length;
}


// Make clients identifiable by both organization and contact in compact native pickers.
export function adminClientPickerLabel(client) {
  const company = String(client?.businessName || "").trim();
  const person = String(client?.fullName || "").trim();
  const email = String(client?.email || "").trim();
  if (company && person && company.toLowerCase() !== person.toLowerCase()) return `${company} — ${person}`;
  return company || person || email || client?.id || "";
}
