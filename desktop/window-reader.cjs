'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
function startWindowReader({screen,onWindows,log=console}){
 if(process.platform!=='win32'){onWindows([]);return ()=>{};}
 let child,requestedStop=false,buffer='',last=0,watchdog;
 function reset(){onWindows([]);}
 try{
   const src=fs.readFileSync(path.join(__dirname,'windows-surfaces.ps1'),'utf8');
   // Passing only the project's fixed read-only script. No user input is interpolated.
   const encoded=Buffer.from(src,'utf16le').toString('base64');
   child=spawn('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',encoded],
      {windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,NINHO_OWN_PID:String(process.pid)}});
   child.stdout.setEncoding('utf8');
   child.stdout.on('data',chunk=>{
     buffer+=chunk;
     if(buffer.length>256000){buffer='';reset();return;}
     let end;
     while((end=buffer.indexOf('\n'))>=0){
       const line=buffer.slice(0,end).trim();buffer=buffer.slice(end+1);
       try{
         const raw=JSON.parse(line);if(!Array.isArray(raw))continue;
         const windows=raw.slice(0,128).flatMap(w=>{
           if(!w||typeof w.id!=='string'||![w.x,w.y,w.width,w.height].every(Number.isFinite)||w.width<100||w.height<65)return [];
           try{
             const rect=screen.screenToDipRect(null,{x:w.x,y:w.y,width:w.width,height:w.height});
             return [{id:w.id,...rect}];
           }catch{return [];}
         });
         last=Date.now();onWindows(windows);
       }catch{/* Ignore non-JSON shell startup messages. */}
     }
   });
   let warned=false;
   child.stderr.on('data',()=>{if(!warned){warned=true;log.warn('[Ninho Pet] O leitor de janelas do Windows reportou um aviso.');}});
   child.on('error',error=>{reset();log.warn('[Ninho Pet] Plataformas nativas indisponíveis:',error.message);});
   child.on('exit',()=>{reset();if(!requestedStop)log.warn('[Ninho Pet] Leitor de janelas encerrou; o pet continua na barra de tarefas.');});
   watchdog=setInterval(()=>{if(last&&Date.now()-last>2000)reset();},1000);
 }catch(error){reset();log.warn('[Ninho Pet] Leitor de janelas indisponível:',error.message);}
 return ()=>{requestedStop=true;clearInterval(watchdog);if(child&&!child.killed)child.kill();reset();};
}
module.exports={startWindowReader};
