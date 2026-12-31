(() => {
  const {GraphCard,register,metrics,dateLabel,elapsed,speedFactor,samples,plotPaths,stepAt,round,chartAxes,renderIfChanged}=tripGraphs;
  const tag='carlinko-trip-analysis-card', title='Trip Analysis';
  const definitions={distance:['Distance','distance'],consumption:['Consumption','consumption'],
    duration:['Duration','duration'],avg_speed:['Average Speed','speed']};
  const geometry={left:42,right:450,top:22,bottom:125};
  const plotX=(seconds,duration)=>round(geometry.left+(geometry.right-geometry.left)*seconds/duration);

  const plotY=(value,min,max)=>round(geometry.bottom-(geometry.bottom-geometry.top)*(value-min)/(max-min));

  function chart(points,duration,type,unit,maximum,average,minimum=0){
    const {left,right,top,bottom}=geometry;
    const y=value=>plotY(value,minimum,maximum);
    const x=value=>plotX(value,duration);
    const {line,area,dots}=plotPaths(points,x,y,bottom);
    const margin=(right-left)*.035;
    const axes=chartAxes({...geometry,maximum,minimum,unit,
      times:[[left+margin,'0:00'],[x(duration/2),elapsed(duration/2)],[right-margin,elapsed(duration)]]});
    const guide=average==null?'':`<path class="average-line" d="M${left} ${y(average)}H${right}"><title>Average speed</title></path>`;
    return `<svg class="${type}-chart" part="${type}-chart" viewBox="0 0 470 150" preserveAspectRatio="none" aria-hidden="true">
      ${axes}${type==='speed'?`<path class="speed-area" d="${area}"/>`:''}${guide}
      <path class="${type}-line" d="${line}"/>${dots.map(([px,py])=>`<circle class="${type}-point" cx="${px}" cy="${py}" r="2.2"/>`).join('')}
      <path class="chart-cursor" visibility="hidden"/>
      <circle class="${type}-point ${type}-cursor-marker" part="${type}-cursor-marker" r="3.2" visibility="hidden"/></svg>`;
  }

  class AnalysisCard extends GraphCard{
    static getConfigElement(){return document.createElement(tag+'-editor');}
    get defaultTitle(){return title;}
    get cardClass(){return 'trip-analysis-card';}
    get content(){return `
      <nav class="trip-selector trip-navigation" part="trip-selector" aria-label="Completed trips">
        <button class="previous-trip" part="previous-trip" aria-label="Older trip">‹</button>
        <select class="trip-list" part="trip-list" aria-label="Select a completed trip"></select>
        <button class="next-trip" part="next-trip" aria-label="Newer trip">›</button>
      </nav>
      <p class="empty-state" hidden>No completed trips in the selected period.</p>
      <div class="trip-details" hidden>
        <section class="metrics-grid trip-analysis-metrics" part="metrics trip-analysis-metrics" aria-label="Trip summary"></section>
        <section class="chart-container speed-section" part="speed-section" aria-label="Speed chart. Use arrow keys to inspect readings." tabindex="0">
          <h3 class="chart-title">Speed</h3><div class="svg-host"></div>
        </section>
        <section class="chart-container soc-section" part="soc-section" aria-label="Battery charge chart. Use arrow keys to inspect readings." tabindex="0">
          <h3 class="chart-title">Battery SOC</h3><div class="svg-host"></div><p class="chart-legend"></p>
        </section>
        <p class="chart-tooltip" part="chart-tooltip" aria-live="polite" hidden></p>
      </div>`;}
    bind(find){
      this.controls={
        nav:find('.trip-selector'),older:find('.previous-trip'),newer:find('.next-trip'),select:find('.trip-list'),
        empty:find('.empty-state'),details:find('.trip-details'),metrics:find('.metrics-grid'),
        speed:find('.speed-section'),soc:find('.soc-section'),legend:find('.chart-legend'),tooltip:find('.chart-tooltip')
      };
      this.controls.older.addEventListener('click',()=>this.select(this.index-1));
      this.controls.newer.addEventListener('click',()=>this.select(this.index+1));
      this.controls.select.addEventListener('change',event=>this.select(Number(event.target.value)));
      for(const section of [this.controls.speed,this.controls.soc]){
        const host=section.querySelector('.svg-host');
        host.addEventListener('pointermove',event=>{if(event.pointerType!=='touch'||event.buttons)this.pointAt(event,host);});
        host.addEventListener('pointerdown',event=>this.pointAt(event,host));
        section.addEventListener('keydown',event=>{
          if(event.key==='Escape'){this.cursorTime=null;this.showCursor();return;}
          if(!this.times?.length||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
          event.preventDefault();
          const next=event.key==='Home'?0:event.key==='End'?this.times.length-1:
            this.cursorTime==null?0:event.key==='ArrowRight'
              ?this.times.findIndex(time=>time>this.cursorTime)
              :this.times.findLastIndex(time=>time<this.cursorTime);
          if(next<0&&event.key==='ArrowRight')return;
          this.cursorTime=this.times[Math.max(0,Math.min(next,this.times.length-1))];
          this.showCursor();
        });
      }
    }
    resetSelection(){this.selectedStart=null;this.activeStart=null;this.cursorTime=null;this.signature=null;}
    select(index){
      const trip=this.rows[index];
      if(!trip)return;
      this.selectedStart=index===this.rows.length-1?null:trip.start;
      this.cursorTime=null;
      this.renderData();
    }
    renderData(){
      const c=this.config,e=this.controls;
      this.rows=this.result?.computed.trips||[];
      const found=this.rows.findIndex(row=>row.start===this.selectedStart);
      this.index=found<0?this.rows.length-1:found;
      const trip=this.rows[this.index];
      e.nav.hidden=!trip;
      e.details.hidden=!trip;
      e.empty.hidden=Boolean(trip||this.missing?.length||!this.result);
      if(!trip)return;
      if(this.activeStart!==trip.start)this.cursorTime=null;
      this.activeStart=trip.start;
      if(found<0)this.selectedStart=null;
      const optionSignature=[this.rows,this._hass.locale?.language,this._hass.language,this._hass.config?.time_zone];
      if(!this.optionSignature||optionSignature.some((value,i)=>value!==this.optionSignature[i])){
        this.optionSignature=optionSignature;
        const options=this.rows.map((row,i)=>`<option value="${i}">${tripEngine.esc(dateLabel(row.start,this._hass))}</option>`).reverse().join('');
        renderIfChanged(e.select,options);
      }
      if(e.select.value!==String(this.index))e.select.value=String(this.index);
      e.older.disabled=this.index===0;
      e.newer.disabled=this.index===this.rows.length-1;
      renderIfChanged(e.metrics,metrics(c,definitions,trip,trip.confidence));
      e.metrics.hidden=Object.keys(definitions).every(key=>c.display?.[key]===false);
      const showSpeed=c.display?.speed_graph!==false, showSoc=c.display?.battery_graph!==false;
      e.speed.hidden=!showSpeed;
      e.soc.hidden=!showSoc;
      const signature=[this.result,trip,c.units,showSpeed,showSoc,c.display?.average_speed_line];
      if(!this.signature||signature.some((value,index)=>value!==this.signature[index])){
        this.signature=signature;
        this.duration=trip.duration;
        const history=this.result.history;
        this.speed=showSpeed?samples(history[this.entities.speed],'speed',trip,c).map(p=>
          p.v===null?p:{...p,v:p.v*speedFactor(c)}):[];
        this.soc=showSoc?samples(history[this.entities.soc],'soc',trip,c):[];
        const avg=c.display?.average_speed_line!==false&&trip.avg_speed!=null?trip.avg_speed*speedFactor(c):null;
        const yMax=Math.max(20,Math.ceil(Math.max(avg??0,...this.speed.map(p=>p.v??0))/20)*20);
        this.times=[...new Set([...this.speed,...this.soc].map(p=>p.t))].sort((a,b)=>a-b);
        if(this.times.length)this.times=[...new Set([0,...this.times,trip.duration])];
        this.speedDomain=[0,yMax];
        if(showSpeed)renderIfChanged(e.speed.querySelector('.svg-host'),chart(this.speed,trip.duration,'speed',
          c.units==='imperial'?'mph':'km/h',yMax,avg));
        if(showSoc){
          const levels=[trip.soc_start,trip.soc_end,...this.soc.map(point=>point.v)].filter(Number.isFinite);
          const minimum=levels.length?Math.max(0,Math.floor((Math.min(...levels)-2)/4)*4):0;
          const maximum=levels.length?Math.min(100,Math.ceil((Math.max(...levels)+2)/4)*4):100;
          this.socDomain=[minimum,maximum];
          renderIfChanged(e.soc.querySelector('.svg-host'),chart(this.soc,trip.duration,'soc','%',maximum,null,minimum));
        }
      }
      const socText=value=>value==null?'—':value+'%';
      const startReading=trip.start_acquisition?.soc;
      const startNote=startReading&&startReading.value!==trip.soc_start?' (baseline)':'';
      const endNote=trip.soc_end_reported_at>trip.end
        ?trip.soc_end_reported_at===trip.end_acquisition?.soc?.at?' (end acquisition)':' (reported after trip)':'';
      const legend='Start '+socText(trip.soc_start)+startNote+' · End '+socText(trip.soc_end)+endNote;
      if(e.legend.textContent!==legend)e.legend.textContent=legend;
      this.showCursor();
    }
    pointAt(event,host){
      const svg=host.querySelector('svg');
      if(!svg||!this.times?.length)return;
      const matrix=svg.getScreenCTM();
      if(!matrix)return;
      const point=svg.createSVGPoint();
      point.x=event.clientX;point.y=event.clientY;
      const x=point.matrixTransform(matrix.inverse()).x;
      const fraction=(x-geometry.left)/(geometry.right-geometry.left);
      this.cursorTime=this.duration*Math.max(0,Math.min(fraction,1));
      this.showCursor();
    }
    showCursor(){
      const active=this.cursorTime!=null&&this.times?.length>0;
      const time=active?Math.min(this.cursorTime,this.duration):null;
      const speed=active?stepAt(this.speed,time):null,soc=active?stepAt(this.soc,time):null;
      for(const [kind,section,value,domain] of [
        ['speed',this.controls.speed,speed,this.speedDomain],['soc',this.controls.soc,soc,this.socDomain]
      ]){
        const cursor=section.querySelector('.chart-cursor');
        const marker=section.querySelector('.'+kind+'-cursor-marker');
        if(!cursor||!marker)continue;
        cursor.setAttribute('visibility',active&&!section.hidden?'visible':'hidden');
        marker.setAttribute('visibility',value&&!section.hidden?'visible':'hidden');
        if(active){
          const x=plotX(time,this.duration);
          cursor.setAttribute('d',`M${x} ${geometry.top}V${geometry.bottom}`);
          if(value){
            marker.setAttribute('cx',x);
            marker.setAttribute('cy',plotY(value.v,...domain));
          }
        }
      }
      const tooltip=this.controls.tooltip;
      tooltip.hidden=!active;
      if(!active)return;
      const unit=this.config.units==='imperial'?'mph':'km/h';
      const read=(point,units,value)=>point?.v==null?'—':
        value(point.v)+units+(point.afterEndMs?' (+'+point.afterEndMs+' ms after end)':'');
      const message=[elapsed(time),!this.controls.speed.hidden?'Speed '+read(speed,' '+unit,value=>Number(value.toFixed(1))):null,
        !this.controls.soc.hidden?'SOC '+read(soc,'%',String):null].filter(Boolean).join(' · ');
      if(tooltip.textContent!==message)tooltip.textContent=message;
    }
  }

  register(tag,'CarLinko Trip Analysis Card','Inspect speed and battery readings for a completed drive',AnalysisCard,{
    title,metrics:definitions,options:[['speed_graph','Show speed graph'],['battery_graph','Show battery graph'],
      ['average_speed_line','Show average speed reference line']]
  });
})();
