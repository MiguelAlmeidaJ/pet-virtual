'use strict';
const path=require('node:path');
const E=require('../core/engine.js');
const FRACTIONS={food:.19,water:.34,bed:.57,ball:.81};
function clamp(n,a,b){return Math.min(Math.max(n,a),Math.max(a,b));}
function floorPosition(area,size,x){
 return {x:Math.round(clamp(x,area.x+3,area.x+area.width-size.width-3)),y:Math.round(Math.max(area.y,area.y+area.height-size.height-3))};
}
function defaultPosition(id,area,size){return floorPosition(area,size,area.x+area.width*FRACTIONS[id]-size.width/2);}
function createHabitat({BrowserWindow,screen,ipcMain,Menu,getState,getDisplay,onMove,onCommand}){
 const entries=new Map();
 const safe=w=>w&&!w.isDestroyed();
 const find=event=>[...entries.values()].find(e=>safe(e.win)&&event.sender===e.win.webContents);
 const byId=id=>entries.get(id);
 const displayOf=b=>screen.getDisplayNearestPoint({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)});
 const getSize=b=>({width:b.width,height:b.height});
 function placement(id,area,size,position=null){return position?floorPosition(area,size,position.x):defaultPosition(id,area,size);}
 function payload(e){
   const state=getState(),def=E.ITEMS[e.id],item=state.habitat[e.id];
   return {id:e.id,label:def.label,stock:item.stock,capacity:def.capacity,rolling:!!e.roll,active:e.active||false};
 }
 function notify(e,force=false){
   if(!safe(e.win))return;const data=payload(e),key=JSON.stringify(data);
   if(force||e.last!==key){e.last=key;e.win.webContents.send('ninho-object:update',data);}
 }
 function align(e,position=null,display=null){
   const w=e.win;if(!safe(w))return;
   const b=w.getBounds(),size=getSize(b),d=display||(position?screen.getDisplayNearestPoint({x:Math.round(position.x+b.width/2),y:Math.round(position.y+b.height/2)}):displayOf(b));
   const p=placement(e.id,d.workArea,size,position||{x:b.x,y:b.y});w.setPosition(p.x,p.y);e.displayId=d.id;
 }
 function create(id){
   const state=getState(),def=E.ITEMS[id],item=state.habitat[id];
   const size={width:def.width,height:def.height};
   const d=item.position?screen.getDisplayNearestPoint({x:Math.round(item.position.x+size.width/2),y:Math.round(item.position.y+size.height/2)}):getDisplay();
   const pos=placement(id,d.workArea,size,item.position);
   const w=new BrowserWindow({...size,...pos,title:'Ninho Pet · '+def.label,transparent:true,frame:false,resizable:false,movable:true,alwaysOnTop:state.settings.alwaysOnTop,skipTaskbar:true,focusable:true,hasShadow:false,show:false,backgroundColor:'#00000000',
       webPreferences:{preload:path.join(__dirname,'habitat-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false,backgroundThrottling:false}});
   const e={id,win:w,displayId:d.id,drag:null,roll:null,ignore:null,active:false,last:null,ready:false};entries.set(id,e);
   w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',ev=>ev.preventDefault());
   let shown=false;
   function ready(){
     if(shown||!safe(w)||entries.get(id)!==e)return;
     shown=true;e.ready=true;
     align(e,item.position||pos,d);w.setAlwaysOnTop(getState().settings.alwaysOnTop);w.showInactive();if(!w.isVisible())w.show();notify(e,true);
   }
   w.once('ready-to-show',ready);w.webContents.once('did-finish-load',ready);
   w.on('closed',()=>{if(entries.get(id)===e)entries.delete(id);});
   w.loadFile(path.join(__dirname,'..','ui','object.html')).then(ready).catch(error=>console.warn('[Ninho Pet] objeto indisponível:',id,error.message));
   return e;
 }
 function remove(id){
   const e=byId(id);if(!e)return;
   // Retain a moved item's most recent safe position when it is hidden.
   entries.delete(id);
   if(e.roll&&safe(e.win)){const b=e.win.getBounds();onMove(id,{x:b.x,y:b.y});}if(safe(e.win))e.win.destroy();
 }
 function sync(){
   const state=getState();if(!state)return;
   for(const id of Object.keys(E.ITEMS)){
     const wanted=state.settings.habitat&&state.habitat[id].enabled;
     const e=byId(id);
     if(!wanted){if(e)remove(id);continue;}
     if(!e||!safe(e.win)){create(id);continue;}
     const top=state.settings.alwaysOnTop;
     if(e.top!==top){e.win.setAlwaysOnTop(top);e.top=top;}
     if(e.ready)notify(e);
   }
 }
 function getVisible(displayId=null){
   return [...entries.values()].flatMap(e=>{
     if(!e.ready||e.drag||!safe(e.win)||!e.win.isVisible())return [];
     const b=e.win.getBounds(),d=displayOf(b);
     if(displayId!==null&&d.id!==displayId)return [];
     return [{id:e.id,rect:b,rolling:!!e.roll,displayId:d.id}];
   });
 }
 function setActive(id){
   for(const e of entries.values()){const value=e.id===id;if(e.active!==value){e.active=value;notify(e);}}
 }
 function reset(display=getDisplay()){
   for(const e of entries.values()){
     if(!safe(e.win))continue;
     const b=e.win.getBounds(),p=defaultPosition(e.id,display.workArea,getSize(b));
     e.roll=null;e.drag=null;e.ignore=null;align(e,p,display);onMove(e.id,p);notify(e,true);
   }
 }
 function rehome(){
   for(const e of entries.values()){
     if(!safe(e.win))continue;const b=e.win.getBounds();e.roll=null;e.drag=null;e.ignore=null;
     align(e,{x:b.x,y:b.y});const newB=e.win.getBounds();onMove(e.id,{x:newB.x,y:newB.y});notify(e,true);
   }
 }
 function startRoll(id,dir=1,now=Date.now()){
   const e=byId(id);if(!e||!safe(e.win)||!e.ready||e.drag||e.id!=='ball')return false;
   const b=e.win.getBounds(),d=displayOf(b),size=getSize(b);
   let target=floorPosition(d.workArea,size,b.x+(dir<0?-1:1)*115);
   if(Math.abs(target.x-b.x)<35)target=floorPosition(d.workArea,size,b.x+(dir<0?1:-1)*95);
   if(Math.abs(target.x-b.x)<10)return false;
   e.roll={from:b.x,to:target.x,y:target.y,at:now,displayId:d.id};notify(e,true);return true;
 }
 function tick(now=Date.now()){
   const mouse=screen.getCursorScreenPoint();
   for(const e of entries.values()){
     if(!e.ready||!safe(e.win)||!e.win.isVisible())continue;
     let b=e.win.getBounds();
     if(e.roll){
       const r=e.roll,t=clamp((now-r.at)/680,0,1),ease=1-(1-t)*(1-t);
       const d=screen.getAllDisplays().find(d=>d.id===r.displayId)||displayOf(b);
       const p=floorPosition(d.workArea,getSize(b),r.from+(r.to-r.from)*ease);e.win.setPosition(p.x,p.y);
       if(t>=1){e.roll=null;onMove(e.id,p);notify(e,true);}b=e.win.getBounds();
     }
     const inset=e.id==='ball'?13:7;
     const hit=mouse.x>=b.x+inset&&mouse.x<=b.x+b.width-inset&&mouse.y>=b.y+b.height-56&&mouse.y<=b.y+b.height;
     const ignore=!e.drag&&(!hit||!!e.roll);
     if(e.ignore!==ignore){e.win.setIgnoreMouseEvents(ignore,{forward:true});e.ignore=ignore;}
   }
 }
 ipcMain.handle('ninho-object:get',event=>{const e=find(event);if(!e)throw Error('Origem inválida');return payload(e);});
 ipcMain.on('ninho-object:drag-start',event=>{
   const e=find(event);if(!e)return;const b=e.win.getBounds(),p=screen.getCursorScreenPoint();
   e.roll=null;e.drag={dx:p.x-b.x};e.ignore=null;notify(e,true);
 });
 ipcMain.on('ninho-object:drag-move',event=>{
   const e=find(event);if(!e||!e.drag)return;const p=screen.getCursorScreenPoint(),d=screen.getDisplayNearestPoint(p),b=e.win.getBounds();align(e,{x:p.x-e.drag.dx,y:b.y},d);
 });
 ipcMain.on('ninho-object:drag-end',event=>{
   const e=find(event);if(!e||!e.drag)return;e.drag=null;const b=e.win.getBounds();onMove(e.id,{x:b.x,y:b.y});e.ignore=null;
 });
 ipcMain.on('ninho-object:click',event=>{
   const e=find(event);if(!e||e.drag||e.roll)return;const s=getState(),item=s.habitat[e.id],def=E.ITEMS[e.id];
   onCommand(def.capacity!==null&&item.stock<def.capacity?'refill':'use',e.id);
 });
 ipcMain.on('ninho-object:menu',event=>{
   const e=find(event);if(!e)return;const def=E.ITEMS[e.id];
   const options=[{label:def.label,enabled:false},{label:'Chamar o pet',click:()=>onCommand('use',e.id)}];
   if(def.capacity!==null)options.push({label:'Reabastecer',click:()=>onCommand('refill',e.id)});
   options.push({label:'Ocultar objeto',click:()=>onCommand('toggle',e.id)});
   Menu.buildFromTemplate(options).popup();
 });
 function destroy(){for(const id of [...entries.keys()])remove(id);}
 return {sync,tick,getVisible,setActive,reset,rehome,startRoll,destroy};
}
module.exports={createHabitat,floorPosition,defaultPosition};
