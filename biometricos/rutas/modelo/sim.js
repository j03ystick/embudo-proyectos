// Modelo de rutas de instalación por cuadrilla (biométricos EUM).
// Asigna y secuencia sitios a cuadrillas (1 sitio a la vez por cuadrilla) minimizando
// el día de término del proyecto; desempata con menos días de traslado y menos km.
(function (root) {
  const R = 6371;
  function haversine(a, b) {
    const t = Math.PI / 180, dLat = (b.lat - a.lat) * t, dLon = (b.lon - a.lon) * t;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function mulberry32(s) {
    return function () {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DEFAULT_PARAMS = {
    circuity: 1.25,      // km carretera ≈ km línea recta × factor
    sameDayKm: 200,      // hasta este recorrido se viaja temprano y se instala el mismo día (0 días)
    kmPerDay: 600,       // km de carretera por día de manejo
    flyOverKm: 0,        // si >0, tramos mayores a esto se hacen en avión = 1 día
    target: 40,          // meta de días
    objective: 'time',   // 'time': terminar lo antes posible; 'km': menos km cumpliendo la meta;
                         // 'near': cercanía, cada cuadrilla va siempre al sitio pendiente más cercano a donde está
    homePin: true,       // la planta de la ciudad base de un externo la instala ese externo
    iters: 40000, restarts: 6, seed: 7
  };

  function roadKm(a, b, p) {
    if (a.lat === b.lat && a.lon === b.lon) return 0;
    return Math.round(haversine(a, b) * p.circuity);
  }
  function travelDays(km, p) {
    if (km <= p.sameDayKm) return 0;
    if (p.flyOverKm > 0 && km > p.flyOverKm) return 1;
    return Math.ceil(km / p.kmPerDay);
  }

  // crews: [{id,name,kind:'ext'|'own',base:{name,lat,lon},maxKm?,zones?:[geo],startDay?,fixed?:[idx],fixedOnly?}]
  // fixed: plantas asignadas a mano a esa cuadrilla, en ese orden, antes de su ruta automática (salen del ruteo)
  // fixedOnly: la cuadrilla solo hace sus plantas fijas y no recibe más
  // startDay: días laborables de proyecto antes de que la cuadrilla arranque (0 = día 1)
  // sites: [{planta,ciudad,estado,geo,dias,lat,lon,...}] (solo dias>0 se programan)
  function solve(sitesAll, crews, params) {
    const p = Object.assign({}, DEFAULT_PARAMS, params || {});
    const sites = sitesAll.map((s, i) => Object.assign({ idx: i }, s)).filter(s => s.dias > 0);
    sites.forEach((s, i) => { s.__i = i; });
    const n = sites.length, m = crews.length;
    const loc = new Map(sites.map((s, i) => [s.idx, i]));
    const taken = new Set();
    const pre = crews.map(c => (p.fixedRoutes ? [] : (c.fixed || [])).filter(x => loc.has(x) && !taken.has(loc.get(x))).map(x => { const k = loc.get(x); taken.add(k); return k; }));
    // nodos: 0..n-1 sitios, n..n+m-1 bases
    const nodes = sites.concat(crews.map(c => c.base));
    const KM = [], TD = [];
    for (let i = 0; i < nodes.length; i++) {
      KM.push(new Float64Array(nodes.length)); TD.push(new Int32Array(nodes.length));
      for (let j = 0; j < nodes.length; j++) { const k = roadKm(nodes[i], nodes[j], p); KM[i][j] = k; TD[i][j] = travelDays(k, p); }
    }
    // externos: solo sitios dentro de su radio; la planta de su propia ciudad es suya
    const allowed = crews.map((c, ci) => sites.map((s, si) => {
      if (taken.has(si)) return pre[ci].includes(si);
      if (c.fixedOnly) return false;
      if (p.homePin) {
        const home = crews.findIndex((e, ei) => e.kind === 'ext' && KM[n + ei][si] === 0);
        if (home >= 0 && home !== ci) return false;
      }
      if (c.zones && c.zones.length && !c.zones.includes(s.geo)) return false; // ataque por zona
      return !(c.maxKm > 0) || KM[n + ci][si] <= c.maxKm;
    }));

    function routeStats(ci, r) {
      let prev = n + ci, day = crews[ci].startDay || 0, td = 0, km = 0;
      for (const s of pre[ci].concat(r)) { td += TD[prev][s]; km += KM[prev][s]; day += TD[prev][s] + sites[s].dias; prev = s; }
      return { end: day, td, km };
    }
    function cost(routes) {
      let M = 0, T = 0, K = 0, S = 0, bad = 0;
      for (let ci = 0; ci < m; ci++) {
        const st = routeStats(ci, routes[ci]);
        M = Math.max(M, st.end); T += st.td; K += st.km; S += st.end;
        for (const s of routes[ci]) if (!allowed[ci][s]) bad++;
      }
      if (p.objective === 'km') // menos km totales, siempre que se cumpla la meta de días
        return 1e6 * bad + 5000 * Math.max(0, M - p.target) + K + 20 * T + M;
      return 1e6 * bad + 1000 * M + 25 * T + K / 50 + S;
    }
    function greedy(rnd) {
      const routes = crews.map(() => []);
      const order = sites.map((_, i) => i).filter(i => !taken.has(i)).sort((a, b) => sites[b].dias - sites[a].dias + (rnd() - 0.5) * 3);
      for (const s of order) {
        let best = null;
        for (let ci = 0; ci < m; ci++) {
          if (!allowed[ci][s]) continue;
          for (let pos = 0; pos <= routes[ci].length; pos++) {
            const r = routes[ci].slice(); r.splice(pos, 0, s);
            const e = routeStats(ci, r).end + routeStats(ci, r).td * 0.3;
            if (!best || e < best.e) best = { e, ci, pos };
          }
        }
        if (!best) best = { ci: 0, pos: 0 };
        routes[best.ci].splice(best.pos, 0, s);
      }
      return routes;
    }
    function anneal(seed) {
      const rnd = mulberry32(seed);
      let cur = greedy(rnd), cc = cost(cur), best = cur.map(r => r.slice()), bc = cc;
      const T0 = 400, T1 = 0.5;
      for (let it = 0; it < p.iters; it++) {
        const T = T0 * Math.pow(T1 / T0, it / p.iters);
        const nx = cur.map(r => r.slice());
        const mv = rnd();
        const a = Math.floor(rnd() * m);
        if (mv < 0.45) { // mover un sitio a otra posición/cuadrilla
          if (!nx[a].length) continue;
          const i = Math.floor(rnd() * nx[a].length), s = nx[a].splice(i, 1)[0];
          const b = Math.floor(rnd() * m); nx[b].splice(Math.floor(rnd() * (nx[b].length + 1)), 0, s);
        } else if (mv < 0.75) { // intercambiar dos sitios
          const b = Math.floor(rnd() * m);
          if (!nx[a].length || !nx[b].length) continue;
          const i = Math.floor(rnd() * nx[a].length), j = Math.floor(rnd() * nx[b].length);
          const t = nx[a][i]; nx[a][i] = nx[b][j]; nx[b][j] = t;
        } else if (mv < 0.9) { // invertir un tramo (2-opt)
          if (nx[a].length < 2) continue;
          let i = Math.floor(rnd() * nx[a].length), j = Math.floor(rnd() * nx[a].length);
          if (i > j) [i, j] = [j, i];
          const seg = nx[a].slice(i, j + 1).reverse(); nx[a].splice(i, seg.length, ...seg);
        } else { // mover un bloque contiguo a otra cuadrilla
          if (nx[a].length < 2) continue;
          const i = Math.floor(rnd() * nx[a].length), L = 1 + Math.floor(rnd() * Math.min(4, nx[a].length - i));
          const blk = nx[a].splice(i, L); const b = Math.floor(rnd() * m);
          nx[b].splice(Math.floor(rnd() * (nx[b].length + 1)), 0, ...(rnd() < 0.5 ? blk : blk.reverse()));
        }
        const nc = cost(nx);
        if (nc <= cc || rnd() < Math.exp((cc - nc) / T)) { cur = nx; cc = nc; if (cc < bc) { bc = cc; best = cur.map(r => r.slice()); } }
      }
      return { routes: best, c: bc };
    }
    // Cercanía (vecino más cercano): cada cuadrilla sale de su punto de partida (su base, o su última planta fija)
    // y, cada vez que termina una planta, toma el sitio pendiente más cercano a donde está (menos km, que también es
    // el menor traslado). La cuadrilla que se desocupa primero es la que escoge primero.
    function nearest() {
      const routes = crews.map(() => []), left = new Set(sites.map((_, i) => i).filter(i => !taken.has(i)));
      const pos = crews.map((c, ci) => pre[ci].length ? pre[ci][pre[ci].length - 1] : n + ci);
      const free = crews.map((c, ci) => routeStats(ci, []).end), done = crews.map(() => false);
      // nextBy: cómo se escoge el siguiente punto. 'km' menor distancia (= menor tiempo de traslado);
      // 'dias-asc' / 'dias-desc' por tiempo de instalación, de menor a mayor o de mayor a menor (empata por cercanía);
      // 'tt-desc' por tiempo de traslado de mayor a menor (el más lejano primero)
      const nb = p.nextBy || 'km';
      const key = (ci, s) => { const d = KM[pos[ci]][s], t = TD[pos[ci]][s], w = sites[s].dias;
        return nb === 'dias-asc' ? [w, d] : nb === 'dias-desc' ? [-w, d] : nb === 'tt-desc' ? [-t, -d] : [d, t]; };
      const closest = (ci, ok) => { let b = -1, bk = null; for (const s of left) { if (!ok(s)) continue; const k = key(ci, s); if (b < 0 || k[0] < bk[0] || (k[0] === bk[0] && (k[1] < bk[1] || (k[1] === bk[1] && s < b)))) { b = s; bk = k; } } return b; };
      while (left.size) {
        let ci = -1;
        for (let k = 0; k < m; k++) if (!done[k] && (ci < 0 || free[k] < free[ci])) ci = k;
        if (ci < 0) break;
        const s = closest(ci, x => allowed[ci][x]);
        if (s < 0) { done[ci] = true; continue; }
        routes[ci].push(s); left.delete(s); free[ci] += TD[pos[ci]][s] + sites[s].dias; pos[ci] = s;
      }
      // sitios que ninguna cuadrilla puede atender por sus zonas: van con la cuadrilla más cercana (fuera de regla)
      while (left.size) {
        let bc = -1, bs = -1;
        for (let ci = 0; ci < m; ci++) { if (crews[ci].fixedOnly && crews.some(c => !c.fixedOnly)) continue; const s = closest(ci, () => true); if (s >= 0 && (bc < 0 || KM[pos[ci]][s] < KM[pos[bc]][bs])) { bc = ci; bs = s; } }
        if (bc < 0) bc = 0, bs = [...left][0];
        routes[bc].push(bs); left.delete(bs); pos[bc] = bs;
      }
      return { routes };
    }
    let best = null;
    if (p.fixedRoutes) { // reconstruir un resultado ya calculado (índices originales de sitios)
      best = { routes: crews.map((_, ci) => (p.fixedRoutes[ci] || []).filter(x => loc.has(x)).map(x => loc.get(x))) };
    } else if (p.objective === 'near') {
      best = nearest();
    } else {
      for (let k = 0; k < p.restarts; k++) { const r = anneal(p.seed * 1000 + k); if (!best || r.c < best.c) best = r; }
    }

    // armar resultado legible
    const full = best.routes.map((r, ci) => pre[ci].concat(r));
    const out = crews.map((c, ci) => {
      let prev = n + ci, day = c.startDay || 0; const legs = [];
      const fx = new Set(c.fixed || []);
      for (const s of full[ci]) {
        const km = KM[prev][s], td = TD[prev][s];
        const tStart = day + 1, start = day + td + 1, end = start + sites[s].dias - 1;
        legs.push({ site: sites[s], from: nodes[prev], km, travelDays: td, travelStart: tStart, start, end, fixed: fx.has(sites[s].idx) });
        day = end; prev = s;
      }
      const td = legs.reduce((a, l) => a + l.travelDays, 0), km = legs.reduce((a, l) => a + l.km, 0);
      const inst = legs.reduce((a, l) => a + l.site.dias, 0);
      const outside = legs.filter(l => !l.fixed && !allowed[ci][l.site.__i]).length;
      return { crew: c, legs, end: legs.length ? day : 0, startDay: c.startDay || 0, travelDays: td, km, installDays: inst, outside };
    });
    const used = out.filter(r => r.legs.length);
    const makespan = Math.max(0, ...out.map(r => r.end));
    return {
      params: p, routes: out, routeIdx: full.map(r => r.map(i => sites[i].idx)), makespan, meetsTarget: makespan <= p.target,
      totalTravelDays: out.reduce((a, r) => a + r.travelDays, 0),
      totalKm: out.reduce((a, r) => a + r.km, 0),
      installDays: sites.reduce((a, s) => a + s.dias, 0),
      crewsUsed: used.length,
      crewDays: used.reduce((a, r) => a + r.end - r.startDay, 0),
      violations: out.reduce((a, r) => a + r.outside, 0),
      unscheduled: sitesAll.filter(s => !(s.dias > 0))
    };
  }

  const api = { solve, haversine, roadKm, travelDays, DEFAULT_PARAMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RutaSim = api;
})(this);
