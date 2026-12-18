/* Original pixel-art character. Canvas drawing, no external artwork. */
(function(root){
"use strict";
const C={ink:'#593D43',shade:'#B65F49',orange:'#E99572',light:'#F4B08A',cream:'#FFF0CE',creamShadow:'#E9C6AB',pink:'#E58C9A',eye:'#50323A'};
function draw(canvas, options = {}) {
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const t=options.time||0, stage=options.stage||'baby', pose=options.pose||'idle', direction=options.direction===-1?-1:1;
  const size=stage==='baby'?0.85:stage==='young'?1.02:1.16;
  const sleep=pose==='sleep', lying=sleep||pose==='lie', airborne=pose==='jump'||pose==='fall', meow=pose==='meow', walk=pose==='walk', play=pose==='play', feed=pose==='feed', pet=pose==='pet';
  const step=walk?Math.floor(t/135)%4:0;
  const bob=walk?([0,-1,0,-1][step]):play?-Math.abs(Math.sin(t/115))*7:pet?-1:Math.round(Math.sin(t/600)*0.6);
  const scale=Math.max(1,Math.floor(Math.min(w/52,h/48)*size)); // integer scale for crisp pixels
  const ox=Math.round(w/2), oy=options.groundAligned?h+(lying?0:3):Math.round(h*0.835);
  const rect=(x,y,a,b,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,a,b);};
  function shape(rows,x,y,palette){ rows.forEach((row,ry)=>{let last='',from=0;for(let i=0;i<=row.length;i++){const c=row[i]||'.';if(c!==last){if(last!=='.'&&last&&palette[last])rect(x+from,y+ry,i-from,1,palette[last]);last=c;from=i;}}});}
  const p={o:C.ink,s:C.shade,b:C.orange,l:C.light,c:C.cream,h:C.creamShadow,p:C.pink,e:C.eye};
  ctx.save();ctx.translate(ox,oy);ctx.scale(scale*direction,scale);ctx.translate(0,bob);
  ctx.fillStyle='rgba(67,39,44,.15)';ctx.fillRect(-17,0-bob,34,2);ctx.fillRect(-13,2-bob,26,1);
  if(lying){
    shape(['........ooooooo........','.....ooobbbbbboooo.....','...oobblbbbbbbbbbooo...','..obblbbbbbbbbbbbbbo...','.obbbbbbbbbbbbbbbbbooo.','obbbbbbbbbbbbbbbbbbbbo.','obbccccccccccccccccbbo.','.oohccccccccccccccchoo.','...oooooooooooooooo....'], -20,-9,p);
    shape(['.oo......oo..','obbo....obbo.','obpbo..obpbo.','obbbboobbbbo.','obbllllllllo.','oblllllllbbo.','olcccccclbbo.','olcceececlbo.','obccppcccbbo.','.oobccccboo..','...oooooo....'],5,-12,p);
    if(!sleep){rect(9,-6,1,2,C.eye);rect(14,-6,1,2,C.eye);}
    else{rect(14,-17,5,1,C.cream);rect(17,-18,2,1,C.cream);rect(13,-19,5,1,C.cream);}
    ctx.restore();return;
  }
  // Tail with an animated tip behind torso.
  const sway=Math.round(Math.sin(t/280)*1.6);
  shape(['..ooo..','.obbo..','obllbo.','oblbbo.','obbbo..','obbo...','.obbo..','..obboo','...oooo'],-19,-14+sway,p);
  // Body proportion changes with life stage.
  const body=stage==='baby' ? [
    '....oooooooo....','..oobbbbbbbboo..','.oblbblbbbbbbbo.','obllllllllbbbbbo','obbbbbbbbbbbbbbo','obbbbbbbccccbbbo','obbbbbbccccccbbo','olbbbbbccccccbbo','.obbbbbcccccbbo.','..oooooooooooo..'
  ] : [
    '....oooooooooo....','..oobbbbbbbbbboo..','.oblbblbbblbbbbbo.','oblllllllllbbbbbbbo','obbbbbbbbbbbbbbbbbo','olbbbbbbbccccbbbbo','olbbbbbbccccccbbbo','olbbbbbbccccccbbbo','obbbbbbbccccccbbbo','.obbbbbbcccccbbo.','..oooooooooooooo..'
  ];
  const bx=stage==='baby'?-11:-13,by=stage==='baby'?-13:-15;
  shape(body,bx,by,p);
  // Paws: alternating stride.
  const offsets=walk?[-2,1,2,-1].map((_,i)=>[-2,1,2,-1][(i+step)%4]):[0,0,0,0];
  (stage==='baby'?[-9,-5,0,4]:[-11,-6,0,4]).forEach((x,i)=>shape(['obbo','occo','oooo'],x+offsets[i],-5-(airborne?2:walk&&((i+step)%2===0)?1:0),p));
  // Rounded head, unique ears, cream muzzle and cheek markings.
  const hx=stage==='adult'?-3:-2,hy=stage==='baby'?-23:-26;
  shape([
    '..oo.........oo..',
    '.obbo.......obbo.',
    '.obpbo.....obpbo.',
    '.oblpbo...obplbo.',
    '.obbbbooooobbbbo.',
    'obblbllllllllbbo',
    'obllllllllllllbo',
    'olllbblllbblllbo',
    'olllllllllllllbo',
    'olllllllllllllbo',
    'olccclllllccclbo',
    'olccccccccccclbo',
    'obcccccccccccboo',
    '.obcccccccccbo..',
    '..oobbbbbbboo...',
    '....ooooooo.....'
  ],hx,hy,p);
  const blink=pet||((t%3600)>3430);
  if(blink){rect(hx+3,hy+9,3,1,C.eye);rect(hx+10,hy+9,3,1,C.eye);}
  else {rect(hx+3,hy+8,2,3,C.eye);rect(hx+11,hy+8,2,3,C.eye);rect(hx+3,hy+8,1,1,'#FFF4DF');rect(hx+11,hy+8,1,1,'#FFF4DF');}
  rect(hx+7,hy+10,2,1,C.eye);rect(hx+8,hy+11,1,1,C.eye);rect(hx+6,hy+12,4,meow?3:1,feed||meow?'#AD5764':C.ink);
  rect(hx+1,hy+11,2,1,C.pink);rect(hx+13,hy+11,2,1,C.pink);
  if(stage==='adult'){rect(-3,-17,2,3,C.shade);rect(-7,-14,2,3,C.shade);rect(2,-17,2,2,C.shade);}
  if(pet){shape(['.pp.pp.','ppppppp','ppppppp','.ppppp.','..ppp..','...p...'],-12,-32-Math.floor((t%700)/175),p);}
  if(feed){shape(['.oooo.','obbbbo','obccbo','.oooo.'],15,-6,p);}
  ctx.restore();
}
root.NinhoSprite={draw};
})(globalThis);
