'use strict';
(() => {
 const $ = id => document.getElementById(id);
 const {names,kinds,rewards,values,animal,matches,label,score,deal,outcome,play,think} = ForestPost;
 const title = {easy:'やさしい',normal:'ふつう',hard:'むずかしい'};
 const dialog=$('dialog');
 const box = {get(k,d){try{return JSON.parse(localStorage.getItem('forestpost.1.'+k))??d;}catch{return d;}},set(k,v){try{localStorage.setItem('forestpost.1.'+k,JSON.stringify(v))}catch{}}};
 const whoName = who => who?'あいて':'あなた';
 const modeInput=()=>document.querySelector('[name=mode]:checked').value;
 const cardPic=c=>'<svg class="pic" aria-hidden="true" viewBox="0 0 120 151"><use href="#c'+c+'"/></svg>';
 const gift=k=>'<svg class="gift" aria-hidden="true" viewBox="0 0 34 34"><use href="#g'+k+'"/></svg>';
 const stat=m=>{const stats=box.get('results.'+m,{});return ['best','won','lost','tie'].reduce((o,k)=>({...o,[k]:Number.isSafeInteger(stats[k])&&stats[k]>=0?stats[k]:0}),{})};
 let audio, soundOn=box.get('fx',true);
 function sfx(t){
   if(!soundOn)return;
   try{
     audio??=new (window.AudioContext||window.webkitAudioContext)();
     if(audio.state==='suspended')audio.resume().catch(()=>{});
     const n=audio.currentTime, s=audio.createOscillator(), a=audio.createGain();
     const [from,to,duration]={tap:[420,240,.05],pair:[380,1020,.125],bonus:[410,1440,.22],deal:[200,90,.06]}[t];
     s.type='sine';s.frequency.setValueAtTime(from,n);s.frequency.exponentialRampToValueAtTime(to,n+duration);
     a.gain.setValueAtTime(.001,n);a.gain.exponentialRampToValueAtTime(.055,n+.005);a.gain.exponentialRampToValueAtTime(.001,n+duration);
     s.connect(a).connect(audio.destination);s.start(n);s.stop(n+duration+.02);
   }catch{}
 }
 function syncSound(){
   document.querySelectorAll('[data-act=sound]').forEach(b=>{b.setAttribute('aria-pressed',String(soundOn));b.textContent=soundOn?'音あり':'音なし';});
 }
 function syncBest(){
   const m=modeInput(), st=stat(m);
   $('best').textContent='ベスト '+(st.won+st.lost+st.tie?st.best:'—')+' 点　 '+st.won+'勝 '+st.lost+'敗 '+st.tie+'分';
   box.set('mode',m);
   document.body.dataset.mode=m;
 }
 let game,mode,totalRounds,round,phase='home',selected=null,shown=null,scores=[0,0],log='',timer=0,notice=0,blockClick=false,pressTimer,tipTimer;
 function wait(fn,ms){
   clearTimeout(timer);
   const launch=()=>{if(dialog.open||document.hidden){timer=setTimeout(launch,120);return;}fn()};
   timer=setTimeout(launch,ms);
 }
 function screen(id){
   for(const x of ['game','home','result'])$(x).hidden=x!==id;
   clearTimeout(pressTimer);clearTimeout(timer);clearTimeout(tipTimer);
   $('status').hidden=true;
   window.scrollTo(0,0);
 }
 function home(){
   if(dialog.open)dialog.close();
   phase='home';screen('home');syncBest();syncSound();game=null;
 }
 function begin(n=2){
   if(dialog.open)dialog.close();
   window.ParkRank?.reset();mode=modeInput();totalRounds=n;round=0;scores=[0,0];
   nextRound();
 }
 function nextRound(){
   round++;game=deal();selected=null;shown=null;screen('game');
   clearTimeout(notice);$('celebrate').textContent='';$('celebrate').className='';
   log=round===1?'得点を押すと集めたカードを確認できるよ':'前半の得点　あなた '+scores[0]+'点・あいて '+scores[1]+'点';
   phase=round===1?'hand':'cpu';
   sfx('deal');render();
   if(phase==='cpu')wait(()=>cpu(false),650);
 }
 function showDialog(heading,body,back='とじる'){
   $('inside').innerHTML='<h2 id="dlg-title">'+heading+'</h2>'+body;
   $('back').textContent=back;
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function inspection(c){
   showDialog(names[animal(c)]+'　'+(animal(c)+1)+'番','<div class="inspection">'+cardPic(c)+'</div><p>'+kinds[c%4]+'　'+values[c%4]+'点</p>');
 }
 function help(){
   const sample=[34,35,29].map(c=>cardPic(c)).join('');
   showDialog('遊び方','<div class="sample">'+sample+'</div><div class="guide">'+
    '<strong>同じ番号のどうぶつを探そう</strong><p>例えば上のキツネは、2枚とも9番。ペアで取れば花の3点と星の5点で8点になるよ。</p>'+
    '<ol><li>手元から1枚選んで、同じ番号の場のカードを押そう。合うカードが2枚なら好きな方を、3枚なら全部取れるよ。</li>'+
    '<li>合う番号がなければ「場に置く」を押そう。</li>'+
    '<li>続けて山から1枚引いて、同じようにペアを探そう。終わるとあいての番だよ。</li></ol>'+
    '<strong>届け物で得点が変わるよ</strong><div class="values">'+kinds.map((k,i)=>'<span>'+gift(i)+k+' '+values[i]+'点</span>').join('')+'</div>'+
    '<p>同じ届け物を3枚集めるごとに<b>＋4点</b>。同じどうぶつを4枚集めれば、さらに<b>＋8点</b>！ 集めたカードは得点を押すと見られるよ。</p>'+
    '<strong>勝負の決め方</strong><p>ふたりが8枚ずつ手元のカードを出したら、1ラウンド終了。残った山や場のカードは数えないよ。集め直して先攻を交代し、2ラウンドの合計点で勝負。練習は1ラウンドだけで、成績やランキングには残らないよ。</p></div>');
 }
 function bonusLines(s){
   return '<div class="bonuses">'+s.bonuses.map((n,i)=>n?'<span>'+rewards[i]+(n>1?' ×'+n:'')+'　＋'+n*(i===4?8:4)+'点</span>':'').join('')+'</div>';
 }
 function collection(who){
   const cards=game.stacks[who], s=score(cards);
   showDialog(whoName(who)+'の届け物','<div class="guide"><b>このラウンド　'+s.points+'点</b><p>カード '+s.base+'点 ・ ボーナス '+(s.points-s.base)+'点</p>'+bonusLines(s)+
     '<div class="values">'+kinds.map((k,i)=>'<span>'+gift(i)+k+' '+s.items[i]+'枚</span>').join('')+'</div>'+
     '<div class="owned">'+cards.slice().sort((a,b)=>a-b).map(c=>'<span aria-label="'+label(c)+'">'+cardPic(c)+'</span>').join('')+'</div>'+
     (cards.length?'':'<p>カードを取るとここに並ぶよ。</p>')+'<p>届け物が同じカード3枚ごとに＋4点、どうぶつが同じカード4枚で＋8点。</p></div>');
 }
 function explainExit(){
   showDialog('タイトルに戻る？','<p>進行中の勝負は保存されません。</p><button class="gold wide" type="button" data-act="quit">タイトルに戻る</button>','勝負を続ける');
 }
 function announce(text,cpuTurn=false){
   clearTimeout(notice);
   const el=$('celebrate');
   el.className='';el.textContent=text;
   void el.offsetWidth;
   el.className=cpuTurn?'pop blue':'pop';
   notice=setTimeout(()=>el.className='',1060);
 }
 function say(text){
   clearTimeout(tipTimer);$('status').hidden=false;$('status').textContent=text;
   tipTimer=setTimeout(()=>$('status').hidden=true,1700);
 }
 function points(who){
   const pile=game.stacks[who], s=score(pile), total=scores[who]+s.points;
   return '<span class="name">'+(who?'あいて':'あなた')+' <small>'+pile.length+'枚</small></span>'+
     '<strong>'+total+'<small>点</small></strong>'+
     '<span class="meters">'+s.items.map((v,k)=>'<span>'+gift(k)+v+'</span>').join('')+'</span>';
 }
 function btn(act,label,cls=''){
   return '<button type="button" data-act="'+act+'" class="'+cls+'">'+label+'</button>';
 }
 function render(){
   const isHand=phase==='hand', fromHand=phase==='choose', choosing=fromHand||phase==='drawn';
   const m=choosing?matches(game.table,selected):[];
   $('game').dataset.phase=phase;
   const labels={hand:'あなたの番',choose:'あなたの番',draw:'あなたの番',drawn:'あなたの番',cpu:'あいての番',cpuCard:'あいての番',wait:'集計中'};
   $('round').textContent=totalRounds===1?'練習':'ラウンド '+round+' / 2';
   $('turn').textContent=labels[phase];
   $('mine').innerHTML=points(0);$('theirs').innerHTML=points(1);
   $('cpuLeft').textContent='あいての手元　'+game.hands[1].length+'枚 ・ '+title[mode];
   $('deck').disabled=phase!=='draw';$('deck').setAttribute('aria-label','山から引く　残り'+game.deck.length+'枚');
   $('remaining').textContent='山 '+game.deck.length;
   $('current').innerHTML=shown===null?'<span>今回の<br>カード</span>':cardPic(shown);
   $('current').setAttribute('aria-label',shown===null?'今回のカード':label(shown));
   const fieldWho=phase==='cpuCard'?1:0;
   const current=phase==='cpuCard'?shown:selected;
   const pickable=fromHand||isHand;
   const displayCard=(c,hand)=>{
     const marked=hand?fromHand&&c===selected:(choosing&&m.includes(c)||phase==='cpuCard'&&current!==null&&animal(current)===animal(c));
     const valid=hand?pickable:choosing&&m.includes(c);
     const canPair=hand&&isHand&&matches(game.table,c).length;
     const gain=marked&&!hand&&phase!=='cpuCard'?outcome(game,fieldWho,current,c).gain:null;
     const note=canPair?'・ペアにできる':gain?'・取ると'+gain+'点':'';
     return '<button type="button" class="card'+(marked?' target':'')+(canPair?' hint':'')+'" aria-disabled="'+!valid+'" '+(valid?'':'tabindex="-1"')+' data-card="'+c+'" data-loc="'+(hand?'hand':'field')+'" aria-label="'+label(c)+note+'">'+cardPic(c)+(gain?'<span class="add">＋'+gain+'</span>':'')+'</button>';
   };
   $('field').innerHTML=game.table.map(c=>displayCard(c,false)).join('')||'<p>場のカードはありません</p>';
   $('field').dataset.count=game.table.length>12?'many':game.table.length>10?'third':game.table.length>8?'ten':'few';
   $('hand').innerHTML=game.hands[0].map(c=>displayCard(c,true)).join('')||'<p>手元のカードを出し切ったよ！</p>';
   let lead,action='';
   if(isHand){
     const found=game.hands[0].some(c=>matches(game.table,c).length);
     lead='手元から1枚選ぼう';
     action=found?'黄色の枠はペアにできるよ':'好きな1枚を場に置こう';
   }else if(choosing){
     const a=animal(selected);
     lead=(a+1)+'番の'+names[a]+'を'+(m.length?'選ぼう':'場へ');
     if(!m.length)action=btn('place','場に置く','gold');
     else if(m.length===3)action=btn('all','ぜんぶ取る','gold');
     else action='<span>'+(m.length===2?'どちらか1枚':'光る方を押そう')+'</span>';
     if(fromHand)action+=btn('cancel','選び直す','ice');
   }else if(phase==='draw'){lead='続けて山から1枚';action=btn('draw','山から引く','gold')}
   else if(phase==='cpuCard'){lead='あいてが'+(animal(shown)+1)+'番を出したよ';action=names[animal(shown)]+'の'+kinds[shown%4]}
   else if(phase==='wait'){lead='ラウンド終了';action='得点を集計中…';}
   else {lead='あいての番';action='カードを選んでいるよ…'}
   $('lead').textContent=lead;
   $('action').innerHTML=action;
   $('log').textContent=log;
 }
 function choose(c){
   if(phase!=='hand'&&phase!=='choose')return;
   const inHand=game.hands[0].includes(c);
   if(!inHand)return;
   if(selected===c){cancel();return;}
   phase='choose';selected=c;shown=c;sfx('tap');render();
 }
 function cancel(){
   if(phase!=='choose')return;
   phase='hand';selected=null;shown=null;sfx('tap');render();
 }
 function draw(){
   if(phase!=='draw')return;
   phase='drawn';selected=game.deck.at(-1);shown=selected;sfx('deal');render();
 }
 function handleCapture(who,c,t,drawn){
   const r=play(game,who,c,t,drawn);
   const what=whoName(who)+'　'+names[animal(c)];
   const extra=r.bonuses.join('・');
   log=what+(r.taken.length?' '+r.taken.length+'枚　＋'+r.gain+'点':'を場に置いたよ');
   if(extra)log+='　'+extra;
   if(r.taken.length){
     announce((extra?extra+'　':'')+'＋'+r.gain+'点',Boolean(who));
     sfx(extra?'bonus':'pair');
   }else sfx('deal');
   shown=null;selected=null;
 }
 function pick(t){
   if(phase!=='choose'&&phase!=='drawn')return;
   const m=matches(game.table,selected);
   if(m.length?!m.includes(t):t!==null)return;
   const drawn=phase==='drawn';
   handleCapture(0,selected,t,drawn);
   if(drawn)nextPlayer(1);
   else {phase='draw';render()}
 }
 function cpu(drawFromDeck){
   if(phase!=='cpu')return;
   const {c,t}=think(game,mode,drawFromDeck?game.deck.at(-1):null);
   shown=c;phase='cpuCard';render();
   wait(()=>{
     handleCapture(1,c,t,drawFromDeck);
     if(drawFromDeck)nextPlayer(0);
     else {phase='cpu';render();wait(()=>cpu(true),460)}
   },610);
 }
 function nextPlayer(who){
   if(!game.hands[0].length&&!game.hands[1].length){
     phase='wait';render();wait(endRound,930);return;
   }
   phase=who?'cpu':'hand';render();
   if(who)wait(()=>cpu(false),460);
 }
 function endRound(){
   if(phase!=='wait')return;
   const now=game.stacks.map(score);
   scores=scores.map((v,i)=>v+now[i].points);
   const final=round===totalRounds, ranked=final&&totalRounds===2;
   phase=final?'finished':'between';
   const won=scores[0]>scores[1], tied=scores[0]===scores[1];
   let record='';
   if(ranked){
     const st=stat(mode);
     st[tied?'tie':won?'won':'lost']++;
     if(scores[0]>st.best){record='自己ベスト更新！';st.best=scores[0]}
     else record='自己ベスト '+st.best+'点';
     box.set('results.'+mode,st);
   }
   screen('result');
   const heading=!final?'前半終了！':tied?'引き分け！':won?'あなたの勝ち！':'あいての勝ち！';
   const summary=now.map((a,i)=>'<div class="ice final-score"><b>'+whoName(i)+'</b><strong>'+scores[i]+'<small> 点</small></strong><span>今回 '+a.points+'点</span></div>').join('');
   $('result').innerHTML='<img src="logo.svg" class="logo" width="610" height="120" alt="もりのペア便"><div class="panel finish"><p>'+title[mode]+' ・ '+(ranked?'2ラウンド合計':final?'練習':'ラウンド 1 / 2')+'</p><h2>'+heading+'</h2>'+
     '<div class="versus">'+summary+'</div><div class="details">今回集めたカード '+game.stacks[0].length+'枚 ・ ボーナス '+(now[0].points-now[0].base)+'点'+bonusLines(now[0])+'</div>'+
     (ranked?'<p class="record">'+record+'</p>':'')+
     (final?btn('again','もう一度遊ぶ','gold large'):
     btn('next','後半へ ・ あいてが先攻','gold large'))+
     (ranked?btn('rank','ランキング','ice wide'):'')+
     (final?btn('quit','タイトルに戻る','wide'):btn('exit','やめる','wide'))+'</div>';
   sfx(won?'bonus':'pair');
   if(ranked)window.ParkRank?.finish({score:scores[0],mode,stage:2});
 }
 function rank(){
   if(window.ParkRank?.open){window.ParkRank.open(modeInput());return;}
   showDialog('端末の記録','<p>オンラインランキングには接続できません。</p>'+Object.entries(title).map(([m,t])=>'<p>'+t+'　'+stat(m).best+'点</p>').join(''));
 }
 const actions={
   quit:home,exit:explainExit,start:()=>begin(2),practice:()=>begin(1),again:()=>begin(totalRounds),
   next:()=>{if(phase==='between')nextRound()},rank,how:help,mine:()=>collection(0),theirs:()=>collection(1),
   sound:()=>{soundOn=!soundOn;syncSound();box.set('fx',soundOn);sfx('tap')},cancel,draw,place:()=>pick(null),all:()=>pick(matches(game.table,selected)[0])
 };
 $('home').addEventListener('change',()=>{syncBest();sfx('tap')});
 document.addEventListener('click',e=>{
   const b=e.target.closest('main button, #dialog button');
   if(!b||b.disabled)return;
   if(b.dataset.card!==undefined){
     if(blockClick)return;
     const c=Number(b.dataset.card);
     if(b.getAttribute('aria-disabled')==='true'){
       if(phase==='hand')say('先に手元のカードを1枚選ぼう');
       else if(phase==='choose'||phase==='drawn')say('同じ番号の場のカードを選ぼう');
       else if(phase==='draw')say('山から1枚引こう');
       return;
     }
     if(b.dataset.loc==='hand')choose(c);else pick(c);
   }else if(actions[b.dataset.act])actions[b.dataset.act]();
   if(e.detail===0&&phase!=='home'&&!dialog.open&&!document.activeElement?.matches('button,input'))document.querySelector('#game:not([hidden]) .target[aria-disabled=false][data-loc=field],#action .gold,#deck:not([disabled]),#hand [aria-disabled=false],#result:not([hidden]) .gold')?.focus({preventScroll:true});
 });
 $('game').addEventListener('contextmenu',e=>{if(e.target.closest('.card'))e.preventDefault()});
 document.addEventListener('pointerdown',e=>{
   clearTimeout(pressTimer);blockClick=false;
   const a=e.target.closest('.card');
   if(!a||e.button!==0||dialog.open)return;
   pressTimer=setTimeout(()=>{blockClick=true;inspection(Number(a.dataset.card))},475);
 });
 for(const k of ['pointerup','pointercancel','scroll'])document.addEventListener(k,()=>clearTimeout(pressTimer),{passive:true});
 document.addEventListener('keydown',e=>{
   blockClick=false;
   if(dialog.open||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape')cancel();
 });
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
 const initial=box.get('mode','normal');
 if(Object.keys(title).includes(initial))document.querySelector('[value='+initial+']').checked=true;
 home();
})();
