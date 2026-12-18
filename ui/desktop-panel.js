const host=window.ninho;
NinhoPanel.mount(document.querySelector('#panel'),{
 now:()=>Date.now(),get:()=>host.getState(),act:a=>host.action(a),rename:n=>host.rename(n),setting:(k,v)=>host.setting(k,v),subscribe:fn=>host.onState(fn)
});
