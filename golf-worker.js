'use strict';
importScripts('golf-engine.js?v=2.0');
self.onmessage=e=>{const {id,course,pos,phase,level,seed}=e.data;try{let shot=GolfEngine.chooseShot(GolfEngine.courses[course],pos,phase,level,seed);self.postMessage({id,angle:shot.angle,power:shot.power})}catch(err){self.postMessage({id,error:String(err)})}};
