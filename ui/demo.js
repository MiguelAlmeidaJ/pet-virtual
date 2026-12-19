(function(){
"use strict";
const E=NinhoEngine, KEY='ninho-pet-demo-v1';
let offset=0,state, listeners=new Set(), pet=document.querySelector('#demo-pet'),scene=document.querySelector('#scene'),canvas=document.querySelector('#demo-canvas'),bubble=document.querySelector('#demo-bubble'),effect='idle',effectUntil=0,hideTimer,drag=null,direction=1,walking=false,x=0,target=null,nextWalk=performance.now()+3500;
const now=()=>Date.now()+offset;
function load(){try{const r=JSON.parse(localStorage.getItem(KEY));if(r?.state){offset=Number.isFinite(r.offset)?r.offset:0;return E.tick(r.state,now());}}catch{}return E.initial(now(),'affectionate');}
state=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify({state,offset}));}catch{}}
function publish(){listeners.forEach(f=>f(state));document.querySelector('#sim-clock').textContent=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(now()));save();}
function say(message,fx){if(fx){effect=fx;effectUntil=performance.now()+1800;}if(!message)return;bubble.textContent=message;bubble.classList.add('visible');clearTimeout(hideTimer);hideTimer=setTimeout(()=>bubble.classList.remove('visible'),2400);}
function perform(action){const before=state.stage,result=E.act(state,action,now());state=result.state;say(before!==state.stage?'Eu cresci!':result.message,result.effect);publish();return result;}
const api={now,get:async()=>state,act:async a=>perform(a),rename:async n=>{state=E.rename(state,n,now());publish();return state;},setting:async(k,v)=>{state=E.setSetting(state,k,v,now());publish();return state;},subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}};
const view=NinhoPanel.mount(document.querySelector('#panel'),api);
 for(const id of ['alwaysOnTop','greet','platforms','spontaneousRest','sounds','cursorPlay','edgeClimb','activities','focusMode','habitat','autoHabitat']){const input=document.getElementById(id);input.disabled=true;input.parentElement.title='Disponível no aplicativo desktop';}
function setPosition(left,bottom){
 const maxX=Math.max(0,scene.clientWidth-pet.offsetWidth);
 x=Math.max(0,Math.min(maxX,left));pet.style.left=x+'px';pet.style.transform='none';
 pet.style.bottom=Math.max(39,Math.min(scene.clientHeight-pet.offsetHeight,bottom))+'px';
}
setPosition(Math.max(0,scene.clientWidth*.57-104),39);
window.addEventListener('resize',()=>setPosition(x,parseFloat(pet.style.bottom)||39));
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,originX:x,bottom:parseFloat(pet.style.bottom)||39,moved:false};});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5){drag.moved=true;pet.classList.add('dragging');setPosition(drag.originX+dx,drag.bottom-dy);}});
function release(e,cancel){if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&!cancel)view.notify(perform('pet'));drag=null;pet.classList.remove('dragging');target=null;nextWalk=performance.now()+5000;}
canvas.addEventListener('pointerup',e=>release(e,false));canvas.addEventListener('pointercancel',e=>release(e,true));canvas.addEventListener('lostpointercapture',e=>release(e,true));
document.querySelector('#day').addEventListener('click',()=>{
 const before=state.stage,start=now();
 // Simulate a plausible day through the same deterministic engine, not direct stage overrides.
 for(let i=1;i<=4;i++){
   const time=start+i*5*E.HOUR;
   state=E.tick(state,time);
   if(state.sleeping)state=E.act(state,'sleep',time).state;
   for(const a of ['feed','drink','pet','play'])state=E.act(state,a,time,()=>0).state;
   state=E.act(state,'sleep',time+60000).state;
 }
 offset+=E.DAY;state=E.tick(state,now());
 const grew=state.stage!==before,msg=grew?'Cresci! Agora sou '+E.stageFor(state,now()).label.toLowerCase()+'!':'Mais um dia de carinho e novas memórias.';
 say(msg,grew?'play':'pet');publish();view.notify({state,message:msg,effect:grew?'play':'pet'});
});
document.querySelector('#reset').addEventListener('click',()=>{if(!confirm('Reiniciar apenas a demonstração?'))return;offset=0;state=E.initial(now(),'affectionate');publish();say('Olá, humano!','pet');view.notify({state,message:'Uma nova amizade começou.',effect:'pet'});});
function frame(t){
 const active=state.settings.walk&&!state.sleeping&&!drag&&t>effectUntil;
 if(!active){target=null;walking=false;nextWalk=t+2500;}
 if(active&&target===null&&t>nextWalk){target=Math.max(0,Math.min(scene.clientWidth-pet.offsetWidth,x+(Math.random()<.5?-1:1)*(65+Math.random()*100)));}
 if(target!==null&&active){const dx=target-x;direction=dx>0?1:-1;walking=Math.abs(dx)>1.2;if(walking)setPosition(x+Math.sign(dx)*1.15,parseFloat(pet.style.bottom)||39);else{target=null;nextWalk=t+3500+Math.random()*3500;}}
 NinhoSprite.draw(canvas,{stage:state.stage,pose:state.sleeping?'sleep':t<effectUntil?effect:walking?'walk':'idle',direction,time:t});
 requestAnimationFrame(frame);
}
setInterval(()=>{state=E.tick(state,now());publish();},1000);publish();requestAnimationFrame(frame);if(state.settings.greet)setTimeout(()=>say('Oi! Que bom ver você.'),700);
})();
