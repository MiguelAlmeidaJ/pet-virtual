const {app,BrowserWindow,ipcMain,Menu,Tray,screen,powerMonitor,nativeImage}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const E=require('../core/engine.js');
const PET_SIZE={width:190,height:170};
let petWindow,panelWindow,tray,state,savePath,restorePos,quitting=false,dragging=false,walking=false,direction=1,target=null,ignore=null;
let nextWalk=0,lastSave=0,lastGreet=0,wasIdle=false,effectUntil=0,diagnostic=false,petLoaded=false;
const random=(a,b)=>a+Math.random()*(b-a);
const safe=(w)=>w&&!w.isDestroyed();
const filename=(name)=>path.join(__dirname,'..','ui',name);
function send(w,event,data){if(safe(w))w.webContents.send('ninho:'+event,data);}
function broadcast(){send(petWindow,'state',state);send(panelWindow,'state',state);}
function bubble(message,effect){send(petWindow,'effect',{message,effect});if(effect)effectUntil=Date.now()+1800;}
function motion(next,dir=direction){if(next===walking&&dir===direction)return;walking=next;direction=dir;send(petWindow,'motion',{walking,direction});}
function activeBounds(x,y){const area=screen.getDisplayNearestPoint({x:Math.round(x),y:Math.round(y)}).workArea;return area;}
function clampPosition(x,y){
 const a=activeBounds(x+PET_SIZE.width/2,y+PET_SIZE.height/2);
 return {x:Math.round(Math.min(Math.max(x,a.x),Math.max(a.x,a.x+a.width-PET_SIZE.width))),y:Math.round(Math.min(Math.max(y,a.y),Math.max(a.y,a.y+a.height-PET_SIZE.height)))};
}
function visiblePosition(display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint())) {
 const a=display.workArea;
 return clampPosition(a.x+Math.round(a.width*.72)-PET_SIZE.width/2,a.y+a.height-PET_SIZE.height-48);
}
function initialPosition(){
 if(restorePos&&Number.isFinite(restorePos.x)&&Number.isFinite(restorePos.y))return clampPosition(restorePos.x,restorePos.y);
 return visiblePosition(screen.getPrimaryDisplay());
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
function revealPet(w,reposition=false){
 if(!safe(w)||w!==petWindow)return;
 if(reposition){
   const p=visiblePosition();
   w.setPosition(p.x,p.y);
   dragging=false;target=null;motion(false);nextWalk=Date.now()+5000;
 }
 w.setOpacity(1);
 w.setAlwaysOnTop(diagnostic||state.settings.alwaysOnTop);
 // showInactive keeps focus on the user's current app. Explicit user requests also
 // raise the window even if Windows had placed it behind another application.
 if(w.isMinimized())w.restore();
 if(diagnostic){w.show();w.focus();}
 else{w.showInactive();if(!w.isVisible())w.show();if(reposition)w.moveTop();}
 ignore=null;
 console.log('[Ninho Pet] janela do pet:',JSON.stringify({visible:w.isVisible(),bounds:w.getBounds(),diagnostic,loaded:petLoaded}));
}
function createPet(reposition=false){
 const pos=reposition?visiblePosition():initialPosition();
 ignore=null;dragging=false;target=null;walking=false;petLoaded=false;
 const w=new BrowserWindow({...common,webPreferences:{...common.webPreferences,backgroundThrottling:false},
   ...PET_SIZE,...pos,transparent:!diagnostic,frame:diagnostic,resizable:false,movable:true,
   alwaysOnTop:diagnostic||state.settings.alwaysOnTop,skipTaskbar:!diagnostic,hasShadow:diagnostic,
   focusable:true,show:false,backgroundColor:diagnostic?'#f9e6da':'#00000000',title:diagnostic?'Ninho Pet · Diagnóstico':'Ninho Pet'});
 petWindow=w;secure(w);
 let revealed=false;
 function ready(){
   if(!safe(w)||w!==petWindow||revealed)return;revealed=true;
   revealPet(w,reposition);broadcast();send(w,'motion',{walking,direction});
   if(state.settings.greet&&!diagnostic)setTimeout(()=>{if(w===petWindow)bubble('Oi! Que bom ver você.');},800);
 }
 // Transparent windows can fail to emit ready-to-show consistently on some
 // Windows/GPU combinations. The load promise is an independent reveal path.
 w.once('ready-to-show',ready);
 w.webContents.once('did-finish-load',()=>{if(w!==petWindow)return;petLoaded=true;ready();broadcast();});
 w.webContents.on('did-fail-load',(_e,code,description,_url,isMainFrame)=>{if(isMainFrame)console.error('[Ninho Pet] falha no renderer:',code,description);});
 w.webContents.on('preload-error',(_e,_preload,error)=>console.error('[Ninho Pet] preload:',error.message));
 w.webContents.on('render-process-gone',(_e,details)=>console.error('[Ninho Pet] renderer encerrado:',details.reason));
 w.webContents.on('console-message',(_e,details)=>{if(details&&typeof details==='object'&&['warning','error'].includes(details.level))console.error('[Ninho Pet] renderer:',details.message);});
 w.on('closed',()=>{if(petWindow===w){petWindow=null;petLoaded=false;ignore=null;}});
 w.loadFile(filename('pet.html')).then(()=>{if(w===petWindow){petLoaded=true;ready();}}).catch(error=>console.error('[Ninho Pet] não foi possível carregar pet.html:',error.message));
}
function showPet(){
 if(!safe(petWindow)||petWindow.webContents.isCrashed()){
   if(safe(petWindow))petWindow.destroy();
   createPet(true);return;
 }
 revealPet(petWindow,true);
 broadcast();send(petWindow,'motion',{walking,direction});
}
function toggleDiagnostic(){
 diagnostic=!diagnostic;
 if(safe(petWindow))petWindow.destroy();
 createPet(true);refreshTray();
}
function openPanel(){
 if(safe(panelWindow)){panelWindow.show();panelWindow.focus();return;}
 panelWindow=new BrowserWindow({...common,width:398,height:760,minWidth:350,minHeight:500,useContentSize:true,title:'Ninho Pet · Cuidados',backgroundColor:'#fcf8f2',show:false,autoHideMenuBar:true,icon:path.join(__dirname,'..','assets','icon.png')});
 secure(panelWindow);panelWindow.setMenuBarVisibility(false);panelWindow.loadFile(filename('panel.html'));
 panelWindow.once('ready-to-show',()=>panelWindow.show());panelWindow.on('closed',()=>{panelWindow=null;});
}
function menu(){
 const template=[
 {label:state.name+' · '+E.stageFor(state).label,enabled:false},{type:'separator'},
 {label:'Cuidados e evolução',click:openPanel},{label:'Fazer carinho',click:()=>action('pet')},{label:'Alimentar',click:()=>action('feed')},{label:'Brincar',click:()=>action('play')},{label:state.sleeping?'Acordar':'Descansar',click:()=>action('sleep')},
 {type:'separator'},{label:state.settings.walk?'Pausar caminhadas':'Ativar caminhadas',click:()=>setting('walk',!state.settings.walk)},
 {label:'Mostrar pet',click:showPet},
 {label:diagnostic?'Voltar ao fundo transparente':'Diagnóstico: mostrar fundo visível',click:toggleDiagnostic},
 {label:'Sair',click:()=>app.quit()}
 ];
 return Menu.buildFromTemplate(template);
}
function refreshTray(){if(tray){tray.setToolTip('Ninho Pet · '+state.name);tray.setContextMenu(menu());}}
function authorized(event,onlyPet=false){return (safe(petWindow)&&event.sender===petWindow.webContents)||(!onlyPet&&safe(panelWindow)&&event.sender===panelWindow.webContents);}
function handle(name,fn){ipcMain.handle('ninho:'+name,(event,...args)=>{if(!authorized(event))throw Error('Origem inválida');return fn(...args);});}
function onPet(name,fn){ipcMain.on('ninho:'+name,(event,...args)=>{if(authorized(event,true))fn(...args);});}
function stageChanged(previous){
 if(state.stage!==previous){motion(false); target=null;bubble('Eu cresci! Agora sou '+E.stageFor(state).label.toLowerCase()+'!','play');return true;}return false;
}
function action(a){
 const old=state.stage,result=E.act(state,a);state=result.state;
 if(result.ok){target=null;motion(false);save();}
 if(!stageChanged(old))bubble(result.message,result.effect);
 broadcast();refreshTray();return result;
}
function setting(k,v){state=E.setSetting(state,k,v);if(safe(petWindow))petWindow.setAlwaysOnTop(diagnostic||state.settings.alwaysOnTop);if(!state.settings.walk){target=null;motion(false);}save();broadcast();refreshTray();return state;}
function register(){
 handle('get',()=>state);handle('act',action);
 handle('rename',name=>{state=E.rename(state,name);save();broadcast();refreshTray();return state;});
 handle('setting',setting);
 onPet('panel',openPanel);onPet('menu',()=>menu().popup());
 onPet('drag-start',()=>{dragging=true;target=null;motion(false);});
 onPet('drag-move',(dx,dy)=>{if(!dragging||!safe(petWindow)||!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>1000||Math.abs(dy)>1000)return;const b=petWindow.getBounds(),p=clampPosition(b.x+dx,b.y+dy);petWindow.setPosition(p.x,p.y);});
 onPet('drag-end',()=>{dragging=false;nextWalk=Date.now()+7000;save();});
}
function movement(){
 if(!safe(petWindow)||!petLoaded||!petWindow.isVisible())return;
 if(diagnostic){if(ignore!==false){petWindow.setIgnoreMouseEvents(false);ignore=false;}return;}
 const b=petWindow.getBounds(),mouse=screen.getCursorScreenPoint(),now=Date.now();
 // Only the character's compact region accepts mouse events; speech bubble and margins pass through.
 const stage=E.stageFor(state).id,half=stage==='baby'?53:stage==='young'?62:70,head=stage==='baby'?83:stage==='young'?100:115;
 const hit=mouse.x>=b.x+b.width/2-half&&mouse.x<=b.x+b.width/2+half&&mouse.y>=b.y+b.height-head&&mouse.y<=b.y+b.height;
 const shouldIgnore=!dragging&&!hit;
 if(ignore!==shouldIgnore){petWindow.setIgnoreMouseEvents(shouldIgnore,{forward:true});ignore=shouldIgnore;}
 const idle=powerMonitor.getSystemIdleTime()>300;
 if(!state.settings.walk||state.sleeping||dragging||idle||hit||now<effectUntil){target=null;motion(false);nextWalk=Math.max(nextWalk,now+1600);return;}
 if(!target&&now>=nextWalk){const a=activeBounds(b.x+b.width/2,b.y+b.height/2),dir=Math.random()<.5?-1:1;const x=Math.max(a.x,Math.min(a.x+a.width-b.width,b.x+dir*random(60,220)));target=Math.round(x);if(Math.abs(target-b.x)<12){target=null;nextWalk=now+2500;return;}}
 if(target!==null){const dx=target-b.x;if(Math.abs(dx)<=3){target=null;motion(false);nextWalk=now+random(5000,13000);return;}const dir=dx>0?1:-1;motion(true,dir);const p=clampPosition(b.x+dir*Math.min(3,Math.abs(dx)),b.y);if(p.x===b.x){target=null;motion(false);nextWalk=now+3000;}else petWindow.setPosition(p.x,p.y);}
}
function clock(){
 const now=Date.now(),previous=state.stage,oldSleeping=state.sleeping;state=E.tick(state,now);
 if(stageChanged(previous))save();
 if(oldSleeping&&!state.sleeping)bubble('Que soneca gostosa!','wake');
 const idle=powerMonitor.getSystemIdleTime()>300;
 if(wasIdle&&!idle&&state.settings.greet&&now-lastGreet>120000){bubble('Você voltou!');lastGreet=now;}
 wasIdle=idle;
 if(!state.sleeping&&state.energy<35&&idle){state=E.act(state,'sleep',now).state;save();}
 if(state.settings.greet&&!state.sleeping&&!idle&&!dragging&&now-lastGreet>180000&&Math.random()<.02){bubble(E.mood(state)==='Com fome'?'Que tal um petisco?':state.trait==='curious'?'O que estamos fazendo hoje?':'Que bom ter você por perto.');lastGreet=now;}
 if(now-lastSave>15000)save();broadcast();
}
if(!app.requestSingleInstanceLock()){app.quit();}else{
 app.on('second-instance',()=>{if(state){showPet();openPanel();}});
 app.whenReady().then(()=>{
   state=readState(); register(); createPet(); const icon=nativeImage.createFromPath(path.join(__dirname,'..','assets','icon.png'));tray=new Tray(icon.resize({width:24,height:24}));refreshTray();tray.on('click',openPanel);
   nextWalk=Date.now()+6000;lastGreet=Date.now();save();openPanel();
   const movementTimer=setInterval(movement,42),clockTimer=setInterval(clock,1000);
   screen.on('display-metrics-changed',()=>{if(safe(petWindow)){const b=petWindow.getBounds(),p=clampPosition(b.x,b.y);petWindow.setPosition(p.x,p.y);target=null;}});
   screen.on('display-removed',()=>{if(safe(petWindow)){const b=petWindow.getBounds(),p=clampPosition(b.x,b.y);petWindow.setPosition(p.x,p.y);target=null;}});
   app.on('before-quit',()=>{quitting=true;clearInterval(movementTimer);clearInterval(clockTimer);save();});
   powerMonitor.on('suspend',save);powerMonitor.on('resume',clock);
 });
 app.on('window-all-closed',()=>{if(quitting)app.quit();});
}
