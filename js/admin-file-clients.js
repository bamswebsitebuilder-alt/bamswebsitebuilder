// Visibility of recipient pickers only; not a permission or a deletion.
export const canSelectAdminClient = (client) =>
  Boolean(client?.id) && client.adminHideFileUpload !== true && client.adminListArchived !== true;
export const canReceiveAdminUpload = canSelectAdminClient;

// Match the active clients available when creating a project, quote, or invoice.
export const countActiveAdminClients = (clients) => clients.filter(canSelectAdminClient).length;

// Make clients identifiable by both organization and contact in compact native pickers.
export function adminClientPickerLabel(client) {
  const company = String(client?.businessName || "").trim();
  const person = String(client?.fullName || "").trim();
  const email = String(client?.email || "").trim();
  if (company && person && company.toLowerCase() !== person.toLowerCase()) return `${company} — ${person}`;
  return company || person || email || client?.id || "";
}
