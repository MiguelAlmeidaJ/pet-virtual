const {contextBridge,ipcRenderer}=require('electron');
const invoke=(name,...args)=>ipcRenderer.invoke('ninho:'+name,...args);
const listen=(name,callback)=>{if(typeof callback!=='function')return;const listener=(_event,data)=>callback(data);ipcRenderer.on('ninho:'+name,listener);return ()=>ipcRenderer.removeListener('ninho:'+name,listener);};
contextBridge.exposeInMainWorld('ninho',{
 getState:()=>invoke('get'), action:a=>invoke('act',a), command:k=>invoke('command',k), habitat:(a,id)=>invoke('habitat',a,id), rename:n=>invoke('rename',n), setting:(k,v)=>invoke('setting',k,v),
 onState:fn=>listen('state',fn), onMotion:fn=>listen('motion',fn), onEffect:fn=>listen('effect',fn),
 beginDrag:()=>ipcRenderer.send('ninho:drag-start'),moveBy:(dx,dy)=>ipcRenderer.send('ninho:drag-move',dx,dy),endDrag:()=>ipcRenderer.send('ninho:drag-end'),
 openMenu:()=>ipcRenderer.send('ninho:menu'),openPanel:()=>ipcRenderer.send('ninho:panel')
});
