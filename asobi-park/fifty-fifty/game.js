(()=>{
const $=id=>document.getElementById(id),button=$('hold'),tank=document.querySelector('.tank'),tips=$('result'),intro=tips.innerHTML,post=$('post'),retry=$('retry');
let state='ready',start,amount=0,source;
function paint(v){[100-v,v].forEach((x,i)=>$('fill'+i).setAttribute('transform','translate(0,'+(274-1.79*x)+')'))}
function best(){const n=ParkRank.best();$('best').textContent=n==null?'―':'誤差 '+((50000-n)/1000).toFixed(3)+'%'}
function begin(s){if(state!=='ready')return;source=s;window.ParkRank.reset();state='run';start=performance.now();tank.classList.add('running');button.classList.add('running');button.textContent='ここだと思ったら離す！';tick()}
function advance(){
 const t=(performance.now()-start)/1000;
 amount=Math.min(99.85,t<42/19.4?t*19.4:42+(t-42/19.4)*8.5);paint(amount)
}
function tick(){if(state!=='run')return;advance();if(amount>=99.85)end();else requestAnimationFrame(tick)}
function end(s){
 if(state!=='run'||(s!=null&&source!==s))return;
 advance();state='settle';button.classList.remove('running');tank.classList.remove('running');tank.classList.add('tail');button.textContent='最後のしずく…';
 [.085,.10,.12].forEach((v,i)=>setTimeout(()=>{amount=Math.min(100,amount+v);paint(amount)},i*145+105));
 setTimeout(()=>{tank.classList.remove('tail');button.textContent='判定中…'},435);setTimeout(judge,1155)
}
function judge(){
 state='result';const right=Math.round(amount*1000),err=Math.abs(right-50000),grade=err<=50?'PERFECT！':err<=200?'GREAT！':err<=500?'GOOD！':err<=1000?'CLOSE！':'もうひといき！';
 $('numbers').hidden=false;[100000-right,right].forEach((n,i)=>$('numbers').children[i].textContent=(n/1000).toFixed(3)+'%');
 tips.firstElementChild.textContent=grade+'　誤差 '+(err/1000).toFixed(3)+'%';tips.lastElementChild.textContent=err<=50?'おみごと！ ほとんどぴったり。':right>50000?'次は少し早めに離してみよう。':'あと少し長めに押してみよう。';
 ParkRank.finish({mode:'normal',score:50000-err});best();button.hidden=true;retry.hidden=post.hidden=false;retry.focus({preventScroll:true})
}
retry.onclick=()=>{state='ready';paint(0);tips.innerHTML=intro;$('numbers').hidden=post.hidden=retry.hidden=true;button.hidden=false;button.textContent='長押しで水を注ぐ';button.focus({preventScroll:true})};
button.onpointerdown=e=>{if(e.button||state!=='ready')return;e.preventDefault();button.setPointerCapture(e.pointerId);begin(e.pointerId)};
button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>end(e.pointerId);
button.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{if(e.code!=='Space'||document.querySelector('dialog[open]')||e.target.closest('[data-extra-rank]'))return;e.preventDefault();if(!e.repeat){if(state==='result')retry.click();else begin('key')}});
window.addEventListener('keyup',e=>{if(e.code==='Space')end('key')});
window.addEventListener('blur',()=>end());document.addEventListener('visibilitychange',()=>{if(document.hidden)end()});
paint(0);best()
})();
