// Aplana scen.json para el Excel (node flat.js -> flat.json)
const S=require('./sim.js'),sites=require('./sites.json'),sc=require('./scen.json'),fs=require('fs');
function build(c){let o=0,e=0;return c.crews.map(x=>Object.assign({},x,{id:x.kind==='own'?'P'+(++o):'E'+(++e),name:x.kind==='own'?'Propia '+o:'Externa '+x.base.name.split(',')[0],maxKm:x.kind==='ext'&&!(x.zones&&x.zones.length)?c.extMaxKm:0}))}
const out=sc.map(s=>{const r=S.solve(sites,build(s.cfg),Object.assign({},s.params,{fixedRoutes:s.routeIdx}));
 return {cfg:{id:s.id,name:s.name,nOwn:s.cfg.crews.filter(c=>c.kind==='own').length,nExt:s.cfg.crews.filter(c=>c.kind==='ext').length,extMaxKm:s.cfg.extMaxKm,zonal:s.cfg.crews.some(c=>c.zones&&c.zones.length)},
  makespan:r.makespan,td:r.totalTravelDays,km:r.totalKm,crewDays:r.crewDays,
  routes:r.routes.map(x=>({crew:x.crew.name,zones:x.crew.zones||[],kind:x.crew.kind,base:x.crew.base.name,end:x.end,
   legs:x.legs.map(l=>({idx:l.site.idx,from:l.from.ciudad||l.from.name,km:l.km,td:l.travelDays,ts:l.travelStart,start:l.start,end:l.end,fixed:l.fixed}))}))}});
fs.writeFileSync('flat.json',JSON.stringify(out));console.log(out.map(o=>o.cfg.id+':'+o.makespan).join(' '));
