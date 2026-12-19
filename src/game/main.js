import * as THREE from 'three';
import {PLACES,moveTo} from '../core/town.js';
import {actions,lifeAction} from '../core/life.js';
import {wealthActions,wealthAction} from '../core/wealth.js';
import {PEOPLE,visit,relationship,goals} from '../core/relationships.js';
import {buildings,canMove,findNearby} from './world-data.js';

const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const STORAGE='vida-web-v1';
const init=()=>({day:1,hour:8,cash:1750,energy:100,morale:70,skill:0,vehicleWear:0,hunger:20,health:100,savings:0,homeOwned:false,job:'Depósito',inventory:0,business:false,stock:0,vehicleOwned:false,location:'home',relationships:{},log:[]});
let state=init();
try{const old=JSON.parse(localStorage.getItem(STORAGE)||'{}');if(old&&typeof old==='object')state={...state,...old};}catch{}
const residents=[{...PEOPLE[0],x:-12,z:21,shirt:0x9b6272},{...PEOPLE[1],x:11,z:-14,shirt:0x5c7881},{...PEOPLE[2],x:26,z:25,shirt:0xc3a36b}];
const interactables=[...buildings.map(p=>({...p,kind:'place'})),...residents.map(p=>({...p,kind:'person'}))];
let active=null,near=null,started=false,paused=true,elapsed=0,noticeTimer=0;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xe8c9a1);
scene.fog=new THREE.FogExp2(0xd7c5a4,0.006);
const canvas=$('game');
let renderer;
try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.15;
}catch(e){$('startupError').textContent='No se pudo iniciar WebGL. Habilitá la aceleración por hardware del navegador: '+e.message;throw e;}
const camera=new THREE.PerspectiveCamera(75,1,.08,350);
camera.rotation.order='YXZ';
const skyLight=new THREE.HemisphereLight(0xc2e5ff,0x6d654b,2.1);scene.add(skyLight);
const sun=new THREE.DirectionalLight(0xffd4a0,3.1);sun.position.set(65,24,-85);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-105;sun.shadow.camera.right=105;sun.shadow.camera.top=105;sun.shadow.camera.bottom=-105;
sun.shadow.camera.near=1;sun.shadow.camera.far=240;sun.shadow.bias=-0.00025;scene.add(sun);
const ambient=new THREE.AmbientLight(0xffd5a4,.25);scene.add(ambient);
const mat=(color,roughness=1,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const ground=mat(0x607b51),road=mat(0x9b9380),soil=mat(0x86765c),roof=mat(0x66564d),wood=mat(0x6d5140),windowMat=new THREE.MeshStandardMaterial({color:0xffd99d,emissive:0xc38c3d,emissiveIntensity:.4,roughness:.24,metalness:.15}),grassDark=mat(0x476b41);
function box(parent,w,h,d,material,x,y,z,shadow=true){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o;}
function plane(w,h,material,x,z,y=.01){const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o;}
function texture(base,kind,repeat){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,256,256);let seed=17;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);for(let i=0;i<18000;i++){ctx.fillStyle=rand()>.5?'rgba(255,245,210,.09)':'rgba(20,15,8,.12)';ctx.fillRect(rand()*256,rand()*256,1+rand()*4,1+rand()*3);}if(kind==='tile'||kind==='brick'){for(let y=0;y<256;y+=16){ctx.fillStyle='rgba(40,25,15,.35)';ctx.fillRect(0,y,256,2);for(let x=(y%32?12:0);x<256;x+=24)ctx.fillRect(x,y,2,16);}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
ground.map=texture('#718354','grass',65);ground.color.set(0xffffff);road.map=texture('#b7a084','dirt',12);road.color.set(0xffffff);
const roadX=z=>5*Math.sin(z*.055)+2*Math.sin(z*.12);
plane(320,320,ground,0,0,0);
const vertices=[],uv=[],indices=[];for(let i=0;i<=300;i++){const z=i-150,x=roadX(z);vertices.push(x-3.2,.025,z,x+3.2,.025,z);uv.push(0,i/12,1,i/12);if(i<300){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}}const roadGeo=new THREE.BufferGeometry();roadGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));roadGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));roadGeo.setIndex(indices);roadGeo.computeVertexNormals();const lane=new THREE.Mesh(roadGeo,road);lane.receiveShadow=true;scene.add(lane);
plane(300,5,road,0,0,.026);
const tileTex=texture('#89634f','tile',5),brickTex=texture('#ad9072','brick',3);
const smoke=[];
const obstacles=[];
function registerObstacle(x,z,w,d,pad=.45){obstacles.push({x,z,w:w+pad*2,d:d+pad*2});}
function house(p,i){if(p.id==='park')return;
 const group=new THREE.Group();group.position.set(p.x,0,p.z);scene.add(group);
 const w=p.id==='warehouse'?13:p.id==='school'?11:9,d=p.id==='warehouse'?11:9,h=p.id==='warehouse'?5:4.7;
 const masonry=mat(p.color),trim=mat(0xdfd0ad);
 box(group,w,h,d,masonry,0,h/2,0);
 box(group,w+.5,.16,d+.5,trim,0,.28,0);
 const rise=2.5,half=d/2+.45,slope=Math.atan2(rise,half),length=Math.hypot(rise,half);
 const roofing=mat(i%2?0x9ca9ad:0xffffff,.85,i%2?.35:0);if(!(i%2))roofing.map=tileTex;
 for(const side of [-1,1]){const panel=box(group,w+.9,.18,length,roofing,0,h+rise/2,side*half/2);panel.rotation.x=side*slope;}
 const gable=new THREE.Shape();gable.moveTo(-d/2,0);gable.lineTo(d/2,0);gable.lineTo(0,rise);gable.closePath();for(const side of [-1,1]){const g=new THREE.Mesh(new THREE.ShapeGeometry(gable),new THREE.MeshStandardMaterial({color:p.color,side:THREE.DoubleSide}));g.rotation.y=Math.PI/2;g.position.set(side*w/2,h,0);group.add(g);}
 if(i%2)masonry.map=brickTex;
 box(group,.75,2,.8,mat(0xa28a72),-w*.28,h+1.8,-1);
 box(group,.95,.18,1,wood,-w*.28,h+2.85,-1);
 smoke.push({x:p.x-w*.28,y:h+3,z:p.z-1});
 for(const side of [-1,1])for(const zz of [-2.5,2.5]){
  box(group,.16,1.6,1.5,wood,side*(w/2+.07),2.9,zz);
  box(group,.18,1.25,1.18,windowMat,side*(w/2+.17),2.9,zz,false);
 }
 for(const xx of [-w/3,w/3]){box(group,1.65,1.6,.13,wood,xx,2.9,d/2+.08);box(group,1.3,1.3,.16,windowMat,xx,2.9,d/2+.18,false);}
 box(group,1.5,3,.2,wood,0,1.7,d/2+.16);
 box(group,2.7,.23,1.2,trim,0,.22,d/2+1);
 for(let k=0;k<4;k++)box(group,.15,1.6,.15,wood,-w/2+.8+k*.22,h+.4,-d/2+.8);
 for(const xx of [-w/3,w/3]){box(group,.07,1.3,.21,trim,xx,2.9,d/2+.28,false);box(group,1.3,.07,.21,trim,xx,2.9,d/2+.28,false);}box(group,w+.5,.18,1.8,wood,0,.3,d/2+.8);for(const xx of [-w/2+.3,w/2-.3])box(group,.16,2.8,.16,trim,xx,1.7,d/2+1.45);registerObstacle(p.x,p.z,w,d,.5);
 const lamp=new THREE.PointLight(0xffb96c,2,13);lamp.position.set(0,3.4,d/2+1.5);group.add(lamp);
 return group;
}
buildings.forEach(house);[{x:-15,z:-46,color:0xc8b79a},{x:16,z:-48,color:0xa58c73},{x:-17,z:-68,color:0xb8a28c},{x:19,z:-73,color:0xbca78e},{x:-20,z:36,color:0xd1bd9e}].forEach((p,i)=>house(p,i+5));
const rng=(()=>{let s=18321;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)})();
function tree(x,z,scale=1){
 const t=new THREE.Group();t.position.set(x,0,z);scene.add(t);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.23*scale,.32*scale,3.4*scale,7),wood);
 trunk.position.y=1.7*scale;trunk.castShadow=true;t.add(trunk);
 const foliage=mat([0x466943,0x587448,0x718355,0x395f40][Math.floor(rng()*4)]);
 for(let l=0;l<3;l++){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry((2.5-l*.3)*scale,1),foliage);
 crown.position.set((rng()-.5)*.7, (3.6+l*.95)*scale,(rng()-.5)*.7);crown.castShadow=true;t.add(crown);}
}
for(let i=0;i<195;i++){let x=(rng()-.5)*290,z=(rng()-.5)*290;
 if(Math.abs(x-roadX(z))<9||Math.abs(z)<9||buildings.some(p=>Math.hypot(p.x-x,p.z-z)<15))continue;
 tree(x,z,.75+rng()*.65);}
const hedge=mat(0x4c6c39),stone=mat(0x857d70);
for(let i=-130;i<=130;i+=17){for(const side of [-1,1]){const x=side*(9+rng()*2);box(scene,1,.5,2.6,hedge,x,.3,i,false);}}
function bench(x,z){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,2.8,.16,.65,wood,0,.83,0);box(g,2.8,.75,.13,wood,0,1.28,-.3);for(const a of [-1,1])box(g,.13,.85,.5,stone,a*1.08,.44,0);}
const park=buildings.find(p=>p.id==='park');
plane(18,17,mat(0x7e9968),park.x,park.z,.039);
for(let i=0;i<14;i++){let a=i*2.4,r=4+(i%3)*1.1;tree(park.x+Math.cos(a)*r,park.z+Math.sin(a)*r,.65);}
bench(park.x-2,park.z+2);bench(park.x+3,park.z-1);
const fountain=new THREE.Group();fountain.position.set(park.x,0,park.z);scene.add(fountain);
const basin=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.8,.45,16),stone);basin.position.y=.3;basin.receiveShadow=true;fountain.add(basin);
const water=new THREE.Mesh(new THREE.CylinderGeometry(1.39,1.39,.035,24),new THREE.MeshStandardMaterial({color:0x6ea7b7,metalness:.35,roughness:.13}));water.position.y=.55;fountain.add(water);
const fountainPost=new THREE.Mesh(new THREE.CylinderGeometry(.19,.3,1.25,12),stone);fountainPost.position.y=1;fountain.add(fountainPost);
function human(person){const group=new THREE.Group();group.position.set(person.x,0,person.z);scene.add(group);
 const pants=mat(0x343d43),shirt=mat(person.shirt),skin=mat(0xc78f70),hair=mat(0x48372f);
 for(const side of [-1,1]){box(group,.33,1,.4,pants,side*.2,.5,0);box(group,.27,1,.28,shirt,side*.57,1.6,0);}
 box(group,.92,1.1,.45,shirt,0,1.65,0);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.36,12,10),skin);head.position.y=2.5;head.castShadow=true;group.add(head);
 const cap=new THREE.Mesh(new THREE.SphereGeometry(.37,12,8,0,Math.PI*2,0,Math.PI*.4),hair);cap.position.y=2.59;group.add(cap);
 group.userData={person,head};return group;}
const peopleMeshes=residents.map(human);
const grassBlade=mat(0x8e9f63);
const instanced=new THREE.InstancedMesh(new THREE.ConeGeometry(.09,.48,3),grassBlade,1150);
const tmp=new THREE.Object3D();
for(let i=0;i<1150;i++){let x=(rng()-.5)*170,z=(rng()-.5)*170;if(Math.abs(x-roadX(z))<6||Math.abs(z)<6){x+=x<0?-8:8;z+=z<0?-8:8;}tmp.position.set(x,.22,z);tmp.rotation.y=rng()*6.28;tmp.scale.set(.5+rng(),.8+rng()*.7,.5+rng());tmp.updateMatrix();instanced.setMatrixAt(i,tmp.matrix);}
instanced.instanceMatrix.needsUpdate=true;scene.add(instanced);
const player={x:roadX(12),z:12,yaw:0,pitch:0,height:1.73};
const keys=new Set(),blocked=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','tab']);
let mouseDown=false;

function updatePosition(dt){let dx=0,dz=0;dx+=Number(keys.has('d'))-Number(keys.has('a'));dz+=Number(keys.has('s'))-Number(keys.has('w'));if(dx===0&&dz===0)return;
 const len=Math.hypot(dx,dz);dx/=len;dz/=len;
 const speed=keys.has('shift')&&state.energy>8?7.6:4.2;
 const mx=(dx*Math.cos(player.yaw)-dz*Math.sin(player.y))*speed*dt;
 const mz=(dx*Math.sin(player.yaw)+dz*Math.cos(player.y))*speed*dt;
 if(canMove(player.x+mx,player.z,obstacles))player.x+=mx;
 if(canMove(player.x,player.z+mz,obstacles))player.z+=mz;
 if(speed>7)state.energy=clamp(state.energy-dt*.65,0,100);
}
function rotateView(dx,dy){player.yaw-=dx*.0025;player.pitch=clamp(player.pitch-dy*.0023,-1.35,1.35);}
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(!blocked.has(k))return;
 if(e.target.matches('input,textarea,select'))return;
 e.preventDefault();
 if(k==='tab'){togglePanel();return;}
 if(k==='e'&&!e.repeat){if(near)interact(near);return;}
 keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
canvas.addEventListener('click',()=>{if(started&&!active)canvas.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>{mouseDown=document.pointerLockElement===canvas;});
document.addEventListener('mousemove',e=>{if(mouseDown&&!paused)rotateView(e.movementX,e.movementY)});
window.addEventListener('resize',resize);
function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
resize();
const m=$('minimap').getContext('2d');
function drawMap(){
 const w=m.canvas.width,h=m.canvas.height;m.clearRect(0,0,w,h);m.fillStyle='#263e35';m.fillRect(0,0,w,h);
 const center={x:w/2,y:h/2},scale=.91;
 m.fillStyle='#9d9480';m.strokeStyle='#9d9480';m.lineWidth=6;m.beginPath();for(let z=-85;z<=85;z++){const x=center.x+roadX(z)*scale,y=center.y+z*scale;if(z===-85)m.moveTo(x,y);else m.lineTo(x,y);}m.stroke();m.fillRect(0,center.y-5,w,10);
 const dot=(x,z,color,r)=>{m.fillStyle=color;m.beginPath();m.arc(center.x+x*scale,center.y+z*scale,r,0,Math.PI*2);m.fill();};
 for(const p of buildings)dot(p.x,p.z,'#e6ca9b',4);
 for(const p of residents)dot(p.x,p.z,'#98badd',3);
 m.save();m.translate(center.x+player.x*scale,center.y+player.z*scale);m.rotate(-player.yaw);
 m.fillStyle='#fff';m.beginPath();m.moveTo(0,-7);m.lineTo(-5,5);m.lineTo(5,5);m.closePath();m.fill();m.restore();
}
function stateSave(){try{localStorage.setItem(STORAGE,JSON.stringify(state));}catch{}renderHud();}
function money(n){return '$ '+Math.round(n).toLocaleString('es-AR');}
function renderHud(){
 $('clock').textContent='Día '+state.day+' · '+String(Math.floor(state.hour)).padStart(2,'0')+':00';
 $('money').textContent=money(state.cash);
 $('meters').replaceChildren();
 for(const [label,n] of [['Energía',state.energy],['Salud',state.health],['Ánimo',state.morale],['Hambre',100-state.hunger]]){
 const span=document.createElement('span');span.className='pill';span.textContent=label+' '+Math.round(n)+'%';$('meters').append(span);}
}
function notify(message){$('toast').textContent=message;$('toast').hidden=false;noticeTimer=5;}
function action(label,net,energy,morale,extra={}){
 if(state.energy+energy<0)throw Error('Necesitás descansar');
 if(state.cash+net<0)throw Error('Fondos insuficientes');
 state={...state,...extra,day:state.day+1,hour:8,cash:state.cash+net,energy:clamp(state.energy+energy,0,100),morale:clamp(state.morale+morale,0,100),hunger:clamp(state.hunger+12,0,100),log:[{outcome:label,net},...state.log].slice(0,15)};
 stateSave();notify(label+' · '+money(net));
}
const activities={rest:['Descansar',-20,40,12],work:['Trabajar',210,-25,-5],training:['Capacitarse',-50,-15,8],socialize:['Pasear',-35,-8,24],repair:['Reparar vehículo',-140,-5,5]};
function performPlace(p){
 const a=activities[p.activity],net=a[1]-100+(p.activity==='work'?30*state.skill:0);
 action(a[0],net,a[2],a[3],{skill:Math.min(5,state.skill+(p.activity==='training'?1:0)),vehicleWear:Math.max(0,state.vehicleWear-(p.activity==='repair'?35:0))});
}
function button(label,fn){const el=document.createElement('button');el.textContent=label;el.addEventListener('click',()=>{try{fn();showPanel(active);}catch(e){notify(e.message);}});$('panelActions').append(el);}
function showPanel(subject){
 active=subject||null;$('panel').hidden=false;$('panelActions').replaceChildren();
 if(document.pointerLockElement)document.exitPointerLock();
 if(subject?.kind==='place'){
  $('panelTitle').textContent=subject.name;$('panelInfo').textContent='Realizá actividades en '+subject.name+'.';
  button(activities[subject.activity][0],()=>performPlace(subject));
 }else if(subject?.kind==='person'){
  $('panelTitle').textContent=subject.name;$('panelInfo').textContent=subject.role+' · Amistad '+relationship(state,subject.id)+'/100';
  button('Pasar el día juntos ($125)',()=>{state=visit(state,subject.id);stateSave();notify('Compartiste tiempo con '+subject.name);});
 }else{
  $('panelTitle').textContent='Mi vida';$('panelInfo').textContent='Oficio: '+state.job+' · Formación '+state.skill+'/5 · Ahorros '+money(state.savings)+' · '+(state.homeOwned?'Vivienda propia':'Alquiler');
  for(const a of actions)button(a.label,()=>{state=lifeAction(state,a.id);stateSave();notify(a.label);});
  for(const a of wealthActions)button(a.label,()=>{state=wealthAction(state,a.id);stateSave();notify(a.label);});
  const g=goals(state);const summary=document.createElement('p');summary.className='muted';summary.textContent='Objetivos: '+g.map(o=>(o.done?'✓ ':'○ ')+o.label).join(' · ');$('panelActions').append(summary);
 }
 $('history').replaceChildren();for(const h of state.log.slice(0,6)){const p=document.createElement('p');p.className='muted';p.textContent=h.outcome+' · '+money(h.net);$('history').append(p);}
}
function closePanel(){$('panel').hidden=true;active=null;}
function togglePanel(){if($('panel').hidden)showPanel(null);else closePanel();}
function interact(target){if(target.kind==='place'){state=moveTo(state,target.id);stateSave();}showPanel(target);}
$('menuBtn').onclick=togglePanel;$('closePanel').onclick=closePanel;
$('reset').onclick=()=>{if(!window.confirm('¿Reiniciar todos los avances de VIDA?'))return;state=init();stateSave();closePanel();notify('Partida reiniciada');};
$('start').onclick=()=>{$('overlay').hidden=true;started=true;paused=false;canvas.focus();canvas.requestPointerLock?.();};
const clock=new THREE.Clock();let fpsCount=0,fpsSum=0,lastStats=0;
function animate(){
 requestAnimationFrame(animate);
 const dt=Math.min(.05,clock.getDelta());if(started&&!paused&&!active)updatePosition(dt);
 elapsed+=dt;
 const bob=keys.has('w')||keys.has('a')||keys.has('s')||keys.has('d')?Math.sin(elapsed*11)*.035:0;
 camera.position.set(player.x,player.height+bob,player.z);camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
 // Rotate sky lighting through a warm late-afternoon cycle, rather than a hard day-night cut.
 const h=(state.hour+elapsed/120)%24,daylight=clamp(Math.sin((h-5)/14*Math.PI),.12,1);
 skyLight.intensity=1.1+daylight*.95;sun.intensity=1.0+daylight*2.1;
 for(let i=0;i<peopleMeshes.length;i++){const person=peopleMeshes[i],p=residents[i];person.position.y=Math.sin(elapsed*1.3+i)*.018;person.rotation.y=Math.atan2(player.x-p.x,player.z-p.z);}
 near=findNearby(player.x,player.z,interactables.map(o=>o.kind==='place'&&o.id!=='park'?{...o,z:o.z+(o.id==='warehouse'?6.5:5.5)}:o));
 $('prompt').hidden=!near||!!active||!started;
 if(near)$('prompt').textContent='[ E ]  '+(near.kind==='person'?'Hablar con ':'Entrar a ')+near.name;
 if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0)$('toast').hidden=true;}
 if(elapsed-lastStats>.25){drawMap();lastStats=elapsed;}
 renderer.render(scene,camera);
}
renderHud();animate();
