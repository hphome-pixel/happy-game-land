importScripts('sort-engine.js?v=1.4');
self.onmessage=e=>{
 const {board,cap,locked,id}=e.data;
 try {const r=SortEngine.solve(board,cap,{locked,ms:1000,limit:110000});self.postMessage({id,path:r.path});}
 catch(e){self.postMessage({id,path:null})}
};
