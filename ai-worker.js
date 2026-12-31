importScripts('game.js?v=1.5.2');
self.onmessage=e=>{try{const {state,difficulty,id}=e.data;self.postMessage({move:Rules.chooseAI(state,difficulty),id})}catch(e){self.postMessage({error:String(e),id:e.data.id})}};
