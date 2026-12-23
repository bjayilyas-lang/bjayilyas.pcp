// Educational DCIM simulation. Values are synthetic, with a simplified steady-state thermal model.
export function makeSimulation(assets) {
 const initial=()=>Object.fromEntries(assets.map(a=>[a.id,{
   name:a.name,on:true,load:a.units?70:60,fan:75,setpoint:22,capacity:a.id.startsWith('PDU')?42:0,
   modules:a.units?Array.from({length:11},()=>({on:true,load:70})):null
 }]));
 let state=initial(),events=[],scenario='normal',sequence=0;
 const record=(message,level='info')=>{events.unshift({id:++sequence,time:new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),message,level});events=events.slice(0,30)};
 const assetMap=new Map(assets.map(a=>[a.id,a]));
 function values(){
  const racks=assets.filter(a=>a.units),coolers=assets.filter(a=>a.id.startsWith('CRAC')),condensers=assets.filter(a=>a.id.startsWith('COND')),pdus=assets.filter(a=>a.id.startsWith('PDU'));
  const cooling= coolers.reduce((sum,a)=>sum+(state[a.id].on?75*state[a.id].fan/100:0),0);
  const external=condensers.reduce((s,a)=>s+(state[a.id].on?state[a.id].fan/100:0),0)/(condensers.length||1);
  const coolingCapacity=cooling*Math.min(1,external/.75);
  const electricCapacity=pdus.reduce((sum,a)=>sum+(state[a.id].on?state[a.id].capacity:0),0);
  const activeCoolers=coolers.filter(a=>state[a.id].on);
  const setpoint=activeCoolers.length?activeCoolers.reduce((s,a)=>s+state[a.id].setpoint,0)/activeCoolers.length:30;
  const requested=racks.reduce((sum,a)=>sum+requestedPower(a),0);
  const availableRatio=requested>0?Math.min(1,electricCapacity/requested):1;
  const itPower=requested*availableRatio;
  const aux=assets.filter(a=>!a.units).reduce((s,a)=>s+(state[a.id].on?a.kw*(a.type==='Refroidissement'?.35+.65*state[a.id].fan/100:1):0),0);
  const roomTemp=setpoint+2+Math.max(0,itPower-coolingCapacity)*.13;
  let readings={};
  for(const a of assets){
   const cfg=state[a.id];const requestedKw=requestedPower(a);const kw=a.units?requestedKw*availableRatio:cfg.on?a.kw*(a.type==='Refroidissement'?.35+.65*cfg.fan/100:1):0;
   const temp=a.units?roomTemp+(requestedKw/Math.max(a.kw,1))*5+(Number(a.id.slice(-2))%4)*.35:roomTemp;
   let status='nominal';if(!cfg.on)status='arrêt';else if(a.units&&availableRatio<.98)status='critique';else if(a.units&&temp>=35)status='critique';else if(a.units&&(temp>=30||cfg.modules.some(m=>!m.on)))status='alerte';
   readings[a.id]={kw,temp,status,activeModules:cfg.modules?.filter(m=>m.on).length??0,load:cfg.modules?Math.round(cfg.modules.reduce((n,m)=>n+(m.on?m.load:0),0)/cfg.modules.length):cfg.load};
  }
  const alerts=[];
  if(requested>electricCapacity+.01)alerts.push({level:'critical',message:'Puissance demandée supérieure à la capacité électrique.',detail:requested.toFixed(1)+' / '+electricCapacity.toFixed(1)+' kW. Rétablir une armoire électrique ou réduire la charge IT.',asset:pdus.find(a=>!state[a.id].on)?.id||pdus.slice().sort((a,b)=>state[a.id].capacity-state[b.id].capacity)[0]?.id});
  if(itPower>coolingCapacity+.01)alerts.push({level:'warn',message:'Capacité de refroidissement insuffisante.',detail:itPower.toFixed(1)+' / '+coolingCapacity.toFixed(1)+' kW. Rétablir la ventilation ou la climatisation.',asset:coolers.find(a=>!state[a.id].on)?.id||coolers[0]?.id});
  const hot=racks.filter(a=>readings[a.id].temp>=35&&state[a.id].on);if(hot.length)alerts.push({level:'critical',message:hot.length+' baie(s) en surchauffe.',detail:'Seuil simulé : 35 °C. Vérifier la puissance et le refroidissement.',asset:hot[0].id});
  const offline=assets.filter(a=>!state[a.id].on);if(offline.length)alerts.push({level:'warn',message:offline.length+' équipement(s) à l’arrêt.',detail:offline.map(a=>a.id).join(', '),asset:offline[0].id});
  const disabled=racks.reduce((n,a)=>n+state[a.id].modules.filter(m=>!m.on).length,0);if(disabled)alerts.push({level:'warn',message:disabled+' module(s) désactivé(s).',detail:'Vérifier les modules désactivés.',asset:racks.find(a=>state[a.id].modules.some(m=>!m.on))?.id});
  return {readings,requested,itPower,aux,total:itPower+aux,electricCapacity,coolingCapacity,roomTemp,alerts,scenario};
 }
 function requestedPower(a){const c=state[a.id];if(!c.on||!a.units)return 0;return a.kw*c.modules.reduce((s,m)=>s+(m.on?.28+.72*m.load/100:0),0)/c.modules.length;}
 function edit(id,k,v,unit=null){
  const c=state[id],a=assetMap.get(id);if(!c||!a)return;
  if(unit!==null){if(!c.modules?.[unit]||!['on','load'].includes(k))return;c.modules[unit][k]=k==='on'?Boolean(v):Math.max(0,Math.min(100,Number(v)||0));}
  else if(k==='name'){c.name=String(v).trim().slice(0,48)||a.name;}
  else if(k==='on'){c.on=Boolean(v);}
  else if(k==='load'&&c.modules){const load=Math.max(0,Math.min(100,Number(v)||0));c.load=load;c.modules.forEach(m=>m.load=load);}
  else if(k==='fan'&&a.type==='Refroidissement'){c.fan=Math.max(0,Math.min(100,Number(v)||0));}
  else if(k==='setpoint'&&id.startsWith('CRAC')){c.setpoint=Math.max(18,Math.min(30,Number(v)||22));}
  else if(k==='capacity'&&id.startsWith('PDU')){c.capacity=Math.max(0,Math.min(65,Number(v)||0));}
  else return;
  const labels={name:'nom',on:'alimentation',load:'charge',fan:'ventilation',setpoint:'consigne',capacity:'capacité'};
  record(a.id+(unit!==null?' · module '+(unit+1):'')+' · '+labels[k]+' → '+(k==='on'?(v?'Marche':'Arrêt'):v),k==='on'&&!v?'warn':'info');
 }
 function apply(name){state=initial();scenario=name;
  if(name==='cooling'){for(const a of assets.filter(a=>a.id.startsWith('CRAC')).slice(0,2))state[a.id].on=false;}
  if(name==='overload'){for(const a of assets.filter(a=>a.units))state[a.id].modules.forEach(m=>m.load=100);for(const a of assets.filter(a=>a.id.startsWith('PDU')))state[a.id].capacity=20;}
  if(name==='power'){for(const a of assets.filter(a=>a.id.startsWith('PDU')).slice(0,5))state[a.id].on=false;}
  record({normal:'Retour à la configuration nominale',cooling:'Incident : perte de deux climatiseurs',overload:'Test : charge IT à 100 % et capacité limitée',power:'Incident : perte de cinq alimentations'}[name]||'Scénario modifié',name==='normal'?'info':'warn');
 }
 record('Simulation initialisée');
 return {get state(){return state},get events(){return events},values,edit,apply};
}
