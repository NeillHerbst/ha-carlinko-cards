import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const load = name => readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
function engineContext(){
  let now=Date.UTC(2026,5,18,14);
  class Clock extends Date {static now(){return now;}}
  const api=runInNewContext(['trip-engine','trip-history','trip-graphs'].map(load).join('\n')+
    '\n({tripEngine,tripHistory,tripGraphs})',{Date:Clock,URLSearchParams,HTMLElement:class{}});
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

test('recorded series preserve zero, steps and gaps and bound rendered points',()=>{
  const {tripEngine,tripGraphs}=engineContext();
  const settings=tripEngine.cfg({speed_gap_minutes:1});
  const sample=(t,state)=>({t,state,attributes:{unit_of_measurement:'%'}});
  const points=tripGraphs.samples([sample(0,85),sample(1000,84),sample(2100,'unavailable'),sample(70000,83),sample(71000,0)],
    'soc',{start:0,end:80000},settings);
  assert.deepEqual(Array.from(points,p=>p.v),[85,84,null,null,83,0]);
  const paths=tripGraphs.plotPaths(points,x=>x,y=>y,100);
  assert.equal(paths.line,'M0,85H1V84M70,83H71V0');
  const dense=Array.from({length:5000},(_,i)=>sample(i,i===1500?100:70+(i%20)));
  const reduced=tripGraphs.samples(dense,'soc',{start:0,end:6000},settings);
  assert.ok(reduced.length<=220);
  assert.ok(reduced.some(point=>point.t===1.5&&point.v===100));
});
