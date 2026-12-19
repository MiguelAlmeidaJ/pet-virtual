const {contextBridge,ipcRenderer}=require('electron');
const emit=name=>ipcRenderer.send('ninho-object:'+name);
contextBridge.exposeInMainWorld('ninhoObject',{
 get:()=>ipcRenderer.invoke('ninho-object:get'),
 onUpdate:callback=>{if(typeof callback!=='function')return;const fn=(_e,data)=>callback(data);ipcRenderer.on('ninho-object:update',fn);return ()=>ipcRenderer.removeListener('ninho-object:update',fn);},
 startDrag:()=>emit('drag-start'),moveDrag:()=>emit('drag-move'),endDrag:()=>emit('drag-end'),click:()=>emit('click'),menu:()=>emit('menu')
});
