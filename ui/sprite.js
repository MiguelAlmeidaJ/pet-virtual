/* Original pixel-art character, with expressive hand-authored poses. */
(function(root){
"use strict";
const C={ink:'#593D43',shade:'#B65F49',orange:'#E99572',light:'#F4B08A',cream:'#FFF0CE',creamShadow:'#E9C6AB',pink:'#E58C9A',eye:'#50323A'};
const HEAD=[
 '..oo.........oo..','.obbo.......obbo.','.obpbo.....obpbo.','.oblpbo...obplbo.','.obbbbooooobbbbo.',
 'obblbllllllllbbo','obllllllllllllbo','olllbblllbblllbo','olllllllllllllbo','olllllllllllllbo',
 'olccclllllccclbo','olccccccccccclbo','obcccccccccccboo','.obcccccccccbo..','..oobbbbbbboo...','....ooooooo.....'
];
function draw(canvas,options={}){
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
 const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
 const t=options.time||0,stage=options.stage||'baby',pose=options.pose||'idle',direction=options.direction===-1?-1:1;
 const wall=options.wall==='left'||options.wall==='right'?options.wall:null;
 const size=stage==='baby' ? .85:stage==='young'?1.02:1.16;
 const sleep=pose==='sleep',lying=sleep||pose==='lie',airborne=pose==='jump'||pose==='fall'||pose==='held';
 const fast=pose==='zoom'||pose==='chase',walk=pose==='seek'||pose==='walk'||pose==='wall-approach'||fast,play=pose==='play',meow=pose==='meow',feed=pose==='feed',drink=pose==='drink',pet=pose==='pet';
 const wallPose=pose==='climb'||pose==='wall-hang'||pose==='wall-slide';
 const seated=['sit','groom','peek','yawn'].includes(pose);
 const low=['stretch','pounce','roll'].includes(pose);
 const stride=walk?Math.floor(t/(fast?75:135))%4:0;
 const bob=walk?([0,-1,0,-1][stride]):play?-Math.abs(Math.sin(t/115))*6:pet?-1:Math.round(Math.sin(t/600)*.6);
 const scale=Math.max(1,Math.floor(Math.min(w/52,h/48)*size));
 const ox=options.groundAligned&&wallPose&&wall?(wall==='left'?38:w-38):Math.round(w/2);
 const oy=options.groundAligned?h+(lying||low?0:3):Math.round(h*.835);
 const rect=(x,y,a,b,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,a,b);};
 const palette={o:C.ink,s:C.shade,b:C.orange,l:C.light,c:C.cream,h:C.creamShadow,p:C.pink,e:C.eye};
 function shape(rows,x,y,p=palette){
  rows.forEach((row,ry)=>{let last='',from=0;for(let i=0;i<=row.length;i++){const c=row[i]||'.';if(c!==last){if(last!=='.'&&last&&p[last])rect(x+from,y+ry,i-from,1,p[last]);last=c;from=i;}}});
 }
 function head(x,y,expression='normal'){
  shape(HEAD,x,y);
  const shut=expression==='sleep'||expression==='happy'||expression==='groom'||expression==='yawn'||t%3700>3500;
  if(shut){rect(x+3,y+9,3,1,C.eye);rect(x+10,y+9,3,1,C.eye);}
  else {rect(x+3,y+8,2,3,C.eye);rect(x+11,y+8,2,3,C.eye);rect(x+3,y+8,1,1,'#FFF4DF');rect(x+11,y+8,1,1,'#FFF4DF');}
  rect(x+7,y+10,2,1,C.eye);rect(x+8,y+11,1,1,C.eye);
  const open=expression==='meow'||expression==='yawn'||expression==='groom'&&Math.sin(t/100)>.15;
  rect(x+6,y+12,4,open?2:1,open||expression==='feed'?'#AD5764':C.ink);
  if(expression==='yawn'){rect(x+7,y+12,2,3,C.ink);rect(x+7,y+14,2,1,C.pink);}
  rect(x+1,y+11,2,1,C.pink);rect(x+13,y+11,2,1,C.pink);
 }
 function tail(x,y,sway=0){
  shape(['..ooo..','.obbo..','obllbo.','oblbbo.','obbbo..','obbo...','.obbo..','..obboo','...oooo'],x,y+sway);
 }
 function paw(x,y,moving=false){shape(moving?['.oo.','obbo','occo','oooo']:['obbo','occo','oooo'],x,y);}
 function zzz(x,y){
  const k=Math.floor(t/580)%3;
  for(let i=0;i<=k;i++){
    const xx=x+i*5,yy=y-i*6;
    rect(xx,yy,4,1,C.cream);rect(xx+2,yy+1,1,1,C.cream);rect(xx+1,yy+2,1,1,C.cream);rect(xx,yy+3,4,1,C.cream);
  }
 }
 ctx.save();ctx.translate(ox,oy);ctx.scale(scale*direction,scale);ctx.translate(0,wallPose?0:bob);
 if(!wallPose&&!airborne){ctx.fillStyle='rgba(67,39,44,.16)';ctx.fillRect(-17,0-bob,34,2);ctx.fillRect(-13,2-bob,26,1);}
 if(wallPose){
   const phase=Math.floor(t/145)%2;
   // Upright clinging silhouette: connected torso, head, four visible gripping paws.
   // Back legs and tail attach to the torso before drawing the outer front paws.
   shape(['..ooo....','.obbo....','.obbo....','..obbo...','...obboo.','....ooooo'],-14,-12);
   shape(['......oooooo....','....oobbbbbboo..','...obllbbbbbbbo.','..oblllbbcccbbo.','.obllbbcccccbbo.','obbbbbccccccbbo.','obbbbccccccbbbo.','obbbbcccccbbbbo.','obbbbbccccbbbbo.','.obbbbccccbbbo..','.obbbbbcccbbbo..','..obbbbbbbbbo...','..obbbbbbbbo....','...obbbbbboo....','...oooooooo.....'],-9,-22);
   paw(-5,-10,true);paw(3,-10+(pose==='climb'&&phase?1:-1),true);
   shape(['.oooo.','obbbbo','obccco','.oooo.'],5,-24-(pose==='climb'&&phase?2:0));
   shape(['.oooo.','obbbbo','obccco','.oooo.'],5,-16+(pose==='climb'&&phase?-1:1));
   head(-7,-32,pose==='wall-hang'?'happy':'normal');
   if(pose==='wall-slide'){rect(10,-20,1,4,C.creamShadow);rect(12,-13,1,3,C.creamShadow);}
   ctx.restore();return;
 }
 if(lying||low){
   const stretch=pose==='stretch',roll=pose==='roll',pounce=pose==='pounce',headY=stretch?-15:pounce?-20:roll?-17:-16;
   // The overlapping head and body are a single connected silhouette.
   shape(['.......ooooooooooo.....','....ooobbbbbbbbbbboooo..','..oobllbbbbbbbbbbbbbbbo.','.oblbbbbbbbbbbbbbbbbbboo','obbbbbbbbbbbbbbbbbbbbbbo','obbbbbbbbbccccccccbbbbbo','obbbbbbbccccccccccccbbbo','.obbbbbcccccccccccccbbo.','..obbbbccccccccccccbbo..','...oooooooooooooooooo...'],-21,-12);
   shape(['..oooo..','.obbbbo.','obllbbo.','oblbbo..','.obboo..','..oooo..'],-24,-8);
   if(roll){
     paw(-12,-15,true);paw(-6,-16,true);paw(0,-14,true);paw(6,-15,true);
     head(2,headY,'happy');rect(-8,-7,12,3,C.cream);
   }else{
     if(stretch)shape(['.oooooo.','obbbbbbo','obbbccbo','obccccbo','.oooooo.'],2,-12);
     head(stretch?5:1,headY,sleep?'sleep':stretch?'happy':'normal');
     if(stretch){paw(15,-5,true);paw(11,-5,true);paw(-19,-4,true);}
     else{paw(10,-5);paw(-11,-5);}
     if(pounce){rect(22,-17,2,1,C.cream);rect(24,-20,1,1,C.cream);}
     if(sleep)zzz(14,headY-7);
   }
   ctx.restore();return;
 }
 if(seated){
   const sway=Math.round(Math.sin(t/340));
   shape(['...ooo......','..obbo......','.obbo.......','obbo........','obboo.......','.obbooooo...','..obbbbbbo..','...ooooooo..'],-18,-9+sway);
   shape(['....ooooooo....','...obbbbbbbo...','..obllbbccboo..','.obllbbccccbbo.','obbbbccccccbbo.','obbbbccccccbbo.','obbbbbccccbbbo.','obbbbbccccbbbo.','.obbbbbccbbbo..','..oooooooboo...','..ooooo.oooo...'],-10,-15);
   head(-7,-28,pose==='yawn'?'yawn':pose==='groom'?'groom':pose==='peek'?'normal':'normal');
   paw(-5,-6);paw(2,-6);
   if(pose==='groom'){const phase=Math.floor(t/185)%3;shape(['.ooo.','obbbo','occco','ooooo'],4,-15-phase);if(phase===1)rect(6,-17,2,1,C.pink);}
   if(pose==='peek'){paw(4,-12,true);rect(15,-24,2,1,C.creamShadow);}
   ctx.restore();return;
 }
 // Walking, running, airborne and interactive poses share a connected skeleton.
 const sway=Math.round(Math.sin(t/(fast?140:280))*1.6);
 tail(-19,-14,sway);
 const body=stage==='baby'?[
  '....oooooooo....','..oobbbbbbbboo..','.oblbblbbbbbbbo.','obllllllllbbbbbo','obbbbbbbbbbbbbbo','obbbbbbbccccbbbo','obbbbbbccccccbbo','olbbbbbccccccbbo','.obbbbbcccccbbo.','..oooooooooooo..'
 ]:[
  '....oooooooooo....','..oobbbbbbbbbboo..','.oblbblbbblbbbbbo.','oblllllllllbbbbbbbo','obbbbbbbbbbbbbbbbbo','olbbbbbbbccccbbbbo','olbbbbbbccccccbbbo','olbbbbbbccccccbbbo','obbbbbbbccccccbbbo','.obbbbbbcccccbbo.','..oooooooooooooo..'
 ];
 shape(body,stage==='baby'?-11:-13,stage==='baby'?-13:-15);
 const offsets=walk?[-2,1,2,-1].map((_,i)=>[-2,1,2,-1][(i+stride)%4]*(fast?1.7:1)):[0,0,0,0];
 (stage==='baby'?[-9,-5,0,4]:[-11,-6,0,4]).forEach((x,i)=>paw(Math.round(x+offsets[i]),-5-(airborne?2:walk&&((i+stride)%2===0)?1:0),airborne));
 const hx=drink?3:stage==='adult'?-3:-2,hy=drink?-16+Math.round(Math.sin(t/115)):stage==='baby'?-23:-26;
 head(hx,hy,pet?'happy':meow?'meow':feed||drink?'feed':'normal');
 if(stage==='adult'){rect(-3,-17,2,3,C.shade);rect(-7,-14,2,3,C.shade);rect(2,-17,2,2,C.shade);}
 if(pet)shape(['.pp.pp.','ppppppp','ppppppp','.ppppp.','..ppp..','...p...'],-12,-32-Math.floor((t%700)/175));
 if(drink){rect(18,-4,2,1,'#9ec6c0');rect(20,-6-Math.floor(t/120)%3,1,2,'#83b6c2');}
 if(feed)shape(['.oooo.','obbbbo','obccbo','.oooo.'],15,-6);
 if(play){
   const yy=-9-Math.floor(Math.abs(Math.sin(t/95))*6);
   shape(['.oooo.','oppppo','ophppo','opphpo','.oooo.'],18,yy);
   rect(16,yy+4,2,1,C.pink);
 }
 if(fast){rect(-23,-8,3,1,C.creamShadow);rect(-21,-5,3,1,C.creamShadow);}
 ctx.restore();
}
root.NinhoSprite={draw};
})(globalThis);
