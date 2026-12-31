(() => {
  const {GraphCard,register,metrics,dateLabel,measurement,consumptionFactor,comparison,consumeValid,chartAxes,renderIfChanged}=tripGraphs;
  const {esc}=tripEngine;
  const tag='carlinko-trip-consumption-card', title='Trip Consumption';
  const shortNumber=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:0});
  const definitions={average:['Average','consumption'],best:['Best Trip','consumption'],
    total_distance:['Total Distance','distance']};

  // Place labels in reading order, leaving space between them even when
  // several bars fit between successive labels.
  function labelPositions(labels,left,width,step){
    let end=-2;
    return labels.map((labelWidth,i)=>{
      if(labelWidth===null)return null;
      const half=labelWidth/2;
      const center=left+step*(i+.5);
      if(center-half<end+4||center+half>width-2)return null;
      end=center+half;
      return center;
    });
  }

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
          <div class="chart-scroll" role="group" aria-label="Trip consumption plot"><div class="bar-plot"></div></div>
          <p class="chart-scroll-hint" id="trip-scroll-hint" part="chart-scroll-hint" hidden>Scroll horizontally to see all trips.</p>
          <p class="chart-legend weighted-average-legend" part="chart-legend weighted-average-legend" hidden>
            <span class="weighted-average-sample" part="weighted-average-sample" aria-hidden="true"></span>Weighted Average
          </p>
          <p class="chart-tooltip" part="chart-tooltip" aria-live="polite" hidden></p>
        </section>
      </div>`;}
    bind(find){
      this.controls={empty:find('.empty-state'),details:find('.trip-details'),metrics:find('.metrics-grid'),
        plot:find('.bar-plot'),scroll:find('.chart-scroll'),hint:find('.chart-scroll-hint'),legend:find('.chart-legend'),tooltip:find('.chart-tooltip')};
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
      this.chartObserver.observe(this.controls.scroll);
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
      const style=getComputedStyle(e.scroll);
      const plotWidth=Math.floor(e.scroll.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight));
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
      const {plot,scroll,hint,legend}=this.controls,c=this.config;
      const scale=consumptionFactor(c), unit=c.units==='imperial'?'kWh/100 mi':'kWh/100 km';
      const context=document.createElement('canvas').getContext('2d');
      const font=getComputedStyle(this).fontFamily;
      const measure=(value,size,weight=400)=>{
        context.font=weight+' '+size+'px '+font;
        return context.measureText(value).width;
      };
      const highest=Math.max(0,...rows.map(row=>consumeValid(row)?row.consumption*scale:0));
      const maximum=Math.max(4,Math.ceil(highest/4)*4);
      const wide=(plotWidth-46)/rows.length>=65;
      const left=Math.max(wide?40:26,Math.ceil(measure(String(maximum),11))+10);
      // Keep hit areas usable once label thinning can no longer make more room.
      const minimumPlotWidth=left+21*rows.length+6;
      const width=Math.max(plotWidth,minimumPlotWidth),right=width-6,top=30,bottom=139;
      const step=(right-left)/rows.length;

      const language=this._hass.locale?.language||this._hass.language;
      let compactNumber;
      try{compactNumber=new Intl.NumberFormat(language,{notation:'compact',maximumFractionDigits:0});}
      catch{compactNumber=new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:0});}
      const columns=rows.map(row=>{
        const date=dateLabel(row.start,this._hass,false);
        const distance=measurement(row.distance,'distance',c);
        const shortDate=measure(date,11)<=step-4?date:dateLabel(row.start,this._hass,false,true);
        let shortDistance=distance;
        if(row.distance!=null&&measure(distance,12,600)>step-4){
          const [number,distanceUnit]=distance.split(' ');
          const rounded=Math.round(Number(number))+' '+distanceUnit;
          const compact=compactNumber.format(Number(number))+' '+distanceUnit;
          shortDistance=[rounded,compact].find(text=>measure(text,12,600)<=step-4)
            ||shortNumber.format(Number(number))+' '+distanceUnit;
        }
        const barValue=consumeValid(row)&&c.display?.bar_value_labels?(row.consumption*scale).toFixed(1):null;
        return {date,distance,shortDate,shortDistance,barValue};
      });
      const positions=labelPositions(columns.map(({shortDate,shortDistance})=>
        Math.max(measure(shortDate,11),measure(shortDistance,12,600))),left,width,step);
      const valuePositions=labelPositions(columns.map(({barValue})=>
        barValue===null?null:measure(barValue,12,600)),left,width,step);
      const y=value=>bottom-(bottom-top)*value/maximum;
      const guide=average!==null&&c.display?.average_line!==false
        ?`<path class="average-line" d="M${left} ${y(average*scale)}H${right}"><title>Distance-weighted average</title></path>`:'';
      const bars=rows.map((row,i)=>{
        const valid=consumeValid(row), x=left+step*(i+.5), w=Math.min(28,step*.56);
        const yBar=valid?Math.min(bottom-1,y(row.consumption*scale)):bottom-10;
        const high=valid&&average!==null&&row.consumption>average;
        const {date,distance,shortDate,shortDistance,barValue}=columns[i];
        const labelX=positions[i];
        const value=valid?measurement(row.consumption,'consumption',c):'Unavailable consumption';
        return `<g class="trip-bar" data-trip="${i}" data-start="${row.start}" tabindex="0" role="button"
          aria-pressed="false" aria-label="${esc(date+', '+distance+', '+value)}">
          <rect class="bar-hit" x="${x-step/2+2}" y="${top-3}" width="${step-4}" height="${bottom-top+37}" rx="3"/>
          <rect class="consumption-bar ${valid?(high?'high':'good'):'unavailable'}" x="${x-w/2}" y="${yBar}"
            width="${w}" height="${bottom-yBar}" rx="2"/>
          ${valuePositions[i]===null?'':`<text class="bar-value" x="${valuePositions[i]}" y="${yBar-4}" text-anchor="middle">${barValue}</text>`}
          ${labelX===null?'':`<text class="axis-label trip-date-label" x="${labelX}" y="${bottom+16}" text-anchor="middle">${esc(shortDate)}</text>
          <text class="axis-label trip-distance-label" x="${labelX}" y="${bottom+33}" text-anchor="middle">${esc(shortDistance)}</text>`}
        </g>`;
      }).join('');
      const scrollable=width>plotWidth;
      plot.style.minWidth=scrollable?width+'px':'';
      hint.hidden=!scrollable;
      if(scrollable)scroll.setAttribute('aria-describedby','trip-scroll-hint');
      else scroll.removeAttribute('aria-describedby');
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
