const {app,BrowserWindow,ipcMain,Menu,Tray,screen,powerMonitor,nativeImage}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const E=require('../core/engine.js'),P=require('../core/physics.js');
const {startWindowReader}=require('./window-reader.cjs');
const PET_SIZE={width:190,height:170};
const random=(a,b)=>a+Math.random()*(b-a);
const safe=w=>w&&!w.isDestroyed();
const filename=name=>path.join(__dirname,'..','ui',name);
let petWindow,panelWindow,tray,state,savePath,restorePos,quitting=false,diagnostic=false,petLoaded=false;
let displayId=null,world=null,windows=[],stopReader=()=>{},drag=null,ignore=null,lastFrame=0;
let currentMotion={walking:false,direction:1,pose:'idle'},effectUntil=0;
let lastSave=0,lastGreet=0,lastCare=0,lastCue=0,wasIdle=false,nextRest=0,restUntil=0,restNap=false;
function send(w,event,data){if(safe(w))w.webContents.send('ninho:'+event,data);}
function broadcast(){send(petWindow,'state',state);send(panelWindow,'state',state);}
function bubble(message,effect,sound){
 send(petWindow,'effect',{message,effect,sound:state.settings.sounds?sound:undefined});
 if(effect)effectUntil=Date.now()+1800;
}
function motion(pose='idle',dir=currentMotion.direction){
 const update={walking:pose==='walk',direction:dir,pose};
 if(update.pose===currentMotion.pose&&update.direction===currentMotion.direction)return;
 currentMotion=update;send(petWindow,'motion',currentMotion);
}
function currentDisplay(b){
 const list=screen.getAllDisplays();
 return list.find(d=>d.id===displayId)||screen.getDisplayNearestPoint({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)});
}
function sizeOf(b){return {width:b.width,height:b.height};}
function chooseDisplay(d){displayId=d.id;return d.workArea;}
function actualWorld(w,forceFloor=false,display=null){
 const b=w.getBounds(),d=display||currentDisplay(b),area=chooseDisplay(d);
 const size=sizeOf(b);
 let pos={x:b.x,y:b.y+b.height};
 if(forceFloor)pos.y=P.limits(area,size).floor;
 world=P.create(area,size,pos,Date.now()); drag=null;lastFrame=0;ignore=null;
}
function visiblePosition(display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()),size=PET_SIZE){
 const area=display.workArea,p=P.displayPosition(area,size);return {x:Math.round(p.x),y:Math.round(p.y-size.height)};
}
function initialPosition(){
 if(restorePos&&Number.isFinite(restorePos.x)&&Number.isFinite(restorePos.y)){
   const d=screen.getDisplayNearestPoint({x:Math.round(restorePos.x+PET_SIZE.width/2),y:Math.round(restorePos.y+PET_SIZE.height/2)});
   const area=chooseDisplay(d),p=P.confine({x:restorePos.x,y:P.limits(area,PET_SIZE).floor},area,PET_SIZE);
   return {x:Math.round(p.x),y:Math.round(p.y-PET_SIZE.height)};
 }
 const d=screen.getPrimaryDisplay();chooseDisplay(d);return visiblePosition(d);
}
function readState(){
 savePath=path.join(app.getPath('userData'),'pet.json');
 try{const raw=JSON.parse(fs.readFileSync(savePath,'utf8'));restorePos=raw.position;return E.tick(raw.pet||raw);}
 catch(e){if(e.code!=='ENOENT'){console.error('Falha ao ler progresso:',e.message);try{fs.copyFileSync(savePath,savePath+'.corrupt-'+Date.now());}catch{}}return E.initial(Date.now(),['curious','calm','affectionate'][Math.floor(Math.random()*3)]);}
}
function save(){
 if(!savePath||!state)return;
 try{
   fs.mkdirSync(path.dirname(savePath),{recursive:true});const b=safe(petWindow)?petWindow.getBounds():restorePos;
   const position=b?{x:b.x,y:b.y}:undefined;
   const temp=savePath+'.tmp';fs.writeFileSync(temp,JSON.stringify({pet:state,position},null,2),'utf8');fs.renameSync(temp,savePath);lastSave=Date.now();
 }catch(e){console.error('Falha ao salvar progresso:',e.message);}
}
const common={webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false}};
function secure(w){w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());}
function setWorldPosition(w,area,position){
 if(!safe(w))return;
 const b=w.getBounds(),size=sizeOf(b),p=P.confine(position,area,size);
 const x=Math.round(p.x),y=Math.round(p.y-size.height);
 // Keep a floating physics position independent of the rounded OS coordinates.
 // Only send an OS move when the intended position has changed by a useful amount.
 if(Math.abs(b.x-x)>1||Math.abs(b.y-y)>1)w.setPosition(x,y);
 const after=w.getBounds();
 // Windows DPI rounding and monitor changes can slightly alter actual bounds.
 // Check the *measured* rectangle after every move; re-confine if it escapes.
 if(after.x<area.x||after.y<area.y||after.x+after.width>area.x+area.width||after.y+after.height>area.y+area.height){
   const fixed=P.confine({x:after.x,y:after.y+after.height},area,sizeOf(after));
   w.setPosition(Math.round(fixed.x),Math.round(fixed.y-after.height));
 }
}
function revealPet(w,reposition=false){
 if(!safe(w)||w!==petWindow)return;
 const b=w.getBounds(),d=reposition?screen.getDisplayNearestPoint(screen.getCursorScreenPoint()):currentDisplay(b),area=chooseDisplay(d);
 if(reposition){const p=P.displayPosition(area,sizeOf(b));setWorldPosition(w,area,p);}
 actualWorld(w,true,d);setWorldPosition(w,area,world);motion('idle');restUntil=0;
 w.setOpacity(1);w.setAlwaysOnTop(diagnostic||state.settings.alwaysOnTop);
 if(w.isMinimized())w.restore();
 if(diagnostic){w.show();w.focus();}
 else{w.showInactive();if(!w.isVisible())w.show();if(reposition)w.moveTop();}
 ignore=null;
 console.log('[Ninho Pet] janela:',JSON.stringify({visible:w.isVisible(),bounds:w.getBounds(),display:displayId,diagnostic}));
}
function createPet(reposition=false){
 const pos=reposition?visiblePosition():initialPosition();
 if(reposition)chooseDisplay(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()));
 ignore=null;drag=null;world=null;petLoaded=false;currentMotion={walking:false,direction:1,pose:'idle'};
 const w=new BrowserWindow({...common,webPreferences:{...common.webPreferences,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'},
   ...PET_SIZE,...pos,transparent:!diagnostic,frame:diagnostic,resizable:false,movable:true,
   alwaysOnTop:diagnostic||state.settings.alwaysOnTop,skipTaskbar:!diagnostic,hasShadow:diagnostic,
   focusable:true,show:false,backgroundColor:diagnostic?'#f9e6da':'#00000000',title:diagnostic?'Ninho Pet · Diagnóstico':'Ninho Pet'});
 petWindow=w;secure(w);let revealed=false;
 function ready(){
   if(!safe(w)||w!==petWindow||revealed)return;revealed=true;
   revealPet(w,reposition);broadcast();send(w,'motion',currentMotion);
   if(state.settings.greet&&!diagnostic)setTimeout(()=>{if(w===petWindow)bubble('Oi! Que bom ver você.');},800);
 }
 w.once('ready-to-show',ready);
 w.webContents.once('did-finish-load',()=>{if(w!==petWindow)return;petLoaded=true;ready();broadcast();});
 w.webContents.on('did-fail-load',(_e,code,description,_url,isMainFrame)=>{if(isMainFrame)console.error('[Ninho Pet] falha no renderer:',code,description);});
 w.webContents.on('preload-error',(_e,_preload,error)=>console.error('[Ninho Pet] preload:',error.message));
 w.webContents.on('render-process-gone',(_e,details)=>console.error('[Ninho Pet] renderer encerrado:',details.reason));
 w.webContents.on('console-message',(event)=>{if(event&&['warning','error'].includes(event.level))console.error('[Ninho Pet] renderer:',event.message);});
 w.on('closed',()=>{if(petWindow===w){petWindow=null;petLoaded=false;ignore=null;world=null;}});
 w.loadFile(filename('pet.html')).then(()=>{if(w===petWindow){petLoaded=true;ready();}}).catch(error=>console.error('[Ninho Pet] não foi possível carregar pet.html:',error.message));
}
function showPet(){
 if(!safe(petWindow)||petWindow.webContents.isCrashed()){if(safe(petWindow))petWindow.destroy();createPet(true);return;}
 revealPet(petWindow,true);broadcast();send(petWindow,'motion',currentMotion);
}
function toggleDiagnostic(){
 diagnostic=!diagnostic;if(safe(petWindow))petWindow.destroy();createPet(true);refreshTray();
}
function openPanel(){
 if(safe(panelWindow)){panelWindow.show();panelWindow.focus();return;}
 panelWindow=new BrowserWindow({...common,width:398,height:760,minWidth:350,minHeight:500,useContentSize:true,title:'Ninho Pet · Cuidados',backgroundColor:'#fcf8f2',show:false,autoHideMenuBar:true,icon:path.join(__dirname,'..','assets','icon.png')});
 secure(panelWindow);panelWindow.setMenuBarVisibility(false);panelWindow.loadFile(filename('panel.html'));
 panelWindow.once('ready-to-show',()=>panelWindow.show());panelWindow.on('closed',()=>{panelWindow=null;});
}
function menu(){
 return Menu.buildFromTemplate([
 {label:state.name+' · '+E.stageFor(state).label,enabled:false},{type:'separator'},
 {label:'Cuidados e evolução',click:openPanel},{label:'Fazer carinho',click:()=>action('pet')},{label:'Alimentar',click:()=>action('feed')},{label:'Brincar',click:()=>action('play')},{label:state.sleeping?'Acordar':'Descansar',click:()=>action('sleep')},
 {type:'separator'},{label:state.settings.walk?'Pausar caminhadas':'Ativar caminhadas',click:()=>setting('walk',!state.settings.walk)},
 {label:state.settings.sounds?'Silenciar miados':'Ativar miados',click:()=>setting('sounds',!state.settings.sounds)},
 {label:'Ouvir miado',enabled:state.settings.sounds,click:()=>bubble('Miau!','meow','meow')},
 {label:'Explorar uma janela',click:exploreWindow},
 {label:'Mostrar pet na barra de tarefas',click:showPet},{label:diagnostic?'Voltar ao fundo transparente':'Diagnóstico: mostrar fundo visível',click:toggleDiagnostic},
 {label:'Sair',click:()=>app.quit()}
 ]);
}
function refreshTray(){if(tray){tray.setToolTip('Ninho Pet · '+state.name);tray.setContextMenu(menu());}}
function authorized(event,onlyPet=false){return (safe(petWindow)&&event.sender===petWindow.webContents)||(!onlyPet&&safe(panelWindow)&&event.sender===panelWindow.webContents);}
function handle(name,fn){ipcMain.handle('ninho:'+name,(event,...args)=>{if(!authorized(event))throw Error('Origem inválida');return fn(...args);});}
function onPet(name,fn){ipcMain.on('ninho:'+name,(event,...args)=>{if(authorized(event,true))fn(...args);});}
function stageChanged(previous){if(state.stage!==previous){bubble('Eu cresci! Agora sou '+E.stageFor(state).label.toLowerCase()+'!','play');return true;}return false;}
function cancelRest(now=Date.now()){restUntil=0;restNap=false;nextRest=now+random(35000,90000);}
function action(a){
 const old=state.stage,result=E.act(state,a);state=result.state;
 if(result.ok){
   lastCare=Date.now();cancelRest();save();
   if(a==='play'&&safe(petWindow)&&world&&!diagnostic&&!drag){
     const b=petWindow.getBounds(),area=currentDisplay(b).workArea;
     const hop=P.hop(world,{area,size:sizeOf(b),windows:state.settings.platforms?windows:[],now:Date.now()});
     if(hop)world=hop;
   }
 }
 if(!stageChanged(old))bubble(result.message,result.effect);
 broadcast();refreshTray();return result;
}
function setting(k,v){
 state=E.setSetting(state,k,v);
 if(safe(petWindow))petWindow.setAlwaysOnTop(diagnostic||state.settings.alwaysOnTop);
 if(!state.settings.spontaneousRest){restUntil=0;restNap=false;}
 save();broadcast();refreshTray();return state;
}
function beginDrag(){
 if(!safe(petWindow))return;
 const b=petWindow.getBounds(),m=screen.getCursorScreenPoint();drag={dx:m.x-b.x,dy:m.y-b.y};
 restUntil=0;restNap=false;motion('idle');
}
function moveDrag(){
 if(!drag||!safe(petWindow))return;
 const m=screen.getCursorScreenPoint(),d=screen.getDisplayNearestPoint(m),area=chooseDisplay(d),b=petWindow.getBounds();
 const p={x:m.x-drag.dx,y:m.y-drag.dy+b.height};
 setWorldPosition(petWindow,area,p);
}
function endDrag(){
 if(!safe(petWindow))return;
 drag=null;actualWorld(petWindow,false);cancelRest();lastCare=Date.now();save();
}
function exploreWindow(){
 if(!safe(petWindow)||!world||diagnostic||drag)return;
 if(state.sleeping){bubble('Estou cochilando…');return;}
 if(!state.settings.platforms){bubble('Ative os saltos nas janelas nas preferências.');return;}
 const b=petWindow.getBounds(),area=currentDisplay(b).workArea;
 const next=P.explore(world,{area,size:sizeOf(b),windows,now:Date.now()});
 if(next){cancelRest();world=next;motion('jump',world.dir);}
 else{bubble('Não encontrei uma janela próxima para subir.');console.log('[Ninho Pet] plataformas acessíveis: ',P.platforms(area,sizeOf(b),windows).length-1,'janelas detectadas:',windows.length);}
}
function register(){
 handle('get',()=>state);handle('act',action);
 handle('rename',name=>{state=E.rename(state,name);save();broadcast();refreshTray();return state;});
 handle('setting',setting);
 onPet('panel',openPanel);onPet('menu',()=>menu().popup());onPet('drag-start',beginDrag);
 onPet('drag-move',moveDrag);onPet('drag-end',endDrag);
}
function movement(){
 if(!safe(petWindow)||!petLoaded||!petWindow.isVisible())return;
 if(diagnostic){if(ignore!==false){petWindow.setIgnoreMouseEvents(false);ignore=false;}return;}
 const b=petWindow.getBounds(),d=currentDisplay(b),area=chooseDisplay(d),size=sizeOf(b),mouse=screen.getCursorScreenPoint(),now=Date.now();
 const dt=lastFrame?Math.min(.1,Math.max(0,(now-lastFrame)/1000)):.042;lastFrame=now;
 const stage=E.stageFor(state).id,half=stage==='baby'?55:stage==='young'?62:70,head=stage==='baby'?80:stage==='young'?98:115;
 const hit=mouse.x>=b.x+b.width/2-half&&mouse.x<=b.x+b.width/2+half&&mouse.y>=b.y+b.height-head&&mouse.y<=b.y+b.height;
 const shouldIgnore=!drag&&!hit;
 if(ignore!==shouldIgnore){petWindow.setIgnoreMouseEvents(shouldIgnore,{forward:true});ignore=shouldIgnore;}
 if(drag)return;
 if(!world)actualWorld(petWindow,true,d);
 const idle=powerMonitor.getSystemIdleTime()>300,rest=restUntil>now;
 const canWalk=state.settings.walk&&!state.sleeping&&!rest&&!idle&&!hit&&now>=effectUntil;
 world=P.step(world,{area,size,windows:state.settings.platforms?windows:[],dt,now,canWalk});
 setWorldPosition(petWindow,area,world);
 const nearCursor=Math.abs(mouse.x-(world.x+size.width/2))<130&&Math.abs(mouse.y-world.y)<130;
 const dir=world.mode==='idle'&&nearCursor?(mouse.x>=world.x+size.width/2?1:-1):world.dir;
 motion(world.mode==='jump'||world.mode==='fall'?world.mode:state.sleeping?'sleep':rest?'lie':world.mode==='walk'?'walk':'idle',dir);
}
function clock(){
 const now=Date.now(),previous=state.stage,oldSleeping=state.sleeping;state=E.tick(state,now);
 if(stageChanged(previous))save();
 if(oldSleeping&&!state.sleeping){cancelRest(now);bubble('Que soneca gostosa!','wake');refreshTray();}
 const idle=powerMonitor.getSystemIdleTime()>300;
 if(wasIdle&&!idle&&state.settings.greet&&now-lastGreet>120000){bubble('Você voltou!');lastGreet=now;}
 wasIdle=idle;
 const grounded=world&&world.mode!=='jump'&&world.mode!=='fall';
 if(state.settings.spontaneousRest&&!state.sleeping&&!drag&&grounded&&!diagnostic&&now>effectUntil){
   if(restUntil&&now>=restUntil){
     restUntil=0;
     if(restNap){state=E.nap(state,now,state.energy<40?8:random(2,5));bubble('Zzz…','sleep');save();refreshTray();}
     restNap=false;nextRest=now+random(65000,150000);
   }else if(!restUntil&&(now>=nextRest||state.energy<35)){
     restUntil=now+random(9000,18000);restNap=state.energy<65||idle||Math.random()<.55;
   }
 }
 const cue=E.needCue(state,now,lastCare,lastCue,idle||!!drag||diagnostic||!grounded);
 if(cue&&now>effectUntil){
   lastCue=now;restUntil=0;restNap=false;nextRest=Math.max(nextRest,now+30000);
   bubble(cue.message,'meow','meow');
 }
 if(state.settings.greet&&!state.sleeping&&!idle&&!drag&&!diagnostic&&now-lastGreet>180000&&now>effectUntil&&Math.random()<.012){
   bubble(state.trait==='curious'?'O que estamos fazendo hoje?':'Que bom ter você por perto.');lastGreet=now;
 }
 if(now-lastSave>15000)save();broadcast();
}
function rehome(){
 if(!safe(petWindow))return;
 const b=petWindow.getBounds(),d=currentDisplay(b);chooseDisplay(d);actualWorld(petWindow,true,d);setWorldPosition(petWindow,d.workArea,world);ignore=null;
}
if(!app.requestSingleInstanceLock()){app.quit();}else{
 app.on('second-instance',()=>{if(state){showPet();openPanel();}});
 app.whenReady().then(()=>{
   state=readState();register();createPet();
   const icon=nativeImage.createFromPath(path.join(__dirname,'..','assets','icon.png'));tray=new Tray(icon.resize({width:24,height:24}));refreshTray();tray.on('click',openPanel);
   lastCare=Date.now();lastCue=Date.now()-150000;lastGreet=Date.now();nextRest=Date.now()+random(35000,65000);
   stopReader=startWindowReader({screen,onWindows:list=>{windows=list;}});
   save();openPanel();
   const movementTimer=setInterval(movement,42),clockTimer=setInterval(clock,1000);
   screen.on('display-metrics-changed',rehome);screen.on('display-removed',rehome);
   app.on('before-quit',()=>{quitting=true;clearInterval(movementTimer);clearInterval(clockTimer);stopReader();save();});
   powerMonitor.on('suspend',save);powerMonitor.on('resume',()=>{rehome();clock();});
 });
 app.on('window-all-closed',()=>{if(quitting)app.quit();});
}
