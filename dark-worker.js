importScripts('dark-engine.js?v=1.6');
self.onmessage=e=>{const {id,state,difficulty}=e.data;try{self.postMessage({id,move:DarkRules.chooseAI(state,difficulty)})}catch(error){self.postMessage({id,move:null})}};
