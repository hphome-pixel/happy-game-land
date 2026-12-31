importScripts('connect-engine.js?v=1.5.2','connect-variants.js?v=1.5.2');
self.onmessage=e=>{const {id,state,difficulty}=e.data;try{self.postMessage({id,col:ConnectVariant.chooseAI(state,difficulty)})}catch(err){self.postMessage({id,col:ConnectVariant.moves(state)[0]??null})}};
