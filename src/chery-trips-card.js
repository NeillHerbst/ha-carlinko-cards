/* CarLinko Trips Card v0.1.5 — standalone Home Assistant dashboard card.
 * Historical reconstruction is an estimate, not a continuously recording integration.
 */
(() => {
  'use strict';
  const VERSION='0.1.5';
  const { REQUIRED,cfg,cleanConfig,choose,findEntities,extractHistory,mergeHistory,reconstruct,summaries,convert,format,esc,nonnegative }=tripEngine;
  const TITLES={current:'Current / Last Trip',recent:'Recent Trips'};
  const METRICS={distance:['Distance','distance'],consumption:['Consumption','consumption'],duration:['Duration','duration'],avg_speed:['Average Speed','speed']};
  function formatDate(t,zone){
    if(!Number.isFinite(t))return ['–',''];
    try{
      const date=new Date(t),opts=zone?{timeZone:zone}:{};
      return [new Intl.DateTimeFormat('en-GB',{...opts,day:'2-digit',month:'short',year:'2-digit'}).format(date),new Intl.DateTimeFormat('en-GB',{...opts,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date)];
    }catch{return [new Date(t).toISOString().slice(0,10),new Date(t).toISOString().slice(11,16)]}
  }
  const CSS=`
  :host{display:block}ha-card{display:block;background:var(--ha-card-background,var(--card-background-color,#1c1c1c));color:var(--primary-text-color,#eee);border-radius:20px;overflow:hidden;padding:17px;box-sizing:border-box;container-type:inline-size}
  .header{display:flex;align-items:center;justify-content:space-between;gap:8px}.title{font-size:clamp(16px,4.8cqw,22px);line-height:1.25;font-weight:700;text-align:left;overflow-wrap:anywhere;min-width:0}.header>div{min-width:0}.hero-top{flex-wrap:wrap}.section-title,h3{overflow-wrap:anywhere}.source{font-size:11px;color:var(--secondary-text-color,#aaa);margin-top:4px}
  button{font:inherit;color:var(--primary-text-color,#eee);border:1px solid var(--divider-color,#444);background:transparent;border-radius:12px;padding:8px;cursor:pointer}button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:2px solid var(--primary-color,#4eb3ff)}
  .hero{margin-top:18px}.hero-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.section-title{font-weight:700;font-size:15px}
  .chip{font-weight:600;padding:7px 10px;border-radius:99px;font-size:11px;white-space:nowrap;background:rgba(110,110,110,.16);color:var(--secondary-text-color,#aaa)}.chip.active{background:color-mix(in srgb,#3d94f2 20%,transparent);color:var(--primary-text-color,#eee)}
  .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(3px,1.6cqw,8px)}
  .tile{background:var(--secondary-background-color,#80808020);border-radius:12px;min-height:78px;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:8px 2px;gap:3px;box-sizing:border-box}
  .label{color:var(--secondary-text-color,#aaa);font-size:clamp(8.5px,2.7cqw,12px);line-height:1.15;display:flex;align-items:center;justify-content:center;max-width:100%;overflow-wrap:anywhere}
  .value{font-size:clamp(14px,4.5cqw,23px);font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;max-width:100%;overflow-wrap:anywhere}
  .unit{color:var(--secondary-text-color,#aaa);font-size:clamp(8px,2.3cqw,11px);line-height:1.15;display:flex;align-items:center;justify-content:center;max-width:100%;overflow-wrap:anywhere}
  .block{margin-top:18px}.block h3{margin:0 0 10px;font-size:15px;font-weight:700}.table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.table th{font-size:11px;color:var(--secondary-text-color,#aaa);font-weight:500;text-align:right}.table th:first-child,.table td:first-child{text-align:left;width:27%}.table th:nth-child(2),.table td:nth-child(2){width:20%}.table th:nth-child(3),.table td:nth-child(3){width:28%}.table th,.table td{overflow-wrap:anywhere}.table td small{white-space:normal}.table td{text-align:right;padding:9px 1px;border-bottom:1px solid var(--divider-color,#333)}.table tr:last-child td{border:0}.table td small{display:block;color:var(--secondary-text-color,#aaa);font-size:10px}.notice{font-size:12px;color:var(--secondary-text-color,#aaa);line-height:1.4;margin-top:10px}.warn{color:#e3a24f}.empty{padding:14px 0;color:var(--secondary-text-color,#aaa);font-size:13px}
  @container(max-width:310px){.tile{padding:7px 1px;border-radius:8px}.table{font-size:10px}.table th{font-size:9px}.table td small{font-size:9px}}
  `;
  const shown=(c,k)=>c.display?.[k]!==false;
  const label=(c,k,f)=>c.labels?.[k]||f;
  const hasValue=r=>r&&Object.keys(METRICS).some(k=>nonnegative(r[k]));
  function formatMetric(row,k,c){
    const [v,u]=format(row?.[k],METRICS[k][1],c);
    return [u&&row?.confidence?.[k]==='reduced'?'~'+v:v,u];
  }
  function confidenceTitle(row,k){
    const status=row?.confidence?.[k];
    return status==='reduced'?' title="Reduced timing or speed confidence"':status==='insufficient'?' title="Insufficient reliable data"':'';
  }
  function tile(c,k,row){
    const [title]=METRICS[k];const [v,u]=formatMetric(row,k,c);
    return '<div class="tile"><div class="label">'+esc(label(c,k,title))+'</div><div class="value"'+confidenceTitle(row,k)+'>'+esc(v)+'</div><div class="unit">'+esc(u)+'</div></div>';
  }
  function grid(c,keys,row){return '<div class="grid">'+keys.map(k=>tile(c,k,row)).join('')+'</div>';}
  function table(c,rows,zone){
    if(!rows.length)return '<div class="empty">No completed trips available.</div>';
    const cols=['distance','consumption','avg_speed'];
    return '<table class="table"><thead><tr><th>'+esc(label(c,'date','Date'))+'</th>'+cols.map(k=>'<th>'+esc(label(c,k,METRICS[k][0]))+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>{
      const [date,time]=formatDate(r.end??r.start,zone);
      return '<tr><td>'+esc(date)+(time?'<small>'+esc(time)+'</small>':'')+'</td>'+cols.map(k=>{const [v,u]=formatMetric(r,k,c);return '<td'+confidenceTitle(r,k)+'>'+esc(v)+(u?'<small>'+esc(u)+'</small>':'')+'</td>'}).join('')+'</tr>';
    }).join('')+'</tbody></table>';
  }
  class TripsCard extends HTMLElement{
    constructor(){super();this.attachShadow({mode:'open'});this._generation=0;this._nextFetch=0;}
    static getStubConfig(){return {}}
    static getConfigElement(){return document.createElement('chery-trips-card-editor')}
    getCardSize(){return 7}getGridOptions(){return {columns:12,min_columns:6}}
    setConfig(input){
      if(!input||typeof input!=='object')throw Error('Invalid CarLinko Trips Card configuration');
      const c=cfg(input);
      // Cosmetic changes must not restart a multi-day history scan in the editor.
      const signature=x=>JSON.stringify([
        Object.entries(x||{}).filter(([k])=>!vehicleStates.isStateSetting(k)&&
          !['name','show_title','labels','display','units','recent_trip_count'].includes(k)).sort(),
        vehicleStates.signature(x||{})
      ]);
      const changed=signature(c)!==signature(this._c);
      this._c=c;if(changed){this._generation++;this._nextFetch=0;this._data=null;this._meta=null;this._error=null;this._loading=false;this._identity=null;}
      else if(this._meta)this._data=summaries(this._meta,c.recent_trip_count);
      if(this._hass)this.hass=this._hass;
    }
    connectedCallback(){
      if(!this._bound){this._bound=true;const act=ev=>{
        if(ev.target.closest('[data-action="refresh"]'))this.refresh(true);
      };this.shadowRoot.addEventListener('click',act);}
      clearInterval(this._timer);this._timer=setInterval(()=>{if(this._hass&&this._c)this.refresh()},30000);
      if(this._hass)this.hass=this._hass;
    }
    disconnectedCallback(){clearInterval(this._timer);this._generation++;this._loading=false;this._nextFetch=0;}
    set hass(h){
      this._hass=h;if(!this._c)return;
      const resolved=choose(this._c,h);
      this._e=resolved.out;
      const identity=tripHistory.identity(resolved);
      const connection=tripHistory.connection(h);
      if(this._identity!==identity||this._connection!==connection){this._connection=connection;this._generation++;this._identity=identity;this._nextFetch=0;this._data=null;this._meta=null;this._error=null;this._loading=false;}
      this.refresh();
    }
    missing(){return REQUIRED.filter(k=>!this._e?.[k]);}
    async refresh(force=false){
      if(!this._c||!this._hass)return;
      const missing=this.missing();if(missing.length){this.render();return;}
      if(this._loading||(!force&&Date.now()<this._nextFetch)){this.render();return;}
      const token=++this._generation,c=this._c,e=this._e,h=this._hass,now=Date.now();
      this._loading=true;this._error=null;this._nextFetch=now+c.refresh_minutes*60000;this.render();
      try{
        const result=await tripHistory.load(h,this._identity,e,c,force);
        if(token!==this._generation)return;
        const { history:combined, computed }=result;
        this._data=summaries(computed,this._c.recent_trip_count);this._meta=computed;
        this._error=REQUIRED.filter(k=>!(combined[e[k]]||[]).length).length?'One or more required sensors have no Recorder history.':null;
      }catch(err){if(token===this._generation)this._error='Unable to read Recorder history. Check entity recording and access permissions. '+(err?.message||'');}
      finally{if(token===this._generation){this._loading=false;this.render();}}
    }
    render(){
      const c=this._c,d=this._data||{},missing=this.missing();
      let html='<style>'+CSS+'</style><ha-card><div class="header"><div>'+(c.show_title===false?'':'<div class="title" role="heading" aria-level="2">'+esc(c.name||'Vehicle Trips')+'</div>')+'<div class="source">Recorded History · Estimated</div></div>'+'<button data-action="refresh" '+(this._loading||missing.length?'disabled':'')+' aria-label="Refresh history"><ha-icon icon="mdi:refresh"></ha-icon></button></div>';
      if(missing.length)html+='<div class="notice warn">Select '+esc(missing.join(', '))+' in the card editor.</div>';
      if(this._error)html+='<div class="notice warn">'+esc(this._error)+'</div>';
      if(this._loading&&!d.trip)html+='<div class="notice">Loading Recorder history…</div>';
      if(shown(c,'current')&&(hasValue(d.trip)||!missing.length)){
        const row=d.trip||{};
        html+='<div class="hero"><div class="hero-top"><span class="section-title">'+esc(label(c,'current',row.active===true?'Current Trip':row.active===false?'Last Trip':TITLES.current))+'</span>'+(row.active===true?'<span class="chip active">In Progress</span>':row.active===false?'<span class="chip">Completed</span>':'')+'</div>'+grid(c,['distance','consumption','duration','avg_speed'],row)+'</div>';
      }
      if(shown(c,'recent'))html+='<div class="block"><h3>'+esc(label(c,'recent',TITLES.recent))+'</h3>'+table(c,d.recent||[],this._hass?.config?.time_zone)+'</div>';
      html+='</ha-card>';if(html!==this._html){this._html=html;this.shadowRoot.innerHTML=html;}
    }
  }
  const field=(name,label,selector)=>({name,label,selector});
  const select=(name,label,options)=>field(name,label,{select:{mode:'dropdown',options:options.map(([value,label])=>({value,label}))}});
  const text=(name,label)=>field(name,label,{text:{}});
  const number=(name,label,min,max,step)=>field(name,label,{number:{min,max,step,mode:'box'}});
  const entity=(name,label,domain)=>field('entity_'+name,label,{entity:domain?{filter:[{domain}]}:{}});
  const titleFields=[
    {name:'show_title',label:'Show Card Title',selector:{boolean:{}}},
    {name:'name',label:'Card Title',selector:{text:{}}}
  ];
  const advancedReconstruction=[number('speed_gap_minutes','Maximum speed interval for moving-time estimate (minutes)',1,30,1),number('late_update_minutes','Late odometer update allowance (minutes; 0 disables)',0,10,1),select('odometer_unit','Odometer fallback unit (if missing)',[['km','km'],['mi','miles']]),select('speed_unit','Speed fallback unit (if missing)',[['km/h','km/h'],['mph','mph']])];
  const schema={
    main:[...titleFields,select('units','Display Units',[['metric','Metric'],['imperial','Imperial']])],
    inputs:[field('device','Vehicle Device (Optional)',{device:{}}),...REQUIRED.map(k=>entity(k,({odometer:'Odometer',speed:'Vehicle speed',soc:'Battery SOC',ignition:'Ignition / HV Ready',charging:'Charging Status Sensor'})[k])),number('battery_kwh','Usable Battery Capacity (kWh)',1,1000,.1)],
    reconstruction:[number('history_days','History days (1–30)',1,30,1),number('minimum_trip_km','Minimum completed trip distance (km)',.1,50,.1),number('refresh_minutes','History refresh (minutes)',1,60,1),...advancedReconstruction],
    stateInterpretation:vehicleStates.editorFields,
    display:[...Object.entries(TITLES).map(([k,v])=>field('show_'+k,'Show '+v,{boolean:{}})),number('recent_trip_count','Number of recent trips',1,30,1)],
    labels:[...Object.entries(TITLES).map(([k,v])=>text('label_'+k,v+' heading')), ...Object.entries(METRICS).map(([k,v])=>text('label_'+k,v[0]+' label')),text('label_date','Date column label')]
  };
  const sections=[['inputs','Vehicle Sensors',true],['reconstruction','Reconstruction Settings'],['stateInterpretation','Advanced State Interpretation'],['display','Display Options'],['labels','Label Overrides']];
  const absent=v=>v===undefined||v===null||v==='';
  const compare=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function formValue(c,k){const defaults=cfg(c);if(k.startsWith('entity_'))return c.entities?.[k.slice(7)];if(k==='show_title')return c.show_title??true;if(k.startsWith('show_'))return shown(c,k.slice(5));if(k.startsWith('label_'))return c.labels?.[k.slice(6)];return vehicleStates.keys.includes(k)?c[k]:defaults[k];}
  function mergeForm(c,group,before,after){
    let next=cleanConfig(c);let changed=false;
    for(const {name:k} of schema[group]){
      const v=after[k];if(compare(before[k],v)||(absent(before[k])&&absent(v)))continue;changed=true;
      if(k==='device')delete next.device_id;
      const bucket=k.startsWith('entity_')?'entities':k!=='show_title'&&k.startsWith('show_')?'display':k.startsWith('label_')?'labels':null;
      if(bucket){const f=k.slice(k.indexOf('_')+1);next[bucket]={...next[bucket]};if(absent(v))delete next[bucket][f];else next[bucket][f]=v;if(!Object.keys(next[bucket]).length)delete next[bucket];}
      else if(absent(v))delete next[k];else next[k]=v;
    }
    if(changed){
      const allowed=new Set(REQUIRED);
      if(next.entities)next.entities=Object.fromEntries(Object.entries(next.entities).filter(([k])=>allowed.has(k)));
      if(next.display)next.display=Object.fromEntries(Object.entries(next.display).filter(([k])=>Object.hasOwn(TITLES,k)));
      if(next.labels)next.labels=Object.fromEntries(Object.entries(next.labels).filter(([k])=>Object.hasOwn(TITLES,k)||Object.hasOwn(METRICS,k)||k==='date'));
    }
    return changed?next:c;
  }
  class TripsEditor extends HTMLElement{
    get editorSchema(){return schema;}
    get editorSections(){return sections;}
    get defaultTitle(){return 'Vehicle Trips';}
    mergeEditorValues(group,before,after){return mergeForm(this._c,group,before,after);}
    constructor(){super();this.attachShadow({mode:'open'});}
    setConfig(c){this._c=c||{};this.render()}
    set hass(h){this._h=h;this.render()}
    fieldValue(key,c,resolved,read){
      if(key==='device')return resolved.device;
      if(key==='show_title')return c.show_title??true;
      if(key==='name')return c.name??this.defaultTitle;
      if(key.startsWith('entity_'))return resolved.out[key.slice(7)];
      return read(c,key);
    }
    describeFields(fields,c,resolved){
      return fields.map(field=>{
        if(!field.name.startsWith('entity_'))return field;
        const key=field.name.slice(7), id=resolved.out[key];
        const manual=Object.hasOwn(c.entities||{},key);
        if(!manual&&resolved.ambiguous.includes(key))return {...field,label:field.label+vehicleDiscovery.AMBIGUOUS};
        if(!id&&!manual)return field;
        const state=this._h.states?.[id]?.state;
        const unavailable=id&&(!state||state==='unavailable'||state==='unknown');
        const mode=manual?(id?'Manual':'Disabled'):'Auto';
        return {...field,label:field.label+' · '+mode+(unavailable?' · Unavailable':'')};
      });
    }
    updateDiscovery(c,resolved){
      const overrides=REQUIRED.filter(key=>Object.hasOwn(c.entities||{},key));
      const restore=this.shadowRoot.querySelector('[data-restore]');
      restore.hidden=this.shadowRoot.querySelector('[data-scope]').hidden=!overrides.length;
      restore.onclick=()=>{
        const next={...c,entities:{...c.entities}};
        for(const key of overrides)delete next.entities[key];
        if(!Object.keys(next.entities).length)delete next.entities;
        this.emitConfig(next);
      };
      const status=this.shadowRoot.querySelector('[data-discovery]');
      const missing=resolved.device&&!Object.values(this._h.entities||{}).some(e=>e.device_id===resolved.device&&!e.disabled_by);
      const notice=resolved.multiple?'Multiple vehicles available. Choose a device for discovery.':missing?'Selected device unavailable.':'';
      const manual=overrides.length?'Review manual mappings: '+overrides.join(', '):'';
      const message=[notice,manual].filter(Boolean).join(' ');
      if(status.textContent!==message)status.textContent=message;
      status.hidden=!status.textContent;
      // Wait for HA to attach its change listener. Never persist inferred entity IDs.
      if(this.isConnected && resolved.device && !c.device && !c.device_id){
        this._pendingDevice=resolved.device;
        queueMicrotask(()=>{
          if(this.isConnected && this._c===c && this._pendingDevice===resolved.device)
            this.emitConfig({...c,device:resolved.device});
        });
      }else this._pendingDevice=null;
    }
    connectedCallback(){this.render();}
    init(){
      this.shadowRoot.innerHTML='<style>:host{display:block}[data-restore]{font:inherit;color:var(--primary-color,#2675ac);cursor:pointer;background:none;border:1px solid var(--divider-color,#888);border-radius:10px;padding:9px}details{margin-top:10px;padding:12px;border:1px solid var(--divider-color,#8886);border-radius:12px}summary{font-weight:600;cursor:pointer;min-height:24px}details[open] summary{margin-bottom:10px}p{font-size:13px;line-height:1.4;color:var(--secondary-text-color,#aaa)}'+editorLayout.css+'</style><p>Choose a vehicle to discover compatible CarLinko sensors, or select entities manually.</p><p data-discovery role="status"></p><button type="button" data-restore hidden>Restore Automatic Discovery</button><p data-scope hidden>Clears the listed sensor overrides on this card only.</p><ha-form data-section="main"></ha-form>'+this.editorSections.map(([k,title,open])=>'<details '+(open?'open':'')+'><summary>'+title+'</summary>'+(k==='inputs'?'<p>All five sensors are required. Battery capacity is optional and enables estimated consumption. Select active charging status separately from cable connection.</p>':k==='reconstruction'?'<p>Recorder retention limits available data.</p>':k==='stateInterpretation'?vehicleStates.editorMarkup:'')+'<ha-form data-section="'+k+'"></ha-form></details>').join('');
      this._forms={};
      for(const f of this.shadowRoot.querySelectorAll('ha-form')){
        const k=f.dataset.section;this._forms[k]=f;f.computeLabel=x=>x.label||x.name;
        f.addEventListener('value-changed',ev=>{ev.stopPropagation();if(!ev.detail?.value)return;const next=this.mergeEditorValues(k,f._cardData||{},ev.detail.value);if(!compare(next,this._c))this.emitConfig(next);else if(!compare(ev.detail.value,f._cardData))f.data={...f._cardData};});
      }
    }
    emitConfig(next){
      if(compare(next,this._c))return;
      this._c=next;
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:next},bubbles:true,composed:true}));
      this.render();
    }
    render(){
      if(!this._c||!this._h)return;if(!this._forms)this.init();
      const c=this._c, resolved=choose(c,this._h);
      this.updateDiscovery(c,resolved);
      vehicleStates.updateEditor(this,c);
      for(const [key,form] of Object.entries(this._forms)){
        const fields=this.describeFields(this.editorSchema[key],c,resolved);
        const data={};
        for(const field of fields){
          const v=this.fieldValue(field.name,c,resolved,formValue);
          if(!absent(v))data[field.name]=v;
        }
        form.hass=this._h;
        if(!compare(form._cardSchema,fields)){form._cardSchema=fields;form.schema=editorLayout.schema(fields);}
        if(!compare(form._cardData,data)){form._cardData={...data};form.data=data;}
      }
    }
  }
  tripCardEditor.Base=TripsEditor;
  tripCardEditor.advancedReconstruction=advancedReconstruction;
  if(!customElements.get('chery-trips-card'))customElements.define('chery-trips-card',TripsCard);
  if(!customElements.get('chery-trips-card-editor'))customElements.define('chery-trips-card-editor',TripsEditor);
  if(!(window.customCards||[]).some(x=>x.type==='chery-trips-card'))(window.customCards=window.customCards||[]).push({type:'chery-trips-card',name:'CarLinko Trips Card',description:'Vehicle trip statistics from recorded sensor history',preview:true});
  // Test-only CommonJS export. The browser has no module global.
  if(typeof module!=='undefined'&&module.exports)module.exports={VERSION,cfg,findEntities,extractHistory,mergeHistory,reconstruct,summaries,convert,format,formatMetric,formatDate,mergeForm};
})();
