// Shared presentation and editor adapters for the two Recorder graph cards.
const tripCardEditor = {};
const tripGraphs = (() => {
  const {MILE,REQUIRED,cfg,choose,stateValue,format,esc}=tripEngine;
  const css=`
    :host{display:block;color:var(--primary-text-color,#eee)}
    ha-card{display:block;container-type:inline-size;padding:var(--carlinko-card-padding,14px);border-radius:var(--carlinko-card-radius,var(--ha-card-border-radius,12px));background:var(--carlinko-card-background,var(--ha-card-background,var(--card-background-color,#1c1c1c)))}
    .card-header,.trip-navigation{display:flex;gap:8px;align-items:center;justify-content:space-between}
    .card-header:has(.card-title[hidden]){justify-content:flex-end}
    .card-title{font-size:var(--carlinko-title-font-size,18px);margin:0;overflow-wrap:anywhere}
    button,select{font:inherit;color:inherit;background:var(--carlinko-tile-background,var(--secondary-background-color,#80808020));border:1px solid var(--divider-color,#80808055);border-radius:8px;min-height:36px}
    button{min-width:36px;cursor:pointer}button:disabled,button[aria-disabled="true"]{opacity:.4;cursor:default}
    option{background:var(--card-background-color,#222)}
    :focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
    .trip-selector{margin:10px 0}.trip-selector select{flex:1;min-width:0;padding:0 8px}
    .trip-list-trigger{flex:1;min-width:0;padding:0 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;text-align:start}
    .trip-list-trigger span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .trip-list-menu{position:fixed;box-sizing:border-box;margin:0;padding:4px;overflow-y:auto;overscroll-behavior:contain;
      background:var(--carlinko-card-background,var(--ha-card-background,var(--card-background-color,#202225)));
      color:var(--primary-text-color,#eee);border:1px solid var(--divider-color,#80808055);border-radius:8px;
      box-shadow:0 4px 16px #0005}
    .trip-list-option{display:block;width:100%;text-align:start;padding:6px 9px;border:0;background:transparent;min-height:38px}
    .trip-list-option[aria-selected="true"]{background:color-mix(in srgb,var(--primary-color,#03a9f4) 22%,transparent);font-weight:600}
    .trip-list-option:hover{background:var(--secondary-background-color,#80808030)}
    .trip-list-option:focus-visible{outline-offset:-2px}
    .metrics-grid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--carlinko-tile-gap,6px);margin:10px 0 12px}
    .metric-tile{display:grid;grid-template-rows:1fr auto 1fr;align-items:center;justify-items:center;gap:3px;text-align:center;padding:8px 3px;background:var(--carlinko-tile-background,var(--secondary-background-color,#80808020));border-radius:var(--carlinko-tile-radius,10px)}
    .metric-label,.metric-unit{font-size:var(--carlinko-label-font-size,clamp(9px,3cqw,12px));color:var(--secondary-text-color,#aaa);overflow-wrap:anywhere;max-width:100%}
    .metric-estimate{white-space:nowrap}
    .metric-unit{font-size:var(--carlinko-unit-font-size,clamp(8px,2.8cqw,11px))}
    .metric-value{font-size:var(--carlinko-value-font-size,clamp(13px,5cqw,23px));font-weight:700;line-height:1.2;overflow-wrap:anywhere;max-width:100%;font-variant-numeric:tabular-nums}
    .chart-container{margin:12px 0 0;min-width:0}.chart-title{font-size:13px;margin:0 0 5px;font-weight:600}
    .chart-axis,.axis-label{fill:var(--carlinko-chart-axis-color,var(--secondary-text-color,#aaa));font-size:11px}
    .chart-grid{stroke:var(--carlinko-chart-grid-color,var(--divider-color,#80808038));stroke-width:1}
    .average-line{stroke:var(--carlinko-chart-average-color,var(--secondary-text-color,#aaa));stroke-dasharray:5 4;stroke-width:1.25}
    svg{display:block;width:100%;height:var(--carlinko-chart-height,150px);overflow:visible}
    .speed-line,.soc-line{fill:none;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
    .speed-line{stroke:var(--carlinko-speed-color,var(--info-color,#42a5f5))}
    .speed-area{fill:var(--carlinko-speed-fill-color,#42a5f526)}
    .soc-line{stroke:var(--carlinko-soc-color,#c6ad76)}
    .speed-point{fill:var(--carlinko-speed-color,var(--info-color,#42a5f5))}
    .soc-point{fill:var(--carlinko-soc-color,#c6ad76)}
    .trip-analysis-card .svg-host{touch-action:pan-y}
    .speed-cursor-marker,.soc-cursor-marker{pointer-events:none;stroke:var(--carlinko-card-background,var(--ha-card-background,var(--card-background-color,#1c1c1c)));stroke-width:1;vector-effect:non-scaling-stroke}
    .chart-cursor{stroke:var(--carlinko-chart-axis-color,var(--secondary-text-color,#aaa));pointer-events:none;stroke-dasharray:3 3}
    .chart-tooltip{padding:7px 9px;margin-top:8px;background:var(--carlinko-chart-tooltip-background,var(--secondary-background-color,#80808020));border-radius:8px;font-size:12px;overflow-wrap:anywhere}
    .chart-legend,.diagnostics,.empty-state{color:var(--secondary-text-color,#aaa);font-size:12px;margin:8px 0 0}
    .diagnostics[hidden],.empty-state[hidden],[hidden]{display:none}
    /* Keep chronological SVG coordinates and scrolling aligned in RTL dashboards. */
    .chart-scroll{overflow-x:auto;padding:3px;min-width:0;direction:ltr}
    .chart-scroll-hint{color:var(--secondary-text-color,#aaa);font-size:12px;margin:4px 3px 0}
    .consumption-section .chart-title{font-size:14px;font-weight:650;margin-bottom:7px}
    .consumption-chart{height:var(--carlinko-chart-height,180px);font-variant-numeric:tabular-nums}
    .consumption-chart .chart-axis{font-size:11px}
    .consumption-chart > .axis-label{font-size:12px;font-weight:600}
    .consumption-chart .trip-date-label{font-size:11px}
    .consumption-chart .trip-distance-label{font-size:12px;fill:var(--primary-text-color,#eee);font-weight:600}
    .consumption-chart .bar-value{font-size:12px;font-weight:600}
    .weighted-average-legend:not([hidden]){display:flex;align-items:center;gap:7px}
    .weighted-average-sample{width:20px;border-top:2px dashed var(--carlinko-chart-average-color,var(--secondary-text-color,#aaa))}
    .consumption-bar{fill:var(--carlinko-consumption-good-color,var(--success-color,#5aab7a))}
    .consumption-bar.high{fill:var(--carlinko-consumption-high-color,#be9b5c)}
    .consumption-bar.unavailable{fill:none;stroke:var(--carlinko-consumption-unavailable-color,var(--disabled-text-color,#8d9093));stroke-dasharray:3 2}
    .trip-bar{cursor:pointer;outline:none}
    .trip-bar:focus-visible .bar-hit,.trip-bar[aria-pressed="true"] .bar-hit{stroke:var(--primary-color,#03a9f4);stroke-width:1.5}
    .bar-hit{fill:transparent}.bar-value{fill:var(--primary-text-color,#eee);font-size:11px}
  `;
  const fields={
    odometer:'Odometer',speed:'Vehicle speed',soc:'Battery SOC',
    ignition:'Ignition / HV Ready',charging:'Active charging status'
  };
  const formatValue=(value,type,config)=>value==null?['—','']:format(value,type,config);
  const dateLabel=(time,hass,withTime=true,compact=false)=>{
    const language=hass.locale?.language||hass.language;
    const timeZone=hass.config?.time_zone||undefined;
    const options={timeZone,day:'numeric',month:compact?'numeric':'short',...(withTime?{year:'numeric',hour:'numeric',minute:'2-digit'}:{})};
    try{return new Intl.DateTimeFormat(language,options).format(time);}
    catch{return new Date(time).toISOString().slice(compact?5:0,withTime?16:10).replace('T',' ');}
  };
  const measurement=(value,type,config)=>formatValue(value,type,config).filter(Boolean).join(' ');
  const speedFactor=config=>config.units==='imperial'?1/MILE:1;
  const consumptionFactor=config=>config.units==='imperial'?MILE:1;
  const elapsed=seconds=>{
    const s=Math.max(0,Math.floor(seconds));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  };

  const metricClasses={
    distance:'metric-distance',consumption:'metric-consumption',duration:'metric-duration',
    avg_speed:'metric-average-speed',average:'metric-average',best:'metric-best-trip',
    total_distance:'metric-total-distance'
  };
  function metrics(config,definitions,values,confidence={}){
    return Object.entries(definitions).filter(([key])=>config.display?.[key]!==false).map(([key,[label,type]])=>{
      const [value,unit]=formatValue(values[key],type,config);
      const reduced=confidence[key]==='reduced'&&value!=='—';
      return `<div class="metric-tile ${metricClasses[key]}" part="metric-tile ${metricClasses[key]}"><span class="metric-label" part="metric-label">${esc(config.labels?.[key]||label)}</span>
        <strong class="metric-value" part="metric-value"${reduced?' title="Reduced confidence"':''}>${reduced?'~':''}${value}</strong>
        <span class="metric-unit" part="metric-unit">${unit}${type==='consumption'&&unit?' <span class="metric-estimate" title="Estimated from battery SOC and distance">est.</span>':''}</span></div>`;
    }).join('');
  }

  const consumeValid=trip=>Number.isFinite(trip.consumption)&&trip.consumption>=0&&
    Number.isFinite(trip.energy)&&trip.energy>=0&&Number.isFinite(trip.distance)&&trip.distance>0;
  function comparison(trips,count){
    const rows=trips.filter(trip=>trip.active===false).slice(-count);
    let total_distance=0,validDistance=0,energy=0,best=null;
    for(const trip of rows){
      if(Number.isFinite(trip.distance)&&trip.distance>=0)total_distance+=trip.distance;
      if(!consumeValid(trip))continue;
      validDistance+=trip.distance;
      energy+=trip.energy;
      best=best===null?trip.consumption:Math.min(best,trip.consumption);
    }
    return {rows,total_distance,average:validDistance>0?100*energy/validDistance:null,best};
  }

  // Keep bounds and extrema in each bucket, then restore a break between
  // any retained points that straddle missing readings.
  function compress(points,duration,budget=220){
    if(points.length<=budget)return points;
    const buckets=new Map(),count=Math.floor(budget/8);
    for(let i=0;i<points.length;i++){
      const {t,v}=points[i];
      const key=Math.min(count-1,Math.floor(t/Math.max(duration,1)*count));
      if(!buckets.has(key))buckets.set(key,{first:i,min:null,max:null});
      const bucket=buckets.get(key);
      bucket.last=i;
      if(v===null)continue;
      if(bucket.min===null||points[bucket.min].v>v)bucket.min=i;
      if(bucket.max===null||points[bucket.max].v<v)bucket.max=i;
    }
    const indices=[...new Set([...buckets.values()].flatMap(Object.values))]
      .filter(i=>i!==null).sort((a,b)=>a-b);
    const result=[];
    let previous=-1;
    for(const index of indices){
      const point=points[index];
      if(point.v!==null&&result.at(-1)?.v!=null){
        for(let i=previous+1;i<index;i++){
          if(points[i].v===null){result.push(points[i]);break;}
        }
      }
      result.push(point);
      previous=index;
    }
    return result;
  }

  function samples(rows,kind,trip,config){
    const history=rows||[],points=[];
    const soc=kind==='soc',gap=config.speed_gap_minutes*60000;
    const duration=(trip.end-trip.start)/1000;
    const boundary=trip.end_acquisition?.[kind];
    const lastAllowed=Math.max(trip.end,boundary?.at??trip.end);
    const value=row=>stateValue(kind,row,config,row.attributes?.unit_of_measurement);
    let low=0,high=history.length;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(history[mid].t<trip.start)low=mid+1;else high=mid;
    }

    let previous=low>0?history[low-1]:null;
    let last=previous?value(previous):null;
    if(history[low]?.t!==trip.start&&previous&&last!==null&&(soc||trip.start-previous.t<=gap)){
      points.push({t:0,v:last,synthetic:true});
    }
    for(let i=low;i<history.length;i++){
      const row=history[i];
      // The engine excludes a charging acquisition entirely. Ordinary end
      // batches may include a specific reading reported after their anchor.
      if(row.t>lastAllowed||(trip.ends_at_charging&&row.t>=trip.end))break;
      if(row.t>trip.end&&row.t!==boundary?.at)continue;
      const t=Math.min(duration,(row.t-trip.start)/1000),v=value(row);
      if(!soc&&previous&&last!==null&&row.t-previous.t>gap&&points.length){
        points.push({t:Math.min(duration,(previous.t+gap-trip.start)/1000),v:null,synthetic:true});
      }
      if(soc&&v===null&&last!==null&&points.length){
        // Recorder holds the last state up to the explicit unavailable transition.
        points.push({t,v:last,synthetic:true});
      }
      points.push(row.t>trip.end?{t,v,recordedAt:row.t,afterEndMs:row.t-trip.end}:{t,v});
      previous=row;
      last=v;
    }
    const tail=points.at(-1);
    if(tail&&tail.v!==null&&tail.t<duration&&(soc||trip.end-previous.t<=gap)){
      points.push({t:duration,v:tail.v,synthetic:true});
    }
    return compress(points,duration);
  }

  function plotPaths(points,x,y,baseline){
    const segments=[];
    let segment=[];
    for(const point of points){
      if(point.v===null){if(segment.length)segments.push(segment);segment=[];}
      else segment.push(point);
    }
    if(segment.length)segments.push(segment);
    const line=segments.map(series=>series.map(({t,v},index)=>index
      ?'H'+x(t)+'V'+y(v):'M'+x(t)+','+y(v)).join('')).join('');
    const area=segments.map(series=>{
      const [first]=series,last=series.at(-1);
      return 'M'+x(first.t)+','+baseline+'V'+y(first.v)+
        series.slice(1).map(p=>'H'+x(p.t)+'V'+y(p.v)).join('')+'V'+baseline+'Z';
    }).join('');
    const dots=segments.filter(series=>series.length===1).map(([p])=>[x(p.t),y(p.v)]);
    return {line,area,dots};
  }

  // Use the same points as the SVG path. A step is supported only if its
  // following point continues the segment, or the cursor is on the point itself.
  function stepAt(points,time){
    let low=0,high=points.length;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(points[mid].t<=time)low=mid+1;else high=mid;
    }
    const point=points[low-1];
    if(point?.v==null)return null;
    if(point.t===time||points[low]?.v!=null)return point;
    return null;
  }

  const round=value=>Math.round(value*100)/100;
  function chartAxes({left,right,top,bottom,maximum,minimum=0,unit,times=[]}){
    const grid=Array.from({length:5},(_,i)=>{
      const y=top+(bottom-top)*i/4;
      const label=Number((minimum+(maximum-minimum)*(4-i)/4).toFixed(1));
      return `<path class="chart-grid" d="M${left} ${y}H${right}"/><text class="chart-axis" x="${left-5}" y="${y+4}" text-anchor="end">${label}</text>`;
    }).join('');
    return grid+`<text class="axis-label" x="${left}" y="${top-7}">${esc(unit)}</text>`+
      times.map(([x,label])=>`<text class="axis-label" x="${x}" y="${bottom+16}" text-anchor="middle">${esc(label)}</text>`).join('');
  }

  function renderIfChanged(element,html){
    if(element.carlinkoMarkup!==html){element.carlinkoMarkup=html;element.innerHTML=html;}
  }

  function register(tag,title,description,Card,definition){
    if(!customElements.get(tag))customElements.define(tag,Card);
    if(!customElements.get(tag+'-editor')){
      const boolean=(name,label)=>({name,label,selector:{boolean:{}}});
      const text=(name,label)=>({name,label,selector:{text:{}}});
      const number=(name,label,min,max,step=1)=>({name,label,selector:{number:{min,max,step,mode:'box'}}});
      const select=(name,label,options)=>({name,label,selector:{select:{mode:'dropdown',options}}});
      const schemas={
        main:[],
        sources:[{name:'device',label:'Vehicle Device (Optional)',selector:{device:{}}},number('battery_kwh','Usable Battery Capacity (kWh, optional)',1,1000,.1)],
        settings:[number('history_days','History days',1,30),number('minimum_trip_km','Minimum trip distance (km)',.1,50,.1),number('refresh_minutes','Refresh interval (minutes)',1,60)],
        advanced:tripCardEditor.advancedReconstruction,
        stateInterpretation:vehicleStates.editorFields,
        charts:definition.options.map(([name,label])=>boolean('show_'+name,label)),
        appearance:[boolean('show_title','Show Card Title'),text('name','Card Title'),select('units','Display Units',[{value:'metric',label:'Metric'},{value:'imperial',label:'Imperial'}]),
          ...Object.entries(definition.metrics).flatMap(([key,[label]])=>[boolean('show_'+key,'Show '+label),text('label_'+key,label+' Label')])],
        overrides:REQUIRED.map(name=>({name:'entity_'+name,label:fields[name],selector:{entity:{}}}))
      };
      if(definition.recent)schemas.charts.unshift(number('recent_trip_count','Number of recent trips',1,30));
      class Editor extends tripCardEditor.Base{
        get defaultTitle(){return definition.title;}
        get editorSchema(){return schemas;}
        fieldValue(key,config,resolved,read){
          if(key.startsWith('label_')){
            const metric=key.slice(6);
            return config.labels?.[metric]||definition.metrics[metric][0];
          }
          return super.fieldValue(key,config,resolved,read);
        }
        get editorSections(){return [
          ['sources','Vehicle and Data Sources',true],['settings','Trip Settings'],
          ['advanced','Advanced Reconstruction Settings'],['stateInterpretation','Advanced State Interpretation'],
          ['charts','Chart Display'],['appearance','Appearance'],['overrides','Sensor Overrides']
        ];}
        mergeEditorValues(group,before,after){
          const next={...this._c};
          for(const {name} of schemas[group]){
            const value=after[name];
            if(before[name]===value)continue;
            if(name==='device')delete next.device_id;
            const bucket=name.startsWith('entity_')?'entities':name.startsWith('label_')?'labels':
              name.startsWith('show_')&&name!=='show_title'?'display':null;
            const empty=value===undefined||value===null||value==='';
            if(bucket){
              const key=name.slice(name.indexOf('_')+1);
              next[bucket]={...next[bucket]};
              if(empty)delete next[bucket][key];else next[bucket][key]=value;
              if(!Object.keys(next[bucket]).length)delete next[bucket];
            }else if(empty)delete next[name];else next[name]=value;
          }
          return next;
        }
      }
      customElements.define(tag+'-editor',Editor);
    }
    const cards=window.customCards=window.customCards||[];
    if(!cards.some(card=>card.type===tag))cards.push({type:tag,name:title,description,preview:true});
  }

  class GraphCard extends HTMLElement{
    constructor(){
      super();
      this.attachShadow({mode:'open'});
      this.generation=0;
      this.nextFetch=0;
      this.visible=true;
    }
    static getStubConfig(){return {};}
    getCardSize(){return 6;}
    getGridOptions(){return {columns:12,min_columns:6};}
    setConfig(input){
      if(!input||typeof input!=='object')throw Error('Invalid CarLinko trip graph configuration');
      const config=cfg(input);
      const reconstruction=Object.fromEntries(Object.entries(config).filter(([key])=>!vehicleStates.isStateSetting(key)&&
        !['name','show_title','labels','display','units','recent_trip_count','type'].includes(key)).sort());
      const signature=JSON.stringify([reconstruction,vehicleStates.signature(config)]);
      if(signature!==this.configSignature){
        this.configSignature=signature;
        this.reset();
      }
      this.config=config;
      this.update();
    }
    connectedCallback(){
      if(!this.elements)this.init();
      if(typeof IntersectionObserver!=='undefined'){
        this.observer=new IntersectionObserver(([entry])=>{
          this.visible=entry.isIntersecting;
          if(this.visible)this.refresh();
        });
        this.observer.observe(this);
      }
      this.timer=setInterval(()=>this.refresh(),30000);
      this.update();
    }
    disconnectedCallback(){
      this.observer?.disconnect();
      clearInterval(this.timer);
      this.generation++;
      this.loading=false;
      this.nextFetch=0;
    }
    set hass(hass){this._hass=hass;this.update();}
    reset(){
      this.generation++;
      this.result=null;
      this.nextFetch=0;
      this.loading=false;
      this.error='';
    }
    update(){
      if(!this.config||!this._hass||!this.elements)return;
      const resolved=choose(this.config,this._hass);
      const identity=tripHistory.identity(resolved),connection=tripHistory.connection(this._hass);
      if(identity!==this.identity||connection!==this.connection){
        this.reset();
        this.identity=identity;
        this.connection=connection;
        this.resetSelection?.();
      }
      this.entities=resolved.out;
      this.missing=REQUIRED.filter(key=>!this.entities[key]);
      this.render();
      this.refresh();
    }
    init(){
      this.shadowRoot.innerHTML=`<style>${css}</style>
        <ha-card class="${this.cardClass}" part="card">
          <header class="card-header" part="header"><h2 class="card-title" part="title"></h2>
            <button class="history-refresh" aria-label="Refresh Recorder history" title="Refresh Recorder history">↻</button></header>
          <p class="diagnostics" part="diagnostics" role="status" hidden></p>
          <div class="card-content" part="content">${this.content}</div>
        </ha-card>`;
      const find=selector=>this.shadowRoot.querySelector(selector);
      this.elements={title:find('.card-title'),refresh:find('.history-refresh'),status:find('.diagnostics'),body:find('.card-content')};
      this.elements.refresh.addEventListener('click',()=>this.refresh(true));
      this.bind(find);
    }
    render(){
      const {title,refresh,status}=this.elements;
      title.hidden=this.config.show_title===false;
      if(title.textContent!==(this.config.name||this.defaultTitle))title.textContent=this.config.name||this.defaultTitle;
      refresh.setAttribute('aria-disabled',String(Boolean(this.loading||this.missing?.length)));
      const message=this.missing?.length?'Select '+this.missing.map(key=>fields[key]).join(', ')+' in the card editor.':
        this.error||(this.loading&&!this.result?'Loading Recorder history…':'');
      if(status.textContent!==message)status.textContent=message;
      status.hidden=!message;
      this.renderData();
    }
    async refresh(force=false){
      if(!this.isConnected||!this.config||!this._hass||!this.entities||this.missing.length||this.loading||
        (!force&&(!this.visible||document.hidden||Date.now()<this.nextFetch)))return;
      const token=++this.generation;
      const {config,entities,identity}=this;
      this.nextFetch=Date.now()+config.refresh_minutes*60000;
      this.loading=true;
      this.error='';
      this.render();
      try{
        const result=await tripHistory.load(this._hass,identity,entities,config,force);
        if(token!==this.generation)return;
        this.result=result;
        if(REQUIRED.some(key=>!result.history[entities[key]]?.length))this.error='One or more selected sensors have no Recorder history.';
      }catch(error){
        if(token===this.generation)this.error='Unable to read Recorder history. '+(error?.message||'');
      }finally{
        if(token===this.generation){this.loading=false;this.render();}
      }
    }
  }

  return {GraphCard,register,metrics,dateLabel,measurement,elapsed,speedFactor,consumptionFactor,
    consumeValid,comparison,samples,plotPaths,stepAt,round,chartAxes,renderIfChanged};
})();
