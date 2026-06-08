(function(){
  const CE_RANGES={
    CE0:{min:1,max:8,defaultN:4},
    CE1:{min:16,max:64,defaultN:32},
    CE2:{min:128,max:2048,defaultN:512}
  };
  const MODEL={
    I_psm:0.005,
    I_tx:130,
    I_rx:40,
    T_base_tx:0.032,
    rxSeconds:1,
    derating:0.9,
    maxPlotYears:15
  };

  const ceLevel=document.getElementById('batteryCeLevel');
  const repetitions=document.getElementById('batteryRepetitions');
  const reportInterval=document.getElementById('reportInterval');
  const batteryCapacity=document.getElementById('batteryCapacity');
  const repMin=document.getElementById('batteryRepMin');
  const repMax=document.getElementById('batteryRepMax');
  const repValue=document.getElementById('batteryRepValue');
  const intervalValue=document.getElementById('intervalValue');
  const timeOnAirMetric=document.getElementById('timeOnAirMetric');
  const avgCurrentMetric=document.getElementById('avgCurrentMetric');
  const lifeYearsMetric=document.getElementById('lifeYearsMetric');
  const lifeMetricCard=document.getElementById('lifeMetricCard');
  const healthBadge=document.getElementById('batteryHealthBadge');
  const canvas=document.getElementById('batteryCanvas');
  const marker=document.getElementById('depletionMarker');
  const ctx=canvas.getContext('2d');

  let dpr=window.devicePixelRatio||1;
  let latestResult=null;

  function formatCurrent(mA){
    if(mA<1)return `${(mA*1000).toFixed(2)} uA`;
    return `${mA.toFixed(3)} mA`;
  }

  function formatSeconds(seconds){
    if(seconds<1)return `${(seconds*1000).toFixed(0)} ms`;
    return `${seconds.toFixed(2)} s`;
  }

  function classifyLife(years){
    if(years<1)return 'danger';
    if(years>5)return 'safe';
    return 'warn';
  }

  function resizeCanvas(){
    const rect=canvas.getBoundingClientRect();
    dpr=window.devicePixelRatio||1;
    canvas.width=Math.max(640,Math.floor(rect.width*dpr));
    canvas.height=Math.max(360,Math.floor(rect.height*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
    drawChart(latestResult);
  }

  function updateCeRange(){
    const range=CE_RANGES[ceLevel.value];
    repetitions.min=range.min;
    repetitions.max=range.max;
    repetitions.value=range.defaultN;
    repMin.textContent=range.min;
    repMax.textContent=range.max;
  }

  function calculate(){
    const N=Number(repetitions.value);
    const T_interval_hours=Number(reportInterval.value);
    const capacity=Number(batteryCapacity.value);
    const T_on_air=N*MODEL.T_base_tx;
    const activeHours=(T_on_air+MODEL.rxSeconds)/3600;
    const sleepHours=Math.max(0,T_interval_hours-activeHours);
    const Q_tx=MODEL.I_tx*(T_on_air/3600);
    const Q_rx=MODEL.I_rx*(MODEL.rxSeconds/3600);
    const Q_sleep=MODEL.I_psm*sleepHours;
    const Q_total=Q_tx+Q_rx+Q_sleep;
    const I_avg=Q_total/T_interval_hours;
    const lifeYears=(capacity/I_avg)/8760*MODEL.derating;
    return {N,T_interval_hours,capacity,T_on_air,Q_tx,Q_rx,Q_sleep,Q_total,I_avg,lifeYears};
  }

  function updateUi(result){
    repValue.textContent=result.N;
    intervalValue.textContent=result.T_interval_hours;
    timeOnAirMetric.textContent=formatSeconds(result.T_on_air);
    avgCurrentMetric.textContent=formatCurrent(result.I_avg);
    lifeYearsMetric.textContent=`${result.lifeYears.toFixed(2)} years`;

    const state=classifyLife(result.lifeYears);
    lifeMetricCard.classList.remove('safe','warn','danger');
    lifeMetricCard.classList.add(state);
    healthBadge.classList.remove('safe','warn','danger');
    healthBadge.classList.add(state);
    healthBadge.textContent=state==='danger'?'High Drain':state==='safe'?'Long Life':'Moderate Life';
  }

  function plotArea(){
    const rect=canvas.getBoundingClientRect();
    return {x:62,y:34,w:rect.width-94,h:rect.height-94};
  }

  function xScale(year,plot){
    return plot.x+(year/MODEL.maxPlotYears)*plot.w;
  }

  function yScale(percent,plot){
    return plot.y+((100-percent)/100)*plot.h;
  }

  function drawGrid(plot){
    ctx.save();
    ctx.strokeStyle='rgba(225,244,255,0.105)';
    ctx.lineWidth=1;
    ctx.fillStyle='rgba(185,201,216,0.92)';
    ctx.font='12px Inter, system-ui, sans-serif';
    for(let pct=0;pct<=100;pct+=20){
      const y=yScale(pct,plot);
      ctx.beginPath();ctx.moveTo(plot.x,y);ctx.lineTo(plot.x+plot.w,y);ctx.stroke();
      ctx.fillText(`${pct}%`,18,y+4);
    }
    for(let year=0;year<=MODEL.maxPlotYears;year+=3){
      const x=xScale(year,plot);
      ctx.beginPath();ctx.moveTo(x,plot.y);ctx.lineTo(x,plot.y+plot.h);ctx.stroke();
      ctx.fillText(`${year}`,x-5,plot.y+plot.h+24);
    }
    ctx.strokeStyle='rgba(225,244,255,0.56)';
    ctx.lineWidth=1.25;
    ctx.strokeRect(plot.x,plot.y,plot.w,plot.h);
    ctx.fillStyle='#dff7ff';
    ctx.font='800 13px Inter, system-ui, sans-serif';
    ctx.fillText('Battery Remaining (%)',14,24);
    ctx.fillText('Years',plot.x+plot.w-34,plot.y+plot.h+48);
    ctx.restore();
  }

  function drawChart(result){
    const rect=canvas.getBoundingClientRect();
    const plot=plotArea();
    ctx.clearRect(0,0,rect.width,rect.height);
    const bg=ctx.createLinearGradient(0,0,0,rect.height);
    bg.addColorStop(0,'#081321');
    bg.addColorStop(1,'#101b2c');
    ctx.fillStyle=bg;
    ctx.fillRect(0,0,rect.width,rect.height);
    drawGrid(plot);
    if(!result)return;

    const endYear=Math.min(result.lifeYears,MODEL.maxPlotYears);
    const endPct=result.lifeYears>MODEL.maxPlotYears?100*(1-MODEL.maxPlotYears/result.lifeYears):0;
    const startX=xScale(0,plot);
    const startY=yScale(100,plot);
    const endX=xScale(endYear,plot);
    const endY=yScale(endPct,plot);
    const state=classifyLife(result.lifeYears);
    const color=state==='danger'?'#ff4d5e':state==='safe'?'#37f29a':'#ffd166';

    ctx.save();
    ctx.strokeStyle=color;
    ctx.lineWidth=3.2;
    ctx.lineCap='round';
    ctx.shadowColor=color;
    ctx.shadowBlur=16;
    ctx.beginPath();
    ctx.moveTo(startX,startY);
    ctx.lineTo(endX,endY);
    ctx.stroke();

    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(endX,endY,6,0,Math.PI*2);
    ctx.fill();
    ctx.restore();

    marker.hidden=result.lifeYears>MODEL.maxPlotYears;
    if(!marker.hidden){
      const canvasRect=canvas.getBoundingClientRect();
      const panelRect=canvas.parentElement.getBoundingClientRect();
      marker.style.left=`${canvasRect.left-panelRect.left+endX}px`;
      marker.style.top=`${canvasRect.top-panelRect.top+endY}px`;
      marker.textContent=`Depleted at ${result.lifeYears.toFixed(2)} years`;
    }

    ctx.save();
    ctx.fillStyle='rgba(185,201,216,0.82)';
    ctx.font='700 12px Inter, system-ui, sans-serif';
    const remaining=Math.max(0,endPct).toFixed(1);
    ctx.fillText(result.lifeYears>MODEL.maxPlotYears?`Remaining after 15 years: ${remaining}%`:`Life: ${result.lifeYears.toFixed(2)} years`,plot.x+14,plot.y+22);
    ctx.restore();
  }

  function recalculate(){
    latestResult=calculate();
    updateUi(latestResult);
    drawChart(latestResult);
  }

  ceLevel.addEventListener('change',()=>{updateCeRange();recalculate()});
  repetitions.addEventListener('input',recalculate);
  reportInterval.addEventListener('input',recalculate);
  batteryCapacity.addEventListener('change',recalculate);
  window.addEventListener('resize',resizeCanvas);

  updateCeRange();
  resizeCanvas();
  recalculate();
})();
