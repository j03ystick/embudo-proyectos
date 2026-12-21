// Genera los escenarios precalculados del simulador (node gen.js -> scen.json)
// Meta: 15 de diciembre = día 32 de trabajo (inicio lunes 9 nov, lunes a sábado).
const S=require('./sim.js');const sites=require('./sites.json');const fs=require('fs');
const B={pac:{name:'Pachuca, Hgo.',lat:20.1,lon:-98.76},tij:{name:'Tijuana, Baja California',lat:32.51,lon:-117.04},mer:{name:'Mérida, Yucatán',lat:20.97,lon:-89.62},
  chi:{name:'Chihuahua, Chihuahua',lat:28.63,lon:-106.07},pn:{name:'Piedras Negras, Coahuila',lat:28.7,lon:-100.52},tep:{name:'Tepic, Nayarit',lat:21.5,lon:-104.89},
  mty:{name:'Monterrey, Nuevo León',lat:25.733,lon:-100.338},gdl:{name:'Guadalajara, Jalisco',lat:20.67,lon:-103.35}};
// externos con plantas fijas: se quedan en su planta; el partner de Nayarit (desde el 16 nov = día 7) hace Tepic y sube a Mazatlán
const FIXED=[[B.tij,[13,23],true],[B.mer,[18],true],[B.chi,[44],true],[B.pn,[37],true],[B.tep,[8,11,12],true,'2026-11-16',6]];
function cfg(nOwn,o={}){
  const crews=[];for(let i=1;i<=nOwn;i++)crews.push({kind:'own',base:B.pac,zones:o.zones?o.zones[i-1]:[],fixed:[],fixedOnly:false});
  FIXED.forEach(([b,f,only,start,sd])=>crews.push({kind:'ext',base:b,zones:[],fixed:f,fixedOnly:only,start:start||'',startDay:sd||0}));
  (o.extra||[]).forEach(b=>crews.push({kind:'ext',base:b,zones:[],fixed:[],fixedOnly:false}));
  return {crews,extMaxKm:1000};
}
function build(c){let o=0,e=0;return c.crews.map(x=>Object.assign({},x,{id:x.kind==='own'?'P'+(++o):'E'+(++e),name:x.kind==='own'?'Propia '+o:'Externa '+x.base.name.split(',')[0],maxKm:x.kind==='ext'&&!(x.zones&&x.zones.length)?c.extMaxKm:0}))}
const P={iters:+process.env.IT||150000,restarts:+process.env.RS||16,seed:7,target:32};
const SC=[
 {id:'A',name:'Escenario 1 · 3 propias + externos fijos',cfg:cfg(3)},
 {id:'B',name:'Escenario 2 · 2 propias + externo Monterrey',cfg:cfg(2,{extra:[B.mty]})},
 {id:'C',name:'Escenario 3 · 1 propia + externos Monterrey y Guadalajara',cfg:cfg(1,{extra:[B.mty,B.gdl]})},
 {id:'R',name:'Referencia · 2 propias sin externos de ruta (no llega)',cfg:cfg(2)},
 {id:'Z',name:'Referencia · Por zona',cfg:cfg(3,{zones:[['R2','R3'],['R1'],['R4','R5FEMSA']]})},
];
const out=[];for(const sc of SC){const cr=build(sc.cfg);const r=S.solve(sites,cr,P);
 console.error(sc.id,r.makespan,'td',r.totalTravelDays,'km',r.totalKm,'cd',r.crewDays,'viol',r.violations);
 for(const x of r.routes)console.error('  ',x.crew.name.padEnd(24),x.end,'td',x.travelDays,'|',x.legs.map(l=>(l.fixed?'*':'')+l.site.ciudad+'('+l.travelDays+'+'+l.site.dias+')').join(' > '));
 out.push({id:sc.id,name:sc.name,cfg:sc.cfg,routeIdx:r.routeIdx,params:r.params});}
fs.writeFileSync('scen.json',JSON.stringify(out));
