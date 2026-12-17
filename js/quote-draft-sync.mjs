export const draftFields = Object.freeze(['number','provider','project','language','amount','payments','delivery','revisions','scope','costs','variations','plan','payment']);
export const sameDraftFields = (a,b) => !!a && !!b && draftFields.every(key=>a[key]===b[key]);
export class DraftConflict extends Error {}
const canonical = fields => Object.fromEntries(draftFields.map(key=>{
  if(typeof fields?.[key]!=='string')throw new Error('Invalid quote draft');
  return [key,fields[key]];
}));
export function createSyncedQuoteDrafts({ref,get,transact,timestamp,newRevision=()=>crypto.randomUUID()}){
  async function load(owner,client){
    const result=await get(ref(owner,client));
    return result.exists()?result.data():null;
  }
  async function save(owner,client,fields,expectedRevision){
    const target=ref(owner,client);
    const data={version:1,revision:newRevision(),fields:canonical(fields),updatedAt:timestamp()};
    await transact(async transaction=>{
      const current=await transaction.get(target);
      if((current.exists()?current.data().revision:null)!==expectedRevision)throw new DraftConflict();
      transaction.set(target,data);
    });
    return data;
  }
  async function clearIssued(owner,client,fields){
    const target=ref(owner,client);
    await transact(async transaction=>{
      const current=await transaction.get(target);
      if(current.exists()&&(current.data().fields?.number??'').trim()===fields.number.trim()&&
        sameDraftFields(current.data().fields,fields))transaction.delete(target);
    });
  }
  return {load,save,clearIssued};
}
