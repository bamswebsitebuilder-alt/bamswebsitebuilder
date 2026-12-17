// Browser-only scratch quotes. No term is issued or written to Firebase here.
export function createQuoteDraftStore(readStorage, fields) {
  const key = (admin, client) => {
    if (!admin || !client) throw new Error("Select a client while signed in as an admin.");
    return 'bam-quote-saved-v1:'+encodeURIComponent(admin)+':'+encodeURIComponent(client);
  };
  const valid = draft => !!draft && fields.every(name => typeof draft[name] === 'string');
  function load(admin, client) {
    const raw = readStorage().getItem(key(admin,client));
    if (!raw) return null;
    let record;
    try {record = JSON.parse(raw);} catch {return null;}
    return record?.version === 1 && valid(record.fields) ? record : null;
  }
  function save(admin, client, draft) {
    if (!valid(draft)) throw new Error("Invalid quote draft.");
    const record = {version:1,fields:Object.fromEntries(fields.map(name => [name,draft[name]]))};
    readStorage().setItem(key(admin,client),JSON.stringify(record));
    return record;
  }
  function clearIssued(admin, client, quoteNumber) {
    if (load(admin,client)?.fields.number?.trim() !== quoteNumber) return false;
    readStorage().removeItem(key(admin,client));
    return true;
  }
  return {load,save,clearIssued};
}
