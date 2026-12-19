/* Original tiny pixel-art furniture and toys. */
(function(root){
'use strict';
const palette={o:'#62464a',d:'#995e4b',b:'#c7785b',l:'#e7a27e',c:'#f9d7a8',h:'#bfa484',w:'#fff0d3',s:'#7f9c97',t:'#9ec6c0',u:'#c4e5df',p:'#d9939c',k:'#82563a',n:'#b38354',a:'#557f8c'};
function draw(canvas,id,data={}){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,t=data.time||0;
 ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);
 const scale=Math.max(1,Math.floor(Math.min(w/(id==='bed'?45:30),h/21)));
 ctx.save();ctx.translate(Math.round(w/2),Math.round(h-2));ctx.scale(scale,scale);
 function r(x,y,a,b,color){ctx.fillStyle=color;ctx.fillRect(x,y,a,b);}
 function shape(rows,x,y){rows.forEach((line,j)=>{let last='',from=0;for(let i=0;i<=line.length;i++){const ch=line[i]||'.';if(ch!==last){if(last&&last!=='.'&&palette[last])r(x+from,y+j,i-from,1,palette[last]);last=ch;from=i;}}});}
 function shadow(width){r(-width/2,-1,width,1,'rgba(80,50,53,.21)');}
 if(id==='food'||id==='water'){
   shadow(25);
   // Warm terracotta or teal ceramic; rim and contents have distinct readable silhouettes.
   shape(['......oooooooooooo......','...oooccccccccccccooo...','..occcccccccccccccccco..','.occcccccccccccccccccco.','occcccccccccccccccccccco','obbbbbbbbbbbbbbbbbbbbbbo','.obbbbbbbbbbbbbbbbbbbbo.','.obbbbbbbbbbbbbbbbbbbbo.','..obbbbbbbbbbbbbbbbbbo..','..oddddddddddddddddddo..','...oooooooooooooooooo...'],-12,-12);
   if(id==='water'){
     r(-10,-7,20,3,palette.s);r(-9,-5,18,2,palette.a);r(-10,-9,20,1,palette.u);
     if(data.stock>0){r(-9,-10,18,3,palette.t);r(-6,-10,12,1,palette.u);r(-3+Math.round(Math.sin(t/250)*2),-9,6,1,palette.w);}
     else r(-8,-9,16,2,palette.h);
   }else{
     r(-9,-10,18,3,palette.h);
     const portions=Math.min(4,Math.max(0,data.stock||0));
     for(let i=0;i<portions;i++){const x=-8+i*4;r(x,-10,3,2,palette.k);r(x+1,-10,1,1,palette.n);r(x+2,-8,2,1,palette.k);}
   }
   if(data.active)r(-1,-15,2,2,palette.p);
 }else if(id==='bed'){
   shadow(40);
   shape(['...........ooooooooooooooo...........','.......ooooopppppppppppppoooooo......','.....ooppppppppppppppppppppppppoo....','...oopppccccccccccccccccccccppppoo...','..opppccccccccccccccccccccccccppppo..','.opppccccccccccccccccccccccccccppppo.','opppccccccccccccccccccccccccccccppppo','opppccccccccccccccccccccccccccccppppo','opppppccccccccccccccccccccccccppppppo','.oppppppppppppppppppppppppppppppppo.','..oddddddddddddddddddddddddddddddo..','....oooooooooooooooooooooooooooo....'],-18,-13);
   r(-13,-6,26,1,palette.w);r(-10,-8,20,1,palette.c);
   r(-15,-9,2,2,palette.l);r(13,-9,2,2,palette.l);
 }else if(id==='ball'){
   shadow(17);
   ctx.save();ctx.translate(0,-8);if(data.rolling)ctx.rotate(t/78);
   shape(['.....ooooo.....','...ooolllooo...','..ollllbblllo..','.olllbbllllllo.','olllbbllllbbbbo','ollbbllllbbllbo','olbbllllbbllllo','oblllllbblllllo','olllllbbllllbbo','ollllbbllllbbbo','.ollbbllllbbbo.','..obbbbbbbbbo..','...ooooooooo...'],-7,-7);
   ctx.restore();
   if(data.active){r(-10,-18,2,1,palette.l);r(9,-16,2,1,palette.l);}
 }
 ctx.restore();
}
root.NinhoProps={draw};
})(globalThis);
