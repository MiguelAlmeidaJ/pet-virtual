const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png'};
const allowed=new Set(['ui/demo.html','ui/demo.css','ui/styles.css','ui/demo.js','ui/sprite.js','ui/panel.js','core/engine.js']);
http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'){res.writeHead(302,{Location:'/ui/demo.html'});return res.end();}const relative=pathname.replace(/^\//,'');
 if(!allowed.has(relative)){res.writeHead(404);return res.end('Not found');}
 const file=path.join(root,relative);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain'});fs.createReadStream(file).pipe(res);
}).listen(4173,'127.0.0.1',()=>console.log('Demonstração: http://127.0.0.1:4173/ui/demo.html'));
