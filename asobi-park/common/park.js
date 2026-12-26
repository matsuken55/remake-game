(()=>{
'use strict';
if(window.ParkRank)return;
const src=document.currentScript.src,base=new URL('../',src),css=document.createElement('link');
css.rel='stylesheet';css.href=new URL('rank.css',src);document.head.append(css);
const info={
 'fifty-fifty':['50:50',{normal:'水分け'},50000],
 'season-pairs':['もりのペア便',{easy:'やさしい',normal:'ふつう',hard:'むずかしい'},500],
 'penguin-search':['ペンギン、どこいった！？',{normal:'ペンギン探し',hard:'難易度高'},76]
};
const game=document.body.dataset.parkGame,host=location.hostname;
const endpoint='https://ranking.redaatore.net/v1/api.php',live=['jibunpiece.redaatore.net','matsuken55.github.io'].includes(host);
const home=host==='jibunpiece.redaatore.net'?'/park#games':new URL('index.html',base);
for(const a of document.querySelectorAll('[data-park-home]'))a.href=home;
function key(id,mode){return 'park.extra.1.'+id+'.'+mode}
function records(id,mode){try{let a=JSON.parse(localStorage.getItem(key(id,mode)));if(Array.isArray(a))return a.filter(r=>Number.isInteger(r.score)&&r.at>0).slice(0,15)}catch{}return []}
const fmt=(id,v)=>id==='fifty-fifty'?'誤差 '+((50000-v)/1000).toFixed(3)+'%':v+(id==='penguin-search'?' 問':' 点');
let round=null;
function finish({mode,score,stage=0}){
 if(!info[game]||!Object.hasOwn(info[game][1],mode)||!Number.isInteger(score)||score<0||score>(game==='penguin-search'&&mode==='hard'?35:info[game][2])||stage!==(game==='season-pairs'?2:0))return;
 round={mode,score,at:Date.now(),id:globalThis.crypto?.randomUUID?.(),state:'new',name:'',note:''};
 let a=records(game,mode);a.push({score,at:round.at});a.sort((a,b)=>b.score-a.score||b.at-a.at);
 try{localStorage.setItem(key(game,mode),JSON.stringify(a.slice(0,15)))}catch{round.unsaved=true}
 return a[0].score;
}
function el(tag,cl,txt){let n=document.createElement(tag);n.className='px-'+cl;if(txt!==undefined)n.textContent=txt;return n}
async function request(url,body){
 let c=new AbortController(),timer=setTimeout(()=>c.abort(),8500);
 try{
 const res=await fetch(url,{signal:c.signal,credentials:'omit',redirect:'error',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await res.json();if(!res.ok||data.ok!==true)throw Object.assign(Error(data.error),{status:res.status});return data;
 }finally{clearTimeout(timer)}
}
function open(prefer,id=game){
 if(!info[id]||document.querySelector('.px-board'))return;
 const [title,modes]=info[id],r=id===game?round:null;
 let mode=Object.hasOwn(modes,prefer)?prefer:r?.mode||'normal',serial=0,local=!live,busy=false,connected=false;
 const d=el('dialog','board');d.setAttribute('aria-label',title+'のランキング');
 d.innerHTML='<div class="px-head"><b>🏆 ランキング</b><button class="px-close" aria-label="閉じる">×</button></div><strong class="px-title"></strong><div class="px-tabs"></div><div class="px-result"></div><div class="px-options"></div><p class="px-msg" role="status"></p><ol class="px-list"></ol><button class="px-back">閉じる</button>';
 const $=s=>d.querySelector('.px-'+s);$('title').textContent=title;
 d.onclose=()=>{serial++;d.remove()};d.oncancel=e=>{if(busy)e.preventDefault()};$('close').onclick=$('back').onclick=()=>d.close();
 function buttons(target,opts,val,handler){
   $(target).replaceChildren();for(let [k,v] of Object.entries(opts)){
    let b=el('button','tab',v);b.setAttribute('aria-pressed',String(k===val));b.onclick=()=>{if(!busy)handler(k)};$(target).append(b)
   }
 }
 const board=()=>({gameId:id,mode,stage:0});
 function display(){
  const box=$('result');box.replaceChildren();box.hidden=!r||r.mode!==mode;
  for(const b of d.querySelectorAll('button'))b.disabled=busy;
  if(box.hidden)return;
  box.append(el('strong','your','今回の記録　'+fmt(id,r.score)));
  if(r.unsaved)box.append(el('p','note','端末に保存できませんでした。'));
  if(r.note)box.append(el('p','note',r.note));
  if(local||!connected||!r.id||r.state==='done')return;
  const f=el('form','form'),n=el('input','input'),b=el('button','submit',busy?'送信中':r.state==='retry'?'再送':'登録');
  n.placeholder='ニックネーム';n.setAttribute('aria-label','ニックネーム');n.maxLength=12;n.autocomplete='off';n.required=true;n.value=r.name;
  n.disabled=busy||r.state==='retry';n.oninput=()=>r.name=n.value;b.disabled=busy;b.type='submit';f.append(n,b);
  box.append(el('p','note','登録は任意です。名前と記録は公開されます。本名や連絡先は使わず、12文字以内で入力してください。'),f);
  f.onsubmit=async e=>{
   e.preventDefault();if(busy||r.state==='done')return;
   if(r.state!=='retry')r.name=n.value.normalize('NFKC').trim();
   if(!/^[\p{L}\p{N}ー][\p{L}\p{M}\p{N} ー・_.!?☆★-]{0,11}$/u.test(r.name)){r.note='文字か数字で始まる名前を入力してください。';display();$('input').focus();return}
   busy=true;r.note='';display();
   try{
    const v=await request(endpoint,{...board(),name:r.name,score:r.score,requestId:r.id});
    if(!['published','pending'].includes(v.status)||typeof v.replayed!=='boolean')throw Error();
    r.state='done';r.note=v.status==='published'?'登録しました。':'受け付けました。掲載は確認待ちです。';
   }catch(e){
    r.state='retry';r.note='送信結果を確認できません。同じ記録を再送できます。';
    if(e.message==='invalid_name'){r.state='new';r.note='名前を変えてください。'}
    else if(e.status===429)r.note='少し待って再送してください。';
    else if(e.message==='duplicate'||[409,422].includes(e.status)){r.state='done';r.note='重複または受付対象外の記録です。'}
   }finally{busy=false;display();if(r.state==='done')load()}
  }
 }
 async function load(){
  const seq=++serial;connected=false;
  buttons('tabs',modes,mode,k=>{mode=k;load()});
  buttons('options',live?{global:'みんな',device:'この端末',refresh:'更新'}:{device:'この端末'},local?'device':'global',k=>{if(k!=='refresh')local=k==='device';load()});
  display();$('list').replaceChildren();$('msg').textContent='読み込み中…';
  let rows=[],msg='';
  if(!local)try{
   const p=board(),data=await request(endpoint+'?'+new URLSearchParams({...p,period:'all'}));
   if(seq!==serial)return;
   if(data.metric!=='score'||Object.keys(p).some(k=>data[k]!==p[k])||!Array.isArray(data.rankings)||data.rankings.some((r,i)=>!Number.isSafeInteger(r.score)||r.rank!==i+1||typeof r.name!=='string'))throw Error();
   rows=data.rankings.slice(0,15);connected=true;display()
  }catch(e){if(seq!==serial)return;msg='共通ランキングに接続できないため、端末の記録を表示中です。';}
  if(!connected)rows=records(id,mode).map(r=>({...r,name:new Date(r.at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}));
  $('msg').textContent=msg+(rows.length?(connected?'みんなの上位15件':'この端末の上位15件'):'まだ記録がありません。');
  rows.forEach((v,i)=>{let li=el('li','row');li.append(el('b','pos',i+1),el('span','name',v.name),el('b','score',fmt(id,v.score)));$('list').append(li)})
 }
 document.body.append(d);d.showModal();load()
}
window.ParkRank=Object.freeze({finish,open,reset:()=>round=null,best:(mode='normal')=>records(game,mode)[0]?.score});
document.addEventListener('click',e=>{let btn=e.target.closest('[data-extra-rank]');if(btn)open(null,btn.dataset.extraRank||game)});
if(location.hash==='#rank'&&game)open();
})();
