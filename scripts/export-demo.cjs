const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
let html=read('ui/demo.html');
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,p)=>'<style>\n'+read('ui/'+p)+'\n</style>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,p)=>'<script>\n'+read(path.posix.normalize('ui/'+p)).replace(/<\/script/gi,'<\\/script')+'\n</script>');
fs.writeFileSync(process.argv[2]||path.join(root,'Ninho_Pet_Demo.html'),html);
