import {makeDatacenter} from './datacenter-model.mjs';
import {previewImage} from './datacenter-preview.mjs';
const $=id=>document.getElementById(id);
const model=makeDatacenter();
let selected=null,focusSelection=()=>{},markSelection=()=>{};
const assetMap=new Map(model.assets.map(a=>[a.id,a]));
$('rackCount').textContent=model.assets.filter(a=>a.units).length;
$('assetCount').textContent=model.assets.length;
$('load').textContent=Math.round(model.assets.filter(a=>a.units).reduce((s,a)=>s+a.kw,0))+' kW';
for (const type of [...new Set(model.assets.map(a=>a.type))]) { const option=document.createElement('option');option.value=type;option.textContent=type;$('filter').append(option); }
function list(){
 const q=$('search').value.trim().toLocaleLowerCase('fr'),filter=$('filter').value;
 const found=model.assets.filter(a=>(!filter||a.type===filter)&&[a.name,a.id,a.type].join(' ').toLocaleLowerCase('fr').includes(q));
 $('assets').replaceChildren();
 for(const a of found){const button=document.createElement('button');button.className='asset';button.type='button';button.setAttribute('role','option');button.setAttribute('aria-selected',String(selected===a));button.innerHTML='<span><i class="dot"></i></span><small></small>';button.firstElementChild.append(document.createTextNode(a.name));button.lastElementChild.textContent=a.units?'42U':a.id;button.onclick=()=>select(a.id);$('assets').append(button)}
 $('assetInfo').textContent=found.length+' / '+model.assets.length+' équipements · simulation';
}
function select(id){
 selected=assetMap.get(id)||null;
 $('category').textContent=selected?.type||'Infrastructure';$('name').textContent=selected?.name||'Salle serveur';
 $('description').textContent=selected?.detail||'Sélectionne une baie ou un équipement sur la scène pour consulter ses caractéristiques.';
 $('details').replaceChildren();
 const fields=selected?[['Identifiant',selected.id],['Consommation',selected.kw.toFixed(1)+' kW'],['Format',selected.units?'42U':'Technique'],['État','Nominal (simulé)']]:[['Architecture','4 rangées'],['Refroidissement','Allées froides']];
 for (const [k,v] of fields){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;div.append(dt,dd);$('details').append(div)}
 $('focus').disabled=!selected||!rendererReady;list();markSelection(selected);
}
let rendererReady=false;
$('search').addEventListener('input',list);$('filter').addEventListener('change',list);$('focus').onclick=()=>selected&&focusSelection(selected);
list();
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
 let dirty=true;const scene=new THREE.Scene();scene.background=new THREE.Color(0x1b2c40);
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
 const layers={};const dummy=new THREE.Object3D();const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(.5,.5,1,32);
 for(const [key,items] of batches){const [kind,mat,layer]=key.split('|');const mesh=new THREE.InstancedMesh(kind==='0'?box:cylinder,materials[mat],items.length);mesh.castShadow=!(mat==='tile'||mat==='tile2'||mat==='glass'||mat==='vent'||mat==='green'||mat==='blue');mesh.receiveShadow=mat!=='glass';for(let i=0;i<items.length;i++){const [, ,x,y,z,w,h,d]=items[i];dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);(layers[layer]??=[]).push(mesh);}
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x1b2c40,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.725;floor.receiveShadow=true;scene.add(floor);
 const markers=new THREE.Group();scene.add(markers);markers.visible=false;
 function sprite(text,x,y,z){const c=document.createElement('canvas');c.width=320;c.height=72;const ctx=c.getContext('2d');ctx.fillStyle='#13283c';ctx.fillRect(0,0,320,72);ctx.strokeStyle='#7dc4df';ctx.lineWidth=3;ctx.strokeRect(2,2,316,68);ctx.fillStyle='#e7f6ff';ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,160,36);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));sp.position.set(x,y,z);sp.scale.set(1.7,.38,1);markers.add(sp);}
 for(const l of model.labels)sprite(l.text,l.x,l.y,l.z);
 for(const a of model.assets.filter(a=>!a.units&&a.id.startsWith('CRAC')))sprite(a.id,a.x,2.5,a.z);
 // Asset hit volumes are separate from detail meshes.
 const proxies=model.assets.map(a=>{let mesh=new THREE.Mesh(box,new THREE.MeshBasicMaterial());mesh.position.set(a.x,a.size[1]/2,a.z);mesh.scale.set(...a.size);mesh.userData.id=a.id;mesh.updateMatrixWorld(true);return mesh;});
 const selection=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0x64d9ff,depthTest:false}));selection.visible=false;selection.renderOrder=10;scene.add(selection);
 markSelection=a=>{dirty=true;selection.visible=!!a;if(a){selection.position.set(a.x,a.size[1]/2,a.z);selection.scale.set(...a.size.map(x=>x+.06));}};
 function view(name){controls.target.set(0,.35,0);camera.zoom=1;if(name==='top')camera.position.set(0,29,.01);else if(name==='front')camera.position.set(0,6,29);else camera.position.set(17,19,22);camera.updateProjectionMatrix();controls.update();document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));}
 focusSelection=a=>{controls.target.set(a.x,a.size[1]/2,a.z);camera.position.set(a.x+4,4,a.z+5);camera.zoom=a.units?5:3.2;camera.updateProjectionMatrix();controls.update();document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));$('reset').onclick=()=>{select(null);view('iso')};
 function toggle(id,items){const button=$(id);button.onclick=()=>{let on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));items.forEach(o=>o.visible=on);dirty=true;renderer.shadowMap.needsUpdate=true};}
 toggle('cables',layers.cables||[]);toggle('walls',[...(layers.walls||[]),...(layers.glazing||[])]);toggle('labels',[markers]);
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null;
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5){down=null;return}down=null;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(proxies,false)[0];if(hit)select(hit.object.userData.id);});
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const ratio=w/h;const span=Math.max(9.8,11.8/ratio);camera.left=-span*ratio;camera.right=span*ratio;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();renderer.setSize(w,h,false);dirty=true;}
 new ResizeObserver(resize).observe(canvas);view('iso');resize();
 renderer.render(scene,camera);renderer.shadowMap.autoUpdate=false;rendererReady=true;loading.hidden=true;$('renderState').textContent='3D prête · '+model.assets.length+' équipements';$('focus').disabled=!selected;markSelection(selected);
 function frame(){if(failed)return;controls.update();if(dirty){renderer.render(scene,camera);dirty=false}requestAnimationFrame(frame)}requestAnimationFrame(frame);
}
start().catch(fail);
