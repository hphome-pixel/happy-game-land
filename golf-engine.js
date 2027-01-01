'use strict';
/* Independent, deterministic mini-golf simulation. Shared by play, preview, and AI. */
const GolfEngine=(()=>{
const W=800,H=500,R=9,MINX=62,MAXX=738,MINY=59,MAXY=441,MAX=650,DT=1/90;
const themes=[
 {id:'forest',zh:'森林奇遇',en:'Woodland',grass:'#8eb66e',light:'#b5ce86',wall:'#ad7750',edge:'#e3ba7a',accent:'#497a4d'},
 {id:'candy',zh:'糖果王國',en:'Candy Kingdom',grass:'#d9a9b6',light:'#f0c9d0',wall:'#ae788e',edge:'#fbe0d3',accent:'#a95578'},
 {id:'island',zh:'寶藏島',en:'Treasure Island',grass:'#b6c88b',light:'#d9db9b',wall:'#ad8052',edge:'#e4c08b',accent:'#397f84'},
 {id:'space',zh:'星空世界',en:'Starlight',grass:'#818ba9',light:'#9faac1',wall:'#696786',edge:'#c4bfda',accent:'#4c5388'}
];
const rect=(x,y,w,h)=>({x,y,w,h}),circle=(x,y,r)=>({x,y,r});
/* Nine bespoke, sculpted woodland fairways. The rendered contour is the physical contour. */
const forestShapes=[
 {zh:'晨光小徑',en:'Morning Meadow',par:3,scene:'meadow',s:[133,322],h:[665,154],outer:[[63,301],[92,247],[175,211],[275,229],[381,179],[488,108],[615,74],[709,88],[751,143],[726,211],[637,246],[542,226],[468,271],[365,332],[260,360],[154,409],[84,385]]},
 {zh:'松鼠轉角',en:'Squirrel Corner',par:4,scene:'glade',s:[140,361],h:[632,126],outer:[[68,345],[108,287],[440,287],[520,255],[521,127],[554,74],[670,58],[728,100],[722,320],[680,405],[575,443],[142,443],[72,400]],b:[[580,332,25]]},
 {zh:'蜿蜒蕨谷',en:'Fern Valley',par:4,scene:'meadow',s:[131,332],h:[676,328],outer:[[65,305],[105,260],[205,275],[260,255],[290,150],[345,85],[438,70],[520,118],[555,207],[615,252],[711,248],[745,288],[740,375],[678,407],[583,378],[505,323],[465,242],[438,190],[403,183],[385,212],[359,307],[299,366],[210,401],[110,395],[66,365]]},
 {zh:'橡果雙丘',en:'Acorn Hills',par:3,scene:'glade',s:[155,250],h:[653,236],outer:[[67,220],[103,140],[175,89],[262,107],[316,165],[357,204],[441,199],[476,141],[555,99],[650,105],[720,158],[748,245],[716,330],[642,384],[555,374],[478,334],[439,291],[356,296],[308,345],[236,394],[146,380],[83,321]],sand:[[207,219,103,95],[525,279,113,55]],b:[[590,185,25]]},
 {zh:'風車花環',en:'Windmill Ring',par:4,scene:'glade',s:[132,250],h:[670,250],outer:[[58,224],[91,140],[165,78],[262,54],[400,48],[545,57],[646,86],[710,145],[748,230],[733,320],[663,391],[560,434],[403,452],[245,433],[148,390],[79,318]],islands:[[400,250,169,76]],spin:[[401,119,35,1.2]],b:[[402,383,19]]},
 {zh:'溪流木棧橋',en:'Brook Bridge',par:4,scene:'brook',s:[142,340],h:[659,164],outer:[[63,284],[93,179],[167,126],[262,133],[315,186],[337,211],[462,211],[483,154],[563,100],[661,100],[724,154],[749,233],[713,314],[638,351],[535,321],[468,292],[339,292],[314,358],[241,420],[147,415],[79,362]],bridge:[340,211,122,81],edgeWater:[345,457],sand:[[177,277,100,74]],b:[[583,244,21]]},
 {zh:'山坡滑道',en:'Hillside Slide',par:4,scene:'meadow',s:[132,138],h:[670,371],outer:[[66,109],[114,63],[252,69],[351,113],[435,170],[494,224],[546,284],[652,285],[725,317],[751,375],[722,434],[644,450],[520,427],[444,372],[388,308],[313,257],[247,211],[137,210],[79,179]],slope:[[286,135,104,82,85,40]],boost:[[524,315,74,62,1,0]],move:[[440,263,26,46,0,19,1.2]]},
 {zh:'月光魔法門',en:'Moonlight Portal',par:4,scene:'twilight',s:[157,363],h:[646,360],outer:[[67,347],[83,216],[132,119],[226,58],[386,39],[553,60],[655,111],[718,205],[749,339],[719,420],[629,441],[573,392],[568,293],[542,227],[478,176],[394,163],[306,176],[249,229],[229,300],[236,389],[191,435],[108,419]],portal:[[163,243,19,633,243,19]],b:[[397,110,22]]},
 {zh:'森林雙環金盃',en:'Twin Loop Cup',par:5,scene:'twilight',s:[110,250],h:[700,218],outer:[[53,199],[94,111],[180,65],[287,55],[379,89],[438,69],[546,54],[649,82],[714,131],[751,223],[730,329],[663,397],[547,440],[437,427],[379,398],[303,439],[180,438],[90,389],[51,307]],islands:[[243,254,90,88],[554,234,91,81]],sand:[[187,354,113,53]],spin:[[400,242,34,-1.15]],slope:[[475,113,98,54,80,0]],boost:[[600,335,69,47,0,-1]]}
];
// V2.0: individually designed fairways. Coordinates are in 800×500 world units.
// Ribbon courses use authored centerline points with variable half-widths; islands are true collision holes.
function ribbon(points){
 // Union the rounded cross-sections on a fine grid. Unlike a simple normal-offset
 // ribbon, sharp hairpins cannot form self-intersecting physical walls.
 const p=points.map(([x,y,r])=>({x,y,r})),samples=[];
 for(let i=0;i<p.length-1;i++){let a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)],n=Math.max(5,Math.ceil(Math.hypot(c.x-b.x,c.y-b.y)/10));
  for(let j=0;j<n;j++){let t=j/n,t2=t*t,t3=t2*t,k=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);samples.push({x:k('x'),y:k('y'),r:b.r+(c.r-b.r)*t})}}
 samples.push(p.at(-1));const step=4,nx=W/step,ny=H/step,stride=nx+1,grid=new Uint8Array(nx*ny);
 for(const v of samples)for(let y=Math.max(0,Math.floor((v.y-v.r)/step));y<Math.min(ny,Math.ceil((v.y+v.r)/step));y++)for(let x=Math.max(0,Math.floor((v.x-v.r)/step));x<Math.min(nx,Math.ceil((v.x+v.r)/step));x++)if(((x+.5)*step-v.x)**2+((y+.5)*step-v.y)**2<=v.r*v.r)grid[y*nx+x]=1;
 const get=(x,y)=>x>=0&&x<nx&&y>=0&&y<ny&&grid[y*nx+x],edges=new Map(),add=(ax,ay,bx,by)=>{let a=ay*stride+ax,b=by*stride+bx;if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)};
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(get(x,y)){if(!get(x,y-1))add(x,y,x+1,y);if(!get(x+1,y))add(x+1,y,x+1,y+1);if(!get(x,y+1))add(x+1,y+1,x,y+1);if(!get(x-1,y))add(x,y+1,x,y)}
 let longest=[];while(edges.size){let start=edges.keys().next().value,cur=start,loop=[];do{loop.push([cur%stride*step,Math.floor(cur/stride)*step]);let out=edges.get(cur);if(!out?.length)break;let next=out.pop();if(!out.length)edges.delete(cur);cur=next}while(cur!==start);if(cur===start&&loop.length>longest.length)longest=loop}
 const d2=(p,a,b)=>{let x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return (p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*y)**2};
 function simplify(line){let a=line[0],b=line.at(-1),max=12.25,k=0;for(let i=1;i<line.length-1;i++){let d=d2(line[i],a,b);if(d>max){max=d;k=i}}return k?[...simplify(line.slice(0,k+1)).slice(0,-1),...simplify(line.slice(k))]:[a,b]}
 let split=1;for(let i=2;i<longest.length;i++)if(d2(longest[i],longest[0],longest[0])>d2(longest[split],longest[0],longest[0]))split=i;
 return [...simplify(longest.slice(0,split+1)).slice(0,-1),...simplify([...longest.slice(split),longest[0]]).slice(0,-1)];
}
const candyShapes=[
 {zh:'草莓糖波浪',en:'Strawberry Ripple',par:3,scene:'berry',s:[125,280],h:[673,225],path:[[125,280,77],[253,205,72],[397,260,69],[540,285,81],[675,225,70]],b:[[395,223,25,1.2]]},
 {zh:'棒棒糖環道',en:'Lollipop Loop',par:4,scene:'berry',s:[128,370],h:[591,162],outer:[[61,359],[91,299],[171,273],[225,227],[240,146],[301,76],[401,48],[515,62],[615,111],[665,200],[659,300],[596,379],[496,415],[390,414],[303,377],[256,338],[210,388],[143,446],[72,416]],islands:[[442,234,102,74]],b:[[528,349,22,1.2]],portal:[[196,323,17,573,184,17,'tunnel']]}, 
 {zh:'餅乾階梯',en:'Cookie Steps',par:4,scene:'cookie',s:[126,126],h:[670,368],path:[[126,126,66],[282,128,62],[336,200,58],[455,200,61],[519,333,61],[670,368,72]],belt:[[200,99,80,58,85,0]],b:[[548,347,21,1.25]]},
 {zh:'果凍三丘',en:'Jelly Trio',par:4,scene:'berry',s:[124,250],h:[682,250],outer:[[57,248],[85,153],[161,122],[238,156],[276,205],[315,164],[395,115],[482,153],[526,205],[566,138],[651,109],[723,155],[755,250],[721,346],[641,385],[566,348],[522,293],[484,355],[395,394],[315,351],[276,296],[237,351],[154,390],[82,343]],b:[[244,248,24,1.5],[522,248,24,1.5]],sand:[[356,284,85,64]]},
 {zh:'旋轉甜甜圈',en:'Doughnut Spin',par:4,scene:'cookie',s:[137,264],h:[670,241],outer:[[56,229],[91,127],[168,69],[302,44],[453,56],[610,63],[712,127],[754,233],[717,355],[627,419],[495,451],[321,441],[164,411],[79,340]],islands:[[401,247,166,90]],spin:[[395,115,43,1.15,4]],b:[[398,386,23,1.2]],belt:[[555,319,88,50,65,-20]]},
 {zh:'薄荷糖河',en:'Mint River',par:4,scene:'mint',s:[132,158],h:[671,342],outer:[[60,172],[96,91],[188,59],[276,105],[318,190],[352,219],[447,219],[484,168],[554,141],[655,176],[723,247],[749,344],[712,415],[629,442],[540,418],[479,350],[447,289],[352,289],[313,322],[223,337],[125,294],[72,249]],bridge:[350,219,99,70],edgeWater:[350,447],b:[[242,189,24,1.3]],flow:[[510,265,92,78,70,30]]},
 {zh:'糖霜輸送帶',en:'Frosting Factory',par:5,scene:'cookie',s:[123,363],h:[674,118],path:[[123,363,68],[278,362,58],[320,238,58],[460,238,60],[500,119,59],[674,118,66]],belt:[[205,330,80,58,105,0],[452,170,56,75,0,-100]],move:[[401,222,24,34,0,28,1.4]],b:[[587,111,22,1.2]]},
 {zh:'餅乾城堡隧道',en:'Cookie Castle Tunnel',par:5,scene:'castle',s:[141,370],h:[659,371],outer:[[69,346],[87,219],[136,107],[223,53],[361,42],[513,58],[642,93],[719,211],[749,342],[719,426],[622,448],[570,390],[565,300],[528,231],[464,176],[384,169],[306,184],[252,238],[231,310],[240,393],[190,446],[100,416]],portal:[[164,257,21,633,252,21,'tunnel']],b:[[394,112,22,1.3]],belt:[[301,87,90,56,95,0]]},
 {zh:'甜心王國大賽',en:'Sweet Kingdom Cup',par:6,scene:'castle',s:[118,250],h:[685,246],outer:[[54,194],[91,101],[191,56],[310,67],[397,94],[478,59],[620,65],[716,119],[751,236],[727,345],[655,416],[525,445],[399,402],[289,445],[174,441],[86,383],[52,294]],islands:[[237,246,85,87],[551,249,99,72]],spin:[[397,246,32,-1.2,4]],b:[[395,367,24,1.4]],portal:[[180,118,19,617,371,19,'tunnel']],belt:[[486,107,96,47,110,0]]}
];
const islandShapes=[
 {zh:'椰風月牙灣',en:'Coconut Cove',par:4,scene:'cove',s:[123,309],h:[670,157],outer:[[56,278],[102,187],[206,113],[344,72],[482,52],[629,60],[709,102],[749,179],[699,250],[611,266],[520,236],[409,252],[311,287],[234,355],[153,414],[80,379]],sand:[[188,257,105,75]],b:[[495,169,26]]},
 {zh:'貝殼海岸',en:'Shell Coast',par:4,scene:'cove',s:[132,143],h:[666,345],path:[[132,143,70],[259,158,64],[319,304,64],[444,355,59],[554,303,72],[666,345,72]],sand:[[302,250,82,85]],flow:[[455,322,89,58,95,-20]],b:[[559,295,23]]},
 {zh:'海盜旗彎道',en:'Pirate Pennant',par:4,scene:'harbor',s:[121,386],h:[671,133],outer:[[62,343],[83,245],[159,205],[252,224],[358,75],[451,49],[543,73],[621,70],[729,84],[752,157],[711,228],[598,245],[488,251],[389,337],[296,407],[182,447],[86,439]],b:[[373,265,29],[529,166,23]],sand:[[168,300,90,68]]},
 {zh:'海盜船甲板',en:'Pirate Deck',par:5,scene:'harbor',s:[127,250],h:[672,250],outer:[[57,250],[147,154],[269,92],[403,72],[550,113],[666,165],[750,250],[666,335],[550,387],[403,428],[269,408],[147,346]],islands:[[391,250,100,64]],move:[[376,121,29,43,49,0,1.1]],launch:[[207,242,20,574,330,22,'cannon']],b:[[551,203,22]]},
 {zh:'雙島漂流橋',en:'Twin Island Drift',par:5,scene:'ocean',s:[147,136],h:[651,366],outer:[[60,164],[97,76],[176,51],[268,84],[316,183],[352,222],[452,222],[488,179],[576,163],[669,194],[730,281],[746,372],[703,437],[608,452],[528,409],[478,327],[452,293],[352,293],[309,330],[224,333],[128,290],[78,247]],bridge:[352,222,100,71],edgeWater:[354,449],move:[[389,246,24,36,0,21,1.2]],flow:[[540,306,89,64,75,45]],sand:[[190,176,91,68]]},
 {zh:'滾石峽谷',en:'Rolling Boulder Gorge',par:5,scene:'temple',s:[127,132],h:[677,363],path:[[127,132,74],[264,120,64],[356,219,62],[436,285,62],[530,357,65],[677,363,73]],roll:[[318,179,24,20,32,1.3],[550,342,25,40,0,1.05]],sand:[[420,249,78,66]]},
 {zh:'金幣吊橋',en:'Golden Drawbridge',par:5,scene:'ocean',s:[135,360],h:[671,137],outer:[[63,315],[101,250],[176,229],[266,251],[325,213],[379,174],[433,174],[478,217],[532,129],[648,72],[725,96],[750,171],[720,239],[619,279],[528,317],[461,307],[404,252],[353,277],[294,352],[224,429],[121,435],[74,390]],bridge:[348,188,117,77],edgeWater:[372,431],move:[[395,209,30,39,0,20,1.35]],b:[[568,200,25]],flow:[[250,296,83,63,90,-40]]},
 {zh:'神秘藏寶洞',en:'Hidden Treasure Cave',par:6,scene:'temple',s:[127,358],h:[670,358],outer:[[64,329],[91,214],[164,115],[251,56],[381,43],[508,49],[621,102],[712,219],[749,337],[711,423],[620,447],[560,386],[561,302],[504,220],[433,183],[350,179],[275,213],[234,285],[231,386],[179,440],[93,416]],portal:[[173,245,19,619,250,21,'tunnel']],roll:[[397,113,24,58,0,1.15]],launch:[[140,323,19,651,311,20,'cannon']],sand:[[492,145,72,53]]},
 {zh:'黃金海盜王',en:'Golden Pirate Cup',par:6,scene:'temple',s:[120,250],h:[685,250],outer:[[54,216],[89,128],[187,61],[319,51],[418,82],[522,55],[644,86],[720,146],[750,249],[723,355],[644,421],[509,445],[399,413],[298,445],[160,415],[78,333]],islands:[[258,236,92,88],[550,245,91,81]],roll:[[399,247,25,0,36,1.25]],spin:[[399,116,32,-1.3,4]],launch:[[173,353,20,640,154,22,'cannon']],sand:[[467,349,95,60]],flow:[[568,104,85,47,0,95]]}
];
const spaceShapes=[
 {zh:'月牙漫步',en:'Moon Crescent',par:4,scene:'moon',s:[147,371],h:[655,369],outer:[[64,317],[91,197],[163,97],[260,51],[400,41],[542,63],[646,109],[715,208],[750,327],[718,418],[628,446],[564,389],[555,298],[514,228],[442,181],[356,170],[287,211],[248,292],[236,392],[178,448],[94,422]],ice:[[300,73,186,83]],b:[[397,105,24]]},
 {zh:'彗星尾巴',en:'Comet Tail',par:4,scene:'asteroid',s:[126,337],h:[673,122],path:[[126,337,71],[249,322,62],[345,218,61],[473,266,57],[571,149,59],[673,122,68]],ice:[[307,200,86,72]],belt:[[520,169,80,60,100,-45]],roll:[[448,242,22,25,22,.9]]},
 {zh:'銀河星形花園',en:'Stellar Star',par:5,scene:'moon',s:[118,291],h:[672,260],outer:[[49,274],[159,194],[184,78],[302,112],[401,42],[494,119],[611,73],[635,190],[752,258],[656,329],[628,435],[498,389],[400,457],[306,383],[173,439],[151,344]],islands:[[400,250,80,57]],b:[[262,229,26],[539,276,24]],portal:[[212,133,19,583,371,19,'wormhole']],ice:[[321,329,150,61]]},
 {zh:'環星引力帶',en:'Orbital Ring',par:5,scene:'asteroid',s:[134,248],h:[668,241],outer:[[53,228],[93,119],[172,64],[316,44],[470,52],[630,79],[722,147],[749,237],[724,343],[635,412],[491,449],[324,446],[167,419],[86,338]],islands:[[401,246,166,92]],roll:[[398,111,23,65,0,1.5],[400,385,24,48,0,-.9]],ice:[[521,323,102,62]],belt:[[194,111,88,51,100,0]]},
 {zh:'小行星浮橋',en:'Asteroid Bridge',par:5,scene:'void',s:[142,330],h:[659,172],outer:[[63,267],[100,138],[201,111],[281,152],[323,215],[347,215],[458,215],[491,145],[591,93],[681,133],[729,206],[749,289],[689,347],[592,362],[500,326],[458,289],[347,289],[314,355],[243,419],[140,412],[79,362]],bridge:[347,215,111,74],edgeWater:[347,458],move:[[391,231,25,39,0,21,1.5]],carry:[[510,236,84,62,30,0,1.1]],ice:[[168,268,92,78]],roll:[[589,257,23,35,0,1.2]]},
 {zh:'反重力彈射站',en:'Zero-G Launchpad',par:5,scene:'asteroid',s:[124,142],h:[677,359],outer:[[61,104],[111,56],[235,69],[325,113],[393,181],[455,204],[524,253],[615,247],[717,297],[750,367],[716,433],[624,447],[507,421],[426,359],[356,305],[283,238],[189,210],[96,198]],launch:[[227,142,19,572,325,22,'cannon']],ice:[[370,207,102,65],[572,312,96,71]],b:[[483,318,23]]},
 {zh:'星際旋轉閘門',en:'Stellar Turnstile',par:5,scene:'moon',s:[125,373],h:[669,119],path:[[125,373,69],[272,365,56],[300,241,62],[407,169,62],[530,214,57],[669,119,74]],spin:[[305,241,32,1.65,4],[530,211,30,-1.25,4]],ice:[[168,330,91,60]],belt:[[420,161,79,54,95,45]]},
 {zh:'雙向蟲洞',en:'Twin Wormholes',par:6,scene:'cosmic',s:[138,361],h:[668,338],outer:[[64,329],[91,208],[171,108],[245,55],[386,42],[526,60],[632,108],[713,217],[750,327],[716,422],[627,447],[564,386],[565,301],[516,222],[439,179],[355,180],[269,211],[232,286],[235,389],[174,442],[92,414]],portal:[[167,257,20,509,120,20,'wormhole'],[328,115,20,630,257,20,'wormhole']],roll:[[397,110,23,45,0,1.4]],ice:[[561,202,75,66]]},
 {zh:'宇宙星冠大賽',en:'Cosmic Crown Cup',par:6,scene:'cosmic',s:[110,249],h:[682,251],outer:[[54,209],[89,111],[183,64],[306,51],[387,73],[458,49],[587,64],[684,106],[733,184],[751,252],[716,350],[646,419],[532,449],[430,414],[363,430],[270,451],[149,414],[78,339]],islands:[[246,247,89,81],[555,245,86,78]],spin:[[401,250,34,-1.55,4]],roll:[[396,116,23,54,0,1.2]],launch:[[181,118,19,630,369,20,'cannon']],portal:[[153,354,18,636,131,18,'wormhole']],ice:[[460,343,85,67]],cupMove:[0,24,1.05]}
];
const worldShapes=[forestShapes,candyShapes,islandShapes,spaceShapes];

// One corner-cut iteration preserves the designed corridor while producing rounded timber edges.
function soften(poly){return poly.flatMap((a,i)=>{let b=poly[(i+1)%poly.length];return [[a[0]*.82+b[0]*.18,a[1]*.82+b[1]*.18],[a[0]*.18+b[0]*.82,a[1]*.18+b[1]*.82]]})}
function ellipse(x,y,rx,ry){return Array.from({length:28},(_,i)=>{let a=i*2*Math.PI/28;return [x+Math.cos(a)*rx,y+Math.sin(a)*ry]})}
function makeCourse(t,i){
 const d=worldShapes[t][i],c={id:t*9+i,theme:t,hole:i+1,zh:d.zh,en:d.en,par:d.par,scene:d.scene,s:{x:d.s[0],y:d.s[1]},h:{x:d.h[0],y:d.h[1],r:16},bridge:d.bridge,edgeWater:d.edgeWater,cupMove:d.cupMove};
 c.contours=[d.outer?soften(d.outer):ribbon(d.path),...(d.islands||[]).map(a=>ellipse(...a))];
 c.walls=[];c.bumpers=(d.b||[]).map(a=>({...circle(...a.slice(0,3)),kick:a[3]||0}));c.water=(d.water||[]).map(a=>({...rect(...a),ellipse:true}));c.sand=(d.sand||[]).map(a=>({...rect(...a),ellipse:true}));c.spins=(d.spin||[]).map(a=>({...circle(...a.slice(0,3)),speed:a[3],arms:a[4]||2}));c.moving=(d.move||[]).map(a=>({...rect(...a.slice(0,4)),ax:a[4],ay:a[5],speed:a[6]}));c.rolling=(d.roll||[]).map(a=>({...circle(...a.slice(0,3)),ax:a[3],ay:a[4],speed:a[5]}));
 c.portals=(d.portal||[]).map(a=>Object.assign([circle(...a.slice(0,3)),circle(...a.slice(3,6))],{kind:a[6]||'magic'}));c.launch=(d.launch||[]).map(a=>Object.assign([circle(...a.slice(0,3)),circle(...a.slice(3,6))],{kind:'cannon'}));
 c.slope=(d.slope||[]).map(a=>({...rect(...a.slice(0,4)),dx:a[4],dy:a[5],ellipse:true}));c.boost=(d.boost||[]).map(a=>({...rect(...a.slice(0,4)),dx:a[4],dy:a[5],ellipse:true}));c.belt=(d.belt||[]).map(a=>({...rect(...a.slice(0,4)),dx:a[4],dy:a[5]}));c.flow=(d.flow||[]).map(a=>({...rect(...a.slice(0,4)),dx:a[4],dy:a[5],ellipse:true}));c.ice=(d.ice||[]).map(a=>({...rect(...a),ellipse:true}));
 c.carry=(d.carry||[]).map(a=>({...rect(...a.slice(0,4)),ax:a[4],ay:a[5],speed:a[6]}));c.dynamic=!!(c.spins.length||c.moving.length||c.rolling.length||c.carry.length||c.cupMove);
 c.edges=c.contours.flatMap((poly,pi)=>{let area=poly.reduce((sum,a,k)=>{let b=poly[(k+1)%poly.length];return sum+a[0]*b[1]-a[1]*b[0]},0),side=(area>0?1:-1)*(pi===0?1:-1);return poly.map((a,k)=>{let b=poly[(k+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);return {x:a[0],y:a[1],dx,dy,inv:1/(len*len),nx:-dy/len*side,ny:dx/len*side}})});
 return c;
}
const courses=themes.flatMap((_,t)=>worldShapes[t].map((_,i)=>makeCourse(t,i)));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(p,r,pad=0)=>r.ellipse?((p.x-(r.x+r.w/2))/(r.w/2+pad))**2+((p.y-(r.y+r.h/2))/(r.h/2+pad))**2<=1:p.x>=r.x-pad&&p.x<=r.x+r.w+pad&&p.y>=r.y-pad&&p.y<=r.y+r.h+pad;
const holeAt=(c,t)=>c.cupMove?{...c.h,x:c.h.x+Math.sin(t*c.cupMove[2])*c.cupMove[0],y:c.h.y+Math.sin(t*c.cupMove[2])*c.cupMove[1]}:c.h;
function movingAt(o,t){return {...o,x:o.x+Math.sin(t*o.speed)*o.ax,y:o.y+Math.sin(t*o.speed)*o.ay}}
function barAt(o,t,axis=0){const a=t*o.speed+axis*Math.PI/2;return {ax:o.x+Math.cos(a)*o.r,ay:o.y+Math.sin(a)*o.r,bx:o.x-Math.cos(a)*o.r,by:o.y-Math.sin(a)*o.r}}
function push(p,nx,ny,depth){p.x+=nx*(depth+.08);p.y+=ny*(depth+.08);let dot=p.vx*nx+p.vy*ny;if(dot<0){p.vx-=1.72*dot*nx;p.vy-=1.72*dot*ny;return true}return false}
function hitRect(p,o){let nx=p.x-clamp(p.x,o.x,o.x+o.w),ny=p.y-clamp(p.y,o.y,o.y+o.h),d=Math.hypot(nx,ny);if(d>=R)return false;if(d>.001)return push(p,nx/d,ny/d,R-d);let sides=[p.x-o.x,o.x+o.w-p.x,p.y-o.y,o.y+o.h-p.y],k=sides.indexOf(Math.min(...sides));return push(p,[-1,1,0,0][k],[0,0,-1,1][k],R+sides[k])}
function hitCircle(p,o,r=o.r){let dx=p.x-o.x,dy=p.y-o.y,d=Math.hypot(dx,dy);if(d>=r+R)return false;return push(p,d>.001?dx/d:1,d>.001?dy/d:0,r+R-d)}
function hitBar(p,o,t,axis=0){let b=barAt(o,t,axis),dx=b.bx-b.ax,dy=b.by-b.ay,u=clamp(((p.x-b.ax)*dx+(p.y-b.ay)*dy)/(dx*dx+dy*dy),0,1);return hitCircle(p,{x:b.ax+u*dx,y:b.ay+u*dy},7)}
function contourInfo(c,p){
 let inside=false,best=Infinity,qx=0,qy=0,edge=null;const x=p.x,y=p.y;
 for(const e of c.edges){let x2=e.x+e.dx,y2=e.y+e.dy;if((e.y>y)!==(y2>y)&&x<e.x+(y-e.y)*e.dx/e.dy)inside=!inside;
  let u=Math.max(0,Math.min(1,((x-e.x)*e.dx+(y-e.y)*e.dy)*e.inv)),cx=e.x+u*e.dx,cy=e.y+u*e.dy,dd=(x-cx)**2+(y-cy)**2;
  if(dd<best){best=dd;qx=cx;qy=cy;edge=e}
 }
 return {inside,dist:Math.sqrt(best),qx,qy,edge};
}
function within(c,p,pad=0){if(!c.contours)return p.x>=MINX+pad&&p.x<=MAXX-pad&&p.y>=MINY+pad&&p.y<=MAXY-pad;let b=contourInfo(c,p);return b.inside&&b.dist>=pad}
function hitContour(c,p){let bounced=false;
 for(let i=0;i<3;i++){let b=contourInfo(c,p);if(b.inside&&b.dist>=R-.02)break;
  if(c.edgeWater&&b.qx>c.edgeWater[0]&&b.qx<c.edgeWater[1]&&b.dist<25)return 'water';
  let nx=b.dist>.0001?(p.x-b.qx)/b.dist*(b.inside?1:-1):b.edge.nx,ny=b.dist>.0001?(p.y-b.qy)/b.dist*(b.inside?1:-1):b.edge.ny;
  bounced=push(p,nx,ny,b.inside?R-b.dist:R+b.dist)||bounced;
 }
 return bounced?'bounce':'none';
}
function safe(c,p,t=0){return !c.water.some(o=>inside(p,o,2))&&!c.walls.some(o=>inside(p,o,R-1))&&!c.bumpers.some(o=>dist(p,o)<R+o.r-1)&&!c.moving.some(o=>inside(p,movingAt(o,t),R-1))&&!c.rolling.some(o=>dist(p,movingAt(o,t))<R+o.r-1)&&within(c,p,R-.15)}
function restSafe(c,p,t){return safe(c,p,t)&&!c.spins.some(o=>dist(p,o)<o.r+R+7)&&!c.moving.some(o=>inside(p,{x:o.x-Math.abs(o.ax),y:o.y-Math.abs(o.ay),w:o.w+2*Math.abs(o.ax),h:o.h+2*Math.abs(o.ay)},R))&&!c.rolling.some(o=>dist(p,o)<o.r+R+Math.hypot(o.ax,o.ay))}
function settle(c,p,t){if(restSafe(c,p,t))return p;for(let r=8;r<=88;r+=8){for(let k=0;k<20;k++){let a=k*Math.PI/10,q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r};if(restSafe(c,q,t))return q}}return null}
function shoot(c,start,angle,power,phase=0,trace=false){
 const p={x:start.x,y:start.y,vx:Math.cos(angle)*MAX*clamp(power,.025,1),vy:Math.sin(angle)*MAX*clamp(power,.025,1)};
 let points=trace?[{x:p.x,y:p.y,t:phase}]:null,t=phase,hit=0,portalCooldown=0,boostCooldown=0,events=[],outcome='stop';
 for(let step=0;step<900;step++){
  t+=DT;portalCooldown=Math.max(0,portalCooldown-DT);boostCooldown=Math.max(0,boostCooldown-DT);
  const speed=Math.hypot(p.vx,p.vy);if(speed<7&&step>4)break;
  let drag=c.sand.some(o=>inside(p,o))?470:c.ice.some(o=>inside(p,o))?80:185;
  for(const o of [...c.slope,...c.belt,...c.flow])if(inside(p,o)&&speed>15){p.vx+=o.dx*DT;p.vy+=o.dy*DT}
  for(const o of c.carry)if(inside(p,movingAt(o,t))&&speed>10){let rate=Math.cos(t*o.speed)*o.speed*2;p.vx+=o.ax*rate*DT;p.vy+=o.ay*rate*DT}
  let v=Math.hypot(p.vx,p.vy);if(v>0){let k=Math.max(0,Math.min(MAX,v-drag*DT))/v;p.vx*=k;p.vy*=k}
  let prevX=p.x,prevY=p.y;p.x+=p.vx*DT;p.y+=p.vy*DT;
  let bounced=false;
  if(c.contours){
   let boundary=hitContour(c,p);
   if(boundary==='water'){outcome='water';if(trace){points.push({x:p.x,y:p.y,t});events.push({type:'water',t})}p.x=start.x;p.y=start.y;break}
   bounced=boundary==='bounce';
   if(!within(c,p,R-.2)){p.x=prevX;p.y=prevY;p.vx*=-.45;p.vy*=-.45;bounced=true}
  }else{
  if(p.x<MINX+R){p.x=MINX+R;if(p.vx<0){p.vx*=-.76;bounced=true}}
  if(p.x>MAXX-R){p.x=MAXX-R;if(p.vx>0){p.vx*=-.76;bounced=true}}
  if(p.y<MINY+R){p.y=MINY+R;if(p.vy<0){p.vy*=-.76;bounced=true}}
  if(p.y>MAXY-R){p.y=MAXY-R;if(p.vy>0){p.vy*=-.76;bounced=true}}
  }
  for(const o of c.walls)bounced=hitRect(p,o)||bounced;
  for(const o of c.bumpers){if(hitCircle(p,o)){bounced=true;if(o.kick){let dd=Math.max(.1,dist(p,o));p.vx+=(p.x-o.x)/dd*90*o.kick;p.vy+=(p.y-o.y)/dd*90*o.kick;if(trace)events.push({type:'jelly',t})}}}
  for(const o of c.rolling){let q=movingAt(o,t);bounced=hitCircle(p,q)||bounced;}
  for(const o of c.spins){bounced=hitBar(p,o,t)||bounced;if(o.arms===4)bounced=hitBar(p,o,t,1)||bounced;}
  for(const o of c.moving)bounced=hitRect(p,movingAt(o,t))||bounced;
  if(c.contours&&!within(c,p,R-.25)){p.x=prevX;p.y=prevY;p.vx*=-.35;p.vy*=-.35;bounced=true}
  if(bounced){hit++;if(trace)events.push({type:'bounce',t})}
  if(c.water.some(o=>inside(p,o))){outcome='water';if(trace){points.push({x:p.x,y:p.y,t});events.push({type:'water',t})}p.x=start.x;p.y=start.y;break}
  if(!portalCooldown){let all=[...c.portals,...c.launch];for(const pair of all){let n=pair.findIndex((o,k)=>(pair.kind!=='cannon'||k===0)&&dist(p,o)<o.r-1);if(n>=0){let q=pair[1-n],a=Math.atan2(p.vy,p.vx),isCannon=pair.kind==='cannon';
    if(trace)points.push({x:p.x,y:p.y,t});
    p.x=q.x+Math.cos(a)*(q.r+R+3);p.y=q.y+Math.sin(a)*(q.r+R+3);
    if(!safe(c,p,t)){p.x=q.x;p.y=q.y}if(isCannon){let v=Math.hypot(p.vx,p.vy)||1,k=Math.min(1,150/v);p.vx*=k;p.vy*=k}
    portalCooldown=1.1;if(trace)events.push({type:isCannon?'cannon':'portal',t});if(isCannon)t+=.42;if(trace)points.push({x:p.x,y:p.y,t,jump:!isCannon,flight:isCannon});break}}}
  if(!boostCooldown)for(const o of c.boost)if(inside(p,o)){p.vx+=o.dx*175;p.vy+=o.dy*175;boostCooldown=.8;if(trace)events.push({type:'boost',t});break}
  let cup=holeAt(c,t),hd=dist(p,cup),vv=Math.hypot(p.vx,p.vy);
  if(hd<19&&vv<280){outcome='hole';p.x=cup.x;p.y=cup.y;break}
  if(hd<29&&vv<105&&hd>0){p.vx+=(cup.x-p.x)/hd*85*DT;p.vy+=(cup.y-p.y)/hd*85*DT}
  if(trace&&step%3===0)points.push({x:p.x,y:p.y,t});
 }
 if(outcome==='stop'){let q=settle(c,p,t);if(q){p.x=q.x;p.y=q.y}else{p.x=start.x;p.y=start.y;outcome='blocked'}}
 if(trace)points.push({x:p.x,y:p.y,t});
 return {x:p.x,y:p.y,t,outcome,hit,points,events};
}
// Reverse shortest-path field. Uses a conservative expanded footprint, avoiding water.
const navCache=new Map();
function nav(c){if(navCache.has(c.id))return navCache.get(c.id);
 const unit=20,nx=c.contours?38:34,ny=c.contours?23:19,ox=c.contours?30:70,oy=c.contours?30:70,grid=new Float64Array(nx*ny).fill(Infinity),valid=new Uint8Array(nx*ny),p=i=>({x:ox+i%nx*unit,y:oy+Math.floor(i/nx)*unit}),idx=(x,y)=>clamp(Math.round((y-oy)/unit),0,ny-1)*nx+clamp(Math.round((x-ox)/unit),0,nx-1);
 for(let i=0;i<grid.length;i++){let a=p(i);valid[i]=within(c,a,c.contours?R+5:0)&&!c.walls.some(o=>inside(a,o,15))&&!c.water.some(o=>inside(a,o,10))&&!c.bumpers.some(o=>dist(a,o)<o.r+15)}
 let root=idx(c.h.x,c.h.y);grid[root]=0;let queue=[root],k=0;
 while(k<queue.length){let i=queue[k++],x=i%nx,y=Math.floor(i/nx);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){let xx=x+dx,yy=y+dy;if(xx<0||xx>=nx||yy<0||yy>=ny)continue;let j=yy*nx+xx;if(!valid[j]||grid[j]<=grid[i]+Math.hypot(dx,dy)*unit)continue;if(dx&&dy&&(!valid[y*nx+xx]||!valid[yy*nx+x]))continue;grid[j]=grid[i]+Math.hypot(dx,dy)*unit;queue.push(j)}}
 function cost(a){let j=idx(a.x,a.y),best=Infinity;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){let xx=j%nx+dx,yy=Math.floor(j/nx)+dy;if(xx<0||xx>=nx||yy<0||yy>=ny)continue;let n=yy*nx+xx;if(Number.isFinite(grid[n])&&(!c.contours||within(c,{x:(a.x+p(n).x)/2,y:(a.y+p(n).y)/2},R-1)))best=Math.min(best,grid[n]+dist(a,p(n)))}return Number.isFinite(best)?best:dist(a,c.h)+500}
 let result={cost,grid,p,idx};navCache.set(c.id,result);return result;
}
function chooseShot(c,pos,phase=0,level='master',seed=1){
 const field=nav(c),rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}, angles=[],powers=[.13,.23,.35,.48,.61,.74,.88,1], n=level==='easy'?14:level==='normal'?22:level==='hard'?30:42;
 const direct=Math.atan2(c.h.y-pos.y,c.h.x-pos.x), targetPower=clamp(Math.sqrt(2*185*dist(pos,c.h))/MAX,.08,1);
 for(let k=-3;k<=3;k++)angles.push(direct+k*.075);for(let k=0;k<n;k++)angles.push(k*2*Math.PI/n);
 for(const pair of [...c.portals,...c.launch])for(const o of pair)angles.push(Math.atan2(o.y-pos.y,o.x-pos.x));
 let tests=[];const assess=(a,p)=>{const r=shoot(c,pos,a,p,phase),s=r.outcome==='hole'?-1000:r.outcome==='water'||r.outcome==='blocked'?field.cost(pos)+450:field.cost(r)+dist(r,c.h)*.075+Math.max(0,25-dist(r,pos))*2;tests.push({angle:a,power:p,score:s,result:r});};
 for(const a of angles)for(const p of powers)assess(a,p);
 for(const m of [.84,.92,1,1.06,1.15])assess(direct,clamp(targetPower*m,.05,1));
 tests.sort((a,b)=>a.score-b.score);for(const best of tests.slice(0,4))for(const da of [-.055,0,.055])for(const dp of [-.05,0,.05])assess(best.angle+da,clamp(best.power+dp,.05,1));
 tests.sort((a,b)=>a.score-b.score);
 if(level==='master')return tests[0];
 let unique=tests.filter((v,i)=>i===0||tests.slice(0,i).every(q=>Math.abs(q.angle-v.angle)>.08||Math.abs(q.power-v.power)>.08));let range=level==='easy'?(c.contours?15:8):level==='normal'?(c.contours?6:4):2;let best=unique[Math.floor(rng()*Math.min(range,unique.length))]||tests[0];
 const aimError=level==='easy'?(c.contours?.32:.22):level==='normal'?(c.contours?.18:.15):.065,powerError=level==='easy'?(c.contours?.23:.14):level==='normal'?.11:.055;best={...best,angle:best.angle+(rng()-.5)*aimError,power:clamp(best.power+(rng()-.5)*powerError,.05,1)};
 return best;
}
return {W,H,R,MINX,MAXX,MINY,MAXY,themes,courses,shoot,chooseShot,barAt,movingAt,holeAt,inside,dist,clamp,safe,within,restSafe};
})();
if(typeof module!=='undefined')module.exports=GolfEngine;
