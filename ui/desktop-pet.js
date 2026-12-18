(function(){
 const host=window.ninho, canvas=document.querySelector('#desktop-canvas'), bubble=document.querySelector('#bubble');
 let pet={stage:'baby',sleeping:false},motion={walking:false,direction:1},effect='idle',effectEnd=0, hideTimer, pointer;
 function say(text){if(!text)return;bubble.textContent=text;bubble.classList.add('visible');clearTimeout(hideTimer);hideTimer=setTimeout(()=>bubble.classList.remove('visible'),2700);}
 function frame(t){NinhoSprite.draw(canvas,{stage:pet.stage,pose:pet.sleeping?'sleep':t<effectEnd?effect:motion.walking?'walk':'idle',direction:motion.direction,time:t});requestAnimationFrame(frame);}
 // Paint synchronously before attaching IPC. Even if the bridge fails, the
 // original character stays visible and the renderer reports the problem.
 frame(performance.now());
 if(!host){console.error('Ninho Pet: ponte IPC não disponível.');say('Não foi possível conectar ao aplicativo.');return;}
 host.getState().then(s=>{if(s)pet=s;}).catch(error=>console.error('Ninho Pet: estado indisponível',error));
 try{host.onState(s=>{if(s)pet=s;});host.onMotion(m=>{if(m)motion=m;});host.onEffect(result=>{if(result.effect){effect=result.effect;effectEnd=performance.now()+1800;}say(result.message);});}
 catch(error){console.error('Ninho Pet: erro ao registrar eventos',error);say('Não foi possível conectar ao aplicativo.');}
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();pointer={id:e.pointerId,x:e.screenX,y:e.screenY,drag:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;const dx=e.screenX-pointer.x,dy=e.screenY-pointer.y;if(!pointer.drag&&Math.hypot(dx,dy)>5){pointer.drag=true;document.body.classList.add('dragging');host.beginDrag();}if(pointer.drag){host.moveBy(dx,dy);pointer.x=e.screenX;pointer.y=e.screenY;}});
 function end(e,cancel){if(!pointer||pointer.id!==e.pointerId)return;if(pointer.drag){host.endDrag();document.body.classList.remove('dragging');}else if(!cancel){host.action('pet');}pointer=null;}
 canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();host.openMenu();});
 canvas.addEventListener('dblclick',()=>host.openPanel());
})();
