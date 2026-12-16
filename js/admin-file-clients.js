// Visibility of recipient pickers only; not a permission or a deletion.
export const canSelectAdminClient = (client) =>
  Boolean(client?.id) && client.adminHideFileUpload !== true && client.adminListArchived !== true;
export const canReceiveAdminUpload = canSelectAdminClient;
