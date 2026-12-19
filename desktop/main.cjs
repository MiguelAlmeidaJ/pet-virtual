const {app,BrowserWindow,ipcMain,Menu,Tray,screen,powerMonitor,nativeImage}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const E=require('../core/engine.js'),P=require('../core/physics.js'),A=require('../core/activities.js');
const {startWindowReader}=require('./window-reader.cjs');
const PET_SIZE={width:190,height:170};
const random=(a,b)=>a+Math.random()*(b-a);
const safe=w=>w&&!w.isDestroyed();
const filename=name=>path.join(__dirname,'..','ui',name);
let petWindow,panelWindow,tray,state,savePath,restorePos,quitting=false,diagnostic=false,petLoaded=false;
let displayId=null,world=null,windows=[],stopReader=()=>{},drag=null,ignore=null,lastFrame=0;
let currentMotion={walking:false,direction:1,pose:'idle',wall:null,label:A.LABELS.idle},effectUntil=0;
let activity=null,nextActivity=0,lastKind=null,cursorPlayUntil=0,lastCursor=null,fastCursorUntil=0,cursorSample=null;
let lastSave=0,lastGreet=0,lastCare=0,lastCue=0,wasIdle=false,nextRest=0,restUntil=0,restNap=false;
function send(w,event,data){if(safe(w))w.webContents.send('ninho:'+event,data);}
function broadcast(){send(petWindow,'state',state);send(panelWindow,'state',state);}
function bubble(message,effect,sound){
 send(petWindow,'effect',{message,effect,sound:state.settings.sounds?sound:undefined});
 if(effect)effectUntil=Date.now()+1800;
}
function motion(pose='idle',dir=currentMotion.direction,wall=null){
 const update={walking:pose==='walk'||pose==='zoom'||pose==='chase',direction:dir,pose,wall,label:A.LABELS[pose]||'Com você'};
 if(update.pose===currentMotion.pose&&update.direction===currentMotion.direction&&update.wall===currentMotion.wall)return;
 currentMotion=update;send(petWindow,'motion',currentMotion);send(panelWindow,'motion',currentMotion);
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
 world=P.create(area,size,pos,Date.now()); drag=null;lastFrame=0;ignore=null;lastCursor=null;activity=null;cursorPlayUntil=0;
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
 ignore=null;drag=null;world=null;petLoaded=false;currentMotion={walking:false,direction:1,pose:'idle',wall:null,label:A.LABELS.idle};
 const w=new BrowserWindow({...common,webPreferences:{...common.webPreferences,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'},
   ...PET_SIZE,...pos,transparent:!diagnostic,frame:diagnostic,resizable:false,movable:true,
   alwaysOnTop:diagnostic||state.settings.alwaysOnTop,skipTaskbar:!diagnostic,hasShadow:diagnostic,
   focusable:true,show:false,backgroundColor:diagnostic?'#f9e6da':'#00000000',title:diagnostic?'Ninho Pet · Diagnóstico':'Ninho Pet'});
 petWindow=w;secure(w);let revealed=false;
 function ready(){
   if(!safe(w)||w!==petWindow||revealed)return;revealed=true;
   revealPet(w,reposition);broadcast();send(w,'motion',currentMotion);
   if(state.settings.greet&&!state.settings.focusMode&&!diagnostic)setTimeout(()=>{if(w===petWindow)bubble('Oi! Que bom ver você.');},800);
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
 panelWindow.once('ready-to-show',()=>{if(safe(panelWindow)){panelWindow.show();send(panelWindow,'motion',currentMotion);}});panelWindow.on('closed',()=>{panelWindow=null;});
}
function menu(){
 return Menu.buildFromTemplate([
 {label:state.name+' · '+E.stageFor(state).label,enabled:false},{type:'separator'},
 {label:'Cuidados e evolução',click:openPanel},{label:'Fazer carinho',click:()=>action('pet')},{label:'Alimentar',click:()=>action('feed')},{label:'Brincar',click:()=>action('play')},{label:state.sleeping?'Acordar':'Descansar',click:()=>action('sleep')},
 {type:'separator'},{label:state.settings.walk?'Pausar caminhadas':'Ativar caminhadas',click:()=>setting('walk',!state.settings.walk)},
 {label:state.settings.sounds?'Silenciar miados':'Ativar miados',click:()=>setting('sounds',!state.settings.sounds)},
 {label:'Ouvir miado',enabled:state.settings.sounds,click:()=>bubble('Miau!','meow','meow')},
 {label:'Explorar uma janela',click:exploreWindow},
 {label:'Escalar o monitor',click:()=>command('climb')},
 {label:'Brincar com o cursor',click:()=>command('chase')},
 {label:'Fazer um truque',click:()=>command('trick')},
 {label:'Corrida de alegria',click:()=>command('zoom')},
 {label:state.settings.focusMode?'Desativar modo foco':'Ativar modo foco',click:()=>setting('focusMode',!state.settings.focusMode)},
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
function cancelActivity(now=Date.now()){activity=null;cursorPlayUntil=0;nextActivity=now+random(16000,35000);}
function remember(kind){state=E.recordActivity(state,kind);save();broadcast();}
function behaviorContext(){
 if(!safe(petWindow)||!world)return null;
 const b=petWindow.getBounds(),area=currentDisplay(b).workArea,size=sizeOf(b);
 const surfaces=state.settings.platforms?windows:[];
 return {area,size,windows:surfaces,now:Date.now(),cursor:cursorSample};
}
function startActivity(kind,manual=false){
 const ctx=behaviorContext();
 if(!ctx||diagnostic||drag||state.sleeping)return false;
 const now=ctx.now;
 if(!manual&&(!state.settings.activities||state.settings.focusMode))return false;
 if(P.SPECIAL_MODES.includes(kind)||kind==='climb'){
   if(state.settings.focusMode||!state.settings.walk)return false;
 }
 if(kind==='climb'){
   if(!state.settings.edgeClimb)return false;
   const next=P.startClimb(world,{...ctx,stage:E.stageFor(state).id});if(!next)return false;
   world=next;activity=null;
 }else if(kind==='chase'){
   if(!state.settings.cursorPlay)return false;
   const next=P.startChase(world,{...ctx,duration:random(4600,7800)});if(!next)return false;
   world=next;activity=null;cursorPlayUntil=0;remember('cursor');
 }else if(kind==='zoom'){
   const next=P.startZoom(world,ctx);if(!next)return false;
   world=next;activity=null;remember('zoom');
 }else if(Object.hasOwn(A.POSES,kind)){
   if(world.mode==='jump'||world.mode==='fall'||P.SPECIAL_MODES.includes(world.mode))return false;
   activity={kind,until:now+A.POSES[kind].duration};remember('trick');
 }else return false;
 restUntil=0;restNap=false;lastKind=kind;nextActivity=now+random(19000,42000);
 return true;
}
function command(kind){
 if(!['climb','chase','trick','zoom'].includes(kind))return {ok:false,state,message:'Brincadeira desconhecida.'};
 if(!safe(petWindow)||diagnostic)return {ok:false,state,message:'Mostre o pet no modo transparente primeiro.'};
 if(state.sleeping){bubble('Estou cochilando…');return {ok:false,state,message:'Acorde o pet primeiro.'};}
 if(kind!=='trick'&&(state.settings.focusMode||!state.settings.walk))return {ok:false,state,message:'Ative as caminhadas e desative o modo foco.'};
 if(kind==='chase'){
   if(!state.settings.cursorPlay)return {ok:false,state,message:'Ative a brincadeira com o cursor nas preferências.'};
   if(startActivity('chase',true))return {ok:true,state,message:'Vamos brincar!'};
   cursorPlayUntil=Date.now()+14000;restUntil=0;restNap=false;activity=null;bubble('Traga o cursor para perto de mim!');
   return {ok:true,state,message:'Aproxime o cursor devagar, ao lado do pet.'};
 }
 const selected=kind==='trick'?A.chooseTrick():kind;
 if(startActivity(selected,true))return {ok:true,state,message:kind==='climb'?'Vou escalar a borda do monitor!':kind==='zoom'?'Pegue-me se puder!':'Olha o que eu sei fazer!'};
 const message=kind==='climb'?'Deixe-me pousar no chão e tente novamente.':'Estou ocupado agora. Tente em instantes.';
 bubble(message);return {ok:false,state,message};
}
function action(a){
 const old=state.stage,result=E.act(state,a);state=result.state;
 if(result.ok){
   lastCare=Date.now();cancelRest();cancelActivity();save();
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
 if(state.settings.focusMode||!state.settings.activities)cancelActivity();
 save();broadcast();refreshTray();return state;
}
function beginDrag(){
 if(!safe(petWindow))return;
 const b=petWindow.getBounds(),m=screen.getCursorScreenPoint();drag={dx:m.x-b.x,dy:m.y-b.y};
 restUntil=0;restNap=false;cancelActivity();motion('held');
}
function moveDrag(){
 if(!drag||!safe(petWindow))return;
 const m=screen.getCursorScreenPoint(),d=screen.getDisplayNearestPoint(m),area=chooseDisplay(d),b=petWindow.getBounds();
 const p={x:m.x-drag.dx,y:m.y-drag.dy+b.height};
 setWorldPosition(petWindow,area,p);
}
function endDrag(){
 if(!safe(petWindow))return;
 drag=null;actualWorld(petWindow,false);cancelRest();cancelActivity();lastCare=Date.now();save();
}
function exploreWindow(){
 if(!safe(petWindow)||!world||diagnostic||drag)return;
 if(state.sleeping){bubble('Estou cochilando…');return;}
 if(!state.settings.platforms){bubble('Ative os saltos nas janelas nas preferências.');return;}
 const b=petWindow.getBounds(),area=currentDisplay(b).workArea;
 const next=P.explore(world,{area,size:sizeOf(b),windows,now:Date.now()});
 if(next){cancelRest();cancelActivity();world=next;motion('jump',world.dir);}
 else{bubble('Não encontrei uma janela próxima para subir.');console.log('[Ninho Pet] plataformas acessíveis: ',P.platforms(area,sizeOf(b),windows).length-1,'janelas detectadas:',windows.length);}
}
function register(){
 handle('get',()=>state);handle('act',action);
 handle('rename',name=>{state=E.rename(state,name);save();broadcast();refreshTray();return state;});
 handle('setting',setting);handle('command',command);
 onPet('panel',openPanel);onPet('menu',()=>menu().popup());onPet('drag-start',beginDrag);
 onPet('drag-move',moveDrag);onPet('drag-end',endDrag);
}
function movement(){
 if(!safe(petWindow)||!petLoaded||!petWindow.isVisible())return;
 if(diagnostic){if(ignore!==false){petWindow.setIgnoreMouseEvents(false);ignore=false;}return;}
 const b=petWindow.getBounds(),d=currentDisplay(b),area=chooseDisplay(d),size=sizeOf(b),mouse=screen.getCursorScreenPoint(),now=Date.now();
 const dt=lastFrame?Math.min(.1,Math.max(0,(now-lastFrame)/1000)):.042;lastFrame=now;
 // Track pointer velocity in memory only. Never synthesize clicks, move the real
 // pointer, track keyboard events, or chase across displays.
 if(lastCursor&&now>lastCursor.at){
   const speed=Math.hypot(mouse.x-lastCursor.x,mouse.y-lastCursor.y)*1000/(now-lastCursor.at);
   if(speed>1050)fastCursorUntil=now+850;
 }
 lastCursor={...mouse,at:now};cursorSample={...mouse,fast:now<fastCursorUntil};
 const stage=E.stageFor(state).id,wall=world?.wall&&['climb','wall-hang','wall-slide'].includes(world.mode)?world.wall.side:null;
 const half=wall?42:stage==='baby'?55:stage==='young'?62:70,head=wall?123:stage==='baby'?80:stage==='young'?98:115;
 const center=wall==='left'?b.x+38:wall==='right'?b.x+b.width-38:b.x+b.width/2;
 const hit=mouse.x>=center-half&&mouse.x<=center+half&&mouse.y>=b.y+b.height-head&&mouse.y<=b.y+b.height;
 // During a pursuit the complete pet window is click-through; the user retains
 // absolute control even if they deliberately move the mouse onto the pet.
 const shouldIgnore=!drag&&(!hit||world?.mode==='chase');
 if(ignore!==shouldIgnore){petWindow.setIgnoreMouseEvents(shouldIgnore,{forward:true});ignore=shouldIgnore;}
 if(drag)return;
 if(!world)actualWorld(petWindow,true,d);
 const idle=powerMonitor.getSystemIdleTime()>300,rest=restUntil>now;
 if(activity&&now>=activity.until)activity=null;
 if(cursorPlayUntil>now&&!idle&&!state.sleeping&&!state.settings.focusMode&&!cursorSample.fast){
   if(startActivity('chase',true))cursorPlayUntil=0;
 }else if(cursorPlayUntil&&now>=cursorPlayUntil){cursorPlayUntil=0;}
 const base=state.settings.walk&&!state.sleeping&&!rest&&!idle&&!state.settings.focusMode;
 const canWalk=base&&!activity&&!hit&&now>=effectUntil;
 const allowSpecial=base&&!(world.mode==='chase'&&!state.settings.cursorPlay)&&!((world.wall||world.queuedClimb)&&!state.settings.edgeClimb);
 const beforeMode=world.mode,beforeSurface=world.surface;
 world=P.step(world,{area,size,windows:state.settings.platforms?windows:[],dt,now,canWalk,allowSpecial,cursor:cursorSample});
 setWorldPosition(petWindow,area,world);
 if(beforeMode!=='wall-hang'&&world.mode==='wall-hang')remember('climb');
 if((beforeMode==='jump'||beforeMode==='fall')&&world.surface&&world.surface!=='floor'&&world.surface!==beforeSurface)remember('window');
 const nearCursor=Math.abs(mouse.x-(world.x+size.width/2))<130&&Math.abs(mouse.y-world.y)<130;
 const dir=world.mode==='idle'&&nearCursor?(mouse.x>=world.x+size.width/2?1:-1):world.dir;
 const special=P.SPECIAL_MODES.includes(world.mode)||world.mode==='jump'||world.mode==='fall';
 const nextPose=special?world.mode:state.sleeping?'sleep':rest?'lie':activity?activity.kind:world.mode==='walk'?'walk':'idle';
 motion(nextPose,dir,world.wall&&['climb','wall-hang','wall-slide'].includes(world.mode)?world.wall.side:null);
}
function clock(){
 const now=Date.now(),previous=state.stage,oldSleeping=state.sleeping;state=E.tick(state,now);
 if(stageChanged(previous))save();
 if(oldSleeping&&!state.sleeping){cancelRest(now);bubble('Que soneca gostosa!','wake');refreshTray();}
 const idle=powerMonitor.getSystemIdleTime()>300;
 if(wasIdle&&!idle&&state.settings.greet&&!state.settings.focusMode&&now-lastGreet>120000){bubble('Você voltou!');lastGreet=now;}
 wasIdle=idle;
 const grounded=world&&['idle','walk'].includes(world.mode);
 if(state.settings.spontaneousRest&&!state.sleeping&&!drag&&grounded&&!diagnostic&&!activity&&now>effectUntil){
   if(restUntil&&now>=restUntil){
     restUntil=0;
     if(restNap){state=E.nap(state,now,state.energy<40?8:random(2,5));bubble('Zzz…','sleep');save();refreshTray();}
     restNap=false;nextRest=now+random(65000,150000);
   }else if(!restUntil&&(now>=nextRest||state.energy<35)){
     restUntil=now+random(9000,18000);restNap=state.energy<65||idle||Math.random()<.55;
   }
 }
 const cue=E.needCue(state,now,lastCare,lastCue,idle||!!drag||diagnostic||!grounded||state.settings.focusMode);
 if(cue&&now>effectUntil){
   lastCue=now;restUntil=0;restNap=false;activity=null;nextRest=Math.max(nextRest,now+30000);
   bubble(cue.message,'meow','meow');
 }
 if(state.settings.greet&&!state.settings.focusMode&&!state.sleeping&&!idle&&!drag&&!diagnostic&&now-lastGreet>180000&&now>effectUntil&&Math.random()<.012){
   bubble(state.trait==='curious'?'O que estamos fazendo hoje?':'Que bom ter você por perto.');lastGreet=now;
 }
 if(now>=nextActivity&&!state.sleeping&&!idle&&!drag&&!diagnostic&&!state.settings.focusMode&&state.settings.activities&&!activity&&!restUntil&&!cursorPlayUntil&&world?.mode==='idle'&&now>=effectUntil){
   const ctx=behaviorContext();
   if(ctx){
     const canClimb=state.settings.walk&&state.settings.edgeClimb&&world.surface==='floor';
     const canChase=state.settings.walk&&state.settings.cursorPlay&&!!P.startChase(world,{...ctx,duration:6000});
     const canZoom=state.settings.walk&&!!P.startZoom(world,ctx);
     const kind=A.choose(state,{canClimb,canChase,canZoom,lastKind});
     if(!kind||!startActivity(kind))nextActivity=now+random(8000,15000);
   }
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
   lastCare=Date.now();lastCue=Date.now()-150000;lastGreet=Date.now();nextRest=Date.now()+random(35000,65000);nextActivity=Date.now()+random(12000,21000);
   stopReader=startWindowReader({screen,onWindows:list=>{windows=list;}});
   save();openPanel();
   const movementTimer=setInterval(movement,42),clockTimer=setInterval(clock,1000);
   screen.on('display-metrics-changed',rehome);screen.on('display-removed',rehome);
   app.on('before-quit',()=>{quitting=true;clearInterval(movementTimer);clearInterval(clockTimer);stopReader();save();});
   powerMonitor.on('suspend',save);powerMonitor.on('resume',()=>{rehome();clock();});
 });
 app.on('window-all-closed',()=>{if(quitting)app.quit();});
}
