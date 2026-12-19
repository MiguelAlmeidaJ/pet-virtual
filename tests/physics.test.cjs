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
test('climbs full visible edge, hangs, slides back to floor within bounds',()=>{
 let s=P.create(area,size,P.displayPosition(area,size));s=P.step(s,{area,size,now:0,canWalk:false});
 s=P.startClimb(s,{area,size,now:1,side:'right',stage:'adult'});
 const modes=new Set();
 for(let i=0;i<850;++i){s=P.step(s,{area,size,now:42*(i+1),dt:.042,canWalk:false,allowSpecial:true,rng:()=>.1});modes.add(s.mode);assert.ok(s.x>=area.x&&s.x+size.width<=area.x+area.width);assert.ok(s.y<=area.y+area.height&&s.y-size.height>=area.y);}
 for(const m of ['wall-approach','climb','wall-hang','wall-slide'])assert.ok(modes.has(m),m);
 assert.equal(s.surface,'floor');
});
test('climbing can be cancelled safely and falls to floor',()=>{
 let s=P.create(area,size,{x:P.limits(area,size).left,y:floor});
 s=P.step(s,{area,size,now:0,canWalk:false});s=P.startClimb(s,{area,size,now:1,side:'left'});
 for(let i=0;i<65;i++)s=P.step(s,{area,size,now:i*42,dt:.042,canWalk:false});
 assert.equal(s.mode,'climb');
 for(let i=0;i<90;i++)s=P.step(s,{area,size,now:4000+i*42,allowSpecial:false,canWalk:false});
 assert.equal(s.surface,'floor');assert.equal(s.y,floor);
});
test('cursor pursuit does not cross a 105 DIP distance and times out',()=>{
 let s=P.create(area,size,{x:-1000,y:floor});s=P.step(s,{area,size,now:0,canWalk:false});
 const cursor={x:-590,y:floor-40,fast:false};
 s=P.startChase(s,{area,size,cursor,now:1,duration:5000});
 for(let i=0;i<100;i++){s=P.step(s,{area,size,cursor,now:i*42,dt:.042,canWalk:false});assert.ok(cursor.x-(s.x+size.width/2)>=104.9)}
 s=P.step(s,{area,size,cursor,now:6000,canWalk:false});assert.equal(s.mode,'idle');
});
test('cursor movement too fast or on another monitor immediately stops chase',()=>{
 let s=P.create(area,size,{x:-1000,y:floor});s=P.step(s,{area,size,now:0,canWalk:false});
 const cursor={x:-590,y:floor-40,fast:false};
 s=P.startChase(s,{area,size,cursor,now:1});
 s=P.step(s,{area,size,cursor:{...cursor,fast:true},now:50,canWalk:false});
 assert.equal(s.mode,'idle');assert.equal(s.chase,null);
});
test('zoomies stay on the supporting floor',()=>{
 let s=P.create(area,size,{x:-1000,y:floor});s=P.step(s,{area,size,now:0,canWalk:false});
 s=P.startZoom(s,{area,size,now:1,rng:()=>.1});assert.equal(s.mode,'zoom');
 for(let i=0;i<100;i++){s=P.step(s,{area,size,now:i*42,dt:.042,rng:()=>.1});assert.ok(s.x>=area.x&&s.x+size.width<=area.x+area.width);assert.equal(s.y,floor);}
});
test('pet approaches a food bowl on the floor and stops beside it',()=>{
 let s=P.create(area,size,P.displayPosition(area,size));s=P.step(s,{area,size,now:0,canWalk:false});
 const rect={x:-1200,y:floor-60,width:100,height:60},target=P.targetForItem(s,area,size,rect,'food');
 s=P.goToFloor(s,{area,size,x:target.x,now:1});
 for(let i=0;i<400;i++)s=P.step(s,{area,size,now:i*42,dt:.042,canWalk:false});
 assert.ok(Math.abs(s.x-target.x)<1);assert.equal(s.surface,'floor');assert.ok(Math.abs(s.x+size.width/2-(rect.x+rect.width/2))>=30);
});
test('pet descends from a window before reaching a bed',()=>{
 const windows=[{id:'w',x:-850,y:floor-175,width:600,height:450}];
 let s={...P.create(area,size,{x:-700,y:floor-175}),mode:'idle',surface:'w:0'};
 const bed={x:-1300,y:floor-72,width:158,height:72},target=P.targetForItem(s,area,size,bed,'bed');
 s=P.goToFloor(s,{area,size,windows,x:target.x,now:1});assert.equal(s.mode,'jump');
 for(let i=0;i<500;i++)s=P.step(s,{area,size,windows,now:i*42,dt:.042,canWalk:false});
 assert.equal(s.surface,'floor');assert.ok(Math.abs(s.x-target.x)<1);
});
