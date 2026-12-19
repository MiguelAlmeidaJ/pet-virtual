(function(){
 const host=window.ninhoObject,canvas=document.querySelector('#prop');
 let item={id:'food',stock:4,label:'Pote de comida'},pointer=null;
 function render(data){if(!data)return;item=data;canvas.setAttribute('aria-label',item.label);canvas.title=item.label+(item.capacity!==null&&item.capacity!==undefined?' · '+item.stock+'/'+item.capacity:'')+' — clique ou arraste';
   const dims=item.id==='bed'?[158,72]:item.id==='ball'?[72,68]:[104,68];if(canvas.width!==dims[0]||canvas.height!==dims[1]){canvas.width=dims[0];canvas.height=dims[1];}}
 function frame(t){NinhoProps.draw(canvas,item.id,{...item,time:t});requestAnimationFrame(frame);}requestAnimationFrame(frame);
 if(!host)return;host.get().then(render).catch(()=>{});host.onUpdate(render);
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();pointer={id:e.pointerId,x:e.screenX,y:e.screenY,drag:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;if(!pointer.drag&&Math.hypot(e.screenX-pointer.x,e.screenY-pointer.y)>5){pointer.drag=true;document.body.classList.add('dragging');host.startDrag();}if(pointer.drag)host.moveDrag();});
 function end(e,cancel){if(!pointer||pointer.id!==e.pointerId)return;if(pointer.drag){host.endDrag();document.body.classList.remove('dragging');}else if(!cancel)host.click();pointer=null;}
 canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
 canvas.addEventListener('contextmenu',e=>{e.preventDefault();host.menu();});
})();
