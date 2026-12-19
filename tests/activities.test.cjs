const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../core/engine.js'),A=require('../core/activities.js');
const T=Date.UTC(2026,11,18);
test('director respects focus mode, no activities and sleeping settings',()=>{
 const base=E.initial(T);
 assert.equal(A.choose({...base,sleeping:true}),null);
 assert.equal(A.choose(E.setSetting(base,'focusMode',true,T)),null);
 assert.equal(A.choose(E.setSetting(base,'activities',false,T)),null);
});
test('director never chooses disabled/unavailable climbs, chase or zoom',()=>{
 let s=E.initial(T);s=E.setSetting(s,'edgeClimb',false,T);s=E.setSetting(s,'cursorPlay',false,T);
 for(let i=0;i<100;i++){const kind=A.choose(s,{canClimb:true,canChase:true,canZoom:false,rng:()=>i/100});assert.ok(Object.hasOwn(A.POSES,kind));}
});
test('director chooses valid poses and specials across personalities',()=>{
 for(const trait of Object.keys(E.TRAITS)){const s={...E.initial(T,trait),energy:90,joy:96};const results=new Set();
 for(let i=0;i<100;i++)results.add(A.choose(s,{canClimb:true,canChase:true,canZoom:true,rng:()=>i/100}));
 assert.ok(results.has('climb'));assert.ok(results.has('chase'));assert.ok(results.has('zoom'));assert.ok(results.has('groom'));}
});
test('memories celebrate first events once without awarding fake XP',()=>{
 let s=E.initial(T);s=E.recordActivity(s,'climb',T);s=E.recordActivity(s,'climb',T+100);
 assert.equal(s.activities.climb,2);assert.equal(s.memories.length,1);assert.equal(s.memories[0].at,T);assert.equal(s.xp,0);
 s=E.recordActivity(s,'cursor',T+200);assert.equal(s.memories.length,2);
 assert.equal(E.normalize(JSON.parse(JSON.stringify(s)),T+300).activities.climb,2);
});
test('old profiles preserve progress and receive defaults for new activity settings',()=>{
 const s=E.normalize({xp:99,bond:42,settings:{sounds:false}},T);assert.equal(s.xp,99);assert.equal(s.bond,42);
 assert.equal(s.settings.sounds,false);assert.equal(s.settings.cursorPlay,true);assert.equal(s.settings.focusMode,false);
});
