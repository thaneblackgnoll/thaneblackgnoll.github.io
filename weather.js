/* MoneyMileStudio weather engine — shared by hub + 100 city pages.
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
      uv:h.uv_index[i]};}
    var hours=[],week=[];
    for(var i=idx;i<Math.min(idx+48,h.time.length);i++)hours.push(hourAt(i));
    for(var j=idx;j<Math.min(idx+7*24,h.time.length);j++)week.push(hourAt(j));
    renderVerdicts(hours);renderPlanner(week);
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
  function load(lat,lon,label){
    lastLat=lat;lastLon=lon;lastPlace=label;hideError();
    setStatus("Loading forecast for "+label+"…");
    var u="https://api.open-meteo.com/v1/forecast?latitude="+encodeURIComponent(lat)+
      "&longitude="+encodeURIComponent(lon)+
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl"+
      "&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index"+
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max"+
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&forecast_days=10";
    return fetch(u).then(function(r){if(!r.ok)throw new Error("Weather service returned "+r.status+".");return r.json();})
      .then(function(j){render(j,label);})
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
