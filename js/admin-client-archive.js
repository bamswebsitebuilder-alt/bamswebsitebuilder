export const isArchivedClient = (client) => client.adminListArchived === true;

export function clientsInArchiveView(clients, archived = false) {
  return clients.filter((client) => isArchivedClient(client) === archived);
}

// Recheck the saved role inside the transaction before changing list visibility.
export async function setClientArchived({ transact, profileRef, archived, administratorUid }) {
  if (!administratorUid || !profileRef?.id || profileRef.id === administratorUid || typeof archived !== "boolean") {
    throw new Error("Invalid client archive request.");
  }
  return transact(async (transaction) => {
    const snapshot = await transaction.get(profileRef);
    if (!snapshot.exists() || String(snapshot.data()?.role ?? "").trim().toLowerCase() !== "client") {
      throw new Error("The selected profile is no longer a client.");
    }
    if (isArchivedClient(snapshot.data()) === archived) return;
    transaction.update(profileRef, { adminListArchived: archived });
  });
}
