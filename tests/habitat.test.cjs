const test=require('node:test'),assert=require('node:assert/strict'),E=require('../core/engine.js');
const T=Date.UTC(2026,11,18);
test('old pet retains XP and receives a persistent habitat, water and bounded resources',()=>{
 const s=E.normalize({name:'Pingo',xp:64,bond:35,hunger:65,settings:{walk:false}},T);
 assert.equal(s.xp,64);assert.equal(s.bond,35);assert.equal(s.settings.walk,false);assert.equal(s.hydration,90);
 assert.equal(s.habitat.food.stock,4);assert.equal(s.habitat.water.stock,5);
});
test('food and water consume a portion, restore needs, respect cooldown, and do not farm XP',()=>{
 let s={...E.initial(T),hunger:40,hydration:35};
 const a=E.useItem(s,'food',T);assert.ok(a.ok);s=a.state;assert.equal(s.habitat.food.stock,3);assert.equal(s.hunger,65);assert.equal(s.xp,0);
 assert.equal(E.useItem(s,'food',T+100).ok,false);
 const b=E.useItem(s,'water',T+100);assert.ok(b.ok);assert.equal(b.state.habitat.water.stock,4);assert.ok(b.state.hydration>60);
 assert.ok(b.state.memories.some(m=>m.kind==='water'));
});
test('empty bowl cannot be used; refill is bounded, reusable and does not grant XP',()=>{
 let s=E.initial(T);s.habitat.food.stock=0;
 assert.equal(E.useItem(s,'food',T).ok,false);
 s=E.refillItem(s,'food',T).state;assert.equal(s.habitat.food.stock,4);
 assert.equal(E.refillItem(s,'food',T).ok,false);assert.equal(s.xp,0);
});
test('bed sleep improves recovery and wakes with no stale sleeping place',()=>{
 const base={...E.initial(T),energy:40};let s=E.useItem(base,'bed',T).state;
 assert.ok(s.sleeping);assert.equal(s.sleepPlace,'bed');
 const regular=E.nap(base,T,8);
 assert.ok(E.tick(s,T+4*60000).energy>E.tick(regular,T+4*60000).energy);
 s=E.tick(s,T+9*60000);assert.equal(s.sleeping,false);assert.equal(s.sleepPlace,null);
});
test('ball restores joy, costs energy, and creates a single memory',()=>{
 const s=E.useItem({...E.initial(T),joy:40},'ball',T).state;
 assert.equal(s.joy,56);assert.ok(s.energy<84);assert.equal(s.activities.ball,1);assert.equal(s.memories.filter(m=>m.kind==='ball').length,1);
});
test('habitat scheduler prioritizes greatest need, ignores hidden/empty items and respects focus',()=>{
 let s={...E.initial(T),hunger:55,hydration:34};
 const items=Object.keys(E.ITEMS);assert.equal(E.chooseHabitat(s,T,items),'water');
 s.habitat.water.stock=0;assert.equal(E.chooseHabitat(s,T,items),'food');
 s=E.setItemEnabled(s,'food',false,T);assert.equal(E.chooseHabitat(s,T,items,{restDue:true}),'bed');
 s=E.setSetting(s,'focusMode',true,T);assert.equal(E.chooseHabitat(s,T,items),null);
});
test('habitat positions and settings survive serialization; corrupt stocks and positions sanitized',()=>{
 let s=E.moveItem(E.initial(T),'bed',{x:-400,y:720},T);
 s=E.setItemEnabled(s,'ball',false,T);const restored=E.normalize(JSON.parse(JSON.stringify(s)),T);
 assert.deepEqual(restored.habitat.bed.position,{x:-400,y:720});assert.equal(restored.habitat.ball.enabled,false);
 restored.habitat.food.stock=900;restored.habitat.water.position={x:Infinity,y:0};const clean=E.normalize(restored,T);
 assert.equal(clean.habitat.food.stock,4);assert.equal(clean.habitat.water.position,null);
});

test('direct hydration is still available with the desktop props disabled',()=>{
 const s=E.setSetting({...E.initial(T),hydration:45},'habitat',false,T);
 const r=E.act(s,'drink',T);
 assert.ok(r.ok);assert.equal(r.state.hydration,73);assert.equal(r.state.counts.drink,1);assert.ok(r.state.xp>0);
 assert.equal(E.act(r.state,'drink',T+100).ok,false);
});
