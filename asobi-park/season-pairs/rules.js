'use strict';
const ForestPost = (() => {
  const names = ['クマ','ウサギ','カエル','リス','パンダ','ネコ','カニ','ヒヨコ','キツネ','タヌキ','フクロウ','トナカイ'];
  const kinds = ['手紙','リンゴ','花','星'];
  const rewards = ['お手紙いっぱい','リンゴの森','花いっぱい','星のパレード','なかよし家族'];
  const values = [1, 2, 3, 5];
  const animal = c => Math.floor(c/4);
  const matches = (table,c) => table.filter(t => animal(t)===animal(c));
  const label = c => (animal(c)+1)+'番 '+names[animal(c)]+'・'+kinds[c%4]+' '+values[c%4]+'点';
  function score(cards) {
    const byAnimal = names.map(()=>0), items = kinds.map(()=>0);
    let base=0;
    for (const c of cards){
      byAnimal[animal(c)]++;
      items[c%4]++;
      base+=values[c%4];
    }
    const bonuses = items.map(n=>Math.floor(n/3));
    bonuses.push(byAnimal.filter(n=>n===4).length);
    return {base,items,byAnimal,bonuses,points:base+bonuses.reduce((n,f,i)=>n+f*(i===4?8:4),0)};
  }
  function deal(random=Math.random){
    let deck,table;
    do{
      deck=Array.from({length:48},(_,i)=>i);
      for(let i=deck.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
      }
      table=deck.splice(0,8);
    }while(table.some(c=>matches(table,c).length>3));
    return {table,deck,hands:[deck.splice(0,8).sort((a,b)=>a-b),deck.splice(0,8)],stacks:[[],[]]};
  }
  function outcome(g,who,c,target){
    const m=matches(g.table,c);
    if(!m.length)return {taken:[],gain:0,bonuses:[]};
    if(!m.includes(target))throw new Error('No such pair');
    const taken=m.length===3?[c,...m]:[c,target];
    const a=score(g.stacks[who]),b=score(g.stacks[who].concat(taken));
    return {taken,gain:b.points-a.points,bonuses:rewards.filter((_,i)=>b.bonuses[i]>a.bonuses[i])};
  }
  function play(g,who,c,target,draw){
    const r=outcome(g,who,c,target);
    const source=draw?g.deck:g.hands[who], idx=source.indexOf(c);
    if(idx<0||draw&&idx!==source.length-1)throw new Error('Card unavailable');
    source.splice(idx,1);
    if(r.taken.length){
      g.stacks[who].push(...r.taken);
      g.table=g.table.filter(t=>!r.taken.includes(t));
    }else g.table.push(c);
    return r;
  }
  // The computer sees only public cards and its own hand. Never inspect the draw pile or the opponent’s hand.
  function think(g,mode,drawn=null,random=Math.random){
    const a=score(g.stacks[1]),b=score(g.stacks[0]);
    const options=[];
    for(const c of (drawn===null?g.hands[1]:[drawn])){
      const m=matches(g.table,c);
      for(const t of (m.length?m:[null])){
        const r=outcome(g,1,c,t);
        let weight;
        if(mode==='easy')weight=Number(m.length>0)*(random()<.42?1.2:0)+random();
        else if(mode==='normal')weight=(m.length?values[t%4]+values[c%4]:-values[c%4])+random()*3.6;
        else {
          if(m.length){
            const remaining=4-a.byAnimal[animal(c)]-b.byAnimal[animal(c)]-m.length-1;
            const completes=r.taken.reduce((sum,x)=>sum+(a.items[x%4]%3===1?.6:0)+(b.items[x%4]%3===2?.65:0),0);
            const family=(a.byAnimal[animal(c)]===0&&b.byAnimal[animal(c)]===0)?.8:0;
            weight=r.gain+completes+family+(remaining===0?.4:0)+random()*.3;
          }else{
            const other=g.hands[1].filter(x=>x!==c && animal(x)===animal(c)).length;
            const risk=3-other-a.byAnimal[animal(c)]-b.byAnimal[animal(c)];
            weight=-values[c%4]-(b.items[c%4]%3===2?2:0)-risk*.72+other*.6-2+random()*.3;
          }
        }
        options.push({c,t,weight});
      }
    }
    return options.sort((x,y)=>y.weight-x.weight)[0];
  }
  return {names,kinds,rewards,values,animal,matches,label,score,deal,outcome,play,think};
})();
if(typeof module!=='undefined')module.exports=ForestPost;
