// A dependency-free integration smoke test of main.cjs using a simulated Electron OS.
// Actual Win32 compositing and pointer pass-through still require Windows testing.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{EventEmitter}=require('node:events');
test('main process handles climb, cursor play, objects, autonomous care and focus within its work area',async()=>{
 const area={x:0,y:0,width:1320,height:820},display={id:1,workArea:area};
 let now=Date.now(),cursor={x:310,y:780},saved;
 const timers=[],windows=[],handlers=new Map(),messages=[];
 class FakeDate extends Date{static now(){return now;}}
 class FakeWindow extends EventEmitter{
   constructor(opts){super();this.opts=opts;this.bounds={x:opts.x||0,y:opts.y||0,width:opts.width,height:opts.height};this.visible=false;this.dead=false;
     this.webContents=new EventEmitter();this.webContents.setWindowOpenHandler=()=>{};this.webContents.isCrashed=()=>false;
     this.webContents.send=(event,data)=>messages.push({window:this,event,data:JSON.parse(JSON.stringify(data))});windows.push(this);}
   loadFile(){return Promise.resolve().then(()=>{this.webContents.emit('did-finish-load');this.emit('ready-to-show');});}
   getBounds(){return {...this.bounds};}setPosition(x,y){this.bounds.x=x;this.bounds.y=y;}
   isDestroyed(){return this.dead;}isVisible(){return this.visible;}isMinimized(){return false;}
   showInactive(){this.visible=true;}show(){this.visible=true;}focus(){}moveTop(){}restore(){}
   setOpacity(){}setAlwaysOnTop(){}setMenuBarVisibility(){}setIgnoreMouseEvents(value){this.ignored=value;}
   destroy(){this.dead=true;this.emit('closed');}
 }
 const screen=new EventEmitter();Object.assign(screen,{getAllDisplays:()=>[display],getPrimaryDisplay:()=>display,getDisplayNearestPoint:()=>display,getCursorScreenPoint:()=>({...cursor})});
 const app=new EventEmitter();Object.assign(app,{requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve(),getPath:()=>'/mock',quit:()=>{}});
 const ipcMain=new EventEmitter();ipcMain.handle=(name,fn)=>handlers.set(name,fn);
 const powerMonitor=new EventEmitter();powerMonitor.getSystemIdleTime=()=>0;
 class Tray extends EventEmitter{setToolTip(){}setContextMenu(m){this.menu=m;}}
 const electron={app,screen,ipcMain,powerMonitor,BrowserWindow:FakeWindow,Tray,Menu:{buildFromTemplate:t=>({template:t,popup(){}})},nativeImage:{createFromPath:()=>({resize:()=>({})})}};
 const fakeFS={readFileSync(){let e=new Error('empty');e.code='ENOENT';throw e;},mkdirSync(){},writeFileSync(_p,s){saved=s;},renameSync(){},copyFileSync(){}};
 const source=fs.readFileSync(path.join(__dirname,'../desktop/main.cjs'),'utf8');
 const context={require:n=>n==='electron'?electron:n==='node:fs'?fakeFS:n==='./habitat.cjs'?require('../desktop/habitat.cjs'):n==='./window-reader.cjs'?{startWindowReader:({onWindows})=>{onWindows([]);return ()=>{};}}:require(n),
 __dirname:path.join(__dirname,'../desktop'),Date:FakeDate,console:{log(){},error(){},warn(){}},setInterval:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearInterval(){},setTimeout(){}};
 vm.runInNewContext(source,context,{filename:'main.cjs'});
 await new Promise(resolve=>setImmediate(resolve));
 const pet=windows.find(w=>w.opts.transparent),panel=windows.find(w=>w.opts.title?.includes('Cuidados'));
 assert.ok(pet?.visible);assert.ok(panel?.visible);
 const move=timers.find(t=>t.ms===42).fn,clock=timers.find(t=>t.ms===1000).fn;
 function frames(n){for(let i=0;i<n;i++){now+=42;move();if(i%24===0)clock();const b=pet.getBounds();assert.ok(b.x>=area.x&&b.x+b.width<=area.x+area.width);assert.ok(b.y>=area.y&&b.y+b.height<=area.y+area.height);}}
 const event={sender:panel.webContents},call=(name,...args)=>handlers.get('ninho:'+name)(event,...args);
 frames(10);
 call('setting','autoHabitat',false);call('setting','activities',false);call('setting','spontaneousRest',false);
 assert.equal(call('command','climb').ok,true);frames(550);
 let state=call('get');assert.ok(state.activities.climb>=1);assert.ok(state.memories.some(m=>m.kind==='climb'));
 assert.ok(messages.some(m=>m.event==='ninho:motion'&&m.data.pose==='climb'));
 // Manual cursor game arms the pursuit. Move the physical cursor near the pet
 // and allow the speed threshold to settle before expecting a chase.
 const b=pet.getBounds();cursor={x:Math.max(0,Math.min(area.width-1,b.x+(b.x>500?-155:b.width+170))),y:area.height-45};
 frames(24);call('command','chase');frames(30);
 state=call('get');assert.ok(state.activities.cursor>=1);
 assert.ok(messages.some(m=>m.event==='ninho:motion'&&m.data.pose==='chase'));
 call('setting','focusMode',true);frames(30);
 assert.equal(call('get').settings.focusMode,true);assert.ok(JSON.parse(saved).pet.memories.length>=2);
 assert.equal(call('command','climb').ok,false);
 call('setting','focusMode',false);
 const props=windows.filter(w=>w.opts.title?.startsWith('Ninho Pet · ')&&w.opts.transparent&&w!==pet);
 assert.equal(props.length,4);assert.ok(props.every(w=>w.visible));
 const water=props.find(w=>w.opts.title.includes('água'));
 const before=call('get').habitat.water.stock;
 assert.equal(call('habitat','use','water').ok,true);
 assert.equal(call('get').habitat.water.stock,before,'water is not used remotely');
 frames(800);
 state=call('get');assert.equal(state.habitat.water.stock,before-1);
 assert.ok(state.activities.water>=1);assert.ok(messages.some(m=>m.event==='ninho:motion'&&m.data.pose==='drink'));
 assert.equal(call('habitat','refill','water').ok,true);assert.equal(call('get').habitat.water.stock,before);
 cursor={x:water.bounds.x+25,y:water.bounds.y+40};
 ipcMain.emit('ninho-object:drag-start',{sender:water.webContents});
 cursor.x=area.width+300;
 ipcMain.emit('ninho-object:drag-move',{sender:water.webContents});
 ipcMain.emit('ninho-object:drag-end',{sender:water.webContents});
 assert.ok(water.bounds.x+water.bounds.width<=area.width);
 assert.equal(call('get').habitat.water.position.x,water.bounds.x);
 call('habitat','toggle','water');assert.equal(water.dead,true);
 call('habitat','toggle','water');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(call('get').habitat.water.enabled,true);
 call('habitat','reset');
 assert.equal(call('habitat','use','ball').ok,true);frames(800);
 state=call('get');assert.equal(state.activities.ball,1);
 assert.ok(messages.some(m=>m.event==='ninho-object:update'&&m.data.rolling));
 assert.equal(call('habitat','use','bed').ok,true);frames(800);
 assert.equal(call('get').sleepPlace,'bed');
 assert.equal(call('act','sleep').ok,true);assert.equal(call('get').sleeping,false);
 // Auto food uses a real bowl after navigating, not an immediate stat update.
 vm.runInContext('state.hunger=40;state.hydration=100;nextHabitat=0;nextPlay=nowForTest()+1000000',Object.assign(context,{nowForTest:()=>now}));
 call('setting','autoHabitat',true);frames(800);
 assert.equal(call('get').habitat.food.stock,3);
 assert.equal(call('get').activities.food,1);
 call('setting','habitat',false);assert.ok(windows.filter(w=>w.opts.transparent&&w!==pet).every(w=>w.dead));
});
