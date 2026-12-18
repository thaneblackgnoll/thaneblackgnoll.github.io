/* Life Calculations weather engine — shared by hub + 100 city pages.
   Free Open-Meteo only, no key. Logic functions are exported for Node QA. */
(function (root) {
  "use strict";
  var CODES = {0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Rime fog",
    51:"Light drizzle",53:"Drizzle",55:"Dense drizzle",56:"Freezing drizzle",57:"Freezing drizzle",
    61:"Light rain",63:"Rain",65:"Heavy rain",66:"Freezing rain",67:"Freezing rain",71:"Light snow",
    73:"Snow",75:"Heavy snow",77:"Snow grains",80:"Light showers",81:"Showers",82:"Violent showers",
    85:"Snow showers",86:"Snow showers",95:"Thunderstorm",96:"Thunderstorm, hail",99:"Thunderstorm, hail"};
  var ICONS = {0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",51:"🌦️",53:"🌦️",55:"🌦️",56:"🌧️",57:"🌧️",
    61:"🌧️",63:"🌧️",65:"🌧️",66:"🌧️",67:"🌧️",71:"🌨️",73:"🌨️",75:"❄️",77:"🌨️",80:"🌦️",81:"🌧️",
    82:"⛈️",85:"🌨️",86:"🌨️",95:"⛈️",96:"⛈️",99:"⛈️"};
  function cond(c){return CODES[c]||"—";}
  function icon(c){return ICONS[c]||"🌡️";}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(ch){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});}

  /* Hour score: 2 good, 1 workable, 0 poor. Heat, cold, rain, wind, gusts,
     humidity all count — a single lucky hour never makes a GOOD verdict. */
  var PROJECTS = [
    {id:"asphalt",name:"Asphalt",link:"asphalt.html",score:function(x){
      if(x.pop>=60||x.precip>=0.08||x.temp<40||x.temp>110)return 0;
      return (x.temp>=50&&x.temp<=102&&x.pop<30&&x.precip<0.03)?2:
             (x.temp>=45&&x.pop<50&&x.precip<0.08)?1:0;}},
    {id:"roofing",name:"Roofing",link:"roofing-calculator.html",score:function(x){
      if(x.pop>=60||x.precip>=0.05||x.wind>=28||x.gust>=38||x.temp<32||x.temp>108)return 0;
      return (x.wind<18&&x.gust<28&&x.pop<30&&x.precip<0.02&&x.temp>=45&&x.temp<=100)?2:
             (x.wind<25&&x.gust<35&&x.pop<50&&x.temp>=38&&x.temp<=104)?1:0;}},
    {id:"fence",name:"Fence",link:"fence-calculator.html",score:function(x){
      if(x.pop>=70||x.precip>=0.12||x.wind>=32||x.gust>=42||x.temp<25||x.temp>112)return 0;
      return (x.temp>=40&&x.temp<=105&&x.wind<22&&x.gust<32&&x.pop<40&&x.precip<0.05)?2:
             (x.temp>=32&&x.temp<=108&&x.wind<28&&x.pop<60)?1:0;}},
    {id:"paint",name:"Paint",link:"square-footage-calculator.html",score:function(x){
      if(x.pop>=50||x.precip>=0.03||x.temp<42||x.temp>98||x.rh>=92||x.wind>=25)return 0;
      return (x.temp>=50&&x.temp<=90&&x.pop<20&&x.precip<0.01&&x.rh<80&&x.wind<15)?2:
             (x.temp>=45&&x.temp<=95&&x.pop<40&&x.rh<88)?1:0;}}
  ];

  function bestRun(hours,score,minScore){
    var best=null,run=null;
    function flush(){if(run&&(!best||run.pts>best.pts||(run.pts===best.pts&&run.len>best.len)))best=run;run=null;}
    hours.forEach(function(x){var s=score(x);
      if(s>=minScore){if(!run)run={start:x,end:x,len:0,pts:0};run.end=x;run.len++;run.pts+=s;}
      else flush();});
    flush();return best;
  }
  function verdictFor(project,hours){
    var good=0,workable=0;
    hours.forEach(function(x){var s=project.score(x);if(s>=2)good++;else if(s===1)workable++;});
    var goodRun=bestRun(hours,project.score,2), anyRun=bestRun(hours,project.score,1);
    var label,cls;
    if(good>=6&&goodRun&&goodRun.len>=3){label="GOOD";cls="good";}
    else if((anyRun&&anyRun.len>=2)||good>=2){label="WORKABLE";cls="ok";}
    else{label="POOR";cls="bad";}
    var start=(label==="GOOD"&&goodRun)?goodRun.start:(anyRun?anyRun.start:null);
    return {label:label,cls:cls,goodHours:good,workableHours:workable,bestStart:start,
            bestRunLen:anyRun?anyRun.len:0};
  }
  function planDays(project,hours,fmtD,fmtH){
    var byDay={};
    hours.forEach(function(x){var d=x.time.slice(0,10),hr=+x.time.slice(11,13);
      if(hr>=7&&hr<=19){(byDay[d]=byDay[d]||[]).push(x);}});
    var dates=Object.keys(byDay).sort().slice(0,7);
    return dates.map(function(d){var hs=byDay[d];
      var pts=hs.reduce(function(a,x){return a+project.score(x);},0);
      var good=hs.filter(function(x){return project.score(x)>=2;}).length;
      var win=bestRun(hs,project.score,1);
      return {date:d,score:hs.length?Math.round(pts/(hs.length*2)*100):0,good:good,win:win,
        hi:Math.round(Math.max.apply(null,hs.map(function(x){return x.temp;}))),
        lo:Math.round(Math.min.apply(null,hs.map(function(x){return x.temp;}))),
        rain:Math.round(Math.max.apply(null,hs.map(function(x){return x.pop;}))),
        wind:Math.round(Math.max.apply(null,hs.map(function(x){return x.wind;})))};
    }).sort(function(a,b){return b.score-a.score||b.good-a.good;});
  }

  var api={PROJECTS:PROJECTS,verdictFor:verdictFor,planDays:planDays,bestRun:bestRun,cond:cond,icon:icon};
  if(typeof module!=="undefined"&&module.exports){module.exports=api;}
  root.MMSWeather=api;
  if(typeof document==="undefined")return;

  var cfg=root.WX_CITY||{city:"Phoenix",state:"OR",lat:42.2765,lon:-122.8184,label:"Phoenix, OR",hub:true};
  var $=function(id){return document.getElementById(id);};
  var DIRS=["N","NE","E","SE","S","SW","W","NW"];
  /* Parse Open-Meteo local ISO as wall-clock (no TZ shift): format from parts. */
  function fmtH(iso){var h=+iso.slice(11,13),ap=h>=12?"PM":"AM",h12=h%12||12;return h12+" "+ap;}
  function fmtT(iso){var h=+iso.slice(11,13),m=iso.slice(14,16),ap=h>=12?"PM":"AM";return (h%12||12)+":"+m+" "+ap;}
  function fmtD(date){var p=date.split("-").map(Number);
    return new Date(Date.UTC(p[0],p[1]-1,p[2],12)).toLocaleDateString("en-US",
      {weekday:"short",month:"short",day:"numeric",timeZone:"UTC"});}
  var lastPlace=cfg.label||(cfg.city+", "+cfg.state);
  var lastLat=cfg.lat,lastLon=cfg.lon;

  function setStatus(t){var s=$("status");if(s)s.textContent=t;}
  function showError(msg){
    var box=$("errorbox");if(!box)return;
    box.hidden=false;
    box.innerHTML="<p><strong>Forecast could not load.</strong> "+esc(msg).replace(/\.?$/,".")+
      " Check your connection, then retry — no account or key needed.</p>"+
      '<button type="button" id="retry">Retry forecast</button>';
    var r=$("retry");if(r)r.onclick=function(){load(lastLat,lastLon,lastPlace);};
    setStatus("Forecast failed to load.");
  }
  function hideError(){var b=$("errorbox");if(b){b.hidden=true;b.innerHTML="";}}

  function renderVerdicts(hours){
    var el=$("verdicts");if(!el)return;
    var summary=[];
    el.innerHTML=PROJECTS.map(function(pr){
      var v=verdictFor(pr,hours);summary.push(pr.name+" "+v.label);
      var start=v.bestStart?fmtD(v.bestStart.time.slice(0,10))+" "+fmtH(v.bestStart.time):"no workable window in 48h";
      return '<article class="card verdict '+v.cls+'"><div class="k">'+pr.name+'</div>'+
        '<p><span class="pill">'+v.label+'</span></p>'+
        '<p>Best start: <b>'+esc(start)+'</b><br>'+v.goodHours+' good hours in next 48h'+
        (v.workableHours?' · '+v.workableHours+' workable':'')+'.</p>'+
        '<a class="calc-link" href="'+(cfg.prefix||"")+pr.link+'">'+pr.name+' calculator →</a></article>';
    }).join("");
    var mini=$("sticky-verdict");if(mini)mini.textContent=summary.join(" · ");
  }
  function renderPlanner(weekHours){
    var el=$("planner"),banner=$("planner-best");if(!el)return;
    var overall=null;
    el.innerHTML=PROJECTS.map(function(pr){
      var ranked=planDays(pr,weekHours,fmtD,fmtH);
      if(ranked[0]&&(!overall||ranked[0].score>overall.score))
        overall={score:ranked[0].score,project:pr.name,day:ranked[0]};
      var rows=ranked.slice(0,3).map(function(r,i){
        return '<div class="rankrow'+(i===0?" top":"")+'"><div class="ranknum" aria-hidden="true">'+(i+1)+
          '</div><div><b>'+fmtD(r.date)+'</b> <span class="window">'+r.lo+"–"+r.hi+"°F · rain ≤"+r.rain+
          "% · wind ≤"+r.wind+' mph<br>Best start window: <b>'+
          (r.win?fmtH(r.win.start.time)+" – "+fmtH(r.win.end.time):"none — wait")+
          "</b> · "+r.good+' good daylight hours</span></div>'+
          '<div class="score">'+r.score+"/100</div></div>";}).join("");
      var cls=ranked[0]&&ranked[0].score>=60?"good":ranked[0]&&ranked[0].score>=35?"ok":"bad";
      return '<article class="card verdict '+cls+'"><div class="k">'+pr.name+' — ranked days</div>'+
        '<div class="rank">'+rows+'</div><p><a class="calc-link" href="'+(cfg.prefix||"")+pr.link+
        '">'+pr.name+' calculator →</a></p></article>';
    }).join("");
    if(banner&&overall){var d=overall.day;
      banner.innerHTML=overall.score===0?'<div class="planner-best">🪙 <b>No good project day this week</b> — every ranked day scores 0/100. Wait for a break, then recheck.</div>':'<div class="planner-best">🪙 <b>Best bet this week: '+esc(overall.project)+
        " on "+fmtD(d.date)+"</b> — score "+d.score+"/100, start "+
        (d.win?fmtH(d.win.start.time)+" – "+fmtH(d.win.end.time):"when it clears")+", "+
        d.good+" good daylight hours.</div>";}
  }
  function render(data,label){
    var c=data.current,d=data.daily,h=data.hourly;
    if(!c||!d||!h||!h.time)throw new Error("Unexpected forecast response.");
    hideError();
    $("place").textContent=label;
    $("temp").textContent=Math.round(c.temperature_2m);
    $("cond").textContent=icon(c.weather_code)+" "+cond(c.weather_code)+(c.is_day?"":" · Night");
    $("feels").textContent=Math.round(c.apparent_temperature)+"°F";
    $("hum").textContent=Math.round(c.relative_humidity_2m)+"%";
    $("wind").textContent=Math.round(c.wind_speed_10m)+" mph "+DIRS[Math.round(c.wind_direction_10m/45)%8];
    $("gust").textContent=Math.round(c.wind_gusts_10m)+" mph";
    $("precip").textContent=Number(c.precipitation||0).toFixed(2)+" in";
    $("press").textContent=Math.round(c.pressure_msl)+" hPa";
    $("sunrise").textContent=fmtT(d.sunrise[0]);$("sunset").textContent=fmtT(d.sunset[0]);
    $("uv").textContent=d.uv_index_max[0]==null?"—":Math.round(d.uv_index_max[0]*10)/10;
    $("rainchance").textContent=(d.precipitation_probability_max[0]==null?"—":d.precipitation_probability_max[0])+"%";
    var st=$("sticky-temp");if(st)st.textContent=Math.round(c.temperature_2m)+"°F";
    var sp=$("sticky-place");if(sp)sp.textContent=label;
    var idx=h.time.findIndex(function(t){return t>=c.time;});if(idx<0)idx=0;
    function hourAt(i){return {time:h.time[i],temp:h.temperature_2m[i],rh:h.relative_humidity_2m[i],
      pop:h.precipitation_probability[i]==null?0:h.precipitation_probability[i],
      precip:h.precipitation[i]==null?0:h.precipitation[i],code:h.weather_code[i],
      wind:h.wind_speed_10m[i],gust:h.wind_gusts_10m[i]==null?h.wind_speed_10m[i]:h.wind_gusts_10m[i],
      uv:h.uv_index[i],feels:h.apparent_temperature?h.apparent_temperature[i]:h.temperature_2m[i],
      dew:h.dew_point_2m?h.dew_point_2m[i]:null,snow:h.snowfall?h.snowfall[i]:0,
      vis:h.visibility?h.visibility[i]:null};}
    var hours=[],week=[];
    for(var i=idx;i<Math.min(idx+48,h.time.length);i++)hours.push(hourAt(i));
    for(var j=idx;j<Math.min(idx+7*24,h.time.length);j++)week.push(hourAt(j));
    renderVerdicts(hours);renderPlanner(week);
    if(typeof renderNiches==="function"){try{renderNiches(data,label,hours,week,idx);}catch(e){}}
    $("hourly").innerHTML=hours.map(function(x){
      return '<div class="hour"><span>'+fmtD(x.time.slice(0,10))+"</span><span>"+fmtH(x.time)+
        '</span><div class="ic" aria-hidden="true">'+icon(x.code)+"</div><b>"+Math.round(x.temp)+
        "°</b><span>💧 "+Math.round(x.pop)+"% · "+Number(x.precip).toFixed(2)+'"</span><span>💨 '+
        Math.round(x.wind)+" mph</span><span>UV "+(x.uv==null?"—":Math.round(x.uv))+"</span></div>";}).join("");
    var lo=Math.min.apply(null,d.temperature_2m_min),hi=Math.max.apply(null,d.temperature_2m_max);
    var span=Math.max(hi-lo,1);
    $("days").innerHTML=d.time.slice(0,10).map(function(t,i){
      var l=(d.temperature_2m_min[i]-lo)/span*100,
          w=Math.max((d.temperature_2m_max[i]-d.temperature_2m_min[i])/span*100,6);
      return '<div class="day"><div><b>'+(i===0?"Today":fmtD(t))+'</b><br><span class="cond">'+
        icon(d.weather_code[i])+" "+cond(d.weather_code[i])+'</span></div><div>'+
        '<div class="barwrap" role="img" aria-label="Low '+Math.round(d.temperature_2m_min[i])+
        " degrees, high "+Math.round(d.temperature_2m_max[i])+' degrees"><div class="bar" style="margin-left:'+
        l.toFixed(1)+"%;width:"+w.toFixed(1)+'%"></div></div>'+
        '<div class="daymeta">💧 '+(d.precipitation_probability_max[i]==null?"—":d.precipitation_probability_max[i])+
        "% · 💨 "+Math.round(d.wind_speed_10m_max[i])+" mph · UV "+
        (d.uv_index_max[i]==null?"—":Math.round(d.uv_index_max[i]))+"</div></div>"+
        "<div><b>"+Math.round(d.temperature_2m_min[i])+"° / "+Math.round(d.temperature_2m_max[i])+"°</b></div></div>";
    }).join("");
    setStatus("Updated "+fmtT(c.time)+" local time · "+label+" · °F / mph");
  }

  /* ---- Weather niches + live charts (2026-12-15) ----
     High-search long-tail answers from the same free forecast call:
     rain timing, freeze tonight, sun/golden hour, UV, wind, dew point,
     snow, visibility, moon, expanded project verdicts, best outdoor
     window. Air quality (modelled CAMS) + official NWS alerts load
     separately and fail soft. US pollen is NOT shown: the free modelled
     pollen source is Europe-only, and a null must never read as "low". */
  function num(v){return v==null||isNaN(v)?null:+v;}
  function mx(a){var m=null;a.forEach(function(v){v=num(v);if(v!=null&&(m==null||v>m))m=v;});return m;}
  function mn(a){var m=null;a.forEach(function(v){v=num(v);if(v!=null&&(m==null||v<m))m=v;});return m;}
  function sum(a){return a.reduce(function(s,v){v=num(v);return s+(v==null?0:v);},0);}
  function addMin(iso,mins){var h=+iso.slice(11,13),m=+iso.slice(14,16)+mins;
    h+=Math.floor(m/60);m=((m%60)+60)%60;h=((h%24)+24)%24;
    var ap=h>=12?"PM":"AM";return (h%12||12)+":"+(m<10?"0":"")+m+" "+ap;}
  function uvCat(u){return u==null?"—":u<3?"Low":u<6?"Moderate":u<8?"High":u<11?"Very high":"Extreme";}
  function aqiCat(a){return a==null?"—":a<=50?"Good":a<=100?"Moderate":a<=150?"Unhealthy for sensitive groups":
    a<=200?"Unhealthy":a<=300?"Very unhealthy":"Hazardous";}
  function moonPhase(dateIso){
    var p=dateIso.split("-").map(Number);
    var days=(Date.UTC(p[0],p[1]-1,p[2],12)-Date.UTC(2000,0,6,18,14))/86400000;
    var age=((days%29.53058867)+29.53058867)%29.53058867;
    var illum=Math.round((1-Math.cos(2*Math.PI*age/29.53058867))/2*100);
    var name=age<1.8?"New moon":age<5.5?"Waxing crescent":age<9.2?"First quarter":
      age<12.9?"Waxing gibbous":age<16.6?"Full moon":age<20.3?"Waning gibbous":
      age<24?"Last quarter":age<27.7?"Waning crescent":"New moon";
    var toFull=Math.round(((14.765-age)%29.53058867+29.53058867)%29.53058867);
    return {name:name,illum:illum,age:Math.round(age*10)/10,toFull:toFull};}
  function chartLine(series,labels,unit){
    var W=720,H=210,L=44,R=12,T=16,B=30,all=[];
    series.forEach(function(s){s.values.forEach(function(v){if(num(v)!=null)all.push(+v);});});
    if(!all.length)return '<p class="window">Chart data unavailable.</p>';
    var lo=Math.min.apply(null,all),hi=Math.max.apply(null,all);
    if(hi-lo<4){hi+=2;lo-=2;} var pad=(hi-lo)*0.12;hi+=pad;lo-=pad;
    function X(i,n){return L+(W-L-R)*(n<2?0:i/(n-1));}
    function Y(v){return T+(H-T-B)*(1-(v-lo)/(hi-lo));}
    var out=['<svg class="wxchart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+
      esc(series.map(function(s){return s.name;}).join(", "))+' chart, next 48 hours">'];
    [0,0.5,1].forEach(function(f){var v=lo+(hi-lo)*f,y=Y(v);
      out.push('<line x1="'+L+'" y1="'+y.toFixed(1)+'" x2="'+(W-R)+'" y2="'+y.toFixed(1)+'" class="gridline"/>'+
        '<text x="'+(L-6)+'" y="'+(y+4).toFixed(1)+'" class="axis" text-anchor="end">'+Math.round(v)+esc(unit)+'</text>');});
    series.forEach(function(s){
      var pts=s.values.map(function(v,i){return num(v)==null?null:X(i,s.values.length).toFixed(1)+","+Y(+v).toFixed(1);})
        .filter(Boolean).join(" ");
      out.push('<polyline points="'+pts+'" fill="none" stroke="'+s.color+'" stroke-width="3" '+
        'stroke-linejoin="round" stroke-linecap="round"/>');
      var peak=mx(s.values),pi=s.values.indexOf(peak);
      if(peak!=null&&pi>=0)out.push('<circle cx="'+X(pi,s.values.length).toFixed(1)+'" cy="'+Y(peak).toFixed(1)+
        '" r="5" fill="'+s.color+'" stroke="#0b1226" stroke-width="2"><title>'+esc(s.name)+' peak '+
        Math.round(peak)+esc(unit)+' '+esc(labels[pi]||"")+'</title></circle>');});
    [0,12,24,36,47].forEach(function(i){if(labels[i])out.push('<text x="'+X(i,labels.length).toFixed(1)+
      '" y="'+(H-8)+'" class="axis" text-anchor="middle">'+esc(labels[i])+'</text>');});
    out.push("</svg>");
    out.push('<p class="legend">'+series.map(function(s){
      return '<span><i style="background:'+s.color+'"></i>'+esc(s.name)+'</span>';}).join("")+"</p>");
    return out.join("");}
  function chartBars(values,labels,unit,color,cap){
    var W=720,H=210,L=44,R=12,T=16,B=30;
    var hi=cap||mx(values);if(hi==null||hi<=0)hi=1;
    var bw=(W-L-R)/Math.max(values.length,1);
    var out=['<svg class="wxchart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Bar chart, next 48 hours, peak '+
      Math.round(mx(values)||0)+esc(unit)+'">'];
    [0,0.5,1].forEach(function(f){var y=T+(H-T-B)*(1-f);
      out.push('<line x1="'+L+'" y1="'+y.toFixed(1)+'" x2="'+(W-R)+'" y2="'+y.toFixed(1)+'" class="gridline"/>'+
        '<text x="'+(L-6)+'" y="'+(y+4).toFixed(1)+'" class="axis" text-anchor="end">'+Math.round(hi*f)+esc(unit)+'</text>');});
    values.forEach(function(v,i){v=num(v);if(v==null)return;
      var h=Math.max((H-T-B)*Math.min(v,hi)/hi,v>0?2:0);
      out.push('<rect x="'+(L+i*bw+1).toFixed(1)+'" y="'+(H-B-h).toFixed(1)+'" width="'+Math.max(bw-2,2).toFixed(1)+
        '" height="'+h.toFixed(1)+'" rx="3" fill="'+color+'"><title>'+esc(labels[i]||"")+' · '+
        Math.round(v)+esc(unit)+'</title></rect>');});
    [0,12,24,36,47].forEach(function(i){if(labels[i])out.push('<text x="'+(L+i*bw+bw/2).toFixed(1)+
      '" y="'+(H-8)+'" class="axis" text-anchor="middle">'+esc(labels[i])+'</text>');});
    out.push("</svg>");return out.join("");}
  var EXTRA_PROJECTS=[
    {id:"concrete",name:"Concrete pour",link:"concrete-calculator.html",score:function(x){
      if(x.pop>=50||x.precip>=0.03||x.temp<40||x.temp>100)return 0;
      return (x.temp>=50&&x.temp<=90&&x.pop<25&&x.precip<0.01)?2:(x.temp>=45&&x.pop<40)?1:0;}},
    {id:"sealcoat",name:"Driveway sealcoat",link:"asphalt.html",score:function(x){
      if(x.pop>=40||x.precip>=0.02||x.temp<50||x.rh>=90)return 0;
      return (x.temp>=60&&x.temp<=95&&x.pop<15&&x.rh<75)?2:(x.temp>=55&&x.pop<30)?1:0;}},
    {id:"pressure",name:"Pressure washing",link:"square-footage-calculator.html",score:function(x){
      if(x.pop>=70||x.temp<35||x.wind>=30)return 0;
      return (x.temp>=50&&x.pop<35&&x.wind<18)?2:(x.temp>=42&&x.pop<55)?1:0;}},
    {id:"lawn",name:"Mow / water lawn",link:"square-footage-calculator.html",score:function(x){
      if(x.pop>=60||x.precip>=0.05||x.temp>102)return 0;
      return (x.temp>=50&&x.temp<=88&&x.pop<25&&x.rh<85)?2:(x.temp>=42&&x.pop<45)?1:0;}}
  ];
  function setCard(id,html){var el=$(id);if(el)el.innerHTML=html;}
  function renderNiches(data,label,hours,week,idx){
    if(!$("niches"))return;
    var c=data.current,d=data.daily,h=data.hourly;
    var today=d.time[0],tomorrow=d.time[1];
    function dayIdx(date){var r=[];h.time.forEach(function(t,i){if(t.slice(0,10)===date)r.push(i);});return r;}
    var ti=dayIdx(today),mi=dayIdx(tomorrow);
    function col(idxs,key){return idxs.map(function(i){return h[key]?h[key][i]:null;});}
    /* Rain timing */
    var mPop=mx(col(mi,"precipitation_probability")),mAmt=sum(col(mi,"precipitation"));
    var firstRain=null;
    for(var i=idx;i<h.time.length;i++){
      if((num(h.precipitation_probability[i])||0)>=40||(num(h.precipitation[i])||0)>=0.02){firstRain=h.time[i];break;}}
    setCard("niche-rain",'<div class="k">Will it rain tomorrow?</div><p class="answer">'+
      (mPop==null?"—":mPop>=60?"Likely yes":mPop>=35?"Maybe — watch the window":mPop>=15?"Probably not":"Dry")+
      '</p><p>Tomorrow rain chance up to <b>'+(mPop==null?"—":Math.round(mPop)+"%")+'</b>, expected about <b>'+
      mAmt.toFixed(2)+' in</b>. '+(firstRain?'Next likely rain window: <b>'+fmtD(firstRain.slice(0,10))+" "+
      fmtH(firstRain)+'</b>.':"No likely rain window in the next 10 days of hourly data.")+"</p>");
    /* Freeze tonight */
    var night=hours.slice(0,18),nLow=mn(night.map(function(x){return x.temp;}));
    var f32=night.filter(function(x){return x.temp<=32;}).length;
    var f28=night.filter(function(x){return x.temp<=28;}).length;
    var firstFreeze=null;
    for(var k=0;k<Math.min(7,d.time.length);k++)if(num(d.temperature_2m_min[k])!=null&&d.temperature_2m_min[k]<=32){firstFreeze=d.time[k];break;}
    setCard("niche-freeze",'<div class="k">Will it freeze tonight?</div><p class="answer">'+
      (nLow==null?"—":nLow<=28?"Hard freeze likely":nLow<=32?"Freeze likely":nLow<=36?"Frost possible":"No freeze tonight")+
      '</p><p>Low next 18 hours <b>'+(nLow==null?"—":Math.round(nLow)+"°F")+'</b> · '+f32+' h at/below 32°F · '+f28+
      ' h at/below 28°F. '+(firstFreeze?'First freeze night this week: <b>'+fmtD(firstFreeze)+'</b>. ':"No freeze night in the next 7 days. ")+
      'General guidance: cover tender plants and protect exposed pipes when a freeze is likely.</p>');
    /* Sun & moon */
    var dl=num(d.daylight_duration&&d.daylight_duration[0]);
    var dlTxt=dl?Math.floor(dl/3600)+" h "+Math.round(dl%3600/60)+" min":"—";
    var moon=moonPhase(today);
    setCard("niche-sun",'<div class="k">Sunrise, sunset &amp; golden hour</div>'+
      '<div class="row"><span>Sunrise</span><b>'+fmtT(d.sunrise[0])+'</b></div>'+
      '<div class="row"><span>Sunset</span><b>'+fmtT(d.sunset[0])+'</b></div>'+
      '<div class="row"><span>Daylight</span><b>'+dlTxt+'</b></div>'+
      '<div class="row"><span>Golden hour (approx.)</span><b>'+fmtT(d.sunrise[0])+"–"+addMin(d.sunrise[0],60)+
      " · "+addMin(d.sunset[0],-60)+"–"+fmtT(d.sunset[0])+'</b></div>'+
      '<div class="row"><span>Moon tonight</span><b>'+moon.name+" · "+moon.illum+'% lit</b></div>'+
      '<p>Next full moon in about '+moon.toFull+' days. Golden/blue hour are approximate planning windows.</p>');
    /* UV */
    var uvToday=col(ti,"uv_index"),uvTom=col(mi,"uv_index");
    var uvPeak=mx(uvToday),uvPeakI=uvToday.indexOf(uvPeak);
    setCard("niche-uv",'<div class="k">UV index today</div><p class="answer">'+
      (uvPeak==null?"—":(Math.round(uvPeak*10)/10)+" · "+uvCat(uvPeak))+'</p><p>Peak '+
      (uvPeakI>=0&&ti[uvPeakI]!=null?"around <b>"+fmtH(h.time[ti[uvPeakI]])+"</b>":"today")+' · '+
      uvToday.filter(function(v){return num(v)!=null&&v>=3;}).length+' h at UV 3+ · tomorrow peak <b>'+
      (mx(uvTom)==null?"—":Math.round(mx(uvTom)*10)/10+" ("+uvCat(mx(uvTom))+")")+
      '</b>. General information only — follow local sun-safety guidance.</p>');
    /* Wind */
    var gustPeak=mx(hours.map(function(x){return x.gust;}));
    var gustHour=hours.filter(function(x){return x.gust===gustPeak;})[0];
    setCard("niche-wind",'<div class="k">Wind speed &amp; gusts today</div><p class="answer">'+
      Math.round(c.wind_speed_10m)+' mph '+DIRS[Math.round(c.wind_direction_10m/45)%8]+'</p><p>Strongest gust next 48 h <b>'+
      (gustPeak==null?"—":Math.round(gustPeak)+" mph")+'</b>'+(gustHour?' around <b>'+fmtD(gustHour.time.slice(0,10))+" "+
      fmtH(gustHour.time)+'</b>':"")+'. '+(gustPeak>=35?"Roofing, spraying and loose outdoor items get risky in gusts like these.":
      gustPeak>=25?"Noticeable for roofing, fence panels and spray work.":"Generally calm for roofing, fence and spray work.")+"</p>");
    /* Feels-like / dew point / best outdoor window */
    var dew=num(c.dew_point_2m),spread=dew==null?null:c.temperature_2m-dew;
    var comfort=dew==null?"—":dew<50?"Dry and comfortable":dew<60?"Comfortable":dew<65?"Slightly humid":
      dew<70?"Humid":dew<75?"Very humid":"Oppressive";
    var outScore=function(x){
      if(x.pop>=50||x.precip>=0.03)return 0;
      var a=num(x.feels)==null?x.temp:x.feels;
      return (a>=55&&a<=82&&x.pop<25&&x.wind<16&&(num(x.uv)==null||x.uv<7))?2:
             (a>=45&&a<=90&&x.pop<45&&x.wind<24)?1:0;};
    var dayHours=hours.slice(0,24).filter(function(x){var hr=+x.time.slice(11,13);return hr>=6&&hr<=20;});
    var bestOut=bestRun(dayHours,outScore,1);
    setCard("niche-feels",'<div class="k">Feels like, humidity &amp; dew point</div><p class="answer">'+
      Math.round(c.apparent_temperature)+'°F feels-like</p><p>Dew point <b>'+(dew==null?"—":Math.round(dew)+"°F")+
      '</b> ('+comfort.toLowerCase()+') · humidity <b>'+Math.round(c.relative_humidity_2m)+'%</b>'+
      (spread==null?"":' · temp–dew-point spread <b>'+Math.round(spread)+'°F</b>'+(spread<5?" — dew/condensation risk for paint and sealcoat.":""))+
      '</p><p>Best outdoor window (run, walk, cycle, pool): <b>'+
      (bestOut?fmtH(bestOut.start.time)+" – "+fmtH(bestOut.end.time):"no clear window in the next 24 h")+"</b>.</p>");
    /* Snow + visibility */
    var snowTom=sum(col(mi,"snowfall")),snow48=sum(hours.map(function(x){return num(x.snow)||0;}));
    var visMin=mn(hours.slice(0,24).map(function(x){return num(x.vis);}));
    setCard("niche-snow",'<div class="k">Snow forecast &amp; visibility</div><p class="answer">'+
      (snowTom>=0.1?("About "+(Math.round(snowTom*10)/10)+" in tomorrow"):snow48>=0.1?"Light snow possible in 48 h":"No snow expected")+
      '</p><p>Snow next 48 h about <b>'+(Math.round(snow48*10)/10)+' in</b>. Lowest visibility next 24 h <b>'+
      (visMin==null?"—":(Math.round(visMin/1609.34*10)/10)+" mi")+'</b>'+
      (visMin!=null&&visMin<1609?" — fog/low visibility possible; slow down and check official road conditions.":
       visMin!=null&&visMin<8047?" — reduced visibility at times.":" — generally clear for driving.")+"</p>");
    /* Expanded project verdicts */
    setCard("niche-projects",'<div class="k">More project verdicts — next 48 hours</div>'+
      EXTRA_PROJECTS.map(function(pr){var v=verdictFor(pr,hours);
        return '<div class="row"><span>'+pr.name+'</span><b>'+v.label+
          (v.bestStart?" · from "+fmtH(v.bestStart.time):"")+'</b></div>';}).join("")+
      '<p>Concrete, sealcoat, pressure washing and lawn windows from the same live forecast. '+
      'Product-label and manufacturer instructions always override these verdicts. '+
      '<a href="concrete-calculator.html">Concrete calculator →</a> · <a href="asphalt.html">Asphalt calculator →</a></p>');
    /* Live charts */
    var labels=hours.map(function(x){return fmtH(x.time);});
    setCard("chart-temp",'<div class="k">Live chart — temperature, feels-like &amp; dew point (48 h)</div>'+
      chartLine([{name:"Temperature °F",color:"#ffd34d",values:hours.map(function(x){return x.temp;})},
                 {name:"Feels-like °F",color:"#ff8a7a",values:hours.map(function(x){return x.feels;})},
                 {name:"Dew point °F",color:"#7dd3fc",values:hours.map(function(x){return x.dew;})}],
                labels,"°"));
    setCard("chart-rain",'<div class="k">Live chart — rain chance % (48 h)</div>'+
      chartBars(hours.map(function(x){return x.pop;}),labels,"%","#38bdf8",100)+
      '<p class="window">Peak chance '+Math.round(mx(hours.map(function(x){return x.pop;}))||0)+
      '% · total expected '+sum(hours.map(function(x){return x.precip;})).toFixed(2)+' in.</p>');
    setCard("chart-wind",'<div class="k">Live chart — wind &amp; gusts mph (48 h)</div>'+
      chartLine([{name:"Wind mph",color:"#7dd3fc",values:hours.map(function(x){return x.wind;})},
                 {name:"Gusts mph",color:"#f5b301",values:hours.map(function(x){return x.gust;})}],
                labels,""));
    setCard("chart-uv",'<div class="k">Live chart — UV index (48 h)</div>'+
      chartBars(hours.map(function(x){return x.uv;}),labels,"","#f5b301",Math.max(6,mx(hours.map(function(x){return x.uv;}))||6))+
      '<p class="window">UV peaks at midday; category today: '+uvCat(uvPeak)+'.</p>');
  }
  function loadExtras(lat,lon){
    /* Air quality: modelled CAMS via Open-Meteo. Pollen intentionally omitted (Europe-only). */
    fetch("https://air-quality-api.open-meteo.com/v1/air-quality?latitude="+encodeURIComponent(lat)+
      "&longitude="+encodeURIComponent(lon)+
      "&current=us_aqi,pm2_5,pm10,ozone,dust&hourly=us_aqi&timezone=auto&forecast_days=3")
      .then(function(r){if(!r.ok)throw new Error(r.status);return r.json();})
      .then(function(j){var c=j.current||{},aq=num(c.us_aqi);
        var vals=(j.hourly&&j.hourly.us_aqi)||[],times=(j.hourly&&j.hourly.time)||[];
        var start=times.findIndex(function(t){return t>=(c.time||"");});if(start<0)start=0;
        var next48=vals.slice(start,start+48);
        var labels=times.slice(start,start+48).map(function(t){return fmtH(t);});
        setCard("niche-aqi",'<div class="k">Air quality today (US AQI, modelled)</div><p class="answer">'+
          (aq==null?"—":Math.round(aq)+" · "+aqiCat(aq))+'</p><p>PM2.5 <b>'+
          (num(c.pm2_5)==null?"—":Math.round(c.pm2_5)+" µg/m³")+'</b> · PM10 <b>'+
          (num(c.pm10)==null?"—":Math.round(c.pm10)+" µg/m³")+'</b> · peak next 48 h <b>'+
          (mx(next48)==null?"—":Math.round(mx(next48)))+'</b>. Modelled estimate (CAMS via Open-Meteo), '+
          'not a monitor reading — check <a href="https://www.airnow.gov/" rel="noopener">AirNow</a> for official local AQI. '+
          'US pollen is not shown here: the free modelled pollen source covers Europe only.</p>'+
          (next48.length?chartBars(next48,labels,"","#3ddc84",Math.max(100,mx(next48)||100)):""));})
      .catch(function(){setCard("niche-aqi",'<div class="k">Air quality today (US AQI)</div>'+
        '<p>Air-quality model unavailable right now — check <a href="https://www.airnow.gov/" rel="noopener">AirNow</a> '+
        'for official local AQI.</p>');});
    /* Official NWS alerts, live only, fail soft to weather.gov link. */
    fetch("https://api.weather.gov/alerts/active?point="+encodeURIComponent(lat)+","+encodeURIComponent(lon),
      {headers:{"Accept":"application/geo+json"}})
      .then(function(r){if(!r.ok)throw new Error(r.status);return r.json();})
      .then(function(j){var feats=(j.features||[]).slice(0,4);
        if(!feats.length){setCard("niche-alerts",'<div class="k">Weather alerts (official NWS)</div>'+
          '<p class="answer">No active alerts</p><p>No National Weather Service alerts for this point right now. '+
          'Always confirm at <a href="https://www.weather.gov/" rel="noopener">weather.gov</a>.</p>');return;}
        setCard("niche-alerts",'<div class="k">Weather alerts (official NWS)</div>'+feats.map(function(f){
          var p=f.properties||{};
          return '<p><b>'+esc(p.event||"Alert")+'</b>'+(p.headline?" — "+esc(p.headline):"")+
            (p.expires?'<br><span class="window">Expires '+esc(String(p.expires).slice(0,16).replace("T"," "))+'</span>':"")+"</p>";}).join("")+
          '<p>Source: National Weather Service. Full text at <a href="https://www.weather.gov/" rel="noopener">weather.gov</a>.</p>');})
      .catch(function(){setCard("niche-alerts",'<div class="k">Weather alerts (official NWS)</div>'+
        '<p>Live alert feed unavailable here — check <a href="https://www.weather.gov/" rel="noopener">weather.gov</a> '+
        'for official alerts.</p>');});
  }
  function load(lat,lon,label){
    lastLat=lat;lastLon=lon;lastPlace=label;hideError();
    setStatus("Loading forecast for "+label+"…");
    var u="https://api.open-meteo.com/v1/forecast?latitude="+encodeURIComponent(lat)+
      "&longitude="+encodeURIComponent(lon)+
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,dew_point_2m,cloud_cover"+
      "&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,apparent_temperature,dew_point_2m,snowfall,visibility,cloud_cover"+
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max,daylight_duration,precipitation_sum,snowfall_sum,wind_gusts_10m_max"+
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&forecast_days=10";
    return fetch(u).then(function(r){if(!r.ok)throw new Error("Weather service returned "+r.status+".");return r.json();})
      .then(function(j){render(j,label);if(typeof loadExtras==="function"){try{loadExtras(lat,lon);}catch(e){}}})
      .catch(function(e){showError(e&&e.message?e.message:"Network error.");});
  }
  root.MMSLoadWeather=load;

  var timer=null;
  function search(v,first){
    if(!v)return;setStatus("Searching…");
    fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name="+
      encodeURIComponent(v))
      .then(function(r){if(!r.ok)throw new Error("Search returned "+r.status);return r.json();})
      .then(function(j){var list=j.results||[];
        if(!list.length){setStatus("No place found — try city, state.");return;}
        function pick(p){$("results").hidden=true;
          $("q").value=p.name+(p.admin1?", "+p.admin1:"");
          load(p.latitude,p.longitude,p.name+(p.admin1?", "+p.admin1:"")+(p.country?", "+p.country:""));}
        if(first){pick(list[0]);return;}
        var box=$("results");
        box.innerHTML=list.map(function(p,i){return '<button type="button" data-i="'+i+'">'+
          esc(p.name)+(p.admin1?", "+esc(p.admin1):"")+(p.country?", "+esc(p.country):"")+"</button>";}).join("");
        box.hidden=false;
        Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){
          b.onclick=function(){pick(list[+b.dataset.i]);};});
      })
      .catch(function(){setStatus("Search failed — check connection and retry.");});
  }
  var q=$("q");
  if(q){
    q.addEventListener("input",function(){clearTimeout(timer);var v=q.value.trim();
      if(v.length<2){$("results").hidden=true;return;}
      timer=setTimeout(function(){search(v,false);},300);});
    q.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();search(q.value.trim(),true);}});
  }
  if($("go"))$("go").onclick=function(){search(q.value.trim(),true);};
  if($("loc"))$("loc").onclick=function(){
    if(!navigator.geolocation){setStatus("Geolocation not available — search a city.");return;}
    setStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      function(p){load(p.coords.latitude,p.coords.longitude,"Your location");},
      function(){setStatus("Location unavailable — search a city instead.");});};
  /* Hub directory filter */
  var dq=$("directory-q");
  if(dq){dq.addEventListener("input",function(){var v=dq.value.trim().toLowerCase(),shown=0;
    Array.prototype.forEach.call(document.querySelectorAll(".directory a"),function(a){
      var hit=!v||a.textContent.toLowerCase().indexOf(v)>-1;a.hidden=!hit;if(hit)shown++;});
    var n=$("directory-count");if(n)n.textContent=shown+" of 100 cities";});}

  if(new URLSearchParams(location.search).get("wxfail")==="1"){
    showError("Simulated failure for QA (wxfail=1).");
  }else{
    load(cfg.lat,cfg.lon,lastPlace);
  }
})(typeof window!=="undefined"?window:globalThis);
