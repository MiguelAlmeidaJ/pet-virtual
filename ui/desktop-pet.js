(function(){
 const host=window.ninho, canvas=document.querySelector('#desktop-canvas'), bubble=document.querySelector('#bubble');
 let pet={stage:'baby',sleeping:false,settings:{sounds:true}},motion={walking:false,direction:1,pose:'idle',wall:null},effect='idle',effectEnd=0, hideTimer, pointer;
 function say(text){if(!text)return;bubble.textContent=text;bubble.classList.add('visible');clearTimeout(hideTimer);hideTimer=setTimeout(()=>bubble.classList.remove('visible'),2700);}
 const audio=new Audio('../assets/meow.wav');audio.volume=.38;audio.preload='auto';
 function frame(t){
  const physical=['jump','fall','climb','wall-hang','wall-slide','held','chase','zoom','wall-approach','seek'].includes(motion.pose);
  const pose=physical?motion.pose:pet.sleeping?'sleep':t<effectEnd?effect:motion.pose||(motion.walking?'walk':'idle');
  NinhoSprite.draw(canvas,{stage:pet.stage,pose,wall:motion.wall,direction:motion.direction,time:t,groundAligned:true});
  requestAnimationFrame(frame);
 }
 function playMeow(){if(pet.settings?.sounds===false)return;try{audio.currentTime=0;audio.play().catch(error=>console.warn('Ninho Pet: áudio indisponível',error.message));}catch(error){console.warn('Ninho Pet: falha no áudio',error.message);}}
 // Paint synchronously before attaching IPC. Even if the bridge fails, the
 // original character stays visible and the renderer reports the problem.
 frame(performance.now());
 if(!host){console.error('Ninho Pet: ponte IPC não disponível.');say('Não foi possível conectar ao aplicativo.');return;}
 host.getState().then(s=>{if(s)pet=s;}).catch(error=>console.error('Ninho Pet: estado indisponível',error));
 try{host.onState(s=>{if(s)pet=s;});host.onMotion(m=>{if(m){motion=m;document.querySelector('#pet-surface').dataset.wall=m.wall||'';}});host.onEffect(result=>{if(result.effect){effect=result.effect;effectEnd=performance.now()+1800;}say(result.message);if(result.sound==='meow')playMeow();});}
 catch(error){console.error('Ninho Pet: erro ao registrar eventos',error);say('Não foi possível conectar ao aplicativo.');}
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();pointer={id:e.pointerId,x:e.screenX,y:e.screenY,drag:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;const dx=e.screenX-pointer.x,dy=e.screenY-pointer.y;if(!pointer.drag&&Math.hypot(dx,dy)>5){pointer.drag=true;document.body.classList.add('dragging');host.beginDrag();}if(pointer.drag){host.moveBy(dx,dy);pointer.x=e.screenX;pointer.y=e.screenY;}});
 function end(e,cancel){if(!pointer||pointer.id!==e.pointerId)return;if(pointer.drag){host.endDrag();document.body.classList.remove('dragging');}else if(!cancel){host.action('pet');}pointer=null;}
 canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();host.openMenu();});
 canvas.addEventListener('dblclick',()=>host.openPanel());
})();
