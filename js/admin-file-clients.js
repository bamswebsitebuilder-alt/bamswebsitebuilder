// Eligibility here is for the admin upload picker only, not access to records.
export const canReceiveAdminUpload = (client) => client.adminHideFileUpload !== true;
