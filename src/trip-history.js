// Connection-scoped Recorder cache. The resolved device and entity order are
// part of the key, including manual overrides and explicit missing mappings.
const tripHistory = (() => {
  const {DAY,REQUIRED,mergeHistory,extractHistory,reconstruct}=tripEngine;
  const connections=new WeakMap();
  const maxEntries=6, maxRows=150000, maxAge=30*60000;
  const connection=hass=>hass.connection||hass;
  const identity=resolved=>JSON.stringify([resolved.device,...REQUIRED.map(key=>resolved.out[key])]);

  function entriesFor(hass){
    const key=connection(hass);
    if(!connections.has(key))connections.set(key,new Map());
    return connections.get(key);
  }

  function prune(entries,now){
    for(const [key,entry] of entries){
      if(!entry.pending&&now-entry.used>maxAge)entries.delete(key);
    }
    for(const [key,entry] of entries){
      if(entries.size<=maxEntries)break;
      if(!entry.pending)entries.delete(key);
    }
  }

  async function fetchHistory(hass,entry,ids,cutoff,now){
    const canExtend=entry.start<=cutoff&&entry.end>=cutoff;
    const start=canExtend?Math.max(cutoff,entry.end-120000):cutoff;
    let history=canExtend?entry.history:{};
    for(let cursor=start;cursor<now;){
      const end=Math.min(cursor+3*DAY,now);
      const query=new URLSearchParams({
        filter_entity_id:ids.join(','),end_time:new Date(end).toISOString(),
        significant_changes_only:'0'
      });
      const raw=await hass.callApi('GET','history/period/'+encodeURIComponent(new Date(cursor).toISOString())+'?'+query);
      history=mergeHistory(history,extractHistory(raw,ids),cutoff);
      if(Object.values(history).reduce((total,rows)=>total+rows.length,0)>maxRows){
        throw Error('Too many Recorder readings. Choose a shorter history period.');
      }
      cursor=end;
    }
    entry.history=history;
    entry.start=cutoff;
    entry.end=now;
    entry.results=new Map();
  }

  function compute(entry,entities,config){
    const settings=['history_days','minimum_trip_km','speed_gap_minutes','late_update_minutes','ignition_on',
      'ignition_off','charging_on','charging_off','odometer_unit','speed_unit','battery_kwh'];
    const key=JSON.stringify(settings.map(name=>config[name]));
    if(!entry.results.has(key)){
      const cutoff=entry.end-config.history_days*DAY;
      const history=mergeHistory(entry.history,{},cutoff);
      const computed=reconstruct(history,entities,config,cutoff,entry.end);
      if(entry.results.size>=8)entry.results.delete(entry.results.keys().next().value);
      entry.results.set(key,{history,computed});
    }
    return entry.results.get(key);
  }

  async function load(hass,key,entities,config,force=false){
    const now=Date.now(), cutoff=now-config.history_days*DAY;
    const entries=entriesFor(hass);
    let entry=entries.get(key);
    if(!entry){
      prune(entries,now);
      if(entries.size>=maxEntries){
        const idle=[...entries].find(([,candidate])=>!candidate.pending);
        if(!idle)throw Error('Several Recorder requests are running. Try refreshing in a moment.');
        entries.delete(idle[0]);
      }
      entry={start:Infinity,end:0,history:{},results:new Map()};
      entries.set(key,entry);
    }
    entry.used=now;
    entries.delete(key);
    entries.set(key,entry);
    const covers=()=>entry.start<=entry.end-config.history_days*DAY;
    // A compatible caller joins the running request even on manual refresh.
    // A wider window waits for the first request before requesting more history.
    while(entry.pending){
      const coversPending=entry.pending.cutoff<=cutoff||entry.pending.days>=config.history_days;
      await entry.pending.task;
      if(coversPending&&covers())return compute(entry,entities,config);
    }
    if(!force&&covers()&&now-entry.end<config.refresh_minutes*60000){
      prune(entries,now);
      return compute(entry,entities,config);
    }
    const ids=[...new Set(REQUIRED.map(name=>entities[name]))];
    const task=fetchHistory(hass,entry,ids,cutoff,now);
    entry.pending={task,cutoff,days:config.history_days};
    prune(entries,now);
    try{
      await task;
      return compute(entry,entities,config);
    }finally{
      entry.pending=null;
      prune(entries,Date.now());
    }
  }
  return {connection,identity,load};
})();
