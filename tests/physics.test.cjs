const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../core/physics.js');
const area={x:-1440,y:30,width:1440,height:860},size={width:194,height:174};
const floor=P.limits(area,size).floor;
test('confines actual window dimensions on offset/negative monitors',()=>{
 const p=P.confine({x:500,y:2000},area,size);
 assert.ok(p.x+size.width<=area.x+area.width);assert.ok(p.y<=area.y+area.height);
 const q=P.confine({x:-9000,y:-5000},area,size);
 assert.ok(q.x>=area.x);assert.ok(q.y-size.height>=area.y);
});
test('floor corresponds to the top of the bottom taskbar/work area',()=>{
 const p=P.displayPosition(area,size);assert.equal(p.y,floor);
});
test('walks for thousands of steps without leaving screen',()=>{
 let s=P.create(area,size,P.displayPosition(area,size));
 for(let i=0;i<5000;i++){s=P.step(s,{area,size,now:i*42,dt:.042,rng:()=>.1});assert.ok(s.x>=area.x&&s.x+size.width<=area.x+area.width);assert.ok(s.y<=area.y+area.height&&s.y-size.height>=area.y);}
});
test('window top is a platform and reachable jump lands there',()=>{
 const windows=[{id:'w',x:-850,y:floor-125,width:600,height:450}];
 let s=P.create(area,size,{x:-700,y:floor});
 s=P.step(s,{area,size,windows,now:0,rng:()=>.1});
 s=P.step({...s,nextAt:0},{area,size,windows,now:1,rng:()=>.1});
 assert.equal(s.mode,'jump');
 for(let i=0;i<35;i++)s=P.step(s,{area,size,windows,now:42*(i+1),rng:()=>.1});
 assert.equal(s.surface,'w:0');assert.equal(s.y,floor-125);
});
test('falls safely when a supporting window disappears',()=>{
 let s={...P.create(area,size,{x:-700,y:floor-125}),mode:'idle',surface:'w:0'};
 for(let i=0;i<100;i++)s=P.step(s,{area,size,windows:[],now:i*42,canWalk:false,rng:()=>.1});
 assert.equal(s.surface,'floor');assert.equal(s.y,floor);
});
test('occluded window edge is not a platform',()=>{
 const windows=[{id:'front',x:-1000,y:floor-200,width:800,height:500},{id:'back',x:-900,y:floor-100,width:600,height:300}];
 assert.ok(!P.platforms(area,size,windows).some(p=>p.id.startsWith('back:')));
});
test('jump aborts and lands safely if window closes mid-air',()=>{
 const windows=[{id:'w',x:-850,y:floor-125,width:600,height:450}];let s=P.create(area,size,{x:-700,y:floor});
 s=P.step(s,{area,size,windows,now:0,rng:()=>.1});s=P.step({...s,nextAt:0},{area,size,windows,now:1,rng:()=>.1});
 s=P.step(s,{area,size,windows,now:43,rng:()=>.1});assert.equal(s.mode,'jump');
 for(let i=0;i<100;i++)s=P.step(s,{area,size,windows:[],now:100+i*42,canWalk:false,rng:()=>.1});
 assert.equal(s.surface,'floor');assert.equal(s.y,floor);
});
test('user-requested exploration starts a reachable window jump',()=>{
 const windows=[{id:'w',x:-850,y:floor-245,width:600,height:450}];
 let s=P.create(area,size,{x:-700,y:floor});
 s=P.step(s,{area,size,windows,now:0,rng:()=>.1});
 const n=P.explore(s,{area,size,windows,now:100});
 assert.equal(n.mode,'jump');assert.equal(n.landing.id,'w:0');
 assert.equal(P.explore(s,{area,size,windows:[],now:100}),null);
});
test('play hop lands on its existing surface without leaving the screen',()=>{
 let s=P.create(area,size,P.displayPosition(area,size));s=P.step(s,{area,size,now:0,canWalk:false});
 s=P.hop(s,{area,size,now:1});assert.equal(s.mode,'jump');
 for(let i=0;i<50;i++)s=P.step(s,{area,size,now:42*(i+1),canWalk:false});
 assert.equal(s.surface,'floor');assert.equal(s.y,floor);
});
