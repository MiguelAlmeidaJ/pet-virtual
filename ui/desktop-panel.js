const host=window.ninho;
NinhoPanel.mount(document.querySelector('#panel'),{
 now:()=>Date.now(),get:()=>host.getState(),act:a=>host.action(a),command:k=>host.command(k),habitat:(a,id)=>host.habitat(a,id),rename:n=>host.rename(n),setting:(k,v)=>host.setting(k,v),subscribe:fn=>host.onState(fn),subscribeMotion:fn=>host.onMotion(fn)
});
