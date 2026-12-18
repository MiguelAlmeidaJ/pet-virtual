const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../core/engine.js');
const T=Date.UTC(2026,11,18,12);
test('starts as a healthy baby, safe defaults',()=>{const s=E.initial(T);assert.equal(s.stage,'baby'); assert.equal(s.name,'Pingo');assert.equal(s.xp,0);});
test('growth requires both time and experience, never regresses',()=>{
 let s={...E.initial(T),xp:140};assert.equal(E.stageFor(s,T+1000).id,'baby');
 s=E.tick(s,T+E.DAY);assert.equal(s.stage,'young');
 s=E.tick(s,T+7*E.DAY);assert.equal(s.stage,'adult');
 assert.equal(E.tick(s,T+E.DAY).stage,'adult');
 assert.equal(E.stageFor(E.initial(T),T+8*E.DAY).id,'baby');
});
test('real-time decay is bounded and never harms the pet',()=>{const s=E.tick(E.initial(T),T+500*E.DAY); assert.ok(s.hunger>=25);assert.ok(s.energy>=25);assert.ok(s.joy>=30);});
test('sleep restores energy even while closed; wakes automatically',()=>{
 let s={...E.initial(T),energy:35};s=E.act(s,'sleep',T).state;
 s=E.tick(s,T+30*60000);assert.ok(s.energy>70);assert.equal(s.sleeping,true);
 s=E.tick(s,T+46*60000);assert.equal(s.sleeping,false);
});
test('actions earn bond and experience, cooldown prevents farming',()=>{
 let r=E.act(E.initial(T),'pet',T,()=>0);assert.ok(r.ok);assert.equal(r.state.xp,5);assert.equal(r.state.bond,2);
 const r2=E.act(r.state,'pet',T+1000);assert.equal(r2.ok,false);assert.equal(r2.state.xp,5);
 assert.equal(E.act(r2.state,'pet',T+16000).state.xp,8);
});
test('feeding and playing have different effects',()=>{
 const s=E.initial(T);const f=E.act(s,'feed',T);assert.ok(f.ok);assert.ok(f.state.hunger>s.hunger);
 const p=E.act(s,'play',T);assert.ok(p.ok);assert.ok(p.state.energy<s.energy);assert.ok(p.state.joy>s.joy);
});
test('future clock and malformed data yield finite valid values',()=>{
 const s=E.tick({bornAt:T+1000,lastUpdate:T+10000,hunger:NaN,joy:999,settings:{walk:'bad'},trait:'constructor'},T);
 assert.equal(s.bornAt,T);assert.ok(Number.isFinite(s.hunger));assert.equal(s.joy,100);assert.equal(s.settings.walk,true);assert.equal(s.trait,'curious');
});
test('explicit settings validation and name sanitization',()=>{
 const s=E.rename(E.initial(T),'   Oi   ',T);assert.equal(s.name,'Oi');assert.equal(E.setSetting(s,'walk',false,T).settings.walk,false);
 assert.equal(E.setSetting(s,'constructor',false,T).settings.walk,true);
});
test('autonomous naps are bounded, do not award XP, and wake normally',()=>{
 const s=E.nap(E.initial(T),T,3);assert.equal(s.sleeping,true);assert.equal(s.xp,0);
 assert.equal(E.tick(s,T+4*60000).sleeping,false);
});
test('need cues prioritize hunger, respect cooldown and silence during sleep or idle',()=>{
 const s={...E.initial(T),hunger:40};
 assert.equal(E.needCue(s,T,T,T-181000).kind,'hunger');
 assert.equal(E.needCue(s,T,T,T-1000),null);
 assert.equal(E.needCue(s,T,T,T-181000,true),null);
 assert.equal(E.needCue({...s,sleeping:true},T,T,T-181000),null);
 assert.equal(E.needCue(E.initial(T),T,T-9*60000,T-181000).kind,'attention');
});
test('existing saves inherit new behavior settings safely',()=>{
 const s=E.normalize({settings:{walk:false}},T);
 assert.equal(s.settings.walk,false);assert.equal(s.settings.sounds,true);assert.equal(s.settings.platforms,true);
});
