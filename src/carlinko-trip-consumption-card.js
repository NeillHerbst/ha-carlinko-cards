(() => {
  const {GraphCard,register,metrics,dateLabel,measurement,consumptionFactor,comparison,consumeValid,chartAxes,renderIfChanged}=tripGraphs;
  const {esc}=tripEngine;
  const tag='carlinko-trip-consumption-card', title='Trip Consumption';
  const definitions={average:['Average','consumption'],best:['Best Trip','consumption'],
    total_distance:['Total Distance','distance']};

  class ConsumptionCard extends GraphCard{
    static getConfigElement(){return document.createElement(tag+'-editor');}
    get defaultTitle(){return title;}
    get cardClass(){return 'trip-consumption-card';}
    get content(){return `
      <p class="empty-state" hidden>No completed trips in the selected period.</p>
      <div class="trip-details" hidden>
        <section class="metrics-grid trip-consumption-metrics" part="metrics trip-consumption-metrics" aria-label="Trip comparison summary"></section>
        <section class="chart-container consumption-section" part="consumption-section" aria-label="Completed trip comparison">
          <h3 class="chart-title">Consumption by trip</h3>
          <div class="chart-scroll"><div class="bar-plot"></div></div>
          <p class="chart-legend weighted-average-legend" part="chart-legend weighted-average-legend" hidden>
            <span class="weighted-average-sample" part="weighted-average-sample" aria-hidden="true"></span>Weighted Average
          </p>
          <p class="chart-tooltip" part="chart-tooltip" aria-live="polite" hidden></p>
        </section>
      </div>`;}
    bind(find){
      this.controls={empty:find('.empty-state'),details:find('.trip-details'),metrics:find('.metrics-grid'),
        plot:find('.bar-plot'),legend:find('.chart-legend'),tooltip:find('.chart-tooltip')};
      const plot=this.controls.plot;
      plot.addEventListener('click',event=>{
        const target=event.target.closest('[data-trip]');
        if(target)this.activate(Number(target.dataset.trip));
        else this.clearSelection();
      });
      plot.addEventListener('keydown',event=>{
        const target=event.target.closest('[data-trip]');
        if(!target)return;
        const index=Number(target.dataset.trip);
        if(event.key==='Enter'||event.key===' '){event.preventDefault();this.activate(index);}
        if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
          event.preventDefault();
          plot.querySelector(`[data-trip="${index+(event.key==='ArrowLeft'?-1:1)}"]`)?.focus();
        }
      });
    }
    connectedCallback(){
      super.connectedCallback();
      this.dismissOutside=event=>{
        if(this.selectedStart!=null&&!event.composedPath().includes(this.controls.plot))this.clearSelection();
      };
      this.dismissWithEscape=event=>{if(event.key==='Escape')this.clearSelection();};
      this.ownerDocument.addEventListener('click',this.dismissOutside,true);
      this.ownerDocument.addEventListener('keydown',this.dismissWithEscape);
      this.chartObserver=new ResizeObserver(()=>{
        if(this.config&&this._hass)this.renderData();
      });
      this.chartObserver.observe(this.controls.plot.parentElement);
    }
    disconnectedCallback(){
      this.chartObserver?.disconnect();
      this.ownerDocument.removeEventListener('click',this.dismissOutside,true);
      this.ownerDocument.removeEventListener('keydown',this.dismissWithEscape);
      this.clearSelection();
      super.disconnectedCallback();
    }
    clearSelection(){
      clearTimeout(this.selectionTimer);
      this.selectionTimer=null;
      this.selectedStart=null;
      const e=this.controls;
      if(e){
        e.plot.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        e.tooltip.hidden=true;
      }
    }
    activate(index){
      const row=this.comparison?.rows[index];
      if(!row)return;
      if(this.selectedStart===row.start){this.clearSelection();return;}
      this.clearSelection();
      this.selectedStart=row.start;
      this.inspect(index);
      this.selectionTimer=setTimeout(()=>this.clearSelection(),10000);
    }
    resetSelection(){this.clearSelection();this.source=null;this.chartSignature=null;}
    renderData(){
      const c=this.config,e=this.controls;
      const trips=this.result?.computed.trips;
      if(this.source!==trips||this.count!==c.recent_trip_count||!this.comparison){
        this.source=trips;
        this.count=c.recent_trip_count;
        this.comparison=comparison(trips||[],this.count);
      }
      const figures=this.comparison;
      const rows=figures.rows;
      e.details.hidden=!rows.length;
      e.empty.hidden=Boolean(rows.length||!this.result||this.missing?.length);
      if(!rows.length){this.clearSelection();return;}
      renderIfChanged(e.metrics,metrics(c,definitions,figures));
      e.metrics.hidden=Object.keys(definitions).every(key=>c.display?.[key]===false);
      const plotWidth=e.plot.parentElement.clientWidth-6;
      const signature=[plotWidth,figures,c.units,c.display?.bar_value_labels,c.display?.average_line,this._hass.locale?.language,this._hass.language,this._hass.config?.time_zone];
      if(!this.chartSignature||signature.some((value,index)=>value!==this.chartSignature[index])){
        this.chartSignature=signature;
        const focused=this.shadowRoot.activeElement?.closest('[data-trip]')?.dataset.start;
        this.drawChart(figures,plotWidth);
        if(focused)e.plot.querySelector(`[data-start="${focused}"]`)?.focus({preventScroll:true});
      }
      const selected=rows.findIndex(row=>row.start===this.selectedStart);
      if(selected>=0)this.inspect(selected);else if(this.selectedStart!=null)this.clearSelection();
    }
    drawChart({rows,average},plotWidth){
      const {plot,legend}=this.controls,c=this.config;
      const scale=consumptionFactor(c), unit=c.units==='imperial'?'kWh/100 mi':'kWh/100 km';
      const dates=rows.map(row=>dateLabel(row.start,this._hass,false));
      const context=document.createElement('canvas').getContext('2d');
      const font=getComputedStyle(this).fontFamily;
      const measure=(value,size)=>{
        context.font=size+'px '+font;
        return context.measureText(value).width;
      };
      const column=Math.ceil(Math.max(65,...dates.map(date=>measure(date,11)+16),
        ...rows.map(row=>measure(measurement(row.distance,'distance',c),12)+16)));
      const width=Math.max(plotWidth,rows.length*column+50),left=40,right=width-6,top=30,bottom=139;
      const step=(right-left)/rows.length;
      const highest=Math.max(0,...rows.map(row=>consumeValid(row)?row.consumption*scale:0));
      const maximum=Math.max(4,Math.ceil(highest/4)*4);
      const y=value=>bottom-(bottom-top)*value/maximum;
      const guide=average!==null&&c.display?.average_line!==false
        ?`<path class="average-line" d="M${left} ${y(average*scale)}H${right}"><title>Distance-weighted average</title></path>`:'';
      const bars=rows.map((row,i)=>{
        const valid=consumeValid(row), x=left+step*(i+.5), w=Math.min(28,step*.56);
        const yBar=valid?Math.min(bottom-1,y(row.consumption*scale)):bottom-10;
        const high=valid&&average!==null&&row.consumption>average;
        const date=dates[i];
        const distance=measurement(row.distance,'distance',c);
        const value=valid?measurement(row.consumption,'consumption',c):'Unavailable consumption';
        return `<g class="trip-bar" data-trip="${i}" data-start="${row.start}" tabindex="0" role="button"
          aria-pressed="false" aria-label="${esc(date+', '+distance+', '+value)}">
          <rect class="bar-hit" x="${x-step/2+2}" y="${top-3}" width="${step-4}" height="${bottom-top+37}" rx="3"/>
          <rect class="consumption-bar ${valid?(high?'high':'good'):'unavailable'}" x="${x-w/2}" y="${yBar}"
            width="${w}" height="${bottom-yBar}" rx="2"/>
          ${valid&&c.display?.bar_value_labels? `<text class="bar-value" x="${x}" y="${yBar-4}" text-anchor="middle">${(row.consumption*scale).toFixed(1)}</text>` : ''}
          <text class="axis-label trip-date-label" x="${x}" y="${bottom+16}" text-anchor="middle">${esc(date)}</text>
          <text class="axis-label trip-distance-label" x="${x}" y="${bottom+33}" text-anchor="middle">${esc(distance)}</text>
        </g>`;
      }).join('');
      plot.style.minWidth=width+'px';
      renderIfChanged(plot,`<svg class="consumption-chart" part="consumption-chart" viewBox="0 0 ${width} 180"
        preserveAspectRatio="xMinYMin meet" role="group" aria-label="Estimated trip consumption in ${unit}">
        ${chartAxes({left,right,top,bottom,maximum,unit})}${bars}${guide}</svg>`);
      legend.hidden=!guide;
    }
    inspect(index){
      const row=this.comparison?.rows[index];
      if(!row)return;
      const {plot,tooltip}=this.controls,c=this.config;
      if(this.selectedStart!==row.start||!plot.querySelector('[aria-pressed="true"]')){
        plot.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        plot.querySelector(`[data-trip="${index}"]`)?.setAttribute('aria-pressed','true');
      }
      this.selectedStart=row.start;
      const text=[dateLabel(row.start,this._hass),measurement(row.distance,'distance',c),
        consumeValid(row)?measurement(row.consumption,'consumption',c):'Consumption —',
        measurement(row.duration,'duration',c),measurement(row.avg_speed,'speed',c)].join(' · ');
      if(tooltip.textContent!==text)tooltip.textContent=text;
      tooltip.hidden=false;
    }
  }

  register(tag,'CarLinko Trip Consumption Comparison Card','Compare estimated consumption across completed drives',ConsumptionCard,{
    title,metrics:definitions,recent:true,options:[['average_line','Show weighted average line'],['bar_value_labels','Show bar value labels']]
  });
})();
