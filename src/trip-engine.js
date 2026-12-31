// Shared Recorder reconstruction and CarLinko trip entity discovery.
const tripEngine = (() => {
  const DAY=86400000, MILE=1.609344;
  const REQUIRED=['odometer','speed','soc','ignition','charging'];
  const DEFAULTS={history_days:10,recent_trip_count:5,minimum_trip_km:2,refresh_minutes:2,units:'metric',speed_gap_minutes:5,late_update_minutes:6,
    ignition_on:'on, true, 1, ready, hv ready, hv_ready, running, driving, active',
    ignition_off:'off, false, 0, not ready, not_ready, parked, inactive, stopped',
    charging_on:'on, true, 1, charging, active, ac charging, dc charging, ac_charging, dc_charging, charging_ac, charging_dc, charging ac, charging dc, hot_charging',
    charging_off:'off, false, 0, not charging, not_charging, notcharging, idle, stopped, complete, completed, charged, plugged in, plugged_in, plugged, connected, disconnected, awaiting charge, waiting, paused, charge_complete, charge_canceled, stop_charging'};
  const ALIASES={odometer:['odometer','total_mileage','total_distance','mileage'],speed:['speed','vehicle_speed','current_speed'],soc:['soc','battery_soc','state_of_charge','traction_battery_soc','battery_level','battery_percentage'],ignition:['ignition','ignition_state','ignition_status','hv_ready','vehicle_ready','ready','power_state'],charging:['charging_status','charging_state','is_charging','charging','charge_status','charge_state']};
  // Exact translation keys only: as an entity ID suffix, 'battery' also matches a 12 V battery.
  const TRANSLATION_KEYS={soc:['battery']};
  const norm=v=>String(v??'').trim().toLowerCase(), key=v=>norm(v).replace(/[^a-z0-9]+/g,'_');
  const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const num=v=>v===null||v===undefined||typeof v==='boolean'||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
  const nonnegative=v=>v!==null&&v>=0;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const asList=v=>String(v??'').split(',').map(norm).filter(Boolean);
  const bool=(v,on,off)=>{const s=norm(v);const a=asList(on).includes(s),b=asList(off).includes(s);return a===b?null:a};
  const ts=v=>{if(v===null||v===undefined||v==='')return null;if(typeof v==='number')return Number.isFinite(v)?(v<1e12?v*1000:v):null;const t=Date.parse(v);return Number.isFinite(t)?t:null};
  // Accept older YAML, but strip obsolete trip-source fields from the runtime
  // configuration and from the next saved visual-editor change.
  function cleanConfig(c){
    const next={...c};delete next.source;
    for(const k of Object.keys(next))if(k.startsWith('external_')||/^history_(attribute|order|distance_unit|speed_unit|consumption_unit|.*_field)$/.test(k))delete next[k];
    if(next.entities)next.entities=Object.fromEntries(Object.entries(next.entities).filter(([k])=>REQUIRED.includes(k)));
    return next;
  }
  const cfg=c=>({...DEFAULTS,...cleanConfig(c),history_days:clamp(Math.floor(num(c.history_days)??10),1,30),recent_trip_count:clamp(Math.floor(num(c.recent_trip_count)??5),1,30),minimum_trip_km:Math.max(0.1,num(c.minimum_trip_km)??2),refresh_minutes:clamp(num(c.refresh_minutes)??2,1,60),speed_gap_minutes:clamp(num(c.speed_gap_minutes)??5,1,30),late_update_minutes:clamp(num(c.late_update_minutes)??6,0,10)});
  const unitKey=u=>norm(u).replace(/\s+/g,'').replace(/kilometers?/g,'km').replace(/kilometres?/g,'km').replace(/miles?/g,'mi').replace(/hours?/g,'h').replace(/minutes?/g,'min').replace(/seconds?/g,'s');
  function convert(v,unit,type,fallback){
    v=num(v);if(v===null)return null;const u=unitKey(unit||fallback);
    const f={distance:{km:1,mi:MILE,m:.001},speed:{'km/h':1,kmh:1,kph:1,mph:MILE,'mi/h':MILE,'m/s':3.6},energy:{kwh:1,wh:.001,mwh:1000},duration:{s:1,min:60,h:3600,sec:1,hr:3600},soc:{'%':1,percent:1},consumption:{'kwh/100km':1,'wh/km':.1,'kwh/km':100,'kwh/100mi':1/MILE,'wh/mi':.1/MILE,'kwh/mi':100/MILE}};
    if(type==='consumption'&&['km/kwh','mi/kwh'].includes(u))return v>0?100/(v*(u==='mi/kwh'?MILE:1)):null;
    return Object.hasOwn(f[type]||{},u)?v*f[type][u]:null;
  }
  function stateValue(k,row,c,unit){
    const s=row?.state??row?.s;if(k==='ignition')return bool(s,c.ignition_on,c.ignition_off);
    if(k==='charging')return bool(s,c.charging_on,c.charging_off);
    const type=k==='odometer'?'distance':k==='speed'?'speed':'soc';
    const v=convert(s,row?.attributes?.unit_of_measurement||row?.a?.unit_of_measurement||unit,type,k==='soc'?'%':c[k+'_unit']);
    return nonnegative(v)&&(k!=='soc'||v<=100)?v:null;
  }
  function choose(c,h){
    const registry=Object.entries(h.entities||{}).map(([id,e])=>({...e,id:e.entity_id||id})).filter(e=>!e.disabled_by);
    const compatible=e=>{
      const name=key(e.id.split('.')[1]);
      return /^(sensor|binary_sensor|switch)\./.test(e.id)&&(Object.values(TRANSLATION_KEYS).flat().includes(e.translation_key)||Object.values(ALIASES).some(list=>
        list.some(a=>key(e.translation_key)===a||name===a||name.endsWith('_'+a))));
    };
    const ids=[...new Set(registry.filter(e=>/car[_-]?linko/i.test(e.platform||'')&&e.device_id&&compatible(e)).map(e=>e.device_id))];
    const device=c.device||c.device_id||(ids.length===1?ids[0]:null);
    const pool=device?registry.filter(e=>e.device_id===device&&compatible(e)):[];
    const out={};
    for(const k of REQUIRED){
      if(Object.hasOwn(c.entities||{},k)){out[k]=c.entities[k];continue;}
      const exact=pool.find(e=>TRANSLATION_KEYS[k]?.includes(e.translation_key)&&e.id.startsWith('sensor.'));
      if(exact){out[k]=exact.id;continue;}
      for(const a of ALIASES[k]){
        const e=pool.find(e=>key(e.translation_key)===a)||pool.find(e=>key(e.id.split('.')[1])===a||key(e.id.split('.')[1]).endsWith('_'+a));
        if(e&&/^(sensor|binary_sensor|switch)\./.test(e.id)){out[k]=e.id;break;}
      }
    }
    return {out, device, multiple:!device && ids.length>1};
  }
  function findEntities(c,h){return choose(c,h).out;}
  // REST history returns an array of arrays. Keep original units and timestamps.
  function extractHistory(raw,ids){
    if(!Array.isArray(raw))throw Error('Unexpected history response');
    const result={};for(const id of ids)result[id]=[];
    for(const rows of raw){
      if(!Array.isArray(rows)||!rows.length)continue;
      let id=rows.find(r=>r.entity_id)?.entity_id;if(!Object.hasOwn(result,id))continue;
      let unit;
      for(const r of rows){unit=r.attributes?.unit_of_measurement??unit;const t=ts(r.last_changed??r.last_updated??r.lu);if(t===null)continue;
        result[id].push({t,state:r.state??r.s,attributes:{unit_of_measurement:unit}});}
    }return result;
  }
  function mergeHistory(old,fresh,cutoff){
    const out={};for(const id of new Set([...Object.keys(old),...Object.keys(fresh)])){
      const byTime=new Map();for(const r of [...(old[id]||[]),...(fresh[id]||[])])byTime.set(r.t,r);
      const rows=[...byTime.values()].sort((a,b)=>a.t-b.t);
      let before=null;const retained=[];for(const r of rows){if(r.t<cutoff)before=r;else retained.push(r);}
      if(before)retained.unshift(before);out[id]=retained;
    }return out;
  }
  function reconstruct(history,entities,c0,from,now){
    const c=cfg(c0),capacity=num(c.battery_kwh),ev=[],seen={},last={};
    for(const k of REQUIRED){
      const id=entities[k],rows=[...(history[id]||[])].sort((a,b)=>a.t-b.t);
      for(const r of rows){
        if(r.t>now)continue;
        const v=stateValue(k,r,c,r.attributes?.unit_of_measurement);
        if(last[k]===v)continue;last[k]=v;
        ev.push({t:Math.max(from,r.t),rawTime:r.t,k,v});
        if(v!==null&&seen[k]===undefined)seen[k]=Math.max(from,r.t);
      }
    }
    ev.sort((a,b)=>a.t-b.t||a.rawTime-b.rawTime);
    const coverageStart=REQUIRED.every(k=>seen[k]!==undefined)?Math.max(...Object.values(seen)):null;
    const state={odometer:null,speed:null,soc:null,ignition:null,charging:null};
    let trip=null,staged=null,preMove=null,pending=null,prev=from,seenParked=false,skipped=0;
    const lateWindow=c.late_update_minutes*60000;
    // Individual HA entities from one vehicle update can be timestamped milliseconds apart.
    const sampleWindow=250;
    // Match the default late-telemetry allowance, with a shorter lead-in
    // matching the existing speed-before-ignition rule.
    const recoveryWindow=6*60000, movingLeadWindow=2*60000;
    const recoverySpeed=5;
    const trips=[];
    const snapshot=()=>({...state});
    // Use recorded speed as a consistency check, never as a replacement odometer.
    function trackSpeed(target,speed,elapsed,t){
      if(speed===null){target.movingKnown=false;return;}
      if(speed>1){
        if(t-target.lastSpeed>c.speed_gap_minutes*60000)target.movingKnown=false;
        else {target.moving+=elapsed/1000;target.speedDistance+=speed*elapsed/3600000;}
      }
    }
    function newTrip(t,baseline,acquisition){
      return {start:t,startAcquisition:acquisition,odo0:baseline.odometer,soc0:baseline.soc,
        odo1:state.odometer,soc1:state.soc,moved:false,moving:0,movingKnown:true,speedDistance:0,
        maxSpeed:state.speed??0,delayedStart:false,recovered:false,uncertainEnd:false,
        distanceValid:true,energyValid:true,lastSpeed:t,lastOdo:state.odometer};
    }
    function start(t,before,acquisition){
      if(!seenParked||state.ignition!==true||state.charging!==false)return;
      // Speed can report before ignition. Accept only a short, continuously moving,
      // otherwise parked/noncharging lead-in with a known baseline.
      const lead=preMove&&t-preMove.time<=movingLeadWindow&&state.speed>1?preMove:null;
      const baseline=lead?.baseline||before;
      const delayedStart=state.speed>1&&baseline.odometer!==null&&state.odometer!==null&&state.odometer>baseline.odometer;
      trip=newTrip(lead?.time??t,{
        odometer:baseline.odometer??state.odometer,soc:lead?baseline.soc:(baseline.soc??state.soc)
      },lead?.acquisition??acquisition);
      if(lead)Object.assign(trip,{moved:true,moving:lead.moving,movingKnown:lead.movingKnown,
        speedDistance:lead.speedDistance,maxSpeed:Math.max(lead.maxSpeed,trip.maxSpeed),energyValid:lead.energyValid});
      trip.delayedStart=delayedStart;
      preMove=null;
    }
    function observePending(t,before,acquisition){
      if(!pending)return;
      const badMotion=state.speed===null||state.speed>250||state.odometer===null||
        (before.odometer!==null&&state.odometer<before.odometer);
      if(state.ignition!==true||state.charging===null||badMotion||t-pending.ignition>recoveryWindow){
        pending=null;
        return;
      }
      const freshSpeed=acquisition.speed&&state.speed>=recoverySpeed;
      const socRose=before.soc!==null&&state.soc!==null&&state.soc>before.soc;
      if(state.charging===true){
        if(pending.clear){pending=null;return;}
        // Movement during reported charging is a lead only. It cannot confirm a drive.
        if(state.speed<=1||socRose)pending.lead=null;
        if(!socRose&&freshSpeed&&before.speed!==null&&before.speed<=1){
          pending.lead={time:t,baseline:before,acquisition};
        }
        return;
      }

      if(!pending.clear){
        pending.clear={time:t,reportedAt:acquisition.charging?.at??t,baseline:snapshot(),
          acquisition,energyValid:Boolean(acquisition.soc&&state.soc!==null)};
      }
      const clear=pending.clear;
      if(t>clear.time&&(socRose||state.soc===null))clear.energyValid=false;
      const lead=pending.lead;
      // A stop, SOC gain, or older moving reading disqualifies backdating.
      if(state.speed<=1||socRose||lead&&t-lead.time>movingLeadWindow)pending.lead=null;
      if(acquisition.soc)pending.freshSoc=state.soc!==null;
      const odometerGain=state.odometer-clear.baseline.odometer;
      const freshDistance=t>clear.time&&acquisition.odometer&&odometerGain>=0.1-1e-9;
      const acceptedLead=pending.lead;
      const evidenceStart=acceptedLead?.time??clear.time;
      const evidenceDistance=state.odometer-(acceptedLead?.baseline.odometer??clear.baseline.odometer);
      if(freshDistance&&evidenceDistance/((t-evidenceStart)/3600000)>250){
        pending=null;
        return;
      }
      if(!freshSpeed&&!freshDistance)return;
      const motionAt=Math.min(freshSpeed?acquisition.speed.at:Infinity,
        freshDistance?acquisition.odometer.at:Infinity);
      if(Math.max(motionAt,clear.reportedAt)-pending.ignition>recoveryWindow){
        pending=null;
        return;
      }

      // A coarse odometer can report movement after it happened. Use the
      // first confirmed noncharging baseline when no fresh speed marks departure.
      if(acceptedLead){
        trip=newTrip(acceptedLead.time,acceptedLead.baseline,acceptedLead.acquisition);
        trip.movingKnown=false;
        trip.energyValid=false;
      }else if(freshDistance){
        trip=newTrip(clear.time,clear.baseline,clear.acquisition);
        trip.energyValid=clear.energyValid;
      }else{
        trip=newTrip(t,{odometer:before.charging===false?before.odometer:state.odometer,soc:state.soc},acquisition);
        trip.energyValid=pending.freshSoc===true;
      }
      trip.recovered=true;
      trip.moved=true;
      pending=null;
    }

    function finish(t,endState,active=false,boundary={}){
      if(!trip)return null;
      const d=trip.odo0!==null&&endState.odometer!==null?endState.odometer-trip.odo0:null,duration=Math.max(0,(t-trip.start)/1000);
      if(!trip.moved||!trip.distanceValid||d===null||d<c.minimum_trip_km||duration<=0||(!trip.delayedStart&&d/(duration/3600)>250)){if(trip.moved&&!active)skipped++;return null;}
      const drop=trip.soc0!==null&&endState.soc!==null?trip.soc0-endState.soc:null;
      const energy=trip.energyValid&&capacity>0&&drop!==null&&drop>0?capacity*drop/100:null;
      const mismatch=trip.movingKnown&&Math.abs(trip.speedDistance-d)>Math.max(1,d*.25);
      const uncertainTime=trip.delayedStart||trip.recovered||trip.uncertainEnd;
      const avg=d/(duration/3600),moving=trip.moving>0?d/(trip.moving/3600):null;
      // Quantised odometers and sparse state changes warrant tolerance. Never
      // interpret the comparison as proof of actual speed or departure time.
      const plausibleMax=trip.maxSpeed+Math.max(10,trip.maxSpeed*.15);
      const avgOK=avg<=250&&(!trip.maxSpeed||avg<=plausibleMax);
      const movingOK=trip.movingKnown&&moving!==null&&moving<=250&&trip.maxSpeed>1&&moving<=plausibleMax;
      const timingConfidence=uncertainTime?'reduced':'high';
      const speedConfidence=uncertainTime||mismatch||!trip.movingKnown?'reduced':'high';
      return {start:trip.start,end:t,active,soc_start:trip.soc0,soc_end:endState.soc,start_acquisition:trip.startAcquisition,...boundary,distance:d,energy,consumption:energy===null?null:energy/d*100,duration,avg_speed:avgOK?avg:null,moving_speed:movingOK?moving:null,estimated:true,
        confidence:{duration:timingConfidence,avg_speed:avgOK?speedConfidence:'insufficient',moving_speed:movingOK?speedConfidence:'insufficient'},
        reliability:{delayedStart:trip.delayedStart,recovered:trip.recovered,uncertainEnd:trip.uncertainEnd,speedDistance:trip.speedDistance,speedDistanceMismatch:mismatch,movingCoverage:trip.movingKnown,maxSpeed:trip.maxSpeed}};
    }
    function commitStaged(){
      if(!staged)return;
      const held=trip;
      trip=staged.trip;
      const x=finish(staged.time,staged.end,false,{end_acquisition:staged.acquisition,soc_end_reported_at:staged.socReportedAt});
      if(x)trips.push(x);
      trip=held;
      staged=null;
    }
    for(let i=0;i<ev.length;){
      const t=ev[i].t, before=snapshot(),delta=Math.max(0,t-prev);
      if(trip)trackSpeed(trip,before.speed,delta,t);
      else if(preMove)trackSpeed(preMove,before.speed,delta,t);
      const changed=new Set();
      const acquisition={};
      // Apply different fields from a near-simultaneous acquisition as one batch.
      // A second transition of the same entity is a separate acquisition unless
      // its timestamp is exactly identical (e.g. an initial history boundary).
      while(i<ev.length&&ev[i].t-t<=sampleWindow){
        if(ev[i].t!==t&&changed.has(ev[i].k))break;
        const e=ev[i++];state[e.k]=e.v;changed.add(e.k);
        acquisition[e.k]={at:e.rawTime,value:e.v};
      }
      const socReportedAt=acquisition.soc?.at??null;
      prev=t;
      // A following active charge is never counted as part of a drive.
      if(state.charging===true){
        if(trip){trip.uncertainEnd=true;const x=finish(t,before,false,{ends_at_charging:true});if(x)trips.push(x);trip=null;}
        // Unplugging and ignition-on can arrive together, so keep a parked state seen while charging.
        commitStaged();
        if(!pending&&seenParked&&before.ignition===false&&state.ignition===true&&before.charging===true&&
          before.speed!==null&&before.speed<=1&&before.odometer!==null){
          pending={ignition:acquisition.ignition.at,clear:null,lead:null,freshSoc:false};
        }
        observePending(t,before,acquisition);
        preMove=null;seenParked=state.ignition===false;continue;
      }
      if(state.charging===null){
        pending=null;
        if(trip?.moved)skipped++;trip=null;commitStaged();preMove=null;seenParked=false;continue;
      }
      if(state.ignition===null){
        pending=null;
        if(trip?.moved)skipped++;trip=null;commitStaged();preMove=null;seenParked=false;continue;
      }
      // Wait for a known parked state before accepting a new ignition session.
      if(state.ignition===false){
        pending=null;
        if(trip){
          // Accept same-timestamp final readings, then allow a short late odometer/SOC update.
          if(state.odometer===null||state.odometer<trip.lastOdo)trip.distanceValid=false;
          if(state.soc===null||(trip.recovered&&trip.start<t&&before.soc!==null&&state.soc>before.soc))trip.energyValid=false;
          trip.uncertainEnd=state.speed===null||state.speed>1;
          const end={...state};if(state.speed>1||((end.odometer??-1)>(trip.odo0??Infinity)))trip.moved=true;
          staged={trip,end,time:t,initialOdo:end.odometer,lateOdoAt:null,lateSoc:null,lateBlocked:false,socReportedAt,acquisition};trip=null;preMove=null;
        }else{
          // A genuine new zero-to-moving speed transition is a possible next trip.
          // Do not assign its distance to the staged, ignition-off trip.
          const newMovement=changed.has('speed')&&before.speed!==null&&before.speed<=1&&state.speed>1;
          if(staged&&(t-staged.time>lateWindow||newMovement))commitStaged();
          if(newMovement&&seenParked&&before.odometer!==null){
            preMove={time:t,baseline:before,acquisition,energyValid:before.soc!==null&&state.soc!==null,moving:0,movingKnown:true,speedDistance:0,maxSpeed:state.speed,lastSpeed:t};
          }else if(preMove&&(state.speed===null||state.speed<=1||t-preMove.time>movingLeadWindow||state.odometer===null||state.odometer<preMove.baseline.odometer))preMove=null;
          if(preMove&&state.soc===null)preMove.energyValid=false;
          if(preMove&&changed.has('speed')){preMove.lastSpeed=t;preMove.maxSpeed=Math.max(preMove.maxSpeed,state.speed??0);}
          if(staged&&lateWindow>0&&t-staged.time<=lateWindow){
            // Adaptive parked polling can deliver the final odometer several minutes late.
            // Limit the total correction, never cross ignition/charging/unknown boundaries.
            if(changed.has('odometer')){
              if(state.odometer===null||staged.initialOdo===null||state.odometer<staged.end.odometer||state.odometer-staged.initialOdo>5)staged.lateBlocked=true;
              if(!staged.lateBlocked&&staged.trip.moved&&state.odometer>staged.end.odometer){
                staged.end.odometer=state.odometer;staged.lateOdoAt=t;
              }
            }
            if(changed.has('soc')){
              // A standalone parked SOC decline is not driving consumption.
              staged.lateSoc=state.soc!==null&&staged.end.soc!==null&&state.soc<=staged.end.soc?{value:state.soc,time:t,reportedAt:socReportedAt}:null;
            }
            if(!staged.lateBlocked&&staged.lateOdoAt!==null&&staged.lateSoc&&Math.abs(staged.lateOdoAt-staged.lateSoc.time)<=60000){
              staged.end.soc=staged.lateSoc.value;
              staged.socReportedAt=staged.lateSoc.reportedAt;
            }
          }
        }
        seenParked=true;continue;
      }
      if(staged)commitStaged();
      const wasPending=!!pending;
      if(!trip&&pending)observePending(t,before,acquisition);
      if(!trip&&!wasPending&&before.ignition===false)start(t,before,acquisition);
      if(trip){
        if(changed.has('speed')){trip.lastSpeed=t;trip.maxSpeed=Math.max(trip.maxSpeed,state.speed??0);}
        if(state.speed>1||(state.odometer!==null&&trip.odo0!==null&&state.odometer>trip.odo0))trip.moved=true;
        if(changed.has('odometer')){
          if(state.odometer===null||(trip.lastOdo!==null&&state.odometer<trip.lastOdo))trip.distanceValid=false;
          if(state.odometer!==null)trip.lastOdo=state.odometer;
        }
        if(state.soc===null||(trip.recovered&&trip.start<t&&before.soc!==null&&state.soc>before.soc))trip.energyValid=false;
        trip.odo1=state.odometer;trip.soc1=state.soc;
      }
    }
    if(staged)commitStaged();
    let active=null;
    if(trip){
      trackSpeed(trip,state.speed,Math.max(0,now-prev),now);
      active=finish(now,state,true);
      if(!active&&trip.moved)active={start:trip.start,end:now,active:true,distance:trip.distanceValid&&trip.odo0!==null&&state.odometer!==null?Math.max(0,state.odometer-trip.odo0):null,energy:null,consumption:null,duration:(now-trip.start)/1000,avg_speed:null,moving_speed:null,estimated:true,confidence:{duration:trip.delayedStart||trip.recovered?'reduced':'high',avg_speed:'insufficient',moving_speed:'insufficient'}};
    }
    trips.sort((a,b)=>a.end-b.end);
    return {trips,active,coverageStart,skipped};
  }
  function summaries(data,count=5){
    const rows=data.trips;
    return {trip:data.active||rows.at(-1)||{},recent:[...rows].reverse().slice(0,clamp(Math.floor(num(count)??5),1,30))};
  }
  function format(v,type,c){
    const imperial=c.units==='imperial';if(!nonnegative(v))return ['–',''];
    if(type==='duration')return [String(Math.round(v/60)),'min'];
    if(type==='distance')return [(imperial?v/MILE:v).toFixed(1),imperial?'mi':'km'];
    if(type==='speed')return [(imperial?v/MILE:v).toFixed(0),imperial?'mph':'km/h'];
    if(type==='energy')return [v.toFixed(1),'kWh'];
    if(type==='consumption')return [(imperial?v*MILE:v).toFixed(1),imperial?'kWh/100 mi':'kWh/100 km'];
    return [String(v),''];
  }
  return { DAY,MILE,REQUIRED,DEFAULTS,cfg,cleanConfig,choose,findEntities,extractHistory,mergeHistory,reconstruct,summaries,convert,format,stateValue,esc,num,clamp,nonnegative };
})();
