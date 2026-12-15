import {landmarks,landmark,climb,promenade,terrace,curveX,lane,jet,ferryPier,keeperWalk} from './paths.js';

// The chart looks along the street, with the harbour to the right. Its paths,
// dots and live bearing all use the same ground coordinates as the walker.
const project=([x,,z])=>[177-1.83*z,123+1.42*x];
const labels={
  rain:[-12,-19], chime:[-24,26], climb:[-39,-4], loggia:[-31,-23],
  steps:[3,22], square:[-22,-22], clock:[-29,30], pier:[-7,-21], light:[-45,27],
};
const stops=landmarks.map(point=>{
  const [x,y]=project(point.at);
  const offset=labels[point.id];
  const label=offset&&[x+offset[0],y+offset[1]];
  return {point,x,y,label};
});

function chart(ctx){
  ctx.scale(2,2);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  function line(points,ink,width){
    ctx.beginPath();
    for(const p of points)ctx.lineTo(...p);
    ctx.strokeStyle=ink;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  function shape(points,ink){
    ctx.beginPath();
    for(const p of points)ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle=ink;
    ctx.fill();
  }
  function block(x,y,w,h,ink){
    ctx.fillStyle=ink;
    ctx.fillRect(x,y,w,h);
  }
  const sea=ctx.createLinearGradient(222,0,405,123);
  sea.addColorStop(0,'#b3e4da');
  sea.addColorStop(1,'#78bfd0');
  ctx.fillStyle=sea;
  ctx.fillRect(0,0,420,210);
  for(let n=0;n<46;n++){
    const x=225+(n*67)%198,y=8+(n*31)%195;
    line([[x,y],[x+4+n%7,y]],'#e2f7e598',1.2);
  }
  const edge=[[230,0],[247,20],[241,36],[223,51],[220,69],[226,75],[226,82],
    [237,91],[237,119],[230,130],[237,137],[237,166],[222,166],[225,193],[241,210]];
  line(edge,'#ddf3e0',9);
  shape([[0,0],...edge,[0,210]],'#ece5c6');
  shape([[0,0],[211,0],[222,23],[201,50],[178,46],[155,38],[101,32],[92,73],[55,87],[0,82]],'#b7cead');
  shape([[0,0],[140,0],[97,17],[54,61],[0,72]],'#9abb9a');
  shape([[0,167],[43,162],[81,178],[149,170],[213,179],[229,210],[0,210]],'#cad9ac');
  for(let n=0;n<13;n++){
    const x=12+n*9;
    block(x,101+Math.sin(n*.51)*5,7,8,'#bfa889');
    block(x,131+Math.sin(n*.51)*5,7,10,n%3?'#ae8b6e':'#849f9c');
  }
  for(let n=0;n<6;n++){
    const x=132+n*14;
    block(x,75+n%2*4,11,8,n%2?'#96b1ad':'#cd9878');
    block(x,141+n%2*3,11,6,'#d6a380');
  }
  const roads=[];
  for(let z=89;z>=-24;z--)roads.push([z>30?lane(z):0,0,z]);
  roads.push([4.2,0,-27],landmark('pier').at);
  const high=climb.slice();
  for(let v=9;v>-57;v--)high.push(terrace(v< -16.55?curveX(v):.53,0,v));
  high.push(...promenade);
  const pier=[jet(0),jet(10.6),...keeperWalk];
  for(const [nodes,colour] of [[roads,'#d06b41'],[high,'#347666'],[pier,'#be6c41'],[ferryPier,'#be6c41']]){
    const points=nodes.map(project);
    line(points,'#c7b690',10);
    line(points,'#fff6dc',8);
    line(points,colour,2.3);
  }
  ctx.setLineDash([3,4]);
  line([landmark('pier').at,landmark('light').at].map(project),'#30718d',2.1);
  ctx.setLineDash([]);
  // The matching orange and blue sails, striped tower and blue clock roof
  // are also visible at water level on the way to the headland.
  for(const [x,y,cloth] of [[285,76,'#de7949'],[334,96,'#267889']]){
    shape([[x-9,y],[x+9,y],[x+5,y+4],[x-6,y+4]],'#2d5361');
    shape([[x-1,y-2],[x-1,y-21],[x-8,y-2]],'#fff5dd');
    shape([[x+1,y-2],[x+1,y-15],[x+8,y-2]],cloth);
  }
  for(const [x,y,accent] of [[360,143,'#cf5537'],[211,112,'#4b7b83']]){
    shape([[x-6,y],[x-4,y-20],[x+4,y-20],[x+6,y]],'#fffbec');
    block(x-5,y-13,10,5,accent);
    block(x-6,y-21,12,2,'#264858');
    block(x-4,y-27,8,6,'#fff7ce');
    shape([[x-7,y-27],[x,y-32],[x+7,y-27]],accent);
    block(x-1,y-4,2,4,'#264858');
  }
  ctx.font='600 12px "Microsoft YaHei",sans-serif';
  for(const {point,x,y,label} of stops){
    ctx.beginPath();
    ctx.arc(x,y,3.35,0,Math.PI*2);
    ctx.fillStyle='#1a4655';
    ctx.fill();
    if(!label)continue;
    ctx.lineWidth=2.6;
    ctx.strokeStyle='#fff8dfcf';
    ctx.strokeText(point.name,...label);
    ctx.fillText(point.name,...label);
  }
}

export function atlas(canvas,visit){
  const ctx=canvas.getContext('2d');
  const base=canvas.cloneNode();
  chart(base.getContext('2d'));
  function hit(event){
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)*420/rect.width;
    const y=(event.clientY-rect.top)*210/rect.height;
    let match,nearest=12;
    for(const stop of stops){
      const distance=Math.hypot(stop.x-x,stop.y-y);
      if(distance<nearest){nearest=distance;match=stop.point;}
      if(stop.label){
        const [left,baseline]=stop.label;
        if(x>=left-3&&x<=left+stop.point.name.length*12+3&&y>=baseline-13&&y<=baseline+3)return stop.point;
      }
    }
    return match;
  }
  canvas.onpointermove=event=>{
    const point=hit(event);
    canvas.style.cursor=point?'pointer':'default';
    canvas.title=point?.name??'';
  };
  canvas.onclick=event=>{
    const point=hit(event);
    if(point)visit(point);
  };
  return view=>{
    const [x,y]=project(view.position.toArray());
    ctx.resetTransform();
    ctx.drawImage(base,0,0);
    ctx.scale(2,2);
    ctx.translate(x,y);
    ctx.rotate(view.yaw);
    ctx.beginPath();
    ctx.moveTo(12,0);
    ctx.lineTo(-6,6);
    ctx.lineTo(-3,0);
    ctx.lineTo(-6,-6);
    ctx.closePath();
    ctx.lineWidth=2.2;
    ctx.lineJoin='round';
    ctx.strokeStyle='#fff9e6';
    ctx.stroke();
    ctx.fillStyle='#e44624';
    ctx.fill();
  };
}
