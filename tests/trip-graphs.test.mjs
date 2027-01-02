import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const load = name => readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
function engineContext(){
  let now=Date.UTC(2026,5,18,14);
  class Clock extends Date {static now(){return now;}}
  const api=runInNewContext(['vehicle-states','trip-engine','trip-history','trip-graphs'].map(load).join('\n')+
    '\n({tripEngine,tripHistory,tripGraphs,vehicleStates})',{Date:Clock,URLSearchParams,HTMLElement:class{}});
  return {...api,now:()=>now,advance:ms=>now+=ms};
}

test('shared Recorder requests deduplicate, reuse recent results and fetch incrementally',async()=>{
  const {tripEngine,tripHistory,now,advance}=engineContext();
  const config=tripEngine.cfg({history_days:1});
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.one_'+key]));
  const identity=tripHistory.identity({device:'one',out});
  const calls=[];
  const hass={connection:{},callApi(method,url){calls.push(url);return Promise.resolve([]);}};
  const [one,two]=await Promise.all([
    tripHistory.load(hass,identity,out,config),tripHistory.load({...hass},identity,out,config,true)]);
  assert.equal(calls.length,1);
  assert.equal(one,two);
  assert.equal(await tripHistory.load(hass,identity,out,config),one);
  advance(180000);
  await tripHistory.load(hass,identity,out,config);
  assert.equal(calls.length,2);
  const start=decodeURIComponent(calls[1].split('/')[2].split('?')[0]);
  assert.equal(Date.parse(start),now()-300000);
  await tripHistory.load(hass,tripHistory.identity({device:'two',out}),out,config);
  await tripHistory.load({...hass,connection:{}},identity,out,config);
  const changed={...out,soc:'sensor.manual_soc'};
  await tripHistory.load(hass,tripHistory.identity({device:'one',out:changed}),changed,config);
  assert.equal(calls.length,5);
  assert.match(calls[4],/manual_soc/);
});

test('Recorder failures clear the in-flight request so manual refresh can retry',async()=>{
  const {tripEngine,tripHistory}=engineContext();
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.'+key]));
  const identity=tripHistory.identity({device:'one',out}),config=tripEngine.cfg({history_days:1});
  let attempts=0;
  const hass={connection:{},async callApi(){if(++attempts===1)throw Error('Unavailable');return [];}};
  await assert.rejects(tripHistory.load(hass,identity,out,config),/Unavailable/);
  const result=await tripHistory.load(hass,identity,out,config,true);
  assert.equal(attempts,2);
  assert.equal(result.computed.trips.length,0);
});

test('comparison weights valid energy, preserves zero and counts distance independently',()=>{
  const {tripGraphs}=engineContext();
  const stats=tripGraphs.comparison([
    {active:false,distance:10,energy:1,consumption:10},
    {active:false,distance:30,energy:6,consumption:20},
    {active:false,distance:5,energy:0,consumption:0},
    {active:false,distance:8,energy:null,consumption:null},
    {active:false,distance:2,energy:1,consumption:-2},
    {active:true,distance:100,energy:10,consumption:10}
  ],5);
  assert.equal(stats.total_distance,55);
  assert.equal(stats.average,700/45);
  assert.equal(stats.best,0);
  const html=tripGraphs.metrics({labels:{total_distance:'Distance <all>'},display:{best:false}},
    {total_distance:['Total Distance','distance'],best:['Best Trip','consumption']},stats);
  assert.match(html,/Distance &lt;all&gt;/);
  assert.doesNotMatch(html,/Best Trip/);
  assert.equal(tripGraphs.measurement(stats.average,'consumption',{units:'imperial'}),'25.0 kWh/100 mi');
  assert.equal(tripGraphs.measurement(null,'consumption',{}),'—');
});

test('capacity changes consumption without changing trip boundaries, even when charging starts',()=>{
  const {tripEngine,now}=engineContext();
  const start=now()-3600000;
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.'+key]));
  const rows=(changes,unit)=>changes.map(([minute,state])=>({t:start+minute*60000,state,attributes:{unit_of_measurement:unit}}));
  const history={
    [out.odometer]:rows([[0,100],[6,104],[11,108]],'km'),
    [out.speed]:rows([[0,0],[1,60],[11,0]],'km/h'),
    [out.soc]:rows([[0,80],[7,78],[11,90]],'%'),
    [out.ignition]:rows([[0,'off'],[1,'on'],[13,'off']]),
    [out.charging]:rows([[0,'not_charging'],[11,'charging'],[18,'complete']])
  };
  const withCapacity=tripEngine.reconstruct(history,out,{battery_kwh:45},start,now()).trips[0];
  const optional=tripEngine.reconstruct(history,out,{},start,now()).trips[0];
  assert.equal(withCapacity.energy,.9);
  assert.equal(optional.consumption,null);
  for(const name of ['start','end','distance','avg_speed','duration'])assert.equal(optional[name],withCapacity[name]);
});

function sample(t,state,unit='%'){
  return {t,state,attributes:{unit_of_measurement:unit}};
}
const pairs=points=>Array.from(points,p=>[p.t,p.v]);

test('SOC holds its recorded state from the baseline to end and across sparse readings',()=>{
  const {tripEngine,tripGraphs}=engineContext();
  const settings=tripEngine.cfg({speed_gap_minutes:1});
  const trip={start:30000,end:730000};
  const constant=tripGraphs.samples([sample(4000,85)],'soc',trip,settings);
  assert.deepEqual(pairs(constant),[[0,85],[700,85]]);
  assert.ok(constant.every(p=>p.synthetic));
  const short=tripGraphs.samples([sample(30000,85)],'soc',{...trip,end:45000},settings);
  assert.deepEqual(pairs(short),[[0,85],[15,85]]);
  const changes=tripGraphs.samples([sample(4000,85),sample(400000,83),sample(730000,81),
    sample(730001,99)],'soc',trip,settings);
  assert.deepEqual(pairs(changes),[[0,85],[370,83],[700,81]]);
  assert.equal(changes.at(-1).synthetic,undefined);
  assert.equal(tripGraphs.plotPaths(changes,x=>x,y=>y,100).line,'M0,85H370V83H700V81');
});

test('SOC holds only until an explicit unknown or unavailable reading',()=>{
  const {tripEngine,tripGraphs}=engineContext();
  const settings=tripEngine.cfg({speed_gap_minutes:1});
  const points=tripGraphs.samples([sample(0,85),sample(1000,84),sample(2100,'unavailable'),
    sample(70000,83),sample(71000,0),sample(72000,'unknown')],'soc',{start:0,end:80000},settings);
  assert.deepEqual(pairs(points),[[0,85],[1,84],[2.1,84],[2.1,null],[70,83],[71,0],[72,0],[72,null]]);
  assert.equal(tripGraphs.plotPaths(points,x=>x,y=>y,100).line,'M0,85H1V84H2.1V84M70,83H71V0H72V0');
  const noBaseline=tripGraphs.samples([sample(0,85),sample(1000,'unavailable'),sample(5000,80)],
    'soc',{start:2000,end:6000},settings);
  assert.deepEqual(pairs(noBaseline),[[3,80],[4,80]]);
});

test('speed retains zero and exact endpoints without extending stale movement',()=>{
  const {tripEngine,tripGraphs}=engineContext();
  const settings=tripEngine.cfg({speed_gap_minutes:1});
  const speed=(t,state)=>sample(t,state,'km/h');
  const points=tripGraphs.samples([speed(0,0),speed(15000,45),speed(150000,40),speed(165000,0),
    speed(170000,70)],'speed',{start:10000,end:165000},settings);
  assert.deepEqual(pairs(points),[[0,0],[5,45],[65,null],[140,40],[155,0]]);
  assert.equal(points.at(-1).synthetic,undefined);
  assert.equal(tripGraphs.plotPaths(points,x=>x,y=>y,100).line,'M0,0H5V45M140,40H155V0');
  assert.deepEqual(pairs(tripGraphs.samples([speed(0,60)],'speed',{start:65000,end:70000},settings)),[]);
});

test('downsampling preserves speed extrema, gaps and final zero',()=>{
  const {tripEngine,tripGraphs}=engineContext();
  const dense=Array.from({length:5000},(_,i)=>sample(i,i===1500?140:i===1520?'unknown':
    i===4999?0:70+(i%20),'km/h'));
  const reduced=tripGraphs.samples(dense,'speed',{start:0,end:4999},tripEngine.cfg({}));
  assert.ok(reduced.length<=220);
  assert.ok(reduced.some(point=>point.t===1.5&&point.v===140));
  assert.ok(reduced.some(point=>point.t===1.52&&point.v===null));
  assert.equal(reduced.at(-1).v,0);
});

function reconstructionFixture(start){
  const out={odometer:'odo',speed:'speed',soc:'soc',charging:'charging',ignition:'ignition'};
  const history={
    odo:[[0,100],[5,104],[12,109],[20,109],[25,113],[30,117]],
    speed:[[0,0],[1,60],[8,40],[11,0],[21,60],[30,0]],
    soc:[[0,80],[7,79],[12.5,77],[14,95],[21,94],[30,93]],
    charging:[[0,'off'],[14,'charging'],[19,'off']],
    ignition:[[0,'off'],[1,'on'],[11,'off'],[21,'on'],[30,'off']]
  };
  return {out,history:Object.fromEntries(Object.entries(history).map(([key,rows])=>
    [key,rows.map(([min,state])=>sample(start+min*60000,state,({odo:'km',speed:'km/h',soc:'%'})[key]))]))};
}

test('accepted late odometer and SOC update shared summary without fabricating graph samples',()=>{
  const {tripEngine,tripGraphs,now}=engineContext();
  const start=now()-3600000;
  const {out,history}=reconstructionFixture(start);
  const config=tripEngine.cfg({battery_kwh:50});
  const early=tripEngine.reconstruct(history,out,config,start,start+11.5*60000).trips[0];
  const result=tripEngine.reconstruct(history,out,config,start,now());
  const [first,second]=result.trips;
  assert.deepEqual([early.distance,early.soc_end],[4,79]);
  assert.deepEqual([first.distance,first.soc_end,first.energy],[9,77,1.5]);
  assert.equal(first.end,early.end);
  assert.equal(first.soc_end_reported_at,start+12.5*60000);
  const series=tripGraphs.samples(history.soc,'soc',first,config);
  assert.deepEqual(pairs(series),[[0,80],[360,79],[600,79]]);
  assert.deepEqual(pairs(tripGraphs.samples(history.soc,'soc',second,config)),[[0,94],[540,93]]);
  assert.equal(tripEngine.summaries(result).recent[1],first);
  assert.equal(tripGraphs.comparison(result.trips,5).rows[0],first);
});

test('a charge starting in the end acquisition excludes that batch from both graphs',()=>{
  const {tripEngine,tripGraphs,now}=engineContext();
  const start=now()-3600000,end=start+11*60000;
  const config=tripEngine.cfg({battery_kwh:50});
  for(const offset of [0,100]){
    const {out,history}=reconstructionFixture(start);
    history.charging[1].t=end+offset;
    history.soc=[...history.soc.slice(0,2),sample(end+offset,97),...history.soc.slice(4)];
    const [trip]=tripEngine.reconstruct(history,out,config,start,now()).trips;
    assert.equal(trip.ends_at_charging,true);
    assert.equal(trip.soc_end,79);
    assert.deepEqual(pairs(tripGraphs.samples(history.soc,'soc',trip,config)),[[0,80],[360,79],[600,79]]);
    assert.equal(tripGraphs.samples(history.speed,'speed',trip,config).at(-1).v,40);
  }
});

test('graphs use exact accepted acquisition readings at 0, 50, 100 and 250 ms',()=>{
  const {tripEngine,tripGraphs,now}=engineContext();
  const base=now()-3600000,start=base+60000,end=base+600000;
  const out={odometer:'odo',speed:'speed',soc:'soc',charging:'charging',ignition:'ignition'};
  const config=tripEngine.cfg({battery_kwh:50});
  for(const offset of [0,50,100,250]){
    const history={
      odo:[sample(base,500,'km'),sample(start+offset,501,'km'),sample(end+offset,507,'km')],
      speed:[sample(base,0,'km/h'),sample(start+offset,60,'km/h'),sample(end+offset,0,'km/h')],
      soc:[sample(base,90),sample(start+offset,89),sample(end-1000,86),sample(end+offset,85),sample(end+251,97)],
      ignition:[sample(base,'off'),sample(start,'on'),sample(end,'off')],
      charging:[sample(base,'off')]
    };
    const [trip]=tripEngine.reconstruct(history,out,config,base,now()).trips;
    assert.deepEqual([trip.start,trip.end,trip.distance,trip.soc_start,trip.soc_end],[start,end,7,90,85]);
    assert.equal(trip.start_acquisition.soc.at,start+offset);
    assert.equal(trip.end_acquisition.soc.at,end+offset);
    assert.equal(trip.end_acquisition.odometer.at,end+offset);
    const soc=tripGraphs.samples(history.soc,'soc',trip,config);
    const speed=tripGraphs.samples(history.speed,'speed',trip,config);
    assert.ok(soc.some(p=>p.t===offset/1000&&p.v===89));
    assert.deepEqual([soc.at(-1).t,soc.at(-1).v,speed.at(-1).t,speed.at(-1).v],[540,85,540,0]);
    assert.equal(soc.at(-1).recordedAt,offset?end+offset:undefined);
    assert.equal(speed.at(-1).afterEndMs,offset||undefined);
    assert.ok(!soc.some(p=>p.v===97));
  }
});

test('end membership stops at the next acquisition even within 250 ms',()=>{
  const {tripEngine,tripGraphs,now}=engineContext();
  const start=now()-3600000;
  const {out,history}=reconstructionFixture(start);
  const end=start+11*60000;
  history.speed[3].t=end+150;
  history.soc.splice(2,0,sample(end-50,78),sample(end+50,77),sample(end+100,75));
  const config=tripEngine.cfg({battery_kwh:50,late_update_minutes:0});
  const [trip]=tripEngine.reconstruct(history,out,config,start,now()).trips;
  assert.equal(trip.end,end-50);
  assert.equal(trip.soc_end,78);
  assert.equal(trip.end_acquisition.speed,undefined);
  assert.ok(!tripGraphs.samples(history.soc,'soc',trip,config).some(p=>p.v<78));
  assert.equal(tripGraphs.samples(history.speed,'speed',trip,config).at(-1).v,40);
});

test('rapid consecutive trips and a following charge keep their acquisitions separate',()=>{
  const {tripEngine,tripGraphs,now}=engineContext();
  const start=now()-3600000;
  const {out,history}=reconstructionFixture(start);
  const end=start+11*60000,newStart=end+1000;
  history.ignition[3].t=newStart;
  history.speed[4].t=newStart+100;
  history.soc.splice(2,0,sample(end+100,78),sample(newStart+150,77));
  history.charging=[sample(start,'off'),sample(start+31*60000,'charging')];
  const config=tripEngine.cfg({battery_kwh:50,late_update_minutes:0});
  const [first,second]=tripEngine.reconstruct(history,out,config,start,now()).trips;
  assert.equal(first.end,end);
  assert.equal(first.soc_end,78);
  assert.equal(second.start,newStart);
  assert.equal(tripGraphs.samples(history.soc,'soc',first,config).at(-1).v,78);
  assert.ok(tripGraphs.samples(history.soc,'soc',second,config).some(p=>p.v===77));
});

function pendingFixture(base,changes={}){
  const out={odometer:'odo',speed:'speed',soc:'soc',charging:'charging',ignition:'ignition'};
  const source={
    odo:[[0,100],[7,104],[13,108]],
    speed:[[0,0],[3,36],[6,55],[13,0]],
    soc:[[0,70],[1.5,72],[2,74],[9,72],[13,71]],
    charging:[[0,'charging'],[2,'off']],
    ignition:[[0,'off'],[1,'on'],[13,'off']],
    ...changes
  };
  const history=Object.fromEntries(Object.entries(source).map(([key,rows])=>
    [key,rows.map(([min,state])=>sample(base+min*60000,state,({odo:'km',speed:'km/h',soc:'%'})[key]))]));
  return {out,history};
}

test('fresh speed after charging clears recovers a drive with a post-charge SOC baseline',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  const {out,history}=pendingFixture(base);
  const config={battery_kwh:50};
  assert.equal(tripEngine.reconstruct(history,out,config,base,base+2.9*60000).active,null);
  const {trips}=tripEngine.reconstruct(history,out,config,base,now());
  assert.equal(trips.length,1);
  const [trip]=trips;
  assert.equal(trip.reliability.recovered,true);
  assert.deepEqual([trip.start,trip.distance,trip.soc_start,trip.soc_end,trip.energy],
    [base+3*60000,8,74,71,1.5]);
  assert.equal(trip.confidence.duration,'reduced');
  assert.equal(trip.confidence.avg_speed,'reduced');

  const normal=pendingFixture(base,{charging:[[0,'off']]});
  const [unrecovered]=tripEngine.reconstruct(normal.history,normal.out,config,base,now()).trips;
  assert.equal(unrecovered.start,base+60000);
  assert.equal(unrecovered.reliability.recovered,false);
});

test('odometer-only confirmation uses the first noncharging baseline',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  const {out,history}=pendingFixture(base,{speed:[[0,0]]});
  const [trip]=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now()).trips;
  assert.deepEqual([trip.start,trip.distance,trip.reliability.recovered,trip.energy],[base+120000,8,true,1.5]);
});

test('continuous motion before charging clears needs fresh confirmation and keeps consumption uncertain',()=>{
  const {tripEngine,tripGraphs,now}=engineContext(),base=now()-3600000;
  const {out,history}=pendingFixture(base,{
    speed:[[0,0],[1,35],[6,55],[13,0]],
    odo:[[0,100],[2.1,101],[7,104],[13,108]],
    soc:[[0,74],[5,73],[13,71]]
  });
  const config={battery_kwh:50};
  const unconfirmed=tripEngine.reconstruct(history,out,config,base,base+2.05*60000);
  assert.equal(unconfirmed.active,null);
  const result=tripEngine.reconstruct(history,out,config,base,now());
  assert.equal(result.trips.length,1);
  const [trip]=result.trips;
  assert.deepEqual([trip.start,trip.distance,trip.energy,trip.consumption],[base+60000,8,null,null]);
  assert.equal(trip.confidence.duration,'reduced');
  assert.equal(tripEngine.summaries(result).recent[0],trip);
  assert.equal(tripGraphs.comparison(result.trips,5).rows[0],trip);
});

test('SOC gains during the charging lead exclude that lead and preserve later distance',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  const {history,out}=pendingFixture(base,{
    speed:[[0,0],[1,20],[3,36],[6,55],[13,0]],
    odo:[[0,100],[1.7,101],[7,104],[13,108]]
  });
  const [trip]=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now()).trips;
  assert.deepEqual([trip.start,trip.distance,trip.soc_start,trip.energy],[base+3*60000,7,74,1.5]);
});

test('missing post-clear SOC keeps distance but leaves consumption unavailable',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  for(const soc of [[[0,80],[12,74]],[[0,80],[2,'unavailable'],[12,74]],[[0,70],[2,73],[5,74],[13,70]]]){
    const {out,history}=pendingFixture(base,{soc});
    const [trip]=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now()).trips;
    assert.equal(trip.distance,8);
    assert.equal(trip.consumption,null);
  }
});

test('odometer-confirmed drives omit energy after an ambiguous SOC interval',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  for(const unstable of [78,'unavailable']){
    const {out,history}=pendingFixture(base,{
      speed:[[0,0]],soc:[[0,70],[2,74],[4,unstable],[6,73],[13,71]]
    });
    const [trip]=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now()).trips;
    assert.equal(trip.distance,8);
    assert.equal(trip.consumption,null);
  }
});

test('pending confirmation uses original timestamps at the six-minute limit',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  for(const offset of [0,100]){
    const {out,history}=pendingFixture(base,{
      speed:[[0,0],[7,45],[13,0]],
      odo:[[0,100],[8,101],[13,104]],
      soc:[[0,70],[2,74],[7,73],[13,71]]
    });
    history.speed[1].t+=offset;
    const result=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now());
    assert.equal(result.trips.length,offset?0:1);
  }
});

test('pending recovery rejects preconditioning, expiry, disconnect uncertainty and contradictory telemetry',()=>{
  const {tripEngine,now}=engineContext(),base=now()-3600000;
  const cases={
    preconditioning:{charging:[[0,'charging']],speed:[[0,0]],odo:[[0,100]]},
    unpluggedWithoutMovement:{speed:[[0,0]],odo:[[0,100]]},
    expiresAfterClear:{speed:[[0,0],[7.1,45],[13,0]],odo:[[0,100],[9,104],[13,108]]},
    expiresBeforeClear:{charging:[[0,'charging'],[7.1,'off']]},
    ignitionOff:{ignition:[[0,'off'],[1,'on'],[2.5,'off']]},
    ignitionUnknown:{ignition:[[0,'off'],[1,'on'],[1.8,'unknown'],[1.9,'on'],[13,'off']]},
    chargingUnknown:{charging:[[0,'charging'],[1.8,'unknown'],[2,'off']]},
    chargingUnavailable:{charging:[[0,'charging'],[2,'unavailable'],[3,'off']]},
    chargingResumes:{charging:[[0,'charging'],[2,'off'],[2.1,'charging'],[2.2,'off']]},
    speedUnavailable:{speed:[[0,0],[2.2,'unavailable'],[3,36],[6,55],[13,0]]},
    odometerUnavailable:{odo:[[0,100],[1.5,'unavailable'],[1.7,100],[7,104],[13,108]]},
    odometerRollback:{odo:[[0,100],[2.4,99],[7,104],[13,108]]},
    odometerJump:{odo:[[0,100],[2.1,105],[7,108],[13,112]]},
    shortTrip:{odo:[[0,100],[7,100.3],[13,101]]}
  };
  for(const [label,changes] of Object.entries(cases)){
    const {out,history}=pendingFixture(base,changes);
    const result=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now());
    assert.equal(result.active,null,label);
    assert.equal(result.trips.length,0,label);
  }
});

test('recovered drives keep late updates and are separated from subsequent charging and trips',()=>{
  const {tripEngine,tripGraphs,now}=engineContext(),base=now()-3600000;
  const {out,history}=reconstructionFixture(base);
  history.charging.unshift(sample(base,'charging'));
  history.charging.splice(1,1,sample(base+2*60000,'off'));
  const result=tripEngine.reconstruct(history,out,{battery_kwh:50},base,now());
  assert.equal(result.trips.length,2);
  const [first,second]=result.trips;
  assert.equal(first.reliability.recovered,true);
  assert.equal(first.distance,9);
  assert.equal(first.soc_end,77);
  assert.equal(first.soc_end_reported_at,base+12.5*60000);
  assert.ok(tripGraphs.samples(history.soc,'soc',first,tripEngine.cfg({})).every(p=>p.v===80||p.v===79));
  assert.equal(second.start,base+21*60000);
  assert.ok(first.end<second.start);
  assert.equal(second.reliability.recovered,false);
});

test('history windows reuse compatible data and the connection evicts idle entries',async()=>{
  const {tripEngine,tripHistory,advance}=engineContext();
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.'+key]));
  const id=device=>tripHistory.identity({device,out});
  const calls=[];
  const hass={connection:{},async callApi(method,url){calls.push(url);return [];}};
  const wide=tripEngine.cfg({history_days:2,refresh_minutes:60}),narrow=tripEngine.cfg({history_days:1});
  await Promise.all([tripHistory.load(hass,id('wide'),out,wide),tripHistory.load(hass,id('wide'),out,narrow)]);
  assert.equal(calls.length,1);
  await Promise.all([tripHistory.load(hass,id('other'),out,narrow),tripHistory.load(hass,id('other'),out,wide)]);
  assert.equal(calls.length,3);
  for(let i=0;i<6;i++)await tripHistory.load(hass,id(i),out,wide);
  await tripHistory.load(hass,id('wide'),out,wide);
  assert.equal(calls.length,10);
  advance(31*60000);
  await tripHistory.load(hass,id('wide'),out,wide);
  assert.equal(calls.length,11);
});

test('oversized Recorder results are rejected and do not poison a retry',async()=>{
  const {tripEngine,tripHistory,now}=engineContext();
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.'+key]));
  const id=tripHistory.identity({device:'large',out});
  const config=tripEngine.cfg({history_days:1});
  let first=true;
  const hass={connection:{},async callApi(){
    if(!first)return [];
    first=false;
    return [Array.from({length:150001},(_,i)=>({
      entity_id:out.speed,state:i%2?'1':'0',last_changed:now()-151000+i
    }))];
  }};
  await assert.rejects(tripHistory.load(hass,id,out,config),/shorter history period/);
  assert.equal((await tripHistory.load(hass,id,out,config,true)).computed.trips.length,0);
});

test('cursor holds supported steps without reading future samples or crossing gaps',()=>{
  const {tripGraphs}=engineContext();
  const speed=[{t:0,v:0},{t:5,v:40},{t:10,v:50},{t:15,v:null},{t:20,v:0},{t:25,v:20},{t:30,v:0,afterEndMs:150}];
  const soc=[{t:0,v:90,synthetic:true},{t:8,v:89},{t:16,v:89,synthetic:true},{t:16,v:null},{t:21,v:88},{t:30,v:88,synthetic:true}];
  const at=t=>[tripGraphs.stepAt(speed,t)?.v??null,tripGraphs.stepAt(soc,t)?.v??null];
  for(const [time,expected] of [[-1,[null,null]],[0,[0,90]],[7,[40,90]],[8,[40,89]],[11,[null,89]],
    [16,[null,null]],[20,[0,null]],[24,[0,88]],[30,[0,88]],[31,[null,null]]])assert.deepEqual(at(time),expected);
  assert.equal(tripGraphs.stepAt(speed,30).afterEndMs,150);
});

test('state configuration preserves replacements, extras, conflicts and reserved unknown values',()=>{
  const {vehicleStates:s}=engineContext();
  for(const value of ['Charging',' hot_charging ','charging_ac','DC CHARGING']){
    assert.equal(s.interpret('charging')(value),true);
  }
  for(const value of ['charge_complete','charge_cancelled','stop_charging','plugged_in','OFF']){
    assert.equal(s.interpret('charging')(value),false);
  }
  for(const value of ['preparing','scheduled','stopping','unknown','unavailable','custom']){
    assert.equal(s.interpret('charging')(value),null);
  }
  assert.equal(s.interpret('ignition')(' HV   READY '),true);
  assert.equal(s.interpret('ignition')('Not Ready'),false);
  const custom=s.interpret('ignition',{ignition_on:'',ignition_on_extra:'GO,go, unknown, unavailable, parked'});
  assert.equal(custom('ready'),null);
  assert.equal(custom(' Go '),true);
  assert.equal(custom('unknown'),null);
  assert.equal(custom('unavailable'),null);
  assert.equal(custom('parked'),null);
  assert.equal(custom('off'),false);
  const location=(state,id,inversion)=>s.location({state},id,inversion);
  assert.equal(location(' on ','binary_sensor.ble',false),'away');
  assert.equal(location(' Home ','sensor.location',false),'home');
  assert.equal(location('office','device_tracker.car',false),'away');
  assert.equal(location('office','sensor.location',false),'unknown');
  assert.equal(location('unavailable','device_tracker.car',true),'unknown');
});

test('Recorder results split on effective state definitions while sharing raw history',async()=>{
  const {tripEngine,tripHistory}=engineContext();
  const out=Object.fromEntries(tripEngine.REQUIRED.map(key=>[key,'sensor.one_'+key]));
  const identity=tripHistory.identity({device:'one',out});
  let requests=0;
  const hass={connection:{},callApi(){requests++;return Promise.resolve([]);}};
  const first=await tripHistory.load(hass,identity,out,tripEngine.cfg({history_days:1,charging_on_extra:'special, OTHER'}));
  const same=await tripHistory.load(hass,identity,out,tripEngine.cfg({history_days:1,charging_on_extra:'other, special, SPECIAL, unknown'}));
  const different=await tripHistory.load(hass,identity,out,tripEngine.cfg({history_days:1,charging_off_extra:'special'}));
  assert.equal(first,same);
  assert.notEqual(first,different);
  assert.equal(requests,1);
});

test('custom Recorder charging and readiness states reconstruct consecutive trips around a charge',()=>{
  const {tripEngine,now}=engineContext(), start=now()-3600000;
  const {out,history}=reconstructionFixture(start);
  for(const row of history.ignition)row.state=row.state==='on'?'drive_ready':'parked';
  for(const row of history.charging)row.state=row.state==='charging'?'relay_closed':'charging_complete';
  const settings={battery_kwh:50,ignition_on_extra:'drive_ready',charging_on_extra:'relay_closed'};
  const run=config=>tripEngine.reconstruct(history,out,config,start,now()).trips;
  assert.equal(run(settings).length,2);
  assert.equal(run({}).length,0);
  assert.equal(run({...settings,ignition_off_extra:'drive_ready'}).length,0);
});
