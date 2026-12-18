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
 return {...p,dir:1,mode:'fall',surface:null,target:null,vy:0,landing:null,nextAt:now+1000};
}
function supportAt(s,surfaces,tolerance=5){
 return surfaces.find(p=>Math.abs(p.y-s.y)<=tolerance&&s.x>=p.min-1&&s.x<=p.max+1);
}
function landed(s,p,now,rng){
 s.y=p.y;s.surface=p.id;s.mode='idle';s.target=null;s.landing=null;s.vy=0;s.nextAt=now+2500+rng()*6500;
}
function beginJump(s,p,x,now){
 const distance=Math.hypot(x-s.x,p.y-s.y);
 s.mode='jump';s.surface=null;s.dir=x>=s.x?1:-1;
 s.landing={id:p.id,x,y:p.y,fromX:s.x,fromY:s.y,time:0,duration:clamp(distance/235,.55,1.65),arc:Math.min(100,40+distance*.14)};
 s.target=null;s.nextAt=now;
}
function step(state,{area,size,windows=[],dt=.042,now=0,canWalk=true,rng=Math.random}){
 const s={...state,landing:state.landing?{...state.landing}:null};
 const surfaces=platforms(area,size,windows),l=limits(area,size);
 const p=confine(s,area,size);s.x=p.x;s.y=p.y;
 dt=clamp(dt,0,.1);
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
   if(!current){s.mode='fall';s.surface=null;s.target=null;s.vy=0;}
   else{s.y=current.y;s.surface=current.id;}
 }
 if(s.mode==='fall'){
   const previous=s.y;s.vy=Math.max(0,s.vy+GRAVITY*dt);const next=Math.min(l.floor,s.y+s.vy*dt);
   const target=surfaces.filter(p=>p.y>=previous-1&&p.y<=next+1&&s.x>=p.min-1&&s.x<=p.max+1).sort((a,b)=>a.y-b.y)[0];
   if(target)landed(s,target,now,rng);else{s.y=next;if(next>=l.floor)landed(s,surfaces[0],now,rng);}
   return s;
 }
 if(!canWalk){s.mode='idle';s.target=null;s.nextAt=Math.max(s.nextAt,now+1200);return s;}
 const current=surfaces.find(p=>p.id===s.surface)||surfaces[0];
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
 if(!state||state.mode==='jump'||state.mode==='fall')return null;
 const surface=supportAt(state,platforms(area,size,windows),8);if(!surface)return null;
 const s={...state}, x=clamp(s.x+s.dir*42,surface.min,surface.max);
 beginJump(s,surface,x,now);return s;
}
function explore(state,{area,size,windows=[],now=0}){
 const s={...state,landing:state.landing?{...state.landing}:null};
 if(s.mode==='fall'||s.mode==='jump')return null;
 const choices=platforms(area,size,windows).filter(p=>!p.floor&&p.id!==s.surface&&s.y-p.y<=MAX_JUMP&&p.y-s.y<=MAX_JUMP+100&&Math.abs(clamp(s.x,p.min,p.max)-s.x)<=280);
 choices.sort((a,b)=>Math.hypot(clamp(s.x,a.min,a.max)-s.x,a.y-s.y)-Math.hypot(clamp(s.x,b.min,b.max)-s.x,b.y-s.y));
 const target=choices[0];if(!target)return null;
 beginJump(s,target,clamp(s.x,target.min,target.max),now);
 return s;
}
module.exports={hop,explore,limits,confine,displayPosition,platforms,create,step,supportAt,GRAVITY,MAX_JUMP};
