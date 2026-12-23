// Dimensions in metres. Demonstration inventory; no live monitoring.
export function makeDatacenter() {
 const materials={
  base:['60758a',.18,.72], edge:['aebdca',.25,.48], tile:['c6d0d6',.08,.72], tile2:['bcc8d1',.08,.72], seam:['627485',.1,.85],
  wall:['b6c4d2',.05,.72], wallInset:['e1e9ee',.05,.65], dark:['172432',.45,.52], frame:['334555',.65,.4],
  graphite:['293745',.5,.52], top:['455669',.6,.39], panel:['4d5b68',.65,.4], silver:['9aabb7',.75,.3],
  vent:['0e1925',.25,.7], green:['6adba6',.1,.35,1.3], blue:['47bce7',.15,.42,1.2], amber:['edb56c',.1,.4,.7],
  tray:['356c87',.65,.42], cable:['1686b8',.15,.65], power:['ba773d',.25,.5], hvac:['d0dce2',.25,.48],
  glass:['7c99ae',.15,.2], screen:['1c425d',.1,.38,.45], stripe:['548297',.2,.65],
  chair:['344c60',.1,.72], copper:['9d6c3e',.5,.42], shadow:['8397a6',.05,.9]
 };
 const shapes=[], assets=[], labels=[];
 const rnd=n=>Math.round(n*10000)/10000;
 function shape(kind,m,x,y,z,w,h,d,id='',layer='structure'){shapes.push([kind,m,...[x,y,z,w,h,d].map(rnd),id,layer]);}
 const b=(m,x,y,z,w,h,d,id='',l='structure')=>shape(0,m,x,y,z,w,h,d,id,l);
 const cy=(m,x,y,z,r,h,id='',l='structure')=>shape(1,m,x,y,z,r*2,h,r*2,id,l);
 function asset(id,name,type,x,z,size,detail,kw,units=0){assets.push({id,name,type,x,z,size,detail,kw,units});}
 // Raised floor and cutaway plinth
 b('base',0,-.48,0,14.4,.48,11.4);b('edge',0,-.22,0,14.46,.12,11.46);
 b('seam',0,-.075,0,14.35,.17,11.35);
 for(let i=0;i<24;i++)for(let j=0;j<19;j++){let x=-6.9+i*.6,z=-5.4+j*.6;b((i*7+j*3)%11===0?'tile2':'tile',x,.006,z,.587,.035,.587);}
 // Architectural shell. Rear and left are fully modelled; front/right are cut away.
 function wall(x,z,w,d,h){b('wall',x,h/2,z,w,h,d,'','walls');b('wallInset',x,h+.025,z,w+.035,.05,d+.035,'','walls');}
 wall(0,-5.58,14.4,.2,2.52);wall(-7.1,0,.2,11.3,2.52);
 for (let x=-6.6;x<7;x+=1.2){b('wallInset',x,1.2,-5.44,1.14,2.28,.07,'','walls');b('base',x-.57,1.24,-5.39,.035,2.4,.035,'','walls');}
 for (let z=-4.95;z<5.4;z+=1.2){b('wallInset',-6.96,1.2,z,.06,2.28,1.13,'','walls');}
 wall(6.99,-4.25,.23,2.5,2.35);wall(7.05,2.9,.2,5.3,.62);
 wall(-4.72,5.57,4.76,.2,.9);wall(3.96,5.57,6.35,.2,.9);
 // Entry, stairs and facade
 b('edge',-.8,-.25,5.93,2.16,.22,.53);b('wallInset',-.8,-.43,6.35,2.5,.14,.42);
 for(let x of [-1.94,.34]){b('frame',x,.98,5.51,.1,1.96,.14);b('wallInset',x,.96,5.49,.045,1.82,.11);}
 b('frame',-.8,1.97,5.51,2.4,.12,.19);b('glass',-.8,1.0,5.53,2.0,1.8,.035,'','glazing');b('silver',-.8,1.0,5.57,.045,1.82,.05,'','glazing');
 for(let x of [-.94,-.66])b('silver',x,.98,5.61,.045,.29,.04,'','glazing');
 // 4 rows of 8 racks. Front elevations have server blades, drive bays, LEDs and ports.
 const categories=['Réseau et sécurité','Calcul / virtualisation','Calcul / applications','Stockage et sauvegarde'];
 for(let row=0;row<4;row++){
  let z=-3.48+row*2.18,front=row%2===0?1:-1; if(row===3)front=1;
  for(let col=0;col<8;col++){
   let x=-2.56+col*.70, id=String.fromCharCode(65+row)+'-'+String(col+1).padStart(2,'0');
   let kw=[3.2,6.4,5.8,4.8][row]+(col%3)*.2;
   let detail=['Commutation ToR, brassage cuivre et fibre, pare-feu et routeurs redondants.','Hôtes hyperviseurs, serveurs de calcul et doubles alimentations.','Serveurs applicatifs, nœuds de calcul et supervision.','Baies de disques, contrôleurs SAN et sauvegardes.'][row];
   asset(id,'Baie '+id,categories[row],x,z,[.68,2.12,1.12],detail,kw,42);
   const p=(m,dx,y,dz,w,h,d,l='hardware')=>b(m,x+dx,y,z+front*dz,w,h,d,id,l);
   p('vent',0,1.03,0,.59,2.04,1.04);
   p('graphite',0,.085,0,.68,.13,1.13);p('top',0,2.09,0,.68,.09,1.13);
   for(let dx of [-.313,.313]){
    p('frame',dx,1.08,0,.048,2.04,1.13);
    for(let dz of [-.55,.55])p('silver',dx,1.08,dz,.026,1.97,.024);
    p('dark',dx,1.03,0,.026,1.85,.99);
   }
   for(let dz of [-.558,.558]){p('frame',0,.19,dz,.63,.055,.034);p('frame',0,2.02,dz,.63,.055,.034);}
   p('panel',0,1.96,.565,.54,.08,.037);p('blue',-.19,1.963,.586,.10,.018,.012);
   for(let k=0;k<11;k++){
    let y=.33+k*.145; let fac=row===0&&k>6?'silver':k%4===0?'panel':'graphite';
    p(fac,0,y,.548,.536,.129,.043);
    if(row===0&&k>6){
     for(let q=0;q<12;q++){p('vent',-.23+q*.041,y,.573,.032,.030,.018);p('green',-.23+q*.041,y+.03,.582,.012,.008,.009);}
    } else {
     for(let q=0;q<5;q++){let px=-.208+q*.086;p('vent',px,y,.573,.078,.082,.022);p('panel',px,y-.028,.588,.059,.011,.007);p(q===4?'blue':'green',px+.021,y+.026,.589,.012,.009,.006);}
    }
    p('silver',.242,y,.577,.024,.094,.028);
    p('green',.242,y+.038,.595,.013,.012,.009);
    p('panel',0,y,-.55,.54,.12,.03);
    for(let q=0;q<6;q++)p('vent',-.22+q*.085,y,-.574,.052,.065,.016);
   }
   p('silver',-.285,1.10,.593,.018,.23,.035);
   // Perforated roof panel and cable entry.
   for(let v=0;v<8;v++)p('vent',0,2.141,-.39+v*.11,.45,.012,.038);
   p('tray',0,2.24,-.26,.14,.24,.14,'cables');p('cable',.16,2.24,-.26,.045,.25,.045,'cables');
  }
  // overhead cable ladder along each row, individually modelled cross pieces
  for(let dz of [-.23,.23])b('tray',-.11,2.43,z+dz,5.84,.12,.043,'','cables');
  for(let k=0;k<24;k++)b('tray',-2.9+k*.245,2.39,z,.037,.045,.46,'','cables');
  for(let k=0;k<5;k++)b(k<3?'cable':'power',-.11,2.44,z-.12+k*.06,5.72,.03,.021,'','cables');
  labels.push({text:'RANGÉE '+String.fromCharCode(65+row),x:-3.05,y:2.68,z});
  // Floor air grilles
  let gz=z+front*.91;
  for(let q=0;q<8;q++){let x=-2.56+q*.7;b('stripe',x,.034,gz,.52,.025,.44);for(let n=0;n<10;n++)b('vent',x-.225+n*.05,.05,gz,.022,.008,.35);}
 }
 // Cross aisle cable trunk
 for(let x of [-3.04,-3.39])b('tray',x,2.43,-.2,.045,.12,7.36,'','cables');
 for(let k=0;k<30;k++)b('tray',-3.215,2.39,-3.75+k*.245,.36,.04,.035,'','cables');
 for(let k=0;k<4;k++)b(k<2?'cable':'power',-3.34+k*.08,2.44,-.2,.024,.04,7.3,'','cables');
 // CRAC units with louvres and status displays on the right, plus condensers
 for(let n=0;n<3;n++){
  let z=-3.65+n*1.50,x=5.56,id='CRAC-'+(n+1);
  asset(id,'Climatisation '+(n+1),'Refroidissement',x,z,[1.15,2.10,1.06],'Climatisation de précision, soufflage sous plancher et surveillance thermique.',1.8);
  b('hvac',x,1.08,z,1.17,2.10,1.06,id);b('edge',x,2.15,z,1.21,.06,1.1,id);
  b('frame',x- .598,1.02,z,.045,1.84,.94,id);
  for(let q=0;q<16;q++)b('silver',x-.63,.27+q*.09,z,.035,.036,.86,id);
  b('screen',x-.63,1.89,z-.16,.045,.18,.22,id);b('green',x-.66,1.89,z-.08,.012,.026,.025,id);
  for(let q=0;q<2;q++){cy('vent',x-.26+q*.52,2.192,z,.215,.025,id);cy('silver',x-.26+q*.52,2.212,z,.052,.025,id);for(let j=0;j<7;j++)b('frame',x-.26+q*.52-.15+j*.05,2.215,z,.014,.026,.35,id);}
 }
 // chilled-water skid at near right
 b('base',5.38,.13,3.54,2.2,.24,2.1);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){let x=4.88+i*.96,z=3.08+j*.94,id='COND-'+(i*2+j+1);asset(id,'Condenseur '+(i*2+j+1),'Refroidissement',x,z,[.88,.75,.88],'Échangeur à ventilateur axial en zone technique.',.65);b('hvac',x,.55,z,.9,.70,.9,id);cy('vent',x,.92,z,.36,.04,id);cy('silver',x,.96,z,.075,.04,id);for(let k=0;k<11;k++)b('panel',x-.30+k*.06,.97,z,.014,.028,.59,id);for(let k=0;k<8;k++)b('frame',x-.33+k*.09,.5,z+.458,.035,.48,.021,id);}
 b('tray',6.54,.22,1.5,.10,.12,7.65,'','cables');
 // UPS and electrical distribution in rear aisle
 for(let n=0;n<7;n++){let x=-3.0+n*.83,z=-4.9,id='PDU-'+(n+1);asset(id,'Armoire électrique '+(n+1),'Énergie',x,z,[.74,2.00,.55],'Distribution électrique, protection et alimentation secourue.',.4);b('hvac',x,1.0,z,.75,2,.56,id);b('panel',x,1.05,z+.29,.66,1.82,.035,id);b('vent',x,1.71,z+.316,.44,.28,.02,id);for(let q=0;q<8;q++)b('silver',x,1.60+q*.024,z+.33,.40,.009,.012,id);b('screen',x,1.21,z+.318,.20,.14,.018,id);b('green',x-.07,1.20,z+.332,.025,.025,.01,id);b('silver',x+.27,1.05,z+.32,.024,.16,.035,id);}
 // NOC/operations zone left: partitions and operator desk
 b('wall',-4.15,.60,2.75,.10,1.16,5.18);b('frame',-4.15,1.22,2.75,.14,.08,5.22);
 b('wall',-5.63,.65,-.08,2.96,1.25,.12);b('edge',-5.63,1.28,-.08,2.98,.08,.15);
 const nocStart=shapes.length;
 b('dark',-6.36,.41,2.7,.66,.72,3.9);b('wallInset',-6.33,.81,2.7,.86,.075,4.1);
 for(let j=0;j<3;j++){let z=1.38+j*1.30;b('frame',-6.56,1.14,z,.07,.45,.69);b('screen',-6.51,1.15,z,.023,.37,.60);b('silver',-6.48,.89,z,.14,.06,.12);b('dark',-6.05,.86,z,.23,.022,.39);for(let q=0;q<5;q++)b('blue',-6.495,1.02+q*.055,z-.14,.008,.012,.29-(q%3)*.05);cy('chair',-5.48,.48,z,.28,.10);b('chair',-5.28,.74,z,.09,.46,.50);cy('silver',-5.48,.24,z,.035,.34);for(let q of [-1,1]){b('dark',-5.48+.12*q,.075,z,.26,.045,.07);b('dark',-5.48,.075,z+.12*q,.07,.045,.26);}}
 for(let i=nocStart;i<shapes.length;i++)shapes[i][8]='NOC';
 asset('NOC','Poste de supervision','Supervision',-6.1,2.7,[1.1,1.4,4.1],'Console de supervision, visualisation de la disponibilité et journal des événements.',.55);
 // fire protection and access control
 for(let z of [-2.4,4.7]){b('frame',-6.85,1.42,z,.16,.46,.28);b('amber',-6.75,1.52,z,.05,.14,.15);}
 b('screen',.48,1.20,5.43,.17,.22,.065);
 return {materials,shapes,assets,labels};
}
