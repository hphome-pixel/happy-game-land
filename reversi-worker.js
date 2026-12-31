importScripts('reversi-engine.js?v=1.7');
self.onmessage=e=>{let {id,state,difficulty}=e.data;try{self.postMessage({id,move:ReversiRules.chooseAI(state,difficulty)})}catch{self.postMessage({id,move:null})}};
