const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function taskValid(t){
  return t && typeof t.id==='string' && /^P?\d+$/.test(t.id) && typeof t.title==='string' &&
    Number.isInteger(t.g) && t.g>=0 && t.g<4 && typeof t.need==='string' && typeof t.done==='boolean' &&
    [t.sub,t.res].every(a=>Array.isArray(a)&&a.every(v=>typeof v==='string')) &&
    Array.isArray(t.flags) && t.flags.length===t.sub.length && t.flags.every(v=>typeof v==='boolean') &&
    (!t.color || /^#[0-9a-f]{6}$/i.test(t.color));
}
// One-time backfill for the legacy board. Later tasks use stampTasks at write time.
async function readBoard(db){
  const row=await db.prepare('SELECT revision,data FROM planner_board WHERE id=1').first();
  if(!row)return {revision:0,state:null};
  const state=JSON.parse(row.data);
  if(state.legacyDatesApplied || row.revision<28)return {revision:row.revision,state};
  const ids=new Set();
  let first=true;
  for(const task of state.tasks){
    if(ids.has(task.id))task.recordKey ||= crypto.randomUUID();
    ids.add(task.id);
    const number=Number(task.id);
    if(task.createdAt || number<0 || number>29)continue;
    const afternoon=number===28 || number===29;
    const minute=afternoon?13*60+40:first?12*60+33:8*60+Math.floor(Math.random()*601);
    if(!afternoon)first=false;
    task.createdAt=new Date(Date.UTC(2026,10,afternoon?28:27,0,minute-60)).toISOString();
  }
  state.legacyDatesApplied=true;
  const write=await db.prepare('UPDATE planner_board SET revision=revision+1,data=? WHERE id=1 AND revision=?')
    .bind(JSON.stringify(state),row.revision).run();
  if(write.meta.changes===1)return {revision:row.revision+1,state};
  return readBoard(db);
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}});
    if(url.pathname!=='/api/board')return new Response(null,{status:404});
    const db=env.DB;
    await db.prepare('CREATE TABLE IF NOT EXISTS planner_board (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)').run();
    if(request.method==='GET'){
      return reply(await readBoard(db));
    }
    if(request.method!=='PUT')return reply({},405);
    if(request.headers.get('Origin')!==url.origin)return reply({},403);
    const payload=await request.json().catch(()=>null);
    const state=payload?.state,rev=payload?.revision;
    if(!Number.isSafeInteger(rev)||rev<0||!state||!Array.isArray(state.tasks)||!state.tasks.every(taskValid)||
       !Number.isSafeInteger(state.next)||state.next<1||!Array.isArray(state.trash??[])||
       !(state.trash??[]).every(x=>x&&taskValid(x.task)&&Number.isInteger(x.index)))return reply({},400);
    const existing=await db.prepare('SELECT revision,data FROM planner_board WHERE id=1').first();
    if((existing?.revision??0)!==rev)return reply({},409);
    const previous=existing?JSON.parse(existing.data):{tasks:[]};
    if(previous.legacyDatesApplied)state.legacyDatesApplied=true;
    if (JSON.stringify(previous.tasks)!==JSON.stringify(state.tasks) ||
        JSON.stringify(previous.trash)!==JSON.stringify(state.trash)) {
      stampTasks(state,previous,new Date().toISOString());
    }
    state.reportGerman=Object.fromEntries(Object.entries(state.reportGerman??previous.reportGerman??{}).filter(([key,value])=>typeof value==='string'));
    const data=JSON.stringify(state);
    if(new TextEncoder().encode(data).length>524288)return reply({},413);
    const stmt=rev===0?db.prepare('INSERT OR IGNORE INTO planner_board VALUES(1,1,?)').bind(data):
      db.prepare('UPDATE planner_board SET revision=revision+1,data=? WHERE id=1 AND revision=?').bind(data,rev);
    const result=await stmt.run();
    return result.meta.changes===1?reply({revision:rev+1,state}):reply({},409);
  }
};
