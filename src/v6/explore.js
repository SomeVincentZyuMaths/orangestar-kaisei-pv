import {walker,skies} from './walk.js';
import {landmarks} from './paths.js';
import {atlas} from './atlas.js';

const el=id=>document.getElementById(id);
const icons={
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16.8 7.2-3 6.6-6.6 3 3-6.6z"/>',
  map:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15"/>',
  weather:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  replay:'<path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6m1-2 4 3-4 3z"/>',
  ferry:'<path d="m3 13 9-4 9 4-3 6H6zM7 11V6h10v5M12 3v3M4 22h16"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';

export function mountTown({clock,enter,leave,local}){
  const app=el('v5'),stage=el('stage');
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href='./town.css';
  document.head.append(css);
  app.classList.add('town');
  const pair=document.createElement('div');
  pair.id='actions';
  const start=el('start');
  start.replaceWith(pair);
  pair.innerHTML='<button id="roam" disabled>'+icon('compass')+'自由探索</button>';
  pair.prepend(start);
  if(!local){
    const bind=document.createElement('button');
    bind.id='choose-original';
    bind.textContent='选取本地原曲';
    bind.onclick=()=>el('local').click();
    pair.after(bind);
  }
  app.insertAdjacentHTML('beforeend',`
    <button class="pill" id="step-in" hidden>${icon('compass')}<span>走进这里</span></button>
    <div id="outing" hidden>
      <nav id="walk-tools" aria-label="小镇导航">
        <button class="pill" id="open-map" aria-label="打开小镇地图" aria-controls="atlas" aria-expanded="false">${icon('map')}<span id="place"></span></button>
        <button class="pill" id="open-sky" aria-controls="skies" aria-expanded="false">${icon('weather')}<span></span></button>
      </nav>
      <button class="pill" id="return">${icon('back')}<span>播放 MV</span></button>
      <section id="atlas" hidden aria-label="小镇地图">
        <div class="map-title"><strong>快晴</strong> 海边小镇 <button aria-label="关闭地图" id="fold">×</button></div>
        <canvas id="plan" width="840" height="420" aria-label="从老街经露台和栈桥到灯塔的路线"></canvas>
        <div id="places"></div>
      </section>
      <div id="skies" hidden aria-label="天气"></div>
      <div id="trip">
        <button class="pill" id="sail" hidden>${icon('ferry')}<span></span></button>
        <button class="pill" id="replay">${icon('replay')}<span></span></button>
      </div>
      <div id="stick" aria-label="拖动行走"></div>
    </div>`);
  const walk=walker(stage,el('stick'));
  function visit(point){
    walk.place(point);
    menus();
  }
  const paintMap=atlas(el('plan'),visit);
  let exploring=false,review=null,lastTime=0,lastPlace='',lastMode='';
  function panel(id,button,state){
    el(id).hidden=!state;
    el(button).setAttribute('aria-expanded',String(state));
  }
  function menus(open){
    panel('atlas','open-map',open==='atlas');
    panel('skies','open-sky',open==='skies');
    walk.enable(exploring&&!open&&!review);
    app.classList.toggle('menu-open',Boolean(open));
    if(open==='atlas')paintMap(walk.view);
  }
  const panelOpen=()=>!el('atlas').hidden||!el('skies').hidden;
  function changeWeather(){
    el('open-sky').querySelector('span').textContent=skies[walk.sky].name;
    for(const [index,button] of Array.from(el('skies').children).entries())
      button.setAttribute('aria-pressed',String(index===walk.sky));
  }
  for(const [index,sky] of skies.entries()){
    const button=document.createElement('button');
    button.textContent=sky.name;
    button.style.setProperty('--sky',sky.color);
    button.onclick=()=>{walk.setSky(index);changeWeather();menus();};
    el('skies').append(button);
  }
  for(const point of landmarks){
    const button=document.createElement('button');
    button.value=point.id;
    button.textContent=point.name;
    button.onclick=()=>visit(point);
    el('places').append(button);
  }
  el('open-sky').onclick=()=>menus(el('skies').hidden?'skies':null);
  el('open-map').onclick=()=>menus(el('atlas').hidden?'atlas':null);
  el('fold').onclick=()=>menus();
  el('sail').onclick=()=>walk.ferry();
  el('roam').onclick=el('step-in').onclick=enter;
  el('return').onclick=leave;
  function finishReview(){
    review=null;
    app.classList.remove('review');
    walk.enable(exploring);
    lastMode='';
  }
  el('replay').onclick=()=>{
    if(review){finishReview();return;}
    review={start:Math.max(0,walk.nearest.time-1.45),elapsed:0};
    app.classList.add('review');
    walk.enable(false);
    el('replay').querySelector('span').textContent='继续散步';
  };
  document.addEventListener('keydown',event=>{
    if(!exploring||event.ctrlKey||event.altKey||event.metaKey)return;
    if(event.key==='Escape'){
      if(review)finishReview();
      else menus();
    }else if(event.code==='KeyE'&&!review&&!panelOpen()&&!event.repeat)walk.ferry();
  });
  document.addEventListener('pointerdown',event=>{
    if(exploring&&panelOpen()&&!event.target.closest('#atlas,#skies,#walk-tools'))menus();
  });
  function toggle(on,t,bookmark){
    exploring=on;
    app.classList.toggle('walking',on);
    el('outing').hidden=!on;
    el('step-in').hidden=on;
    el('score').hidden=on;
    finishReview();
    menus();
    if(on){
      walk.enter(t);
      changeWeather();
      lastTime=performance.now();
      el('return').querySelector('span').textContent=bookmark?'回到 MV  '+clock(bookmark.position):'播放 MV';
      el('return').blur();
    }else el('step-in').blur();
  }
  function paint(grade){
    const now=performance.now(),dt=Math.max(0,Math.min(.1,(now-lastTime)*.001));
    lastTime=now;
    if(review){
      review.elapsed+=dt;
      const t=Math.min(262,review.start+review.elapsed);
      grade(t,null);
      if(review.elapsed>=5.5||t>=262)finishReview();
      return;
    }
    const view=walk.animate(dt);
    grade(skies[walk.sky].time,null,view);
    const point=walk.nearest,id=walk.cruising?'ferry':point.id;
    if(lastPlace!==id){
      lastPlace=id;
      el('place').textContent=walk.cruising?'双帆航道':point.name;
      for(const option of el('places').children)option.setAttribute('aria-current',String(option.value===id));
    }
    const mode=(walk.canBoard()?'dock':'walk')+id;
    if(mode!==lastMode){
      lastMode=mode;
      el('sail').hidden=!walk.canBoard()&&!walk.cruising;
      el('sail').querySelector('span').textContent=walk.cruising?'直接靠岸':view.voyage?'乘船回小镇':'乘船去灯塔';
      el('replay').hidden=walk.cruising;
      el('replay').querySelector('span').textContent='回看此镜头  '+clock(point.time);
    }
    if(!el('atlas').hidden)paintMap(view);
  }
  return {toggle,paint,panelOpen,get active(){return exploring;},
    ready(){
      el('roam').disabled=false;
      if(location.hash==='#explore')pair.prepend(el('roam'));
    },
    update(ended){
      if(exploring)return;
      el('step-in').hidden=app.classList.contains('cover');
      el('step-in').querySelector('span').textContent=ended?'留在小镇':'走进这里';
    }};
}
