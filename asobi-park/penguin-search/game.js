'use strict';
// v1.6: fixed magnification (pan-only) with out-of-viewport target preview.
// The scene and target sprite share one coordinate transform.
const $ = id => document.getElementById(id);
const months = Array.from({length:13},(_,i)=>['画像'+String(i+1).padStart(2,'0'),i===12?'宇宙ステーション':'探索ステージ']);
const STORAGE_KEY='park.penguin.v2';
let saved;
try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (_) { saved = {}; }
saved.foundMonths = Array.isArray(saved.foundMonths) ? saved.foundMonths : [];
saved.penguins = Number.isFinite(saved.penguins) ? saved.penguins : 0;
saved.best = saved.best && typeof saved.best === 'object' ? saved.best : {};
saved.best.penguin ||= 0;
saved.best.trivia ||= 0;
saved.usedTriviaKeys = Array.isArray(saved.usedTriviaKeys) ? saved.usedTriviaKeys : [];
saved.usedPenguinKeys = Array.isArray(saved.usedPenguinKeys) ? saved.usedPenguinKeys : [];
saved.bestCorrect = saved.bestCorrect && typeof saved.bestCorrect==='object' ? saved.bestCorrect : {penguin:0,trivia:0};

// Monthly points are manually chosen in busy pedestrian / stall / activity areas.
// Coordinates = fraction of the actual scene image. Width = fraction of scene width.
// These are intentionally smaller than the original 7.5-10% of image width.
const poses = [{"id":1,"name":"front","label":"正面","src":"penguin/poses/01-front.png","ratio":1.05556},{"id":2,"name":"walk-right","label":"右向き歩き","src":"penguin/poses/02-walk-right.png","ratio":1.32353},{"id":3,"name":"walk-left","label":"左向き歩き","src":"penguin/poses/03-walk-left.png","ratio":1.1982},{"id":4,"name":"run","label":"小走り","src":"penguin/poses/04-run.png","ratio":1.33333},{"id":5,"name":"jump","label":"驚いてジャンプ","src":"penguin/poses/05-jump.png","ratio":1.15044},{"id":6,"name":"wave","label":"手を振る","src":"penguin/poses/06-wave.png","ratio":1.21239},{"id":7,"name":"sit","label":"座る","src":"penguin/poses/07-sit.png","ratio":1.23684},{"id":8,"name":"sad-bow","label":"うつむく","src":"penguin/poses/08-sad-bow.png","ratio":1.02609},{"id":9,"name":"peek","label":"覗き込む","src":"penguin/poses/09-peek.png","ratio":1.17949},{"id":10,"name":"look-around","label":"見回す","src":"penguin/poses/10-look-around.png","ratio":1.29464},{"id":11,"name":"stumble","label":"転びそう","src":"penguin/poses/11-stumble.png","ratio":1.05426},{"id":12,"name":"sleep","label":"寝転ぶ","src":"penguin/poses/12-sleep.png","ratio":0.56429}];
const placements = window.PENGUIN_PLACEMENTS || [[{"id":1,"x":0.6727,"y":0.8026,"size":0.029,"poseOptions":[1,3]},{"id":2,"x":0.3443,"y":0.7237,"size":0.03,"poseOptions":[5,6,7]},{"id":3,"x":0.3645,"y":0.8852,"size":0.029,"poseOptions":[2,8,10]}],[{"id":1,"x":0.2497,"y":0.6824,"size":0.028,"poseOptions":[1,3,4]},{"id":2,"x":0.5101,"y":0.7488,"size":0.029,"poseOptions":[2,5]}],[{"id":1,"x":0.6738,"y":0.7063,"size":0.03,"poseOptions":[1,6,10]},{"id":2,"x":0.7152,"y":0.8475,"size":0.029,"poseOptions":[2,7,11]},{"id":3,"x":0.763,"y":0.6585,"size":0.028,"poseOptions":[4,5]}],[{"id":1,"x":0.4835,"y":0.8487,"size":0.03,"poseOptions":[1,2,7]}],[{"id":1,"x":0.5845,"y":0.6633,"size":0.029,"poseOptions":[1,3,4]},{"id":2,"x":0.4474,"y":0.6471,"size":0.028,"poseOptions":[2,10]},{"id":3,"x":0.2338,"y":0.6645,"size":0.028,"poseOptions":[5,6,11]}],[{"id":1,"x":0.375,"y":0.565,"size":0.027,"poseOptions":[7]},{"id":2,"x":0.578,"y":0.897,"size":0.028,"poseOptions":[3,6,10]}],[{"id":1,"x":0.5643,"y":0.75,"size":0.028,"poseOptions":[1,5,7]},{"id":2,"x":0.623,"y":0.694,"size":0.027,"poseOptions":[2,3,9,10]}],[{"id":1,"x":0.6132,"y":0.5969,"size":0.028,"poseOptions":[1,4,5]},{"id":2,"x":0.577,"y":0.8361,"size":0.027,"poseOptions":[2,6,11]},{"id":3,"x":0.4038,"y":0.5861,"size":0.029,"poseOptions":[3,7]}],[{"id":1,"x":0.559,"y":0.6334,"size":0.028,"poseOptions":[1,5,8]}],[{"id":1,"x":0.605,"y":0.355,"size":0.03,"poseOptions":[1,3,4]},{"id":2,"x":0.342,"y":0.308,"size":0.028,"poseOptions":[6,8]}],[{"id":1,"x":0.7598,"y":0.7404,"size":0.029,"poseOptions":[1,6,10]}],[{"id":1,"x":0.7014,"y":0.6382,"size":0.029,"poseOptions":[1,5,7,12]},{"id":2,"x":0.5547,"y":0.6465,"size":0.028,"poseOptions":[3,4,10]}]];
const stages = months.map((m,i) => ({
  id: 'month' + (i + 1), month:i+1, title:m[1], image:`assets/images/pics${i+1}.webp`,
  candidates:placements[i] || [{id:1,x:.73,y:.68,size:.031,poseOptions:[1,2,7,9]},{id:2,x:.48,y:.90,size:.030,poseOptions:[3,5,6]}],
  w:i===12?1254:941,h:i===12?1254:1672
}));
// Only 10月 comes with verified question data in this source archive.
const rawTrivia = [['時計台の屋上の茶色いネコ',.534,.036,.05,.03],['校舎中央の大きな時計',.548,.067,.06,.04],['左上の大太鼓',.21,.21,.10,.06],['カメに乗る赤組の子',.12,.27,.11,.06],['トラックの黄色いバナナの皮',.428,.38,.06,.03],['台上のカメラマン',.65,.245,.08,.06],['右上の玉入れカゴ',.85,.30,.10,.07],['カメラを構える黒い犬',.69,.36,.10,.08],['赤い旗の黒ネコ審判',.57,.45,.12,.10],['綱引きロープ中央の赤い結び目',.54,.49,.07,.05],['赤いトンネル',.40,.54,.16,.08],['黄色いトンネル',.52,.56,.18,.08],['木枠のくぐり網',.16,.53,.25,.14],['袋に入ったピンクのブタ',.23,.63,.10,.10],['袋に入った水色の選手',.49,.65,.12,.11],['土の山から顔を出す動物',.40,.68,.15,.05],['青いシートの大きなパンダ',.43,.81,.15,.08],['赤いたすきの大きなクマ',.81,.70,.17,.14],['表彰台の金のカップ',.81,.78,.08,.07],['表彰台1',.81,.86,.15,.07],['表彰台2',.72,.88,.12,.08],['表彰台3',.91,.90,.14,.06],['左門柱の茶白ネコ',.39,.90,.07,.04],['右門柱の黒ネコ',.96,.96,.07,.06],['時計台の日本国旗',.63,.02,.06,.04]];
const trivia = { month10: rawTrivia.map((x,i)=>({id:'oct-'+i,prompt:x[0]+'を探せ！',trivia:'見つけた本人だけが知っている、どうでもいい発見。',answer:{x:x[1],y:x[2],w:x[3],h:x[4]}}))};

// Verified by inspection of the square space-station illustration (image 13).
// x/y/w/h are normalized top-left bounding rectangles. IDs are stable across sessions.
const spaceItems = [
 ['宇宙でラーメンを食べている人',.296,.030,.083,.103,'無重力なのに、麺だけは譲れない。'],
 ['天井から逆さまに顔を出している作業員',.407,.002,.159,.116,'今日の勤務姿勢はこれが正解らしい。'],
 ['地図を逆さまに見ている宇宙飛行士',.792,.000,.151,.122,'現在地より上下が分からない。'],
 ['背より高いピザの箱を運んでいる配達員',.244,.416,.087,.183,'宇宙でも配達は30分以内。'],
 ['充電しながら居眠りしているロボット',.559,.573,.074,.085,'充電中の夢を見ているらしい。'],
 ['宙に浮いた金魚鉢を追いかける女の子',.674,.356,.196,.147,'金魚だけが無重力に慣れている。'],
 ['浮いている靴下を掃除機で追う清掃員',.780,.810,.132,.122,'宇宙の落とし物は手ごわい。'],
 ['頭から芽が生えたロボット',.362,.663,.076,.114,'花が咲くまで修理は延期。'],
 ['ガラス容器に入った紫の宇宙タコ',.458,.802,.092,.157,'本人はここを高級ホテルと思っている。'],
 ['ハートのサングラスをかけた緑色の宇宙人',.311,.168,.094,.106,'宇宙旅行で一番テンションが高い。']
];
trivia.month13 = spaceItems.map((a,i)=>({id:'space-'+String(i+1).padStart(2,'0'),prompt:a[0]+'を探せ！',trivia:a[5],answer:{x:a[1],y:a[2],w:a[3],h:a[4]}}));
let stage = null, mode = 'penguin', game = null, view = {x:0,y:0,scale:1}, fixedScale=1;
// Cover the entire viewport, then magnify by an additional 45%. Never allow zoom-out.
const FIXED_MAGNIFICATION = 1.45;
// v1.7.1: Hard mode only — make answer taps more forgiving without modifying data.
// All dimensions are measured in the original scene image's pixels.
const HARD_HIT_PADDING_FRACTION = 0.32;  // of each answer-box side, per edge
const HARD_HIT_PADDING_MIN_SCENE = 0.018; // minimum gap = 1.8% of shorter scene side
const HARD_HIT_PADDING_MAX_SCENE = 0.040; // capped, prevents huge overlapping hit regions
// In the target preview, zoom in by 10x compared with fitting the WHOLE painting
// inside the same fixed-sized thumbnail. Enlarge crop only if required to keep
// an unusually large correct object legible rather than cutting it in half.
const HARD_TARGET_PREVIEW_ZOOM = 10;
const HARD_TARGET_CROP_MARGIN = 1.12;

let paused=false, pauseStarted=0, muted=false, feedbackTimer=null, requestToken=0;
let pointers=new Map(), gesture=null, lastTouchWasPinch=false;
const audio={};
function save(){try{localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))}catch(_){}}
function shuffle(xs){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function setLoadMessage(text){const el=$('loadMessage');if(el)el.textContent=text}
function play(name){if(muted)return;try{if(!audio[name]){audio[name]=new Audio(`assets/audio/${name}.wav`);audio[name].volume=.5}audio[name].currentTime=0;void audio[name].play().catch(()=>{})}catch(_){}}
function showResults(){
  $('feedback').hidden=true;
  paused=false;
  const rankMode=mode==='trivia'?'hard':'normal';
  if(game.asked>0&&!game.reported){
   game.reported=true;
   saved.bestCorrect[mode]=Math.max(saved.bestCorrect[mode]||0,game.correct);save();
   window.ParkRank?.finish({score:game.correct,mode:rankMode,stage:0});
  }
  const links=document.createElement('div');links.className='links';
  links.innerHTML='<a href="../index.html" data-park-home>‹ ゲーム一覧</a><button>🏆 ランキング・登録</button>';
  if(location.hostname==='jibunpiece.redaatore.net')links.firstChild.href='/park#games';
  links.lastChild.onclick=()=>window.ParkRank?.open(rankMode);$('card').append(links);
}
function recordUI(){
 if($('instructions'))$('instructions').innerHTML=mode==='penguin'?'絵をドラッグで動かして、見本のペンギンをタップ！<br>ライフが5つなくなるまでに何問解けるかな？':'運動会と宇宙ステーションから全35問。<br>見本の人や物を絵の中から探してタップ！';

  const b=$('chooseTrivia');
  if(b){b.disabled=false;b.textContent='難易度高モード';b.classList.toggle('active',mode==='trivia')}
  const a=$('choosePenguin');if(a)a.classList.toggle('active',mode==='penguin');
  $('modeTrivia').textContent='難易度高モード';$('modeTrivia').classList.remove('locked');
}
function hud(){if(!game||!stage)return;
  $('correctCount').textContent=String(game.correct);
  $('life').textContent='♥'.repeat(game.lives)+'♡'.repeat(5-game.lives);
  $('lifeMobile').textContent=$('life').textContent;
  $('round').textContent=`${game.asked}問目 · 画像${String(stage.month).padStart(2,'0')}`;
  $('targetPrompt').textContent=mode==='trivia'?(game.q?.prompt||'出題準備中'):'この姿のペンギン';
  $('targetPromptMobile').textContent=$('targetPrompt').textContent;
}
function render(){if(!stage)return;
  $('world').style.transform=`translate(${view.x}px,${view.y}px) scale(${view.scale})`;
}
function clamp(){if(!stage)return;const vp=$('viewport'),w=stage.w*view.scale,h=stage.h*view.scale;
  view.x=w<=vp.clientWidth?(vp.clientWidth-w)/2:Math.min(0,Math.max(vp.clientWidth-w,view.x));
  view.y=h<=vp.clientHeight?(vp.clientHeight-h)/2:Math.min(0,Math.max(vp.clientHeight-h,view.y));render();
}
function getFixedScale(){
  if(!stage)return 1;
  const vp=$('viewport');
  // Cover, not contain: the whole painting can never be shown at once.
  return Math.max(vp.clientWidth/stage.w,vp.clientHeight/stage.h)*FIXED_MAGNIFICATION;
}
function reset(){
  if(!stage)return;
  const vp=$('viewport');
  fixedScale=getFixedScale();
  view.scale=fixedScale;
  view.x=(vp.clientWidth-stage.w*fixedScale)/2;
  view.y=(vp.clientHeight-stage.h*fixedScale)/2;
  clamp();
}
function resizeKeepingCenter(){
  if(!stage)return;
  const vp=$('viewport');
  const centerX=(vp.clientWidth/2-view.x)/view.scale/stage.w;
  const centerY=(vp.clientHeight/2-view.y)/view.scale/stage.h;
  fixedScale=getFixedScale();
  view.scale=fixedScale;
  view.x=vp.clientWidth/2-centerX*stage.w*fixedScale;
  view.y=vp.clientHeight/2-centerY*stage.h*fixedScale;
  clamp();
}
function toScene(p){return {x:(p.x-view.x)/view.scale,y:(p.y-view.y)/view.scale}}
function drawPenguin(){const el=$('penguin'),p=game.penguin;
  const w=stage.w*p.size,h=w*poses[p.pose].ratio;
  // Body and the hitbox use the same exact bounds in image coordinates.
  p.left=p.x*stage.w-w/2;p.top=p.y*stage.h-h/2;p.width=w;p.height=h;
  el.style.width=w+'px';el.style.height=h+'px';el.style.left=p.left+'px';el.style.top=p.top+'px';
  el.style.transform=`scaleX(${p.flip || 1})`;
  el.style.display='block';
}
function showMark(screenPoint,good){const mark=document.createElement('span');mark.className='mark';mark.textContent=good?'○':'×';
  mark.classList.toggle('bad',!good);mark.style.left=screenPoint.x+'px';mark.style.top=screenPoint.y+'px';
  $('marks').replaceChildren(mark);setTimeout(()=>{if(mark.isConnected)mark.remove()},1100);
}
// Show the *exact current pose*, not an arbitrary mascot image.
// In trivia mode crop the actual answer object from the loaded scene image.
function updateTargetPreview(){
  const usingPenguin=mode==='penguin';
  for(const suffix of ['Desktop','Mobile']){
    const sprite=$('targetImage'+suffix);
    const crop=$('targetCanvas'+suffix);
    const pending=$('targetPending'+suffix);
    sprite.hidden=!usingPenguin;
    crop.hidden=usingPenguin;
    pending.hidden=true;
    if(usingPenguin){
      sprite.src=poses[game.penguin.pose].src;
      sprite.style.transform=`scaleX(${game.penguin.flip || 1})`;
      continue;
    }
    // The thumbnail stays exactly the same size. Zoom the source painting
    // roughly 10x relative to a full-scene preview, centered on the actual target.
    // Exception: if the answer area itself is wider/taller than the 10x crop,
    // step back just enough to include the whole answer plus a small margin.
    const q=game.q, ctx=crop.getContext('2d');
    if(!q||!ctx){crop.hidden=true;pending.hidden=false;pending.textContent='対象画像なし';continue}
    const r=q.answer, centerX=(r.x+r.w/2)*stage.w,centerY=(r.y+r.h/2)*stage.h;
    const objectSpan=Math.max(r.w*stage.w,r.h*stage.h);
    const nominal10xCrop=Math.max(stage.w,stage.h)/HARD_TARGET_PREVIEW_ZOOM;
    // Keep at least the previous crop's legibility: do NOT zoom out relative
    // to v1.7 just because the 10x full-scene crop happens to be wider.
    const size=Math.min(stage.w,stage.h,Math.max(objectSpan*HARD_TARGET_CROP_MARGIN,
      Math.min(nominal10xCrop,objectSpan*1.30)));
    const left=Math.max(0,Math.min(stage.w-size,centerX-size/2));
    const top=Math.max(0,Math.min(stage.h-size,centerY-size/2));
    try{ctx.clearRect(0,0,crop.width,crop.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage($('scene'),left,top,size,size,0,0,crop.width,crop.height)}
    catch(err){crop.hidden=true;pending.hidden=false;pending.textContent='見本を表示できません'}
  }
  $('targetNote').textContent=usingPenguin?'この姿のペンギンを探そう':'画像の中のこの部分を探そう';
}
function remainingTrivia(st){return (trivia[st.id]||[]).filter(q=>!saved.usedTriviaKeys.includes(st.id+'-'+q.id))}
function remainingPenguin(st){return st.candidates.flatMap(p=>p.poseOptions.map(pose=>({p,pose,key:st.id+'-penguin-'+p.id+'-'+pose}))).filter(v=>!saved.usedPenguinKeys.includes(v.key))}
function finishAll(){
  game.playing=false;clearTimeout(feedbackTimer);
  $('card').innerHTML=`<h2>全問出題完了！</h2><p>今回の正解数：${game.correct}問</p><p>このモードでは未出題の問題がありません。</p><button id="resetHistory" class="primary">もう一度再挑戦</button><button id="back" class="ghost">モード選択へ</button>`;
  $('overlay').hidden=false;
  $('resetHistory').onclick=()=>{if(mode==='trivia')saved.usedTriviaKeys=[];else saved.usedPenguinKeys=[];save();start()};
  $('back').onclick=()=>location.reload();showResults();
}
function next(){
  if(!game)return;
  clearTimeout(feedbackTimer);feedbackTimer=null;$('feedback').hidden=true;$('marks').replaceChildren();
  pointers.clear();gesture=null;lastTouchWasPinch=false;
  for(const suffix of ['Desktop','Mobile']){$('targetImage'+suffix).hidden=true;$('targetCanvas'+suffix).hidden=true;$('targetPending'+suffix).hidden=false;$('targetPending'+suffix).textContent='読み込み中…'}
  if(game.lives<=0){end();return}
  const eligible=stages.map((st,i)=>({i,remaining:mode==='trivia'?remainingTrivia(st):remainingPenguin(st)})).filter(x=>x.remaining.length);
  if(!eligible.length){finishAll();return}
  const different=eligible.filter(x=>x.i!==game.lastStage);
  const chosen=(different.length?different:eligible)[Math.floor(Math.random()*(different.length?different:eligible).length)];
  game.lastStage=chosen.i;
  stage=stages[chosen.i];game.asked++;
  if(mode==='penguin'){
    const choice=chosen.remaining[Math.floor(Math.random()*chosen.remaining.length)];
    game.penguin={...choice.p,pose:choice.pose-1,flip:(Math.random()<.5?-1:1)};
    game.pendingKey=choice.key;
    game.q=null;
  }else{
    game.q=chosen.remaining[Math.floor(Math.random()*chosen.remaining.length)];
    game.pendingKey=stage.id+'-'+game.q.id;
    // Hidden penguin stays as a single non-answer decoration in high mode.
    const place=stage.candidates[Math.floor(Math.random()*stage.candidates.length)];
    const pose=place.poseOptions[Math.floor(Math.random()*place.poseOptions.length)];
    game.penguin={...place,pose:pose-1,flip:1};
  }
  save();
  $('prompt').textContent=mode==='penguin'?'ペンギンを探せ！':'難易度高モード';
  setLoadMessage('画像を読み込み中…');game.playing=false;
  const token=++requestToken, img=$('scene');let loaded=false;
  const imgLoaded=()=>{
    if(loaded)return;loaded=true;if(token!==requestToken||!game)return;
    stage.w=img.naturalWidth;stage.h=img.naturalHeight;
    $('world').style.width=stage.w+'px';$('world').style.height=stage.h+'px';
    (mode==='penguin'?saved.usedPenguinKeys:saved.usedTriviaKeys).push(game.pendingKey);save();
    drawPenguin();reset();updateTargetPreview();hud();
    game.deadline=performance.now()+30000;game.playing=true;setLoadMessage('');play('question');
  };
  img.onload=imgLoaded;
  img.onerror=()=>{if(token!==requestToken)return;
    setLoadMessage('画像の読み込みに失敗しました。');
    $('feedbackTitle').textContent='画像の読み込みエラー';
    $('feedbackText').textContent='タップで次の画像を試します（ライフは減りません）。';
    $('feedback').hidden=false;game.asked--;game.retryImage=true;
  };
  game.retryImage=false;
  $('penguin').onerror=()=>{$('penguin').onerror=null;$('penguin').src='penguin/penguin-front.png'};
  $('penguin').src=poses[game.penguin.pose].src;img.src=stage.image;
  if(img.complete&&img.naturalWidth)queueMicrotask(()=>{if(token===requestToken)imgLoaded()});
  hud();
}
function isPenguinHit(p){const s=game.penguin;
  // Generous boundary around the *rendered* sprite, including wings and feet.
  const pad=Math.max(5,s.width*.16);
  return p.x>=s.left-pad && p.x<=s.left+s.width+pad && p.y>=s.top-pad && p.y<=s.top+s.height+pad;
}
// Expand the hit target (not the visible hint crop or the authored question data).
// This preserves old normalized answer coordinates and allows near-miss taps.
function expandedTriviaAnswer(q){
  const a=q.answer, w=a.w*stage.w, h=a.h*stage.h;
  const shortSide=Math.min(stage.w,stage.h);
  const minPad=shortSide*HARD_HIT_PADDING_MIN_SCENE;
  const maxPad=shortSide*HARD_HIT_PADDING_MAX_SCENE;
  const px=Math.min(maxPad,Math.max(minPad,w*HARD_HIT_PADDING_FRACTION));
  const py=Math.min(maxPad,Math.max(minPad,h*HARD_HIT_PADDING_FRACTION));
  return {left:Math.max(0,a.x*stage.w-px),top:Math.max(0,a.y*stage.h-py),
          right:Math.min(stage.w,(a.x+a.w)*stage.w+px),
          bottom:Math.min(stage.h,(a.y+a.h)*stage.h+py)};
}
function isTriviaHit(point,q){
  if(!point||!q)return false;
  const b=expandedTriviaAnswer(q);
  return point.x>=b.left && point.x<=b.right && point.y>=b.top && point.y<=b.bottom;
}
function answer(screenPoint,timeout=false){if(!game?.playing || paused)return;
  const imagePoint=screenPoint ? toScene(screenPoint) : null;
  let good=false;
  if(imagePoint){
    if(mode==='penguin')good=isPenguinHit(imagePoint);
    else if(game.q)good=isTriviaHit(imagePoint,game.q);
  }
  game.playing=false;
  if(screenPoint)showMark(screenPoint,good);
  if(good){game.correct++;
    if(mode==='penguin'){saved.penguins++;save();recordUI()}
    $('feedbackTitle').textContent='○ 正解！';
    $('feedbackText').textContent=mode==='penguin'?'ペンギンを発見！':(game.q?.trivia || '正解！');
    play('correct');
  } else {
    game.lives--; $('feedbackTitle').textContent=timeout?'時間切れ！':'ざんねん！';
    $('feedbackText').textContent='次の場所へ進みます。';play('wrong');
  }
  $('feedback').hidden=false;hud();
  feedbackTimer=setTimeout(()=>game.lives<=0?end():next(),good?2500:900);
}
function end(){if(!game)return;
  game.playing=false;clearTimeout(feedbackTimer);
  saved.bestCorrect[mode]=Math.max(saved.bestCorrect[mode]||0,game.correct);save();recordUI();
  $('card').innerHTML=`<div class="eyebrow">${mode==='penguin'?'ペンギン探し':'難易度高モード'} 結果</div><h2>ゲームオーバー</h2><div class="resultScore">正解数 ${game.correct}問</div><p>出題 ${game.asked}問</p><p>最高正解数 ${saved.bestCorrect[mode]}問</p><div class="modePick"><button id="choosePenguin">ペンギンを探せ！</button><button id="chooseTrivia">難易度高モード</button></div><button id="retry" class="primary">もう一度遊ぶ</button><button id="back" class="ghost">モード選択へ</button>`;
  $('overlay').hidden=false;wireChoice();recordUI();$('retry').onclick=start;$('back').onclick=()=>location.reload();showResults();
}
function start(){
  window.ParkRank?.reset();requestToken++;
  if(mode==='trivia')saved.usedTriviaKeys=[];else saved.usedPenguinKeys=[];
  $('feedback').hidden=true;
clearTimeout(feedbackTimer);paused=false;$('pause').textContent='一時停止';
  game={lives:5,score:0,correct:0,asked:0,playing:false,penguin:null,q:null,lastStage:-1};
  $('overlay').hidden=true;next();
}
function pauseToggle(force){if(!game||!game.playing)return;
  const newValue=typeof force==='boolean'?force:!paused;
  if(newValue===paused)return;
  paused=newValue;
  if(paused)pauseStarted=performance.now();
  else if(game.playing)game.deadline+=performance.now()-pauseStarted;
  $('pause').textContent=paused?'再開':'一時停止';
}
function pt(e){const r=$('viewport').getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function midpoint(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function pointerDown(e){if(e.target.closest('button')||!game?.playing||paused)return;
  e.preventDefault();try{$('viewport').setPointerCapture(e.pointerId)}catch(_){}
  const p=pt(e);pointers.set(e.pointerId,p);
  if(pointers.size===1){gesture={type:'single',start:p,last:p,moved:false};lastTouchWasPinch=false}
  else{gesture={type:'multitouch'};lastTouchWasPinch=true}
}
function pointerMove(e){if(!pointers.has(e.pointerId)||!gesture)return;
  const p=pt(e);pointers.set(e.pointerId,p);
  // Ignore two-finger gestures entirely. No scale change and no answer.
  if(pointers.size>1||gesture.type!=='single')return;
  if(distance(p,gesture.start)>7)gesture.moved=true;
  if(gesture.moved){view.x+=p.x-gesture.last.x;view.y+=p.y-gesture.last.y;clamp()}
  gesture.last=p;
}
function pointerUp(e){if(!pointers.has(e.pointerId))return;const p=pt(e),g=gesture;
  pointers.delete(e.pointerId);
  if(pointers.size){gesture=null;lastTouchWasPinch=true;return}
  gesture=null;
  if(g?.type==='single' && !g.moved && !lastTouchWasPinch && game?.playing && !paused)answer(p);
  lastTouchWasPinch=false;
}
function applyMode(which){
  if(mode===which)return;
  mode=which;
  $('modeLabel').textContent=mode==='penguin'?'ペンギンを探せ！':'難易度高モード';
  $('modePenguin').classList.toggle('active',mode==='penguin');
  $('modeTrivia').classList.toggle('active',mode==='trivia');recordUI();
  // Changing modes mid-game resets the current run. Existing history remains saved.
  if(game&&$('overlay').hidden)start();
}
function setMode(which){
  if(which==='trivia' && mode!=='trivia'&&$('overlay').hidden){
    const dialog=$('confirmHigh');dialog.hidden=false;
    $('confirmYes').onclick=()=>{dialog.hidden=true;applyMode('trivia')};
    $('confirmNo').onclick=()=>{dialog.hidden=true};
    return;
  }
  applyMode(which);
}
function wireChoice(){
  if($('choosePenguin'))$('choosePenguin').onclick=()=>setMode('penguin');
  if($('chooseTrivia'))$('chooseTrivia').onclick=()=>setMode('trivia');
}
function init(){
  $('topRank').onclick=()=>window.ParkRank?.open(mode==='trivia'?'hard':'normal');
recordUI();wireChoice();$('modePenguin').onclick=()=>setMode('penguin');
  $('modeTrivia').onclick=()=>setMode('trivia');
  $('start').onclick=start;
  $('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'音 OFF':'音 ON';if(muted)Object.values(audio).forEach(a=>a.pause())};
  $('pause').onclick=()=>pauseToggle();
  $('feedback').onclick=()=>{if($('feedback').hidden)return;clearTimeout(feedbackTimer);if(game?.retryImage){$('feedback').hidden=true;next()}else if(game?.lives<=0)end();else next()};
  const viewport=$('viewport');
  viewport.addEventListener('pointerdown',pointerDown);viewport.addEventListener('pointermove',pointerMove);
  viewport.addEventListener('pointerup',pointerUp);viewport.addEventListener('pointercancel',()=>{pointers.clear();gesture=null});
  // Suppress wheel / trackpad pinch zoom, including Ctrl+wheel gestures.
  viewport.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
  new ResizeObserver(()=>{if(stage)resizeKeepingCenter()}).observe(viewport);
  document.addEventListener('visibilitychange',()=>{if(game && !document.hidden && paused)pauseToggle(false);else if(game && document.hidden && !paused)pauseToggle(true)});
  function tick(){if(game?.playing&&!paused){const ms=Math.max(0,game.deadline-performance.now());$('time').textContent=String(Math.ceil(ms/1000));$('bar').style.transform=`scaleX(${ms/30000})`;if(ms<=0)answer(null,true)}requestAnimationFrame(tick)}
  requestAnimationFrame(tick);
}
init();
