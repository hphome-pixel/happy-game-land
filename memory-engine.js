/* Original paired-card deck and visible-information AI policy. */
(function(root){
'use strict';
const pairs=[
 ['bear','bear','honey','熊熊','蜂蜜','Bear','Honey'],
 ['rabbit','rabbit','carrot','兔兔','紅蘿蔔','Rabbit','Carrot'],
 ['squirrel','squirrel','acorn','松鼠','橡果','Squirrel','Acorn'],
 ['panda','panda','bamboo','熊貓','竹子','Panda','Bamboo'],
 ['monkey','monkey','banana','猴子','香蕉','Monkey','Banana'],
 ['koala','koala','eucalyptus','無尾熊','尤加利葉','Koala','Eucalyptus'],
 ['cat','cat','yarn','小貓','毛線球','Cat','Yarn'],
 ['dog','dog','bone','小狗','骨頭','Dog','Bone'],
 ['bee','bee','flower','蜜蜂','花朵','Bee','Flower'],
 ['penguin','penguin','fish','企鵝','小魚','Penguin','Fish'],
 ['elephant','elephant','peanut','大象','花生','Elephant','Peanut'],
 ['mouse','mouse','cheese','小老鼠','起司','Mouse','Cheese']
];
const sizes=[3,4,6,8,10,12],modes=['classic','association','super'];
function shuffle(items,random=Math.random){let a=items.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function deck(mode,count,random=Math.random){
 if(!modes.includes(mode)||!sizes.includes(count))throw Error('Invalid memory game');
 let chosen=shuffle(pairs,random).slice(0,count),cards=[];
 for(const p of chosen){cards.push({pair:p[0],art:p[1],zh:p[3],en:p[5]});cards.push({pair:p[0],art:mode==='association'?p[2]:p[1],zh:mode==='association'?p[4]:p[3],en:mode==='association'?p[6]:p[5]})}
 return shuffle(cards,random).map((card,i)=>({...card,id:i}))
}
function choose(cards,matched,shown,known,level='normal',random=Math.random){
 const legal=cards.map((_,i)=>i).filter(i=>!matched.includes(i)&&!shown.includes(i));if(!legal.length)return null;
 const recall={easy:.52,normal:.63,hard:.92,master:1}[level]??.63;
 const seen=legal.filter(i=>known.has(i));
 if(shown.length===1){let first=known.get(shown[0]);const correct=seen.find(i=>known.get(i)===first);if(correct!==undefined&&random()<recall)return correct}
 else if(random()<recall){for(const i of seen){if(seen.some(j=>j!==i&&known.get(j)===known.get(i)))return i}}
 const unknown=legal.filter(i=>!known.has(i)),pool=unknown.length?unknown:legal;return pool[Math.floor(random()*pool.length)]
}
root.MemoryRules={pairs,sizes,modes,shuffle,deck,choose};
})(typeof self!=='undefined'?self:globalThis);
