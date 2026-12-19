/* Shared deterministic engine; CommonJS + browser global. No runtime dependencies. */
(function(root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.NinhoEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  "use strict";
  const HOUR = 3600000, DAY = 24 * HOUR;
  const STAGES = [
    { id: "baby", label: "Filhote", minAge: 0, minXp: 0, scale: 0.78 },
    { id: "young", label: "Jovem", minAge: DAY, minXp: 30, scale: 1 },
    { id: "adult", label: "Adulto", minAge: 7 * DAY, minXp: 130, scale: 1.2 }
  ];
  const ACTIONS = {
    pet: { label: 'Carinho', cooldown: 15000 },
    feed: { label: 'Alimentar', cooldown: 60000 },
    drink: { label: 'Beber água', cooldown: 60000 },
    play: { label: 'Brincar', cooldown: 45000 },
    sleep: { label: 'Descansar', cooldown: 0 }
  };
  const ITEMS={
    food:{label:'Pote de comida',capacity:4,width:104,height:68,cooldown:45000},
    water:{label:'Pote de água',capacity:5,width:104,height:68,cooldown:45000},
    bed:{label:'Caminha',capacity:null,width:158,height:72,cooldown:60000},
    ball:{label:'Bolinha de lã',capacity:null,width:72,height:68,cooldown:40000}
  };
  const MEMORY_LABELS={food:'Primeira refeição no potinho',water:'Primeira vez bebendo água',bed:'Primeira soneca na caminha',ball:'Primeira brincadeira com a bolinha',climb:'Primeira escalada',cursor:'Primeira brincadeira com o cursor',zoom:'Primeira corrida de alegria',trick:'Primeiro truque',window:'Primeira exploração de uma janela'};
  const TRAITS = { curious: 'Curioso', calm: 'Tranquilo', affectionate: 'Carinhoso' };
  const clamp = (n, a=0, b=100) => Math.min(b, Math.max(a,n));
  const numeric = (v, fallback) => Number.isFinite(v) ? v : fallback;
  const cleanName = v => (typeof v === 'string' ? v.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,24) : '') || 'Pingo';
  function initial(now = Date.now(), trait = 'curious') {
    return {
      version: 2, name: 'Pingo', bornAt: now, lastUpdate: now,
      xp: 0, bond: 0, hunger: 84, hydration: 90, energy: 84, joy: 75, trait: Object.hasOwn(TRAITS,trait) ? trait : 'curious',
      sleeping: false, sleepUntil: 0, sleepPlace: null, actions: {pet: 0, feed: 0, drink:0, play: 0}, 
      counts: { pet: 0, feed: 0, drink:0, play: 0 }, daysTogether: [], stage: 'baby',
      activities: {climb:0,cursor:0,zoom:0,trick:0,window:0,food:0,water:0,bed:0,ball:0}, memories: [],
      habitat: Object.fromEntries(Object.entries(ITEMS).map(([id,item])=>[id,{enabled:true,stock:item.capacity,position:null,lastUsed:0}])),
      settings: { walk: true, alwaysOnTop: true, greet: true, sounds: true, platforms: true, spontaneousRest: true, cursorPlay: true, edgeClimb: true, activities: true, focusMode: false, habitat: true, autoHabitat: true }
    };
  }
  function normalize(raw, now = Date.now()) {
    const base = initial(now), r = raw && typeof raw === 'object' ? raw : {};
    const out = { ...base, name: cleanName(r.name), trait: Object.hasOwn(TRAITS,r.trait) ? r.trait : base.trait };
    const timestamps = ['bornAt', 'lastUpdate', 'sleepUntil'];
    for (const k of timestamps) out[k] = Math.max(0,numeric(r[k],base[k]));
    out.bornAt = Math.min(out.bornAt, now);
    for (const k of ['hunger','hydration','energy','joy','bond']) out[k] = clamp(numeric(r[k],base[k]));
    out.xp = clamp(numeric(r.xp,0),0,1000000);
    for (const k of ['pet','feed','drink','play']) {
      out.actions[k] = Math.max(0,numeric(r.actions?.[k],0));
      out.counts[k] = Math.max(0,Math.floor(numeric(r.counts?.[k],0)));
    }
    out.sleeping = r.sleeping === true && out.sleepUntil > out.lastUpdate;
    out.sleepPlace=out.sleeping&&r.sleepPlace==='bed'?'bed':null;
    for(const [id,def] of Object.entries(ITEMS)){
      const item=r.habitat?.[id];if(!item||typeof item!=='object')continue;
      out.habitat[id].enabled=typeof item.enabled==='boolean'?item.enabled:true;
      out.habitat[id].stock=def.capacity===null?null:Math.floor(clamp(numeric(item.stock,def.capacity),0,def.capacity));
      out.habitat[id].lastUsed=clamp(numeric(item.lastUsed,0),0,now);
      const p=item.position;
      out.habitat[id].position=p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<1000000&&Math.abs(p.y)<1000000?{x:Math.round(p.x),y:Math.round(p.y)}:null;
    }
    out.daysTogether = [...new Set(Array.isArray(r.daysTogether) ? r.daysTogether.filter(d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-365) : [])];
    for(const k of Object.keys(base.activities))out.activities[k]=clamp(Math.floor(numeric(r.activities?.[k],0)),0,1000000);
    out.memories=Array.isArray(r.memories)?r.memories.filter(m=>m&&Object.hasOwn(MEMORY_LABELS,m.kind)&&Number.isFinite(m.at)&&m.at>=0&&m.at<=now).filter((m,i,a)=>a.findIndex(x=>x.kind===m.kind)===i).map(m=>({kind:m.kind,at:m.at})).slice(0,12):[];
    out.stage = STAGES.some(s=>s.id===r.stage) ? r.stage : 'baby';
    for (const k of Object.keys(base.settings)) out.settings[k] = typeof r.settings?.[k] === 'boolean' ? r.settings[k] : base.settings[k];
    return out;
  }
  function stageFor(state, now=Date.now()) {
    const age=Math.max(0, now-state.bornAt);
    const earned = STAGES.filter(s=>age>=s.minAge && state.xp>=s.minXp).at(-1);
    return STAGES[Math.max(STAGES.indexOf(earned), STAGES.findIndex(s=>s.id===state.stage),0)];
  }
  function tick(state, now=Date.now()) {
    const s=normalize(state, now), previous=s.lastUpdate, hours=Math.min(48, Math.max(0,now-previous)/HOUR);
    const sleepingHours = s.sleeping ? Math.min(hours,Math.max(0,Math.min(now,s.sleepUntil)-previous)/HOUR) : 0;
    const awakeHours = Math.max(0,hours-sleepingHours);
    // Needs are forgiving: no irreversible loss, no death, and offline decay is bounded.
    s.hunger = clamp(s.hunger - awakeHours*2.8 - sleepingHours*1.2, 25,100);
    s.hydration = clamp(s.hydration - awakeHours*3.2 - sleepingHours*1.1, 25,100);
    s.joy = clamp(s.joy - awakeHours*1.4, 30,100);
    s.energy = clamp(s.energy + sleepingHours*(s.sleepPlace==='bed'?145:95) - awakeHours*2.4, 25,100);
    if(s.sleeping && now>=s.sleepUntil) { s.sleeping=false; s.sleepUntil=0; s.sleepPlace=null; }
    s.lastUpdate=Math.max(previous,now);
    s.stage=stageFor(s,now).id;
    return s;
  }
  function dayKey(now) { const d=new Date(now); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); }
  function mood(s) {
    if(s.sleeping) return 'Dormindo';
    if(s.hunger<45) return 'Com fome';
    if(s.hydration<45) return 'Com sede';
    if(s.energy<40) return 'Sonolento';
    if(s.joy<45) return 'Quer companhia';
    if(s.joy>82) return 'Feliz';
    return 'Contente';
  }
  const messages = {
    pet: ['Adoro ficar com você!', 'Ronrom…', 'Mais carinho?', 'Meu humano favorito!'],
    feed: ['Miau, que delícia!', 'Barriguinha feliz!'],
    drink: ['Água fresquinha!', 'Que gostoso!'],
    play: ['Você viu esse pulo?', 'Vamos de novo depois!', 'Que aventura!'],
    sleep: ['Hora de sonhar…', 'Zzz…'], wake: ['Bom dia!', 'Estou de volta!']
  };
  function act(state, action, now=Date.now(), rng=Math.random) {
    let s=tick(state,now);
    if(!Object.hasOwn(ACTIONS,action)) return {state:s, ok:false, message:'Ação desconhecida.'};
    const say = key => messages[key][Math.min(messages[key].length-1,Math.floor(rng()*messages[key].length))];
    if(action==='sleep') {
      if(s.sleeping) { s.sleeping=false; s.sleepUntil=0; s.sleepPlace=null; return {state:s,ok:true,effect:'wake',message:say('wake')}; }
      s.sleeping=true; s.sleepPlace=null; s.sleepUntil=now+45*60000; return {state:s,ok:true,effect:'sleep',message:say('sleep')};
    }
    if(s.sleeping) return {state:s,ok:false,message:'Estou cochilando. Acorde-me primeiro.'};
    const remain=s.actions[action] ? ACTIONS[action].cooldown-(now-s.actions[action]) : 0;
    if(remain>0) return {state:s,ok:false,message:'Daqui a '+Math.ceil(remain/1000)+' s podemos repetir.'};
    if(action==='feed' && s.hunger>=98) return {state:s,ok:false,message:'Já estou satisfeito!'};
    if(action==='drink' && s.hydration>=98) return {state:s,ok:false,message:'Não estou com sede agora.'};
    if(action==='play' && s.energy<30) return {state:s,ok:false,message:'Preciso descansar um pouquinho.'};
    if(action==='pet') {s.joy=clamp(s.joy+9);s.bond=clamp(s.bond+(s.trait==='affectionate'?3:2));s.xp+=3;}
    if(action==='feed'){s.hunger=clamp(s.hunger+22);s.joy=clamp(s.joy+4);s.bond=clamp(s.bond+1);s.xp+=4;}
    if(action==='drink'){s.hydration=clamp(s.hydration+28);s.bond=clamp(s.bond+1);s.xp+=3;}
    if(action==='play'){s.joy=clamp(s.joy+18);s.energy=clamp(s.energy-12);s.hunger=clamp(s.hunger-5);s.hydration=clamp(s.hydration-4);s.bond=clamp(s.bond+3);s.xp+=6;}
    s.actions[action]=now; s.counts[action]++;
    const today=dayKey(now);
    if(!s.daysTogether.includes(today)){s.daysTogether.push(today);s.xp+=2;}
    s.stage=stageFor(s,now).id;
    return {state:s,ok:true,effect:action,message:say(action)};
  }
  function nap(state,now=Date.now(),minutes=4,place=null) {
    const s=tick(state,now);
    if(s.sleeping)return s;
    s.sleeping=true;s.sleepPlace=place==='bed'?'bed':null;s.sleepUntil=now+clamp(minutes,1,15)*60000;
    return s;
  }
  function needCue(state,now,lastCare,lastCue,idle=false) {
    if(state.sleeping||idle||now-lastCue<180000)return null;
    if(state.hunger<=48)return {kind:'hunger',message:'Miau! Estou com fome…'};
    if(state.hydration<=48)return {kind:'thirst',message:'Miau! Estou com sede…'};
    if(state.joy<=50||now-lastCare>=8*60000)return {kind:'attention',message:'Miau! Quer ficar comigo?'};
    return null;
  }
  function recordActivity(state,kind,now=Date.now()){
    const s=tick(state,now);
    if(!Object.hasOwn(s.activities,kind))return s;
    s.activities[kind]=Math.min(1000000,s.activities[kind]+1);
    if(!s.memories.some(m=>m.kind===kind))s.memories.push({kind,at:now});
    return s;
  }
  function refillItem(state,id,now=Date.now()){
    const s=tick(state,now),def=Object.hasOwn(ITEMS,id)?ITEMS[id]:null;
    if(!def||def.capacity===null)return {state:s,ok:false,message:'Este objeto não precisa ser reabastecido.'};
    if(s.habitat[id].stock===def.capacity)return {state:s,ok:false,message:'O potinho já está cheio.'};
    s.habitat[id].stock=def.capacity;
    return {state:s,ok:true,message:def.label+' reabastecido!'};
  }
  function setItemEnabled(state,id,enabled,now=Date.now()){
    const s=tick(state,now);if(Object.hasOwn(ITEMS,id)&&typeof enabled==='boolean')s.habitat[id].enabled=enabled;
    return s;
  }
  function moveItem(state,id,position,now=Date.now()){
    const s=tick(state,now);if(!Object.hasOwn(ITEMS,id))return s;
    if(position===null)s.habitat[id].position=null;
    else if(position&&Number.isFinite(position.x)&&Number.isFinite(position.y)&&Math.abs(position.x)<1000000&&Math.abs(position.y)<1000000)
      s.habitat[id].position={x:Math.round(position.x),y:Math.round(position.y)};
    return s;
  }
  function itemReady(state,id,now=Date.now()){
    if(!Object.hasOwn(ITEMS,id)||!state.settings.habitat||!state.habitat[id]?.enabled)return false;
    const def=ITEMS[id],item=state.habitat[id];
    return (def.capacity===null||item.stock>0)&&(!item.lastUsed||now-item.lastUsed>=def.cooldown);
  }
  function chooseHabitat(state,now,available,{restDue=false,playfulDue=false}={}){
    if(!state.settings.habitat||!state.settings.autoHabitat||state.settings.focusMode||state.sleeping||!state.settings.walk)return null;
    const ready=id=>available.includes(id)&&itemReady(state,id,now);
    const needs=[{id:'food',value:state.hunger},{id:'water',value:state.hydration}].filter(x=>ready(x.id)&&x.value<65).sort((a,b)=>a.value-b.value);
    if(needs.length)return needs[0].id;
    if(ready('bed')&&state.settings.spontaneousRest&&(state.energy<58||restDue))return 'bed';
    if(ready('ball')&&state.energy>40&&(state.joy<73||playfulDue))return 'ball';
    return null;
  }
  function useItem(state,id,now=Date.now()){
    let s=tick(state,now);
    if(s.sleeping)return {state:s,ok:false,message:'Estou dormindo…'};
    if(!Object.hasOwn(ITEMS,id)||!s.settings.habitat||!s.habitat[id].enabled)return {state:s,ok:false,message:'Este objeto está indisponível.'};
    const def=ITEMS[id],item=s.habitat[id];
    if(def.capacity!==null&&item.stock<=0)return {state:s,ok:false,message:'Meu potinho está vazio!'};
    if(item.lastUsed&&now-item.lastUsed<def.cooldown)return {state:s,ok:false,message:'Vou usar de novo depois.'};
    let effect,message;
    if(id==='food'){
      if(s.hunger>=98)return {state:s,ok:false,message:'Já estou satisfeito!'};
      item.stock--;s.hunger=clamp(s.hunger+25);s.joy=clamp(s.joy+3);effect='feed';message='Miau! Que delícia!';
    }else if(id==='water'){
      if(s.hydration>=98)return {state:s,ok:false,message:'Não estou com sede agora.'};
      item.stock--;s.hydration=clamp(s.hydration+28);effect='drink';message='Água fresquinha!';
    }else if(id==='bed'){
      s.sleeping=true;s.sleepPlace='bed';s.sleepUntil=now+(s.energy<45?8:4)*60000;effect='sleep';message='Minha caminha… Zzz!';
    }else{
      if(s.energy<30)return {state:s,ok:false,message:'Estou cansadinho para brincar.'};
      s.energy=clamp(s.energy-6);s.joy=clamp(s.joy+16);s.hydration=clamp(s.hydration-3);effect='play';message='Minha bolinha!';
    }
    item.lastUsed=now;
    s=recordActivity(s,id,now);
    return {state:s,ok:true,effect,message};
  }
  function rename(state,name,now=Date.now()) { return {...tick(state,now),name:cleanName(name)}; }
  function setSetting(state,key,value,now=Date.now()) { const s=tick(state,now); if(Object.hasOwn(s.settings,key)&&typeof value==='boolean') s.settings[key]=value; return s; }
  function summary(state,now=Date.now()) {
    const stage=stageFor(state,now), index=STAGES.findIndex(s=>s.id===stage.id), next=STAGES[index+1];
    const age=Math.max(0,now-state.bornAt);
    const progress=next?Math.min(1, age/next.minAge, state.xp/next.minXp):1;
    return { stage, next, age, progress:clamp(progress,0,1), mood:mood(state), ageDays:Math.floor(age/DAY) };
  }
  return {HOUR,DAY,STAGES,ACTIONS,TRAITS,ITEMS,MEMORY_LABELS,initial,normalize,tick,stageFor,act,nap,needCue,recordActivity,refillItem,setItemEnabled,moveItem,itemReady,chooseHabitat,useItem,rename,setSetting,summary,cleanName,mood};
});
