(function(root){
"use strict";
const E=root.NinhoEngine;
const SETTING_KEYS=['walk','alwaysOnTop','greet','platforms','spontaneousRest','sounds','cursorPlay','edgeClimb','activities','focusMode','habitat','autoHabitat'];
function mount(element, api){
 element.innerHTML=`
 <header class="brand"><span class="brand-logo">🐾</span>Ninho Pet<small>V0.4</small></header>
 <section class="hero"><div><div class="stage-pill"><span class="dot"></span><span id="stage">Filhote</span></div><h1 id="name">Pingo</h1><p id="mood">Contente</p><p id="trait"></p><p class="activity-status" id="activity-status">Observando você</p></div><canvas class="hero-canvas" id="hero-pet" width="156" height="132" aria-label="Retrato do pet"></canvas></section>
 <section class="section"><h2>Cuidar do meu pet</h2><div class="stats">
 <div class="stat"><span>Alimentação</span><div class="stat-track"><div class="fill" id="hunger-bar" style="--fill:#d09a65"></div></div><span id="hunger"></span></div>
 <div class="stat"><span>Hidratação</span><div class="stat-track"><div class="fill" id="hydration-bar" style="--fill:#7aaeb8"></div></div><span id="hydration"></span></div>
 <div class="stat"><span>Energia</span><div class="stat-track"><div class="fill" id="energy-bar" style="--fill:#80a58b"></div></div><span id="energy"></span></div>
 <div class="stat"><span>Alegria</span><div class="stat-track"><div class="fill" id="joy-bar" style="--fill:#d78994"></div></div><span id="joy"></span></div>
 <div class="stat"><span>Vínculo</span><div class="stat-track"><div class="fill" id="bond-bar" style="--fill:#a58ab0"></div></div><span id="bond"></span></div>
 </div></section>
 <section class="section"><div class="action-grid care-actions">
 <button class="action" data-action="pet"><span class="symbol">♥</span>Carinho</button>
 <button class="action" data-action="feed"><span class="symbol">🍪</span>Alimentar</button>
 <button class="action" data-action="drink"><span class="symbol">💧</span>Água</button>
 <button class="action" data-action="play"><span class="symbol">✦</span>Brincar</button>
 <button class="action" data-action="sleep"><span class="symbol">☾</span><span id="sleep-label">Descansar</span></button>
 </div><p class="feedback" id="feedback" aria-live="polite">Pequenos cuidados criam grandes vínculos.</p></section>
 <section class="section" id="playground"><h2>Vamos nos divertir?</h2><div class="action-grid extra-actions">
 <button class="action" data-command="climb"><span class="symbol">↟</span>Escalar</button>
 <button class="action" data-command="chase"><span class="symbol">↖</span>Cursor</button>
 <button class="action" data-command="trick"><span class="symbol">✧</span>Truque</button>
 <button class="action" data-command="zoom"><span class="symbol">⚡</span>Corrida</button>
 </div></section>

 <section class="section" id="habitat-section"><h2>O cantinho do pet</h2>
 <div class="habitat-list" id="habitat-list"></div>
 <div class="habitat-toolbar"><button class="small-button" data-habitat="refillAll">Encher potinhos</button><button class="small-button" data-habitat="reset">Organizar objetos</button></div>
 <p class="feedback" id="habitat-feedback" aria-live="polite">Arraste os objetos na área de trabalho para organizá-los.</p></section>
 <section class="section"><h2>Uma vida juntos</h2><div class="growth"><div class="grow-top"><strong id="growth-stage"></strong><span id="xp"></span></div><div class="growth-track"><div class="fill" id="progress"></div></div><div class="grow-bottom"><span id="next"></span><span id="growth-percent"></span></div><p id="growth-note" class="grow-note"></p></div>
 <div class="mini-stats"><div class="mini"><strong id="age"></strong><span>dias de vida</span></div><div class="mini"><strong id="interactions"></strong><span>momentos juntos</span></div></div></section>
 <section class="section"><h2>Pequenas descobertas</h2>
 <div class="mini-stats discovery-stats"><div class="mini"><strong id="climbs">0</strong><span>escaladas</span></div><div class="mini"><strong id="cursor-games">0</strong><span>com o cursor</span></div><div class="mini"><strong id="tricks">0</strong><span>truques</span></div></div>
 <div class="memories" id="memory-list"><p>Ainda não há descobertas. Brinque e explore com ele!</p></div></section>
 <section class="section"><h2>Preferências</h2><div class="settings"><label for="pet-name">Nome do companheiro</label><form class="name-row" id="rename"><input id="pet-name" type="text" maxlength="24" placeholder="Nome" required><button type="submit">Salvar</button></form>
 <label class="switch-row">Caminhar pela área de trabalho <input id="walk" type="checkbox"></label>
 <label class="switch-row">Sempre visível <input id="alwaysOnTop" type="checkbox"></label>
 <label class="switch-row">Cumprimentos espontâneos <input id="greet" type="checkbox"></label>
 <label class="switch-row">Pular nas janelas <input id="platforms" type="checkbox"></label>
 <label class="switch-row">Dormir espontaneamente <input id="spontaneousRest" type="checkbox"></label>
 <label class="switch-row">Miados e sons <input id="sounds" type="checkbox"></label>
 <label class="switch-row">Brincar com o cursor <input id="cursorPlay" type="checkbox"></label>
 <label class="switch-row">Escalar bordas do monitor <input id="edgeClimb" type="checkbox"></label>
 <label class="switch-row">Animações espontâneas <input id="activities" type="checkbox"></label>
 <label class="switch-row">Mostrar objetos no desktop <input id="habitat" type="checkbox"></label>
 <label class="switch-row">Usar objetos espontaneamente <input id="autoHabitat" type="checkbox"></label>
 <label class="switch-row">Modo foco (pet tranquilo) <input id="focusMode" type="checkbox"></label>
 </div></section>`;
 const el=id=>element.querySelector('#'+id); let state,effect='idle',effectEnd=0,active=true,motion={pose:'idle',direction:1,label:'Observando você'},memoryKey;
 if(!api.command)el('playground').hidden=true;
 const propRows={};
 if(!api.habitat)el('habitat-section').hidden=true;
 else for(const [id,def] of Object.entries(E.ITEMS)){
   const row=document.createElement('article');row.className='habitat-row';
   const icon=document.createElement('canvas');icon.width=def.width;icon.height=def.height;icon.className='prop-icon';icon.setAttribute('aria-hidden','true');
   const info=document.createElement('div');info.className='habitat-info';
   const title=document.createElement('strong');title.textContent=def.label;
   const status=document.createElement('small');info.append(title,status);
   const controls=document.createElement('div');controls.className='habitat-controls';
   function button(action,label){const b=document.createElement('button');b.className='small-button';b.textContent=label;b.dataset.habitat=action;b.dataset.item=id;controls.append(b);return b;}
   const use=button('use','Chamar'),refill=def.capacity!==null?button('refill','Encher'):null,toggle=button('toggle','Ocultar');
   row.append(icon,info,controls);el('habitat-list').append(row);propRows[id]={row,icon,status,use,refill,toggle};
 }
 function renderHabitat(s){
   for(const [id,r] of Object.entries(propRows)){
     const item=s.habitat[id],def=E.ITEMS[id],visible=s.settings.habitat&&item.enabled;
     r.status.textContent=(def.capacity!==null?item.stock+'/'+def.capacity+' porções':id==='bed'?'Descanso':'Diversão')+(visible?'':' · Oculto');
     r.use.disabled=!visible||s.sleeping||!s.settings.walk||s.settings.focusMode||(def.capacity!==null&&item.stock===0);
     r.toggle.textContent=item.enabled?'Ocultar':'Mostrar';
     r.toggle.disabled=!s.settings.habitat;
     if(r.refill)r.refill.disabled=item.stock===def.capacity;
     r.row.classList.toggle('prop-hidden',!visible);
     root.NinhoProps?.draw(r.icon,id,{stock:item.stock});
   }
 }
 function activityLabel(){el('activity-status').textContent=state?.sleeping?'Tirando uma soneca':motion.label||'Observando você';}
 function renderMemories(s){
   const a=s.activities||{};
   el('climbs').textContent=a.climb||0;el('cursor-games').textContent=a.cursor||0;el('tricks').textContent=a.trick||0;
   const memories=Array.isArray(s.memories)?s.memories:[];
   const key=memories.map(m=>m.kind+':'+m.at).join('|');
   if(key===memoryKey)return;memoryKey=key;const list=el('memory-list');list.replaceChildren();
   if(!memories.length){const p=document.createElement('p');p.textContent='Ainda não há descobertas. Brinque e explore com ele!';list.append(p);return;}
   for(const item of [...memories].reverse()){
     const row=document.createElement('div');row.className='memory-row';
     const label=document.createElement('span');label.textContent=E.MEMORY_LABELS[item.kind]||'Uma nova descoberta';
     const date=document.createElement('small');date.textContent=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}).format(new Date(item.at));
     row.append(label,date);list.append(row);
   }
 }

 function render(s){state=s;const q=E.summary(s,api.now());
  el('name').textContent=s.name;el('stage').textContent=q.stage.label;el('mood').textContent=q.mood;el('trait').textContent=(E.TRAITS[s.trait]||'')+' · '+q.ageDays+' d de vida';
  for(const k of ['hunger','hydration','energy','joy','bond']){const n=Math.round(s[k]);el(k).textContent=n+'%';el(k+'-bar').style.width=n+'%';}
  const next=q.next;el('growth-stage').textContent=q.stage.label;el('xp').textContent=Math.floor(s.xp)+' XP';el('progress').style.width=(q.progress*100)+'%';
  el('next').textContent=next?'Próxima fase: '+next.label:'Maturidade alcançada';
  el('growth-percent').textContent=Math.floor(q.progress*100)+'%';
  const remain=next?Math.max(0,next.minAge-q.age):0, hours=Math.ceil(remain/E.HOUR);
  el('growth-note').textContent=next?'Faltam '+(hours>=24?Math.ceil(hours/24)+' dia(s)':hours+' h')+' de idade e '+Math.max(0,next.minXp-s.xp)+' XP para crescer.':'Continue criando novas memórias com ele.';
  el('age').textContent=q.ageDays;el('interactions').textContent=Object.values(s.counts).reduce((a,b)=>a+b,0);
  el('sleep-label').textContent=s.sleeping?'Acordar':'Descansar'; if(document.activeElement!==el('pet-name')) el('pet-name').value=s.name;
  for(const key of SETTING_KEYS)el(key).checked=!!s.settings[key];
  renderMemories(s);renderHabitat(s);activityLabel();
 }
 function notify(result){render(result.state);el('feedback').textContent=result.message||''; if(result.effect){effect=result.effect;effectEnd=performance.now()+1700;}}
 for(const button of element.querySelectorAll('[data-action]'))button.addEventListener('click',async()=>{button.disabled=true;try{notify(await api.act(button.dataset.action));}catch(e){el('feedback').textContent='Não foi possível concluir a ação.';}finally{button.disabled=false;}});
 if(api.command)for(const button of element.querySelectorAll('[data-command]'))button.addEventListener('click',async()=>{button.disabled=true;try{notify(await api.command(button.dataset.command));}catch(e){el('feedback').textContent='Não foi possível iniciar a brincadeira.';}finally{button.disabled=false;}});
 if(api.habitat)for(const button of element.querySelectorAll('[data-habitat]'))button.addEventListener('click',async()=>{
   try{const result=await api.habitat(button.dataset.habitat,button.dataset.item);render(result.state);el('habitat-feedback').textContent=result.message;}
   catch{el('habitat-feedback').textContent='Não foi possível concluir a ação.';}
 });
 el('rename').addEventListener('submit',async ev=>{ev.preventDefault();const s=await api.rename(el('pet-name').value);render(s);el('feedback').textContent='Nome atualizado!';});
 for(const key of SETTING_KEYS)el(key).addEventListener('change',async ev=>{render(await api.setting(key,ev.target.checked));});
 const unsub=api.subscribe(render); const unsubMotion=api.subscribeMotion?.(m=>{if(m){motion=m;activityLabel();}}); api.get().then(render).catch(()=>{el('feedback').textContent='Falha ao carregar seu pet.'});
 function frame(t){if(!active)return;if(state)root.NinhoSprite.draw(el('hero-pet'),{stage:state.stage,pose:state.sleeping?'sleep':t<effectEnd?effect:motion.pose||'idle',direction:motion.direction,time:t});requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
 return {render,notify,destroy(){active=false; if(typeof unsub==='function')unsub();if(typeof unsubMotion==='function')unsubMotion();}};
}
root.NinhoPanel={mount};
})(globalThis);
