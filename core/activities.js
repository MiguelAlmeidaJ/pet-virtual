// Small, deterministic behavior director; the OS-facing movement stays in physics.js.
'use strict';
const POSES={
 sit:{label:'Sentado, observando',duration:5500},groom:{label:'Limpando as patinhas',duration:4200},
 stretch:{label:'Espreguiçando',duration:2600},yawn:{label:'Bocejando',duration:2300},
 roll:{label:'Rolando de barriga para cima',duration:3300},pounce:{label:'Caçando algo imaginário',duration:2600},
 peek:{label:'Espiando com curiosidade',duration:3600}
};
const LABELS={...Object.fromEntries(Object.entries(POSES).map(([k,v])=>[k,v.label])),
 idle:'Observando você',seek:'Indo até seu objeto',drink:'Bebendo água',walk:'Explorando o desktop',zoom:'Correndo de alegria',chase:'Brincando com o cursor',climb:'Escalando o monitor','wall-approach':'Indo escalar','wall-hang':'Observando lá de cima','wall-slide':'Escorregando pela borda',
 jump:'Saltando',fall:'Pulando para baixo',lie:'Deitadinho',sleep:'Dormindo',pet:'Recebendo carinho',feed:'Comendo',play:'Brincando',meow:'Pedindo companhia',wake:'Acordando'};
function chooseWeighted(options,rng=Math.random){
 const sum=options.reduce((a,x)=>a+x.weight,0);if(!sum)return null;
 let draw=Math.max(0,Math.min(.999999,rng()))*sum;
 for(const x of options){draw-=x.weight;if(draw<0)return x.kind;}return options.at(-1).kind;
}
function choose(state,{canClimb=false,canChase=false,canZoom=false,lastKind=null,rng=Math.random}={}){
 if(!state.settings.activities||state.settings.focusMode||state.sleeping)return null;
 const calm=state.trait==='calm',curious=state.trait==='curious',affectionate=state.trait==='affectionate';
 const options=[
 {kind:'sit',weight:calm?4:2},{kind:'groom',weight:calm?4:2},
 {kind:'stretch',weight:2},{kind:'yawn',weight:state.energy<60?4:1},
 {kind:'roll',weight:state.joy>70?3:1},{kind:'peek',weight:curious?4:1},
 {kind:'pounce',weight:state.energy>48&&state.joy>60?2:0}
 ];
 if(canClimb&&state.settings.edgeClimb&&state.energy>45)options.push({kind:'climb',weight:curious?3.6:1.8});
 if(canChase&&state.settings.cursorPlay&&state.energy>42)options.push({kind:'chase',weight:affectionate||curious?4:1.5});
 if(canZoom&&state.energy>58&&state.joy>75)options.push({kind:'zoom',weight:calm?1:3});
 return chooseWeighted(options.map(x=>({...x,weight:x.kind===lastKind?x.weight*.15:x.weight})),rng);
}
function chooseTrick(rng=Math.random){
 const keys=Object.keys(POSES);return keys[Math.min(keys.length-1,Math.floor(rng()*keys.length))];
}
module.exports={POSES,LABELS,choose,chooseTrick,chooseWeighted};
