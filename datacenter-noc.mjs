// Local, educational workstation: commands modify only the shared simulation.
export function runNocCommand(sim,assets,line){
 const parts=String(line).trim().split(/\s+/),cmd=parts.shift()?.toLowerCase(),id=parts[0]?.toUpperCase(),asset=assets.find(a=>a.id===id);
 const v=sim.values(),r=asset&&v.readings[id];
 const error=text=>({text,error:true,changed:false});
 if(!cmd)return {text:'',changed:false};
 if(cmd==='help')return {text:'help                         Liste des commandes\nstatus                       État global\nlist [racks|infra]           Inventaire\ninspect ID                   Caractéristiques\npower ID on|off              Alimentation simulée\nload ID 0..100               Charge d’une baie\nfan ID 0..100                Ventilation\nscenario normal|cooling|overload|power\nalerts                       Alertes actives\nclear                        Effacer le terminal\nexit                         Fermer le terminal',changed:false};
 if(cmd==='clear')return {text:'',clear:true};if(cmd==='exit')return {text:'',exit:true};
 if(cmd==='status')return {text:'DC-01 · '+v.scenario+'\nCharge IT : '+v.itPower.toFixed(1)+' kW\nTempérature : '+v.roomTemp.toFixed(1)+' °C\nCapacité électrique : '+v.electricCapacity+' kW\nCapacité froid : '+v.coolingCapacity.toFixed(1)+' kW\nAlertes : '+v.alerts.length,changed:false};
 if(cmd==='list'){
  if(parts[0]&&!['racks','infra'].includes(parts[0].toLowerCase()))return error('Usage : list [racks|infra]');
  return {text:assets.filter(a=>!parts[0]||(parts[0].toLowerCase()==='racks'?a.units:!a.units)).map(a=>a.id.padEnd(10)+' '+v.readings[a.id].status.padEnd(10)+' '+sim.state[a.id].name).join('\n'),changed:false};
 }
 if(cmd==='alerts')return {text:v.alerts.length?v.alerts.map(a=>a.level.toUpperCase()+' · '+a.message+' '+a.detail).join('\n'):'Aucune alerte active.',changed:false};
 if(cmd==='scenario'){
  const scenario=parts[0]?.toLowerCase();if(!['normal','cooling','overload','power'].includes(scenario))return error('Usage : scenario normal|cooling|overload|power');
  sim.apply(scenario);return {text:'Scénario chargé : '+scenario,changed:true,scenario};
 }
 if(!['inspect','power','load','fan'].includes(cmd))return error('Commande inconnue. Tape help.');
 if(!asset)return error('Équipement inconnu. Tape list.');
 if(cmd==='inspect')return {text:id+' · '+sim.state[id].name+'\n'+asset.type+'\n'+asset.detail+'\nÉtat : '+r.status+' | '+r.kw.toFixed(1)+' kW | '+r.temp.toFixed(1)+' °C'+(asset.units?' | '+r.activeModules+'/11 modules':'') ,changed:false};
 if(cmd==='power'){
  const value=parts[1]?.toLowerCase();if(!['on','off'].includes(value))return error('Usage : power ID on|off');
  sim.edit(id,'on',value==='on');return {text:id+' · alimentation '+value.toUpperCase(),changed:true};
 }
 const value=Number(parts[1]);if(parts[1]===undefined||!Number.isFinite(value)||value<0||value>100)return error('Valeur entre 0 et 100 requise.');
 if(cmd==='load'&&!asset.units)return error('La charge est réglable sur les baies.');
 if(cmd==='fan'&&asset.type!=='Refroidissement')return error('La ventilation est réglable sur les équipements de refroidissement.');
 sim.edit(id,cmd,value);return {text:id+' · '+(cmd==='load'?'charge':'ventilation')+' '+value+' %',changed:true};
}

export function mountNoc({root,assets,sim,onChange,onInspect,onExport}){
 const $=id=>root.querySelector('#'+id),dialog=$('nocDialog'),page=$('nocPage'),detail=$('nocDetail'),tabs=[...dialog.querySelectorAll('[data-noc-tab]')];
 const make=(tag,text,cls)=>{let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const button=(text,action,cls='noc-btn')=>{let b=make('button',text,cls);b.type='button';b.onclick=action;return b};
 const div=(cls,text)=>make('div',text,cls);
 let tab='overview',activeId='A-01',search='',statusFilter='',history=[],historyIndex=0,terminal=[{text:'NOC-01 / console de démonstration\nTape help pour afficher les commandes.',kind:'info'}],lastTrigger=null;
 const samples=[];let lastEvent=-1;
 const rackAssets=assets.filter(a=>a.units),assetMap=new Map(assets.map(a=>[a.id,a]));
 function snapshot(){const v=sim.values(),event=sim.events[0]?.id??0;if(event!==lastEvent){samples.push({kw:v.itPower,temp:v.roomTemp});if(samples.length>30)samples.shift();lastEvent=event}return v;}
 function change(id,k,v,unit=null){sim.edit(id,k,v,unit);onChange();render();}
 function launchScenario(name){sim.apply(name);onChange(name);render();}
 function selectAsset(id){activeId=id;tab=assetMap.get(id)?.units?'racks':'infra';search='';statusFilter='';render();}
 function open(which='overview'){lastTrigger=document.activeElement;if(which)tab=which;render();if(!dialog.open){dialog.showModal();$('nocClose').focus();}}
 function close(){if(dialog.open)dialog.close();}
 dialog.addEventListener('close',()=>lastTrigger?.focus?.());
 $('nocClose').onclick=close;$('nocExport').onclick=onExport;
 for(const t of tabs)t.onclick=()=>{tab=t.dataset.nocTab;search='';statusFilter='';if(tab==='racks'&&!assetMap.get(activeId)?.units)activeId='A-01';if(tab==='infra'&&assetMap.get(activeId)?.units)activeId='CRAC-1';render()};
 function statusText(r){return make('span',r.status.toUpperCase(),'noc-status '+(r.status==='critique'?'critical':r.status==='nominal'?'ok':'warn'));}
 function metric(label,value,sub){const card=div('noc-metric');card.append(make('span',label),make('strong',value),make('small',sub));return card}
 function heading(title,sub){let e=div('noc-section-heading');e.append(make('h2',title),make('p',sub));return e}
 function bar(label,value,max,unit){const row=div('noc-meter'),cap=div('noc-meter-cap');cap.append(make('span',label),make('strong',value.toFixed(0)+' / '+max.toFixed(0)+' '+unit));const progress=make('progress');progress.max=Math.max(max,value,1);progress.value=value;row.append(cap,progress);return row;}
 function scenarioPanel(){const p=div('noc-block');p.append(heading('Atelier de diagnostic','Charge un incident, puis rétablis le fonctionnement nominal.'));const choices=div('noc-scenarios');for(const [id,title] of [['normal','Nominal'],['cooling','Panne climatisation'],['overload','Surcharge'],['power','Panne électrique']])choices.append(button(title,()=>launchScenario(id),'noc-btn '+(sim.values().scenario===id?'active':'')));p.append(choices);return p}
 function overview(v){
  page.append(heading('Supervision DC-01','Vue synthétique de la simulation et accès direct aux équipements.'));
  const cards=div('noc-metrics');cards.append(metric('Baies en service',rackAssets.filter(a=>sim.state[a.id].on).length+' / '+rackAssets.length,'Alimentation active'),metric('Charge IT',v.itPower.toFixed(1)+' kW','Puissance délivrée'),metric('Température',v.roomTemp.toFixed(1)+' °C','Température de salle'),metric('Alertes actives',String(v.alerts.length),v.alerts.length?'Diagnostic nécessaire':'État nominal'));page.append(cards);
  const two=div('noc-two'),map=div('noc-block');map.append(heading('Carte des baies','Clique sur une baie pour accéder à sa console.'));
  const rows=div('noc-rack-map');for(const row of ['A','B','C','D']){let line=div('noc-rack-row');line.append(make('span',row,'noc-row-letter'));for(const a of rackAssets.filter(a=>a.id.startsWith(row+'-'))){const r=v.readings[a.id];const b=button(a.id.slice(2),()=>selectAsset(a.id),'noc-rack-tile '+(r.status==='critique'?'critical':r.status==='nominal'?'ok':'warn'));b.title=a.id+' · '+r.status+' · '+r.temp.toFixed(1)+' °C';b.setAttribute('aria-label',b.title);line.append(b)}rows.append(line)}map.append(rows,make('p','Vert : nominal · ambre : alerte/arrêt · rouge : critique','noc-muted'));
  const capacity=div('noc-block');capacity.append(heading('Capacités','Comparaison demande / capacité disponible.'),bar('Électricité',v.requested,v.electricCapacity,'kW'),bar('Refroidissement',v.itPower,v.coolingCapacity,'kW'));
  const trend=div('noc-trend');trend.append(make('h3','Évolution de la charge IT'));const plot=div('noc-trendbars');for(const [i,s] of samples.entries()){const b=div('noc-trendbar');b.style.height=Math.max(2,s.kw/Math.max(1,...samples.map(x=>x.kw))*100)+'%';b.title='Mesure '+(i+1)+' : '+s.kw.toFixed(1)+' kW';plot.append(b)}trend.append(plot,make('small','Historique des actions · '+samples.length+' mesure(s)'));capacity.append(trend);two.append(map,capacity);page.append(two,scenarioPanel()); 
 }
 function field(label,value,min,max,suffix,apply){const wrap=make('label',undefined,'noc-control');const top=div('noc-control-label');const out=make('output',value+suffix);top.append(make('span',label),out);const input=make('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>out.textContent=input.value+suffix;input.onchange=()=>apply(Number(input.value));wrap.append(top,input);return wrap;}
 function equipment(v){
  const source=tab==='racks'?rackAssets:assets.filter(a=>!a.units);
  page.append(heading(tab==='racks'?'Serveurs et baies':'Énergie et refroidissement','Sélectionne un équipement pour modifier sa configuration simulée.'));
  const body=div('noc-equipment'),list=div('noc-block noc-list'),filters=div('noc-filters'),query=make('input');query.type='search';query.value=search;query.placeholder='Nom ou identifiant…';query.setAttribute('aria-label','Rechercher un équipement');const select=make('select');select.setAttribute('aria-label','État de l’équipement');
  for(const [val,label] of [['','Tous les états'],['nominal','Nominal'],['alerte','Alerte'],['critique','Critique'],['arrêt','Arrêt']]){const opt=make('option',label);opt.value=val;select.append(opt)}select.value=statusFilter;filters.append(query,select);list.append(filters);
  const table=make('table',undefined,'noc-table');const head=make('thead'),tr=make('tr');for(const h of ['Équipement','État','Charge / kW','°C'])tr.append(make('th',h));head.append(tr);const tbody=make('tbody');table.append(head,tbody);list.append(table);
  function filterRows(){tbody.replaceChildren();let visible=source.filter(a=>(!statusFilter||v.readings[a.id].status===statusFilter)&&[a.id,sim.state[a.id].name,a.type].join(' ').toLowerCase().includes(search.toLowerCase()));for(const a of visible){let r=v.readings[a.id],row=make('tr');if(a.id===activeId)row.className='selected';let name=make('td');name.append(button(sim.state[a.id].name,()=>{activeId=a.id;render()},'noc-link'));let status=make('td');status.append(statusText(r));row.append(name,status,make('td',a.units?r.load+' %':r.kw.toFixed(1)+' kW'),make('td',r.temp.toFixed(1)));tbody.append(row)}if(!visible.length){let row=make('tr'),cell=make('td','Aucun résultat');cell.colSpan=4;row.append(cell);tbody.append(row)}}
  query.oninput=()=>{search=query.value;filterRows()};select.onchange=()=>{statusFilter=select.value;filterRows()};filterRows();
  const a=assetMap.get(activeId);const inspect=div('noc-block noc-inspect');
  if(a&&source.includes(a)){
   let c=sim.state[a.id],r=v.readings[a.id];inspect.append(heading(c.name,a.type),statusText(r),make('p',a.detail,'noc-muted'));
   const stats=div('noc-inspect-stats');stats.append(metric('Puissance',r.kw.toFixed(1)+' kW','Simulée'),metric('Température',r.temp.toFixed(1)+' °C','Simulée'));inspect.append(stats);
   if(a.units)inspect.append(make('p','Gestion simulée · 10.20.'+(a.id.charCodeAt(0)-64)+'.'+Number(a.id.slice(2)),'noc-muted'));
   inspect.append(button(c.on?'Arrêter l’équipement':'Démarrer l’équipement',()=>change(a.id,'on',!c.on),c.on?'noc-btn danger':'noc-btn positive'));
   if(a.units){
    inspect.append(field('Charge des modules',Math.round(c.modules.reduce((n,m)=>n+m.load,0)/c.modules.length),0,100,' %',value=>change(a.id,'load',value)));
    inspect.append(make('h3','Modules · '+r.activeModules+'/11 en service'));const modules=div('noc-modules');c.modules.forEach((m,i)=>{const b=button('M'+String(i+1).padStart(2,'0')+' '+(m.on?'ON':'OFF'),()=>change(a.id,'on',!m.on,i),'noc-unit '+(m.on?'ok':'warn'));b.setAttribute('aria-pressed',String(m.on));b.title='Basculer l’alimentation du module '+(i+1);modules.append(b)});inspect.append(modules);
   }else if(a.type==='Refroidissement'){inspect.append(field('Ventilation',c.fan,0,100,' %',value=>change(a.id,'fan',value)));if(a.id.startsWith('CRAC'))inspect.append(field('Consigne',c.setpoint,18,30,' °C',value=>change(a.id,'setpoint',value)));}
   else if(a.id.startsWith('PDU'))inspect.append(field('Capacité disponible',c.capacity,0,65,' kW',value=>change(a.id,'capacity',value)));
   inspect.append(button('Voir l’équipement en 3D',()=>{close();onInspect(a.id)},'noc-btn primary'));
  }else inspect.append(make('p','Sélectionne un équipement.'));
  body.append(list,inspect);page.append(body);
 }
 function alerts(v){page.append(heading('Centre des alertes','Actions correctives et journal de la simulation.'));const block=div('noc-block');
  if(!v.alerts.length)block.append(make('p','✓ Aucun incident actif','noc-ok'));
  for(const a of v.alerts){const row=div('noc-incident '+a.level),content=div('noc-incident-copy');content.append(make('strong',a.message),make('small',a.detail));row.append(content);if(a.asset)row.append(button('Diagnostiquer '+a.asset,()=>selectAsset(a.asset)));block.append(row)}page.append(block);
  const logs=div('noc-block');logs.append(heading('Journal d’administration','Actions effectuées dans la salle ou depuis le poste.'));for(const e of sim.events){const line=div('noc-log');line.append(make('time',e.time),make('span',e.message),make('span',e.level==='warn'?'AVERT.':'INFO','noc-muted'));logs.append(line)}page.append(logs);
 }
 function consoleTab(){
  page.append(heading('Terminal d’administration','Commandes locales reliées uniquement à la simulation.'));
  const screen=div('noc-terminal'),output=make('pre',undefined,'noc-console-output');output.setAttribute('aria-live','polite');output.textContent=terminal.map(e=>e.text).join('\n');screen.append(output);
  const form=make('form',undefined,'noc-command'),prompt=make('label','admin@noc-01:~$');const input=make('input');input.id='nocCommandInput';prompt.htmlFor=input.id;input.autocomplete='off';input.spellcheck=false;input.placeholder='help';form.append(prompt,input);let run=make('button','Exécuter','noc-btn');run.type='submit';form.append(run);
  function submit(line){const cmd=line.trim();if(!cmd)return;history.push(cmd);historyIndex=history.length;const result=runNocCommand(sim,assets,cmd);if(result.clear)terminal=[];else{terminal.push({text:'admin@noc-01:~$ '+cmd});if(result.text)terminal.push({text:result.text})}terminal=terminal.slice(-100);if(result.changed)onChange(result.scenario);if(result.exit){tab='overview';render();return}render();$('nocCommandInput')?.focus();}
  form.onsubmit=e=>{e.preventDefault();submit(input.value)};input.onkeydown=e=>{if(e.key==='ArrowUp'){e.preventDefault();historyIndex=Math.max(0,historyIndex-1);input.value=history[historyIndex]||''}if(e.key==='ArrowDown'){e.preventDefault();historyIndex=Math.min(history.length,historyIndex+1);input.value=history[historyIndex]||''}};
  screen.append(form);page.append(screen);output.scrollTop=output.scrollHeight;const quick=div('noc-scenarios');for(const cmd of ['help','status','list racks','alerts'])quick.append(button(cmd,()=>submit(cmd)));page.append(quick);
 }
 function render(){const v=snapshot();for(const t of tabs){t.setAttribute('aria-selected',String(t.dataset.nocTab===tab));t.classList.toggle('active',t.dataset.nocTab===tab)}
  $('nocAlertCount').textContent=v.alerts.length+' alerte'+(v.alerts.length===1?'':'s');$('nocStatus').textContent=sim.state.NOC.on?'Poste NOC actif':'Console de secours · NOC arrêté';
  $('nocStatus').className=sim.state.NOC.on?'noc-ok':'noc-warn';page.replaceChildren();
  if(tab==='overview')overview(v);else if(tab==='racks'||tab==='infra')equipment(v);else if(tab==='alerts')alerts(v);else consoleTab();
 }
 return {open,close,update(){snapshot();if(dialog.open)render()}};
}
