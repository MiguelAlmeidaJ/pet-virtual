// Desktop physics in Electron device-independent pixels. No OS calls here.
'use strict';
const clamp=(n,a,b)=>Math.min(Math.max(n,a),Math.max(a,b));
const GRAVITY=850, SPEED=82, MAX_JUMP=370, EDGE=3;
function limits(area,size){
 const left=area.x+EDGE, right=area.x+area.width-size.width-EDGE;
 const top=area.y+size.height+EDGE, floor=area.y+area.height-EDGE;
 return {left:Math.min(left,area.x+Math.max(0,area.width-size.width)),right:Math.max(area.x, right),top:Math.min(top,floor),floor};
}
function confine(position,area,size){
 const l=limits(area,size);
 return {x:clamp(position.x,l.left,l.right),y:clamp(position.y,l.top,l.floor)};
}
function displayPosition(area,size){
 const l=limits(area,size);
 return {x:clamp(area.x+area.width*.72-size.width/2,l.left,l.right),y:l.floor};
}
function subtract(intervals,left,right){
 return intervals.flatMap(([a,b])=>right<=a||left>=b?[[a,b]]:[[a,Math.min(left,b)],[Math.max(right,a),b]].filter(([x,y])=>y-x>=1));
}
// Input windows in top-to-bottom stacking order; omit covered portions of their top edges.
function platforms(area,size,windows=[]){
 const l=limits(area,size), half=size.width/2;
 const surfaces=[{id:'floor',y:l.floor,min:l.left,max:Math.max(l.left,l.right),floor:true}];
 for(let i=0;i<windows.length;i++){
   const w=windows[i];
   if(!w||!Number.isFinite(w.x)||!Number.isFinite(w.y)||!Number.isFinite(w.width)||!Number.isFinite(w.height))continue;
   if(w.width<100||w.height<65||w.y<l.top+1||w.y>=l.floor-12)continue;
   let visible=[[Math.max(w.x,area.x),Math.min(w.x+w.width,area.x+area.width)]];
   for(let j=0;j<i&&visible.length;j++){const above=windows[j];if(above.y<=w.y+5&&above.y+above.height>w.y-12)visible=subtract(visible,above.x,above.x+above.width);}
   for(let j=0;j<visible.length;j++){
     const [a,b]=visible[j]; if(b-a<64)continue;
     // Support is the body/paws, not the transparent margins of the window.
     const min=Math.max(l.left,a-half+24),max=Math.min(l.right,b-half-24);
     if(max>=min)surfaces.push({id:String(w.id)+':'+j,y:w.y,min,max,floor:false});
   }
 }
 return surfaces;
}
function create(area,size,position,now=0){
 const p=confine(position||displayPosition(area,size),area,size);
 return {...p,dir:1,mode:'fall',surface:null,target:null,vy:0,landing:null,wall:null,chase:null,queuedClimb:null,queuedSeek:null,nextAt:now+1000};
}
function supportAt(s,surfaces,tolerance=5){
 return surfaces.find(p=>Math.abs(p.y-s.y)<=tolerance&&s.x>=p.min-1&&s.x<=p.max+1);
}
function landed(s,p,now,rng){
 s.y=p.y;s.surface=p.id;s.mode='idle';s.target=null;s.landing=null;s.wall=null;s.chase=null;s.vy=0;s.nextAt=now+2500+rng()*6500;
}
function beginJump(s,p,x,now){
 const distance=Math.hypot(x-s.x,p.y-s.y);
 s.mode='jump';s.surface=null;s.wall=null;s.chase=null;s.dir=x>=s.x?1:-1;
 s.landing={id:p.id,x,y:p.y,fromX:s.x,fromY:s.y,time:0,duration:clamp(distance/235,.55,1.65),arc:Math.min(100,40+distance*.14)};
 s.target=null;s.nextAt=now;
}
const SPECIAL_MODES=['seek','chase','zoom','wall-approach','climb','wall-hang','wall-slide'];
const airborne=s=>s.mode==='jump'||s.mode==='fall';
const wallMode=s=>['wall-approach','climb','wall-hang','wall-slide'].includes(s.mode);
function stationary(s,now){s.mode='idle';s.target=null;s.chase=null;s.wall=null;s.queuedClimb=null;s.queuedSeek=null;s.nextAt=now+2500;return s;}
function startWall(s,area,size,now,side,stage){
 const l=limits(area,size), chosen=side==='left'||side==='right'?side:Math.abs(s.x-l.left)<=Math.abs(l.right-s.x)?'left':'right';
 if(l.floor-l.top<125)return null;
 const ratio=stage==='adult'?1:stage==='young' ? .9 : .78;
 s.wall={side:chosen,targetY:l.floor-(l.floor-l.top)*ratio,hangUntil:0};
 s.mode='wall-approach';s.target=chosen==='left'?l.left:l.right;s.dir=chosen==='left'?-1:1;s.nextAt=now;
 s.chase=null;s.queuedClimb=null;return s;
}
function startClimb(state,{area,size,windows=[],now=0,side,stage='baby'}){
 if(!state||airborne(state)||wallMode(state)||state.mode==='chase')return null;
 const s={...state,wall:null,chase:null,queuedClimb:null};
 const surfaces=platforms(area,size,windows),p=supportAt(s,surfaces,10);
 if(!p)return null;
 if(!p.floor){s.queuedClimb={side,stage};beginJump(s,surfaces[0],clamp(s.x,surfaces[0].min,surfaces[0].max),now);return s;}
 return startWall(s,area,size,now,side,stage);
}
function startChase(state,{area,size,windows=[],now=0,cursor,duration=6500}){
 if(!state||airborne(state)||wallMode(state)||!cursor||!Number.isFinite(cursor.x)||!Number.isFinite(cursor.y)||cursor.fast)return null;
 const s={...state,wall:null,queuedClimb:null};
 if(!supportAt(s,platforms(area,size,windows),10))return null;
 const gap=Math.abs(cursor.x-(s.x+size.width/2));
 if(gap<90||gap>540||Math.abs(cursor.y-(s.y-45))>235)return null;
 if(cursor.x<area.x||cursor.x>=area.x+area.width||cursor.y<area.y||cursor.y>area.y+area.height+60)return null;
 s.mode='chase';s.chase={until:now+clamp(duration,2000,8500)};s.target=null;s.dir=cursor.x>=s.x+size.width/2?1:-1;return s;
}
function startZoom(state,{area,size,windows=[],now=0,rng=Math.random}){
 if(!state||airborne(state)||wallMode(state))return null;
 const s={...state,wall:null,chase:null,queuedClimb:null},p=supportAt(s,platforms(area,size,windows),8);
 if(!p||p.max-p.min<150)return null;
 let dir=rng()<.5?-1:1,x=clamp(s.x+dir*(180+rng()*210),p.min,p.max);
 if(Math.abs(x-s.x)<70){dir=-dir;x=clamp(s.x+dir*300,p.min,p.max);}
 s.mode='zoom';s.dir=dir;s.target=x;s.nextAt=now;return s;
}
// Compact props live on the work-area floor. The cat stands beside bowls/toys
// and centers itself on the bed, respecting its actual native window dimensions.
function targetForItem(state,area,size,rect,id){
 const l=limits(area,size),center=rect.x+rect.width/2,half=size.width/2;
 if(id==='bed')return {x:clamp(center-half,l.left,l.right),y:l.floor,dir:state.dir||1};
 const offset=id==='ball'?48:52;
 let side=state.x+half<=center?-1:1;
 let x=clamp(center+side*offset-half,l.left,l.right);
 if(Math.abs(x+half-center)<30){side=-side;x=clamp(center+side*offset-half,l.left,l.right);}
 return {x,y:l.floor,dir:side<0?1:-1};
}
function goToFloor(state,{area,size,windows=[],now=0,x}){
 if(!state||!Number.isFinite(x)||airborne(state)||wallMode(state)||state.mode==='chase')return null;
 const s={...state,wall:null,chase:null,queuedClimb:null,queuedSeek:null},surfaces=platforms(area,size,windows);
 const current=supportAt(s,surfaces,10);
 if(!current)return null;
 const dest=clamp(x,surfaces[0].min,surfaces[0].max);
 if(!current.floor){
   s.queuedSeek={x:dest};
   beginJump(s,surfaces[0],clamp(s.x,surfaces[0].min,surfaces[0].max),now);
   return s;
 }
 s.mode='seek';s.target=dest;s.dir=dest>=s.x?1:-1;s.nextAt=now;
 return s;
}
function step(state,{area,size,windows=[],dt=.042,now=0,canWalk=true,allowSpecial=true,cursor=null,rng=Math.random}){
 const s={...state,landing:state.landing?{...state.landing}:null,wall:state.wall?{...state.wall}:null,chase:state.chase?{...state.chase}:null};
 const surfaces=platforms(area,size,windows),l=limits(area,size);
 const p=confine(s,area,size);s.x=p.x;s.y=p.y;
 dt=clamp(dt,0,.1);
 if(!allowSpecial){
   s.queuedClimb=null;s.queuedSeek=null;
   if(wallMode(s)){
     if(s.mode==='wall-approach')stationary(s,now);
     else{s.wall=null;s.mode='fall';s.surface=null;s.vy=0;}
   }else if(s.mode==='chase'||s.mode==='zoom'||s.mode==='seek')stationary(s,now);
 }
 if(s.wall&&wallMode(s)){
   const w=s.wall,edge=w.side==='left'?l.left:l.right;
   if(s.mode==='wall-approach'){
     s.y=l.floor;s.surface='floor';const dx=edge-s.x;
     if(Math.abs(dx)<=140*dt+1){s.x=edge;s.mode='climb';s.surface=null;}
     else{s.x+=Math.sign(dx)*140*dt;s.dir=Math.sign(dx);}
     return {...s,...confine(s,area,size)};
   }
   s.x=edge;s.dir=w.side==='left'?-1:1;s.surface=null;
   if(s.mode==='climb'){
     const top=clamp(w.targetY,l.top,l.floor);s.y=Math.max(top,s.y-118*dt);
     if(s.y<=top+.5){s.y=top;s.mode='wall-hang';w.hangUntil=now+2200;}
   }else if(s.mode==='wall-hang'){
     if(now>=w.hangUntil)s.mode='wall-slide';
   }else if(s.mode==='wall-slide'){
     s.y=Math.min(l.floor,s.y+205*dt);
     if(s.y>=l.floor)landed(s,surfaces[0],now,rng);
   }
   return {...s,...confine(s,area,size)};
 }
 // A requested climb first descends from a window to the floor.
 if(s.queuedClimb&&s.mode==='idle'&&s.surface==='floor'&&allowSpecial){
   const q=s.queuedClimb,next=startWall(s,area,size,now,q.side,q.stage);
   if(next)return next;s.queuedClimb=null;
 }
 if(s.queuedSeek&&s.mode==='idle'&&s.surface==='floor'&&allowSpecial){
   const q=s.queuedSeek;s.queuedSeek=null;
   s.mode='seek';s.target=clamp(q.x,l.left,l.right);s.dir=s.target>=s.x?1:-1;
 }
 if(s.mode==='jump'&&s.landing){
   const a=s.landing, target=surfaces.find(p=>p.id===a.id);
   if(!target||a.x<target.min-1||a.x>target.max+1||Math.abs(target.y-a.y)>14){s.mode='fall';s.landing=null;s.vy=0;}
   else{
     a.time=Math.min(a.duration,a.time+dt);
     const t=a.time/a.duration, n=confine({x:a.fromX+(a.x-a.fromX)*t,y:a.fromY+(target.y-a.fromY)*t-4*a.arc*t*(1-t)},area,size);
     s.x=n.x;s.y=n.y;
     if(t>=1)landed(s,target,now,rng);
     return s;
   }
 }
 if(s.mode!=='fall'){
   const current=surfaces.find(p=>p.id===s.surface&&s.x>=p.min-1&&s.x<=p.max+1&&Math.abs(p.y-s.y)<=9)||supportAt(s,surfaces);
   if(!current){s.mode='fall';s.surface=null;s.target=null;s.chase=null;s.vy=0;}
   else{s.y=current.y;s.surface=current.id;}
 }
 if(s.mode==='fall'){
   const previous=s.y;s.vy=Math.max(0,s.vy+GRAVITY*dt);const next=Math.min(l.floor,s.y+s.vy*dt);
   const target=surfaces.filter(p=>p.y>=previous-1&&p.y<=next+1&&s.x>=p.min-1&&s.x<=p.max+1).sort((a,b)=>a.y-b.y)[0];
   if(target)landed(s,target,now,rng);else{s.y=next;if(next>=l.floor)landed(s,surfaces[0],now,rng);}
   return s;
 }
 const current=surfaces.find(p=>p.id===s.surface)||surfaces[0];
 if(s.mode==='chase'&&s.chase){
   if(now>=s.chase.until||!cursor||cursor.fast||!Number.isFinite(cursor.x)||!Number.isFinite(cursor.y)||cursor.x<area.x||cursor.x>=area.x+area.width||cursor.y<area.y||cursor.y>area.y+area.height+60||Math.abs(cursor.y-(s.y-45))>235)return stationary(s,now);
   const delta=cursor.x-(s.x+size.width/2);
   s.dir=delta>=0?1:-1;
   // Stay well short of the real pointer, and never move toward it if already close.
   const distance=Math.max(0,Math.abs(delta)-105);
   if(distance>0){s.x=clamp(s.x+s.dir*Math.min(132*dt,distance),current.min,current.max);}
   return {...s,...confine(s,area,size)};
 }
 if(s.mode==='seek'&&s.target!==null&&current.floor){
   const dest=clamp(s.target,current.min,current.max),delta=dest-s.x;
   if(Math.abs(delta)<=125*dt+1){s.x=dest;stationary(s,now);}
   else{s.dir=delta>0?1:-1;s.x+=s.dir*125*dt;}
   return {...s,...confine(s,area,size)};
 }
 if(!canWalk){s.mode='idle';s.target=null;s.nextAt=Math.max(s.nextAt,now+1200);return s;}
 if(s.mode==='zoom'&&s.target!==null){
   const dest=clamp(s.target,current.min,current.max),delta=dest-s.x;
   if(Math.abs(delta)<=200*dt+1){s.x=dest;stationary(s,now);}
   else{s.dir=delta>0?1:-1;s.x+=s.dir*200*dt;}
   return {...s,...confine(s,area,size)};
 }
 if(s.mode==='walk'&&s.target!==null){
   const dest=clamp(s.target,current.min,current.max),delta=dest-s.x;
   if(Math.abs(delta)<=SPEED*dt+1){s.x=dest;s.mode='idle';s.target=null;s.nextAt=now+1800+rng()*6000;}
   else{s.dir=delta>0?1:-1;s.x+=s.dir*SPEED*dt;}
   return {...s,...confine(s,area,size)};
 }
 if(now<s.nextAt)return s;
 const options=surfaces.filter(p=>p.id!==current.id&&s.y-p.y<=MAX_JUMP&&p.y-s.y<=MAX_JUMP+100&&Math.abs(clamp(s.x,p.min,p.max)-s.x)<=280);
 // Prefer a nearby window when on the floor; occasionally descend from a window.
 if(options.length&&rng()<(current.floor ? .65 : .38)){
   const chosen=options[Math.min(options.length-1,Math.floor(rng()*options.length))];
   const x=clamp(s.x+(rng()-.5)*120,chosen.min,chosen.max);
   if(Math.abs(chosen.y-s.y)>6||Math.abs(x-s.x)>20){beginJump(s,chosen,x,now);return s;}
 }
 if(current.max-current.min<15){s.nextAt=now+1800;return s;}
 let dir=rng()<.5?-1:1, distance=70+rng()*170;
 let x=clamp(s.x+dir*distance,current.min,current.max);
 if(Math.abs(x-s.x)<20){dir=-dir;x=clamp(s.x+dir*distance,current.min,current.max);}
 s.dir=dir;s.mode='walk';s.target=x;s.nextAt=now;return s;
}
function hop(state,{area,size,windows=[],now=0}){
 if(!state||airborne(state)||wallMode(state))return null;
 const surface=supportAt(state,platforms(area,size,windows),8);if(!surface)return null;
 const s={...state}, x=clamp(s.x+s.dir*42,surface.min,surface.max);
 beginJump(s,surface,x,now);return s;
}
function explore(state,{area,size,windows=[],now=0}){
 const s={...state,landing:state.landing?{...state.landing}:null};
 if(airborne(s)||wallMode(s))return null;
 const choices=platforms(area,size,windows).filter(p=>!p.floor&&p.id!==s.surface&&s.y-p.y<=MAX_JUMP&&p.y-s.y<=MAX_JUMP+100&&Math.abs(clamp(s.x,p.min,p.max)-s.x)<=280);
 choices.sort((a,b)=>Math.hypot(clamp(s.x,a.min,a.max)-s.x,a.y-s.y)-Math.hypot(clamp(s.x,b.min,b.max)-s.x,b.y-s.y));
 const target=choices[0];if(!target)return null;
 beginJump(s,target,clamp(s.x,target.min,target.max),now);
 return s;
}
module.exports={targetForItem,goToFloor,startClimb,startChase,startZoom,wallMode,SPECIAL_MODES,hop,explore,limits,confine,displayPosition,platforms,create,step,supportAt,GRAVITY,MAX_JUMP};
