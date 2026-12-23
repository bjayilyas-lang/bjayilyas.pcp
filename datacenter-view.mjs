import {makeDatacenter} from './datacenter-model.mjs';
import {previewImage} from './datacenter-preview.mjs';
import {makeSimulation} from './datacenter-simulation.mjs';
import {mountNoc} from './datacenter-noc.mjs';
const $=id=>document.getElementById(id);
const model=makeDatacenter(),sim=makeSimulation(model.assets);
let noc=null,selected=null,selectedUnit=null,rendererReady=false,focusSelection=()=>{},markSelection=()=>{},updateVisuals=()=>{},returnToRoom=()=>{};
const assetMap=new Map(model.assets.map(a=>[a.id,a]));
let readings=sim.values();
$('rackCount').textContent=model.assets.filter(a=>a.units).length;$('assetCount').textContent=model.assets.length;
for(const type of [...new Set(model.assets.map(a=>a.type))]){const opt=document.createElement('option');opt.value=type;opt.textContent=type;$('filter').append(opt);}
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
function list(){
 const q=$('search').value.trim().toLocaleLowerCase('fr'),filter=$('filter').value;
 const found=model.assets.filter(a=>(!filter||a.type===filter)&&[sim.state[a.id].name,a.id,a.type].join(' ').toLocaleLowerCase('fr').includes(q));
 $('assets').replaceChildren();
 for(const a of found){const c=sim.state[a.id],r=readings.readings[a.id],button=node('button',undefined,'asset');button.type='button';button.setAttribute('role','option');button.setAttribute('aria-selected',String(selected===a));const main=node('span'),dot=node('i',undefined,'dot');dot.dataset.status=r.status;main.append(dot,document.createTextNode(c.name));const meta=node('span',undefined,'asset-reading');meta.append(node('small',a.units?r.temp.toFixed(1)+' °C':a.id),node('small',r.status));button.append(main,meta);button.onclick=()=>select(a.id);$('assets').append(button)}
 $('assetInfo').textContent=found.length+' / '+model.assets.length+' équipements · simulation';
}
function selectionDetails(){
 const a=selected,c=a?sim.state[a.id]:null,r=a?readings.readings[a.id]:null;
 $('category').textContent=a?.type||'Infrastructure';$('name').textContent=c?.name||'Salle serveur';
 $('description').textContent=a?.detail||'Sélectionne un équipement dans la salle ou dans l’inventaire. Modifie sa configuration et observe les effets sur la simulation.';
 $('selectedStatus').textContent=r?'● '+r.status.toUpperCase()+' · SIMULÉ':'';$('selectedStatus').dataset.status=r?.status||'';
 $('details').replaceChildren();
 const fields=a?[['Identifiant',a.id],['Consommation',r.kw.toFixed(1)+' kW'],['Température',r.temp.toFixed(1)+' °C'],[a.units?'Modules actifs':'État',a.units?r.activeModules+' / 11':r.status]]:[['Architecture','4 rangées'],['Refroidissement','Allées techniques']];
 for(const [k,v] of fields){const div=node('div');div.append(node('dt',k),node('dd',v));$('details').append(div)}
 $('focus').disabled=!a||!rendererReady;
 $('sceneTitle').textContent=a?c.name:'DATACENTER / DC-01';$('sceneCaption').textContent=a?(a.units?'Baie 42U · '+a.id:'Équipement · '+a.id):'Sélectionne un équipement pour l’inspecter';
}
function refresh(){
 readings=sim.values();$('load').textContent=readings.itPower.toFixed(0)+' kW';$('roomTemp').textContent=readings.roomTemp.toFixed(1)+' °C';
 $('capacityLine').textContent='Énergie '+readings.requested.toFixed(0)+' / '+readings.electricCapacity+' kW · Froid '+readings.coolingCapacity.toFixed(0)+' kW';
 const alerts=readings.alerts;const mission=$('mission');mission.hidden=readings.scenario==='normal';mission.textContent=alerts.length?'Objectif : corriger les alertes en intervenant sur les équipements concernés.':'Exercice réussi : tous les indicateurs sont redevenus nominaux.';
 const count=$('alertLine');count.className='alertline'+(alerts.some(a=>a.level==='critical')?' critical':alerts.length?' warn':'');count.textContent=alerts.length?'● '+alerts.length+' alerte(s) · '+alerts[0].message:'● Tous les indicateurs sont nominaux (simulation)';
 $('warnings').replaceChildren();if(!alerts.length)$('warnings').append(node('p','Aucune alerte active','muted'));
 for(const a of alerts){const e=node('div',a.message,'warning '+a.level);e.append(node('small',a.detail));if(a.asset){const action=node('button','Inspecter '+a.asset,'btn');action.type='button';action.onclick=()=>select(a.asset);e.append(action);}$('warnings').append(e)}
 $('events').replaceChildren();for(const e of sim.events){const el=node('div',undefined,'event');el.append(node('time',e.time),node('span',e.message));$('events').append(el)}
 selectionDetails();list();updateVisuals();noc?.update();
}
function edit(key,value,unit=null){if(!selected)return;sim.edit(selected.id,key,value,unit);refresh();renderConfig();}
function range(label,key,min,max,value,unit=null,suffix='%',parent=$('config')){
 const wrap=node('div',undefined,'control'),lbl=node('label'),out=node('output',value+suffix),inp=node('input');inp.type='range';inp.min=min;inp.max=max;inp.value=value;inp.id='edit-'+key+(unit===null?'':'-'+unit);lbl.htmlFor=inp.id;lbl.append(node('span',label),out);
 inp.oninput=()=>out.textContent=inp.value+suffix;inp.onchange=()=>edit(key,Number(inp.value),unit);wrap.append(lbl,inp);parent.append(wrap);
}
function power(label,value,unit=null,parent=$('config')){const wrap=node('label',undefined,'switchrow'),inp=node('input');inp.type='checkbox';inp.checked=value;inp.onchange=()=>edit('on',inp.checked,unit);wrap.append(node('span',label),inp);parent.append(wrap)}
function chooseUnit(i){selectedUnit=i;renderConfig();markSelection(selected,selectedUnit);$('sceneCaption').textContent='Baie 42U · module '+(i+1)+' / 11';}
function renderConfig(){
 const panel=$('config');panel.hidden=!selected;panel.replaceChildren();if(!selected)return;
 const a=selected,c=sim.state[a.id];panel.append(node('div','CONFIGURATION SIMULÉE','config-title'));
 const rename=node('label',undefined,'control'),input=node('input');input.type='text';input.value=c.name;input.maxLength=48;input.onchange=()=>edit('name',input.value);rename.append(node('span','Nom de l’équipement'),input);panel.append(rename);
 power('Alimentation',c.on);
 if(a.units){
  range('Charge moyenne des modules','load',0,100,Math.round(c.modules.reduce((n,m)=>n+m.load,0)/c.modules.length));
  panel.append(node('div','MODULES DE LA BAIE · 11 EMPLACEMENTS','config-title'));
  const grid=node('div',undefined,'unit-grid');
  for(let i=10;i>=0;i--){const m=c.modules[i],button=node('button',undefined,'unit'+(!m.on?' off':''));button.type='button';button.setAttribute('aria-pressed',String(selectedUnit===i));button.append(node('span','M'+String(i+1).padStart(2,'0')),node('small',m.on?'ON':'OFF'));button.onclick=()=>chooseUnit(i);grid.append(button)}panel.append(grid);
  if(selectedUnit!==null){const m=c.modules[selectedUnit],box=node('div',undefined,'unit-info');box.append(node('strong','Module '+String(selectedUnit+1).padStart(2,'0')));power('Alimentation du module',m.on,selectedUnit,box);range('Charge du module','load',0,100,m.load,selectedUnit,'%',box);panel.append(box)}
 }else if(a.type==='Refroidissement'){
  range('Vitesse de ventilation','fan',0,100,c.fan);
  if(a.id.startsWith('CRAC'))range('Consigne de température','setpoint',18,30,c.setpoint,null,' °C');
 }else if(a.id.startsWith('PDU'))range('Capacité disponible','capacity',0,65,c.capacity,null,' kW');
 if(a.id==='NOC'){panel.append(node('p','Ouvre le bureau de supervision pour administrer l’infrastructure.','muted'));const b=node('button','Ouvrir le PC de supervision','btn');b.type='button';b.onclick=()=>noc?.open();panel.append(b);}
}
function select(id,{focus=true,openConsole=true}={}){
 selected=assetMap.get(id)||null;selectedUnit=null;selectionDetails();renderConfig();list();markSelection(selected,selectedUnit);
 if(selected&&focus&&rendererReady){focusSelection(selected);const panel=$('inspector');if(!window.matchMedia?.('(max-width: 790px)').matches)panel.scrollIntoView({block:'nearest',behavior:'smooth'});}
 if(!selected)returnToRoom();
 if(selected?.id==='NOC'&&openConsole)noc?.open();
}
$('search').addEventListener('input',list);$('filter').addEventListener('change',list);$('focus').onclick=()=>selected&&focusSelection(selected);
$('applyScenario').onclick=()=>{sim.apply($('scenario').value);refresh();renderConfig();};
$('restore').onclick=()=>{$('scenario').value='normal';sim.apply('normal');refresh();renderConfig();};
$('backRoom').onclick=()=>select(null);
$('exportReport').onclick=()=>{
 const data={date:new Date().toISOString(),simulation:true,scenario:readings.scenario,indicateurs:{chargeIT_kW:readings.itPower,temperature_C:readings.roomTemp,capaciteElectrique_kW:readings.electricCapacity,capaciteFroid_kW:readings.coolingCapacity},equipements:model.assets.map(a=>({id:a.id,type:a.type,...sim.state[a.id],mesures:readings.readings[a.id]})),alertes:readings.alerts,journal:sim.events};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=node('a');link.href=url;link.download='bilan-datacenter.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
noc=mountNoc({root:document,assets:model.assets,sim,onChange:scenario=>{if(scenario)$('scenario').value=scenario;refresh();renderConfig();},onInspect:id=>select(id,{openConsole:false}),onExport:()=>$('exportReport').click()});
$('openNoc').onclick=()=>noc.open();
refresh();
const loading=$('loading'),canvas=$('sceneCanvas');
let failed=false;
const poster=document.createElement('img');poster.src=previewImage;poster.alt='Rendu architectural de la maquette 3D';loading.prepend(poster);
function fail(error){
 failed=true;rendererReady=false;$('focus').disabled=true;
 loading.hidden=false;loading.classList.add('error');$('loadingMessage').replaceChildren();
 const title=document.createElement('strong');title.textContent='Rendu 3D indisponible';const br=document.createElement('br');const msg=document.createTextNode('Vérifie WebGL puis réessaie. L’inventaire reste utilisable. ');const retry=document.createElement('button');retry.className='btn';retry.textContent='Réessayer';retry.onclick=()=>location.reload();$('loadingMessage').append(title,br,msg,retry);
 $('renderState').textContent='Mode inventaire';document.querySelectorAll('.toolbar button').forEach(b=>b.disabled=true);console.error(error);
}
async function start(){
 let timer;const [THREE,{OrbitControls}]=await Promise.race([Promise.all([import('three'),import('./vendor/three-r160/OrbitControls.js')]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Délai de chargement dépassé')),12000)})]).finally(()=>clearTimeout(timer));
 let dirty=true;const scene=new THREE.Scene();scene.background=new THREE.Color(0x18283a);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fail(new Error('Contexte WebGL perdu'))});
 const camera=new THREE.OrthographicCamera(-12,12,10,-10,.1,100);const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.075;controls.minZoom=.65;controls.maxZoom=9;controls.maxPolarAngle=Math.PI/2-.025;controls.minPolarAngle=.015;controls.target.set(0,.35,0);controls.addEventListener('change',()=>{dirty=true});
 scene.add(new THREE.HemisphereLight(0xdaf0ff,0x748391,2.1));
 const sunlight=new THREE.DirectionalLight(0xe4f0ff,3.0);sunlight.position.set(1,14,9);sunlight.castShadow=true;sunlight.shadow.mapSize.set(2048,2048);Object.assign(sunlight.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:35});sunlight.shadow.normalBias=.018;sunlight.shadow.bias=-.00015;sunlight.shadow.radius=3;scene.add(sunlight);
 const fill=new THREE.DirectionalLight(0xffe6cf,1.3);fill.position.set(10,8,-6);scene.add(fill);const rim=new THREE.DirectionalLight(0x8cbeff,1.6);rim.position.set(-7,8,-8);scene.add(rim);
 // Neutral studio reflection environment, generated on-device.
 const envScene=new THREE.Scene();envScene.background=new THREE.Color(0xa6bacd);
 for (const [x,y,z,w,h,d,color] of [[0,7,0,9,.2,9,0xffffff],[8,2,0,.2,7,8,0xc0e1ff],[-8,2,0,.2,6,6,0x7794b0],[0,2,-8,8,6,.2,0xf4f5ff]]){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));mesh.position.set(x,y,z);envScene.add(mesh);}
 const pmrem=new THREE.PMREMGenerator(renderer);const env=pmrem.fromScene(envScene,.06);scene.environment=env.texture;pmrem.dispose();envScene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 const materials={};for(const [id,[hex,metalness,roughness,emissiveIntensity]] of Object.entries(model.materials)){const color='#'+hex;materials[id]=new THREE.MeshStandardMaterial({color,metalness,roughness,...(emissiveIntensity?{emissive:color,emissiveIntensity}:{}),...(id==='glass'?{transparent:true,opacity:.32,depthWrite:false,metalness:.1}: {})});}
 // Instanced geometry keeps the 11,000+ small manufactured details inexpensive.
 const batches=new Map();for(const shape of model.shapes){const [kind,material,,,,,,,,layer]=shape;const key=[kind,material,layer].join('|');if(!batches.has(key))batches.set(key,[]);batches.get(key).push(shape);}
 const roomGroup=new THREE.Group(),detailGroup=new THREE.Group();scene.add(roomGroup,detailGroup);detailGroup.visible=false;let inDetail=false,detailAsset=null,unitProxies=[],unitHighlight=null;
 const layers={};const dummy=new THREE.Object3D();const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(.5,.5,1,32);
 for(const [key,items] of batches){const [kind,mat,layer]=key.split('|');const mesh=new THREE.InstancedMesh(kind==='0'?box:cylinder,materials[mat],items.length);mesh.castShadow=!(mat==='tile'||mat==='tile2'||mat==='glass'||mat==='vent'||mat==='green'||mat==='blue');mesh.receiveShadow=mat!=='glass';for(let i=0;i<items.length;i++){const [, ,x,y,z,w,h,d]=items[i];dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();roomGroup.add(mesh);(layers[layer]??=[]).push(mesh);}
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.16}));floor.rotation.x=-Math.PI/2;floor.position.y=-.725;floor.receiveShadow=true;scene.add(floor);
 const markers=new THREE.Group();roomGroup.add(markers);markers.visible=false;
 function sprite(text,x,y,z){const c=document.createElement('canvas');c.width=320;c.height=72;const ctx=c.getContext('2d');ctx.fillStyle='#13283c';ctx.fillRect(0,0,320,72);ctx.strokeStyle='#7dc4df';ctx.lineWidth=3;ctx.strokeRect(2,2,316,68);ctx.fillStyle='#e7f6ff';ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,160,36);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));sp.position.set(x,y,z);sp.scale.set(1.7,.38,1);markers.add(sp);}
 for(const l of model.labels)sprite(l.text,l.x,l.y,l.z);
 for(const a of model.assets.filter(a=>!a.units&&a.id.startsWith('CRAC')))sprite(a.id,a.x,2.5,a.z);
 // Asset hit volumes are separate from detail meshes.
 const proxyMat=new THREE.MeshBasicMaterial();const proxies=model.assets.map(a=>{let mesh=new THREE.Mesh(box,proxyMat);mesh.position.set(a.x,a.size[1]/2,a.z);mesh.scale.set(...a.size);mesh.userData.id=a.id;mesh.updateMatrixWorld(true);return mesh;});
 const selection=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0x64d9ff,depthTest:false}));selection.visible=false;selection.renderOrder=10;roomGroup.add(selection);
 const thermal=new THREE.Group();roomGroup.add(thermal);thermal.visible=false;
 const thermalMarkers=new Map();
 for(const a of model.assets.filter(a=>a.units)){const marker=new THREE.Mesh(new THREE.BoxGeometry(.61,.05,.97),new THREE.MeshBasicMaterial({color:0x58d3a6,transparent:true,opacity:.9}));marker.position.set(a.x,2.18,a.z);thermal.add(marker);thermalMarkers.set(a.id,marker);}
 function clearDetail(){for(const o of [...detailGroup.children]){detailGroup.remove(o);if(o.userData.ownedGeometry)o.geometry.dispose();if(o.userData.ownedMaterial)o.material.dispose();}unitProxies=[];unitHighlight=null;}
 const frontSign=a=>{const row=a.id.charCodeAt(0)-65;return row===0||row===2||row===3?1:-1};
 const offMaterial=new THREE.MeshStandardMaterial({color:0x25323e,roughness:.58,metalness:.2});
 function buildDetail(a){
   clearDetail();detailAsset=a;
   const shapes=model.shapes.filter(s=>s[8]===a.id);const c=sim.state[a.id];
   const sign=a.units?frontSign(a):1;
   for(const s of shapes){const [kind,mat,x,y,z,w,h,d]=s;
    const moduleIndex=a.units?Math.round((y-.33)/.145):-1;
    const isModule=moduleIndex>=0&&moduleIndex<11&&Math.abs(y-(.33+moduleIndex*.145))<.07;
    const off=!c.on||(isModule&&c.modules&&!c.modules[moduleIndex].on);
    const material=off&&['green','blue','amber','screen'].includes(mat)?offMaterial:materials[mat];
    const mesh=new THREE.Mesh(kind===0?box:cylinder,material);mesh.position.set(x-a.x,y,z-a.z);mesh.scale.set(w,h,d);mesh.castShadow=mat!=='glass';mesh.receiveShadow=mat!=='glass';detailGroup.add(mesh);
   }
   if(a.units){for(let i=0;i<11;i++){let p=new THREE.Mesh(box,proxyMat);p.position.set(0,.33+i*.145,sign*.565);p.scale.set(.55,.13,.06);p.userData.unit=i;p.updateMatrixWorld(true);unitProxies.push(p);}
    unitHighlight=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.56,.137,.075)),new THREE.LineBasicMaterial({color:0x65e3ff,depthTest:false}));unitHighlight.userData.ownedGeometry=true;unitHighlight.userData.ownedMaterial=true;unitHighlight.position.z=sign*.59;unitHighlight.visible=false;detailGroup.add(unitHighlight);
   }
   if(unitHighlight&&selectedUnit!==null){unitHighlight.visible=true;unitHighlight.position.y=.33+selectedUnit*.145;}
   renderer.shadowMap.needsUpdate=true;dirty=true;
 }
 function configureClip(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   const ratio=w/h;const a=detailAsset;let span;
   if(inDetail&&a)span=Math.max(a.size[1]*.82,a.size[2]*.74,a.size[0]*.85/ratio,a.size[2]*.66/ratio,1.15);
   else span=Math.max(7.6,10.8/ratio);
   camera.left=-span*ratio;camera.right=span*ratio;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();renderer.setSize(w,h,false);dirty=true;
 }
 let transition=null,zoomTransition=null;
 function moveCamera(pos,target,animate=true){const dest=new THREE.Vector3(...pos),look=new THREE.Vector3(...target);camera.zoom=1;camera.updateProjectionMatrix();
  if(animate&&rendererReady){transition={from:camera.position.clone(),to:dest,fromTarget:controls.target.clone(),target:look,start:performance.now()};}else{transition=null;camera.position.copy(dest);controls.target.copy(look);controls.update();dirty=true;}
 }
 controls.addEventListener('start',()=>{transition=null;zoomTransition=null});
 function detailView(which,animate=true){
  if(!detailAsset)return;
  const a=detailAsset,sign=a.units?frontSign(a):1,center=a.size[1]/2,d=Math.max(a.size[2],a.size[1],1)*2.6;
  const pos=which==='rear'?[-d*.55,center+d*.37,-d*sign]:which==='side'?[d,center+d*.43,0]:[d*.57,center+d*.42,d*sign];
  moveCamera(pos,[0,center,0],animate);document.querySelectorAll('[data-detail-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.detailView===which)));
 }
 function showDetail(a){for(const id of ['cables','walls','labels','thermal'])$(id).disabled=true;$('thermalLegend').hidden=true;transition=null;zoomTransition=null;inDetail=true;roomGroup.visible=false;detailGroup.visible=true;buildDetail(a);selection.visible=false;$('detailToolbar').hidden=false;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));configureClip();detailView('front',false);if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){camera.zoom=.72;camera.updateProjectionMatrix();zoomTransition=performance.now();}$('focus').textContent='Recentrer la vue';dirty=true;}
 function view(name){for(const id of ['cables','walls','labels','thermal'])$(id).disabled=false;$('thermalLegend').hidden=!thermal.visible;transition=null;zoomTransition=null;inDetail=false;roomGroup.visible=true;detailGroup.visible=false;detailAsset=null;clearDetail();$('detailToolbar').hidden=true;$('focus').textContent='Isoler et inspecter';configureClip();moveCamera(name==='top'?[0,29,.01]:name==='front'?[0,6,29]:[17,19,22],[0,.35,0],false);document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));renderer.shadowMap.needsUpdate=true;}
 focusSelection=a=>showDetail(a);returnToRoom=()=>view('iso');
 markSelection=(a,unit)=>{selection.visible=!!a&&!inDetail;if(a){selection.position.set(a.x,a.size[1]/2,a.z);selection.scale.set(...a.size.map(x=>x+.06));}if(unitHighlight){unitHighlight.visible=unit!==null;unitHighlight.position.y=.33+(unit??0)*.145;}dirty=true;};
 updateVisuals=()=>{for(const [id,m] of thermalMarkers){const r=readings.readings[id];m.material.color.setHex(r.status==='critique'?0xff675f:r.status==='arrêt'?0x7a8190:r.temp>=30?0xf9b55b:0x56cfa7);}
  if(inDetail&&detailAsset)buildDetail(detailAsset);dirty=true;};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{selected=null;selectedUnit=null;selectionDetails();renderConfig();list();view(b.dataset.view)});
 document.querySelectorAll('[data-detail-view]').forEach(b=>b.onclick=()=>detailView(b.dataset.detailView));$('reset').onclick=()=>select(null);
 function toggle(id,items){const button=$(id);button.onclick=()=>{let on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));items.forEach(o=>o.visible=on);dirty=true;renderer.shadowMap.needsUpdate=true};}
 toggle('cables',layers.cables||[]);toggle('walls',[...(layers.walls||[]),...(layers.glazing||[])]);toggle('labels',[markers]);toggle('thermal',[thermal]);const heatAction=$('thermal').onclick;$('thermal').onclick=()=>{heatAction();$('thermalLegend').hidden=!thermal.visible||inDetail;};
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null;
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5){down=null;return}down=null;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(inDetail?unitProxies:proxies,false)[0];if(hit){if(inDetail)chooseUnit(hit.object.userData.unit);else select(hit.object.userData.id);}});
 function resize(){configureClip();}
 new ResizeObserver(resize).observe(canvas);view('iso');resize();
 renderer.render(scene,camera);renderer.shadowMap.autoUpdate=false;rendererReady=true;loading.hidden=true;$('renderState').textContent='3D prête · '+model.assets.length+' équipements';$('focus').disabled=!selected;markSelection(selected,selectedUnit);if(selected)focusSelection(selected);updateVisuals();
 function frame(){if(failed)return;if(zoomTransition!==null){const t=Math.min(1,(performance.now()-zoomTransition)/320);camera.zoom=.72+.28*t*(2-t);camera.updateProjectionMatrix();dirty=true;if(t===1)zoomTransition=null;}if(transition){const t=Math.min(1,(performance.now()-transition.start)/350),ease=t*t*(3-2*t);camera.position.lerpVectors(transition.from,transition.to,ease);controls.target.lerpVectors(transition.fromTarget,transition.target,ease);dirty=true;if(t===1)transition=null;}controls.update();if(dirty){renderer.render(scene,camera);dirty=false}requestAnimationFrame(frame)}requestAnimationFrame(frame);
}
start().catch(fail);
