// ===== Log de cambios (Parámetros › Log de cambios) =====
// Cada vez que se guarda algo para todos se anota: cuándo, quién, desde qué equipo, en qué sección y qué cambió.
//  · Se guarda en el repositorio, un archivo por mes: log/2026-12.json = [{ id, ts, quien, equipo, seccion, accion, donde, nombre, cambios: [{ campo, antes, despues }] }, ...]
//  · Primero se anota en este navegador (lista de pendientes) y luego se sube. Si no hay internet, se sube la próxima vez.
//  · «Quién» y «equipo» los escribe cada persona una vez por navegador: la página no puede leer el usuario ni el nombre de la computadora.
// Usa funciones y datos de index.html (REPO, leerToken, nuevo, textoABase64, copiar, claveDe...).
var CARPETA_LOG = "log/";
var LOG_PRIMER_MES = "2026-12";           // el log empezó este mes: antes no hay nada que buscar
var CLAVE_QUIEN = "embudo_quien";         // { nombre, equipo } de este navegador
var CLAVE_LOG = "embudo_log_pendiente";   // cambios anotados que faltan por subir (también la usa avance-diario.html)
var LOG_FILAS = 200, LOG_LINEAS = 4;      // renglones y líneas por renglón que se ven antes de «Ver más»
var COLOR_SECCION_LOG = { "Proyectos": "#2a78d6", "Parámetros": "#7a5cc9", "Hoja de detalle": "#0f8b8d", "Avance diario": "#c9761a", "Documentos": "#b4559b", "Biométricos": "#4d7c0f" };
var registro = { cola: Promise.resolve(), datos: [], filas: LOG_FILAS, abiertos: {}, pedido: 0, aviso: "" };

// ---------- Quién usa este equipo ----------
function quienSoy() {
  try {
    var q = JSON.parse(localStorage.getItem(CLAVE_QUIEN));
    return q && q.nombre && q.equipo ? q : null;
  } catch (e) { return null; }
}
function equipoSugerido() {
  var u = navigator.userAgent;
  var tipo = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Celular Android" : /Macintosh/.test(u) ? "Mac" : /Windows/.test(u) ? "PC Windows" : "Equipo";
  return tipo;
}
// Abre la ventana; la promesa da { nombre, equipo }, o null si se cancela
function pedirQuien() {
  return new Promise(function (listo) {
    var actual = quienSoy() || { nombre: "", equipo: "" };
    var foco = document.activeElement;
    var fondo = nuevo("div", "lg-velo"), v = nuevo("form", "lg-ventana");
    v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-labelledby", "lgQuienTitulo");
    var t = nuevo("h2", "", "¿Quién usa este equipo?"); t.id = "lgQuienTitulo";
    v.appendChild(t);
    v.appendChild(nuevo("p", "", "Se pregunta una sola vez en cada equipo. Con estos datos se anota cada cambio en el Log de cambios, que puede ver cualquiera que abra la página."));

    var nombres = [];
    parametros.coordinadores.concat(parametros.recursos.map(function (r) { return r.nombre; })).forEach(function (n) {
      if (n && normalizar(n) !== "por_asignar" && nombres.indexOf(n) === -1) nombres.push(n);
    });
    var OTRA = "\u0000otra";
    var l1 = nuevo("label", "lg-campo"); l1.appendChild(nuevo("span", "", "Tu nombre"));
    var sel = document.createElement("select");
    sel.appendChild(new Option("— Elige tu nombre —", ""));
    nombres.forEach(function (n) { sel.appendChild(new Option(n, n)); });
    sel.appendChild(new Option("Otra persona…", OTRA));
    sel.value = !actual.nombre ? "" : nombres.indexOf(actual.nombre) !== -1 ? actual.nombre : OTRA;
    l1.appendChild(sel); v.appendChild(l1);
    var l2 = nuevo("label", "lg-campo"); l2.appendChild(nuevo("span", "", "Escribe tu nombre completo"));
    var otra = document.createElement("input"); otra.maxLength = 60; otra.value = sel.value === OTRA ? actual.nombre : "";
    l2.appendChild(otra); l2.hidden = sel.value !== OTRA; v.appendChild(l2);
    sel.onchange = function () { l2.hidden = sel.value !== OTRA; if (!l2.hidden) otra.focus(); };
    var l3 = nuevo("label", "lg-campo"); l3.appendChild(nuevo("span", "", "Nombre de este equipo"));
    var eq = document.createElement("input"); eq.maxLength = 40; eq.placeholder = "Ej. Laptop Angeles"; eq.value = actual.equipo || equipoSugerido();
    l3.appendChild(eq); v.appendChild(l3);
    var error = nuevo("p", "mensaje mal"); error.setAttribute("role", "alert"); v.appendChild(error);
    var pie = nuevo("div", "lg-pie");
    var no = nuevo("button", "secundario", "Cancelar"); no.type = "button";
    var si = nuevo("button", "principal", "Guardar y continuar"); si.type = "submit";
    pie.appendChild(no); pie.appendChild(si); v.appendChild(pie);
    fondo.appendChild(v); document.body.appendChild(fondo);

    function cerrar(q) {
      document.removeEventListener("keydown", tecla, true);
      fondo.remove();
      if (foco && foco.focus) foco.focus();
      listo(q);
    }
    function tecla(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(null); return; }
      if (e.key !== "Tab") return;   // el tabulador se queda dentro de la ventana
      var c = Array.prototype.filter.call(v.querySelectorAll("select, input, button"), function (x) { return x.offsetParent; });
      var primero = c[0], ultimo = c[c.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
    document.addEventListener("keydown", tecla, true);
    no.onclick = function () { cerrar(null); };
    v.oninput = function () { error.textContent = ""; };
    v.onsubmit = function (e) {
      e.preventDefault();
      var q = { nombre: (sel.value === OTRA ? otra.value : sel.value).trim(), equipo: eq.value.trim() };
      if (!q.nombre) { error.textContent = "Falta tu nombre."; (sel.value === OTRA ? otra : sel).focus(); return; }
      if (!q.equipo) { error.textContent = "Falta el nombre de este equipo."; eq.focus(); return; }
      try { localStorage.setItem(CLAVE_QUIEN, JSON.stringify(q)); } catch (x) {}
      cerrar(q);
    };
    sel.focus();
  });
}
// Antes de guardar: true si ya se sabe quién es; si no, lo pregunta y repite el guardado al contestar
function sabemosQuien(repetir) {
  if (quienSoy()) return true;
  pedirQuien().then(function (q) { if (q) repetir(); });
  return false;
}

// ---------- Anotar y subir ----------
function leerPendientesLog() {
  try { var l = JSON.parse(localStorage.getItem(CLAVE_LOG)); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
function escribirPendientesLog(l) {
  try { l.length ? localStorage.setItem(CLAVE_LOG, JSON.stringify(l)) : localStorage.removeItem(CLAVE_LOG); } catch (e) {}
}
function textoLog(v) {
  v = v === undefined || v === null ? "" : String(v).trim();
  return v.length > 300 ? v.slice(0, 299) + "…" : v;
}
// eventos: [{ seccion, accion, donde, nombre, cambios: [{ campo, antes, despues }] }]. Se llama cuando el guardado YA salió bien.
function registrarCambios(eventos) {
  if (!eventos.length) return;
  var q = quienSoy() || { nombre: "Sin identificar", equipo: "Sin identificar" }, ts = new Date().toISOString();
  escribirPendientesLog(leerPendientesLog().concat(eventos.map(function (e, i) {
    return { id: Date.now().toString(36) + i + Math.random().toString(36).slice(2, 8), ts: ts, quien: q.nombre, equipo: q.equipo,
      seccion: e.seccion, accion: e.accion, donde: textoLog(e.donde), nombre: textoLog(e.nombre),
      cambios: (e.cambios || []).map(function (c) { return { campo: textoLog(c.campo), antes: textoLog(c.antes), despues: textoLog(c.despues) }; }) };
  })));
  subirLog();
}
// Sube lo pendiente, en fila (uno a la vez). Nunca falla: lo que no se pudo subir se queda pendiente.
function subirLog() {
  registro.cola = registro.cola.then(function () {
    var token = leerToken(), pend = leerPendientesLog();
    if (!token || !pend.length) return;
    var meses = {};
    pend.forEach(function (e) { var m = e.ts.slice(0, 7); (meses[m] = meses[m] || []).push(e); });
    return Object.keys(meses).sort().reduce(function (paso, mes) {
      return paso.then(function () { return subirMesLog(token, mes, meses[mes], 4); }).then(function () {
        var ids = meses[mes].map(function (e) { return e.id; });
        escribirPendientesLog(leerPendientesLog().filter(function (e) { return ids.indexOf(e.id) === -1; }));
        registro.datos = unirLog(registro.datos, meses[mes]);
      });
    }, Promise.resolve());
  }).catch(function () {}).then(function () { if (logAbierto()) dibujarFilasLog(); });
  return registro.cola;
}
function pedirGitHub(url, token, opciones) {
  opciones = opciones || {};
  var corte = new AbortController(), reloj = setTimeout(function () { corte.abort(); }, 20000);
  var cab = { "Accept": opciones.crudo ? "application/vnd.github.raw+json" : "application/vnd.github+json" };
  if (token) cab.Authorization = "Bearer " + token;
  return fetch(url, { method: opciones.method || "GET", headers: cab, body: opciones.body, cache: "no-store", signal: corte.signal })
    .finally(function () { clearTimeout(reloj); });
}
function urlMesLog(mes) { return "https://api.github.com/repos/" + REPO + "/contents/" + CARPETA_LOG + mes + ".json"; }
function subirMesLog(token, mes, eventos, intentos) {
  var url = urlMesLog(mes);
  return pedirGitHub(url, token).then(function (r) {
    if (r.status === 404) return { lista: [] };   // primer cambio del mes: se crea el archivo
    if (!r.ok) throw new Error("log " + r.status);
    return r.json().then(function (actual) {
      // GitHub no manda el contenido aquí si el archivo pasa de 1 MB: se pide aparte
      var texto = actual.content
        ? Promise.resolve(new TextDecoder().decode(Uint8Array.from(atob(actual.content.replace(/\s/g, "")), function (c) { return c.charCodeAt(0); })))
        : pedirGitHub(url, token, { crudo: true }).then(function (x) { if (!x.ok) throw new Error("log " + x.status); return x.text(); });
      // Si el archivo no se entiende, aquí hay error y NO se escribe encima
      return texto.then(function (t) {
        var lista = JSON.parse(t);
        if (!Array.isArray(lista)) throw new Error("El log del mes está dañado");
        return { lista: lista, sha: actual.sha };
      });
    });
  }).then(function (a) {
    var junto = unirLog(a.lista, eventos);
    if (junto.length === a.lista.length) return;   // ya estaban arriba
    var cuerpo = { message: "Log de cambios: " + eventos[0].accion + " " + eventos[0].donde + " (" + eventos[0].quien + ")",
      content: textoABase64("[\n" + junto.map(function (e) { return JSON.stringify(e); }).join(",\n") + "\n]\n") };
    if (a.sha) cuerpo.sha = a.sha;
    return pedirGitHub(url, token, { method: "PUT", body: JSON.stringify(cuerpo) }).then(function (r) {
      if (r.ok) return;
      // alguien más guardó al mismo tiempo: se espera un poco, se lee otra vez y se intenta de nuevo
      if ((r.status === 409 || r.status === 422) && intentos > 1) {
        return new Promise(function (s) { setTimeout(s, 400 + Math.random() * 900); }).then(function () { return subirMesLog(token, mes, eventos, intentos - 1); });
      }
      throw new Error("log " + r.status);
    });
  });
}
function unirLog(a, b) {
  var ids = {};
  a.forEach(function (e) { ids[e.id] = true; });
  return a.concat(b.filter(function (e) { return !ids[e.id]; }));
}

// ---------- Qué cambió ----------
function resumenProyectoLog(p) { return [p.nombre, p.ciudad, p.etapa].filter(Boolean).join(" · "); }
function cambiosProyecto(antes, p) {
  var campos = {};
  Object.keys(antes).concat(Object.keys(p)).forEach(function (c) { if (c.charAt(0) !== "_" && c !== "id") campos[c] = true; });
  return Object.keys(campos).filter(function (c) { return (antes[c] || "") !== (p[c] || ""); })
    .map(function (c) { return { campo: nombreCampo(c), antes: antes[c], despues: p[c] }; });
}
function eventoProyecto(accion, p, cambios) { return { seccion: "Proyectos", accion: accion, donde: p.folio || p.nombre, nombre: p.folio ? p.nombre : "", cambios: cambios }; }
// Un Excel importado: un renglón con todos los proyectos que cambiaron
function eventoImportacion(archivo, antes, despues) {
  var viejos = {}, vistos = {}, cambios = [];
  antes.forEach(function (p) { viejos[claveDe(p)] = p; });
  despues.forEach(function (p) {
    var k = claveDe(p); vistos[k] = true;
    if (!viejos[k]) { cambios.push({ campo: k + " · Proyecto nuevo", despues: resumenProyectoLog(p) }); return; }
    cambiosProyecto(viejos[k], p).forEach(function (c) { c.campo = k + " · " + c.campo; cambios.push(c); });
  });
  antes.forEach(function (p) { if (!vistos[claveDe(p)]) cambios.push({ campo: claveDe(p) + " · Proyecto", antes: resumenProyectoLog(p), despues: "Ya no viene en el Excel" }); });
  if (cambios.length > 500) cambios = cambios.slice(0, 500).concat([{ campo: "Aviso", despues: "Hubo " + (cambios.length - 500) + " cambios más en este Excel" }]);
  if (!cambios.length) cambios.push({ campo: "Proyectos", despues: "Sin diferencias con lo que ya había" });
  return { seccion: "Proyectos", accion: "Importó", donde: "Excel de proyectos", nombre: archivo, cambios: cambios };
}
// Altas, bajas y orden de una lista de textos
function cambiosLista(antes, despues, campo) {
  var cambios = [];
  antes.forEach(function (x) { if (despues.indexOf(x) === -1) cambios.push({ campo: campo, antes: x, despues: "Se quitó" }); });
  despues.forEach(function (x) { if (antes.indexOf(x) === -1) cambios.push({ campo: campo, despues: "Se agregó " + x }); });
  var a = antes.filter(function (x) { return despues.indexOf(x) !== -1; }), d = despues.filter(function (x) { return antes.indexOf(x) !== -1; });
  if (a.join("\n") !== d.join("\n")) cambios.push({ campo: "Orden", antes: a.join(", "), despues: d.join(", ") });
  return cambios;
}
function siNo(v) { return v ? "Encendido" : "Apagado"; }
function eventosParametros(a, d) {
  var eventos = [];
  function anotar(donde, cambios, accion) { if (cambios.length) eventos.push({ seccion: "Parámetros", accion: accion || "Editó", donde: donde, cambios: cambios }); }
  // Compara listas de objetos por su clave: avisa de los nuevos, los quitados y (con comparar) los que cambiaron
  function porClave(la, ld, clave, titulo, comparar) {
    var va = {}, vd = {};
    la.forEach(function (x) { va[x[clave]] = x; }); ld.forEach(function (x) { vd[x[clave]] = x; });
    la.forEach(function (x) { if (!vd[x[clave]]) anotar(titulo + x.nombre, [{ campo: "Registro", antes: x.nombre, despues: "Eliminado" }], "Eliminó"); });
    ld.forEach(function (x) { var v = va[x[clave]]; anotar(titulo + x.nombre, comparar(v || {}, x, !v), v ? "Editó" : "Agregó"); });
  }
  [["etapas", "Etapas", "Etapa"], ["coordinadores", "Coordinadores", "Coordinador"]].forEach(function (t) {
    var cambios = cambiosLista(a[t[0]], d[t[0]], t[2]), da = a.deshabilitados[t[0]], dd = d.deshabilitados[t[0]];
    d[t[0]].forEach(function (x) {
      var antes = da.indexOf(x) === -1, ahora = dd.indexOf(x) === -1;
      if (antes !== ahora) cambios.push({ campo: x, antes: antes ? "Habilitado" : "Deshabilitado", despues: ahora ? "Habilitado" : "Deshabilitado" });
    });
    anotar(t[1], cambios);
  });
  porClave(a.zonas, d.zonas, "nombre", "Zona ", function (x, y, nueva) {
    var c = cambiosLista(x.ciudades || [], y.ciudades, "Ciudad");
    return nueva && !c.length ? [{ campo: "Zona nueva", despues: y.nombre }] : c;
  });
  porClave(a.jornadas, d.jornadas, "id", "Jornada ", function (x, y) {
    var c = [], tx = x.dias ? textoJornada(x) : "", ty = textoJornada(y);
    if ((x.nombre || "") !== y.nombre) c.push({ campo: "Nombre", antes: x.nombre, despues: y.nombre });
    if (tx !== ty) c.push({ campo: "Días y turno", antes: tx, despues: ty });
    if (!!x.predeterminada !== !!y.predeterminada) c.push({ campo: "Predeterminada", antes: x.predeterminada ? "Sí" : "No", despues: y.predeterminada ? "Sí" : "No" });
    if (!c.length && JSON.stringify(x) !== JSON.stringify(y)) c.push({ campo: "Horario", despues: "Actualizado" });
    return c;
  });
  porClave(a.recursos, d.recursos, "nombre", "", function (x, y, nueva) {
    var c = nueva ? [{ campo: "Persona nueva", despues: y.nombre }] : [];
    if ((x.puesto || "") !== (y.puesto || "")) c.push({ campo: "Puesto", antes: x.puesto, despues: y.puesto || "Sin puesto" });
    // el correo y el teléfono no se copian al log: solo se anota que cambiaron
    [["correo", "Correo"], ["telefono", "Teléfono"]].forEach(function (k) { if ((x[k[0]] || "") !== (y[k[0]] || "")) c.push({ campo: k[1], despues: y[k[0]] ? "Actualizado" : "Se quitó" }); });
    var vx = x.vacaciones || [], vy = y.vacaciones || [];
    if (vx.join() !== vy.join()) c.push({ campo: "Vacaciones", antes: vx.length ? textoDias(vx, true) : "Sin días", despues: vy.length ? textoDias(vy, true) : "Sin días" });
    return c;
  });
  var gen = [];
  function simple(campo, x, y) { if (x !== y) gen.push({ campo: campo, antes: x, despues: y }); }
  function nombrePaleta(id) { return (PALETAS.filter(function (p) { return p.id === id; })[0] || { nombre: id || "Consultiva" }).nombre; }
  simple("Paleta de colores", nombrePaleta(a.paleta), nombrePaleta(d.paleta));
  var sa = a.semaforo || {}, sd = d.semaforo || {};
  simple("Semáforo", siNo(sa.activo), siNo(sd.activo));
  simple("Días de aviso del semáforo", String(sa.diasAviso || 7), String(sd.diasAviso || 7));
  simple("Avance en las fichas", siNo(a.mostrarAvance !== false), siNo(d.mostrarAvance !== false));
  simple("Acta de entrega obligatoria para Cerrado", siNo(a.cartaParaCerrar !== false), siNo(d.cartaParaCerrar !== false));
  simple("Biométricos en el menú", siNo(a.mostrarBiometricos !== false), siNo(d.mostrarBiometricos !== false));
  anotar("Opciones generales", gen);
  return eventos;
}
// Hoja de detalle: a = lo guardado antes, d = lo que se guarda
function eventosHoja(p, a, d, fechasAntes) {
  var eventos = [], cambios = [], donde = p.folio || p.nombre, nombre = p.folio ? p.nombre : "";
  var ca = a.cuadrilla || [], cd = d.cuadrilla || [];
  ca.forEach(function (x) { if (cd.indexOf(x) === -1) cambios.push({ campo: "Cuadrilla", antes: x, despues: "Se quitó" }); });
  cd.forEach(function (x) { if (ca.indexOf(x) === -1) cambios.push({ campo: "Cuadrilla", despues: "Se agregó " + x }); });
  if ((a.jornada || "") !== (d.jornada || "")) cambios.push({ campo: "Jornada", antes: (jornadaPorId(a.jornada) || jornadaPredeterminada()).nombre, despues: (jornadaPorId(d.jornada) || jornadaPredeterminada()).nombre });
  if (d.plan && (!a.plan || a.plan.archivo !== d.plan.archivo || a.plan.tareas.length !== d.plan.tareas.length || hoja.xmlNuevo)) {
    cambios.push({ campo: "Plan de trabajo", antes: a.plan && a.plan.archivo, despues: d.plan.archivo });
  } else if (d.plan) {
    var va = {};
    a.plan.tareas.forEach(function (t) { va[t.uid] = t; });
    d.plan.tareas.forEach(function (t) {
      var v = va[t.uid];
      if (!t.resumen && v && (v.pct || 0) !== (t.pct || 0)) cambios.push({ campo: "Avance de «" + t.nombre + "»", antes: (v.pct || 0) + "%", despues: (t.pct || 0) + "%" });
    });
  }
  if (cambios.length) eventos.push({ seccion: "Hoja de detalle", accion: "Editó", donde: donde, nombre: nombre, cambios: cambios });
  PROPUESTAS.forEach(function (info) {
    var x = propuestaDe(a, info.tipo), y = propuestaDe(d, info.tipo), cargado = hoja.adjuntos && hoja.adjuntos[info.tipo];
    if (!cargado && !!x === !!y) return;
    eventos.push({ seccion: "Documentos", accion: y ? "Cargó" : "Eliminó", donde: donde, nombre: nombre,
      cambios: [{ campo: info.titulo, antes: x && x.nombre, despues: y ? y.nombre : "Se quitó" }] });
  });
  var fechas = fechasAntes ? cambiosProyecto(fechasAntes, p) : [];
  if (fechas.length) eventos.push({ seccion: "Proyectos", accion: "Editó", donde: donde, nombre: nombre, cambios: fechas });
  return eventos;
}

// ---------- La tabla ----------
function logAbierto() { return seccionParametros === "log" && document.getElementById("fondoPanel").classList.contains("abierto"); }
function desdeLog() {   // primer instante que entra en el filtro de fechas
  var v = document.getElementById("lgFechas").value;
  if (v === "todo") return LOG_PRIMER_MES + "-01T00:00:00.000Z";
  var h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate() - (+v - 1)).toISOString();
}
function mesesLog() {
  var m = desdeLog().slice(0, 7), fin = new Date().toISOString().slice(0, 7), lista = [];
  if (m < LOG_PRIMER_MES) m = LOG_PRIMER_MES;
  while (m <= fin) {
    lista.push(m);
    var y = +m.slice(0, 4), n = +m.slice(5);
    m = n === 12 ? (y + 1) + "-01" : y + "-" + ("0" + (n + 1)).slice(-2);
  }
  return lista;
}
function leerMesLog(mes) {
  // con la clave se lee directo de GitHub (al momento); sin ella, la copia publicada (tarda 1 o 2 minutos)
  function publicado() {
    return fetch(CARPETA_LOG + mes + ".json?v=" + Date.now(), { cache: "no-store" }).then(function (r) {
      if (r.status === 404) return [];
      if (!r.ok) throw new Error("error " + r.status);
      return r.json();
    });
  }
  var token = leerToken();
  if (!token) return publicado();
  return pedirGitHub(urlMesLog(mes), token, { crudo: true }).then(function (r) {
    if (r.status === 404) return [];
    if (!r.ok) throw new Error("error " + r.status);
    return r.json();
  }).catch(publicado);
}
function cargarLog() {
  var pedido = ++registro.pedido;
  registro.aviso = "Leyendo el log…";
  dibujarFilasLog();
  return Promise.all(mesesLog().map(leerMesLog)).then(function (partes) {
    if (pedido !== registro.pedido) return;
    registro.datos = partes.reduce(unirLog, []);
    registro.aviso = "";
  }).catch(function () {
    if (pedido === registro.pedido) registro.aviso = "No se pudo leer el log. Revisa tu internet y presiona «Actualizar».";
  }).then(function () { if (pedido === registro.pedido) dibujarFilasLog(); });
}
function abrirLog() {
  registro.filas = LOG_FILAS;
  dibujarQuienLog();
  cargarLog();
}
function dibujarQuienLog() {
  var q = quienSoy(), caja = document.getElementById("lgQuien");
  caja.innerHTML = "";
  caja.appendChild(nuevo("span", "", q ? "En este equipo los cambios se anotan como " : "Este equipo todavía no tiene nombre. "));
  if (q) caja.appendChild(nuevo("b", "", q.nombre + " · " + q.equipo));
  var b = nuevo("button", "", q ? "Cambiar" : "Decir quién lo usa"); b.type = "button";
  b.onclick = function () { pedirQuien().then(dibujarQuienLog); };
  caja.appendChild(b);
}
function filasLog() {
  var desde = desdeLog(), quien = document.getElementById("lgPersona").value, equipo = document.getElementById("lgEquipo").value;
  var seccion = document.getElementById("lgSeccion").value, texto = normalizar(document.getElementById("lgBuscar").value);
  return logConPendientes().filter(function (e) {
    return e.ts >= desde && (!quien || e.quien === quien) && (!equipo || e.equipo === equipo) && (!seccion || e.seccion === seccion) &&
      (!texto || normalizar([e.quien, e.equipo, e.seccion, e.accion, e.donde, e.nombre].concat(e.cambios.map(function (c) { return c.campo + " " + c.antes + " " + c.despues; })).join(" ")).indexOf(texto) !== -1);
  }).sort(function (a, b) { return a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0; });
}
function logConPendientes() {
  return unirLog(registro.datos, leerPendientesLog()).filter(function (e) { return e && e.ts && Array.isArray(e.cambios); });
}
function opcionesLog(id, todos, valores) {
  var s = document.getElementById(id), v = s.value;
  valores = valores.filter(function (x, i) { return x && valores.indexOf(x) === i; }).sort(function (a, b) { return a.localeCompare(b, "es"); });
  if (v && valores.indexOf(v) === -1) valores.push(v);
  s.innerHTML = "";
  s.appendChild(new Option(todos, ""));
  valores.forEach(function (x) { s.appendChild(new Option(x, x)); });
  s.value = v;
}
function fechaLog(ts) { return new Date(ts).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" }); }
function horaLog(ts) { return new Date(ts).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false }); }
var COLORES_LOG = ["#2a78d6", "#1f8a4c", "#b3640f", "#a8478f", "#7a5cc9", "#0f7f81", "#c0453c", "#5b6b86"];
function dibujarFilasLog() {
  var todos = logConPendientes(), pend = {};
  leerPendientesLog().forEach(function (e) { pend[e.id] = true; });
  opcionesLog("lgPersona", "Todas las personas", todos.map(function (e) { return e.quien; }));
  opcionesLog("lgEquipo", "Todos los equipos", todos.map(function (e) { return e.equipo; }));
  opcionesLog("lgSeccion", "Todas las secciones", Object.keys(COLOR_SECCION_LOG));
  // un color por persona, en orden alfabético
  var personas = Array.prototype.slice.call(document.getElementById("lgPersona").options, 1).map(function (o) { return o.value; });
  var filas = filasLog(), cuerpo = document.getElementById("lgCuerpo");
  document.getElementById("lgCuenta").textContent = registro.aviso || (filas.length === 1 ? "1 cambio" : filas.length + " cambios");
  document.getElementById("lgExcel").disabled = document.getElementById("lgImprimir").disabled = !filas.length;
  cuerpo.innerHTML = "";
  filas.slice(0, registro.filas).forEach(function (e) {
    var tr = nuevo("tr");
    function celda(clase, titulo) { var td = nuevo("td", clase); td.dataset.titulo = titulo; tr.appendChild(td); return td; }
    var f = celda("lg-fecha", "Fecha"); f.appendChild(nuevo("span", "", fechaLog(e.ts))); f.appendChild(nuevo("small", "", horaLog(e.ts)));
    if (pend[e.id]) { var p = nuevo("em", "lg-pendiente", "Por subir"); p.title = "Está anotado en este equipo. Se sube solo en cuanto haya internet y clave de GitHub."; f.appendChild(p); }
    var q = nuevo("div", "lg-quien"), ava = nuevo("i", "lg-avatar", e.quien.split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join(""));
    ava.style.background = COLORES_LOG[personas.indexOf(e.quien) % COLORES_LOG.length]; ava.setAttribute("aria-hidden", "true");
    q.appendChild(ava); q.appendChild(nuevo("span", "", e.quien)); celda("", "Quién").appendChild(q);
    celda("", "Equipo").textContent = e.equipo;
    var s = nuevo("span", "lg-seccion"), punto = nuevo("i"); punto.style.background = COLOR_SECCION_LOG[e.seccion] || "#64748b";
    s.appendChild(punto); s.appendChild(document.createTextNode(e.seccion)); celda("", "Sección").appendChild(s);
    celda("", "Acción").appendChild(nuevo("span", "lg-accion " + ({ "Agregó": "alta", "Cargó": "alta", "Importó": "alta", "Eliminó": "baja" }[e.accion] || ""), e.accion));
    var d = celda("lg-donde", "Dónde"); d.appendChild(nuevo("b", "", e.donde)); if (e.nombre) d.appendChild(nuevo("small", "", e.nombre));
    var c = celda("lg-cambios", "Qué cambió"), abierto = registro.abiertos[e.id];
    e.cambios.forEach(function (x, i) {
      var l = nuevo("div", !abierto && i >= LOG_LINEAS ? "lg-escondido" : "");
      l.appendChild(nuevo("span", "lg-etiqueta", x.campo + ": "));
      if (x.antes) { l.appendChild(nuevo("s", "", x.antes)); l.appendChild(document.createTextNode(" → ")); }
      l.appendChild(nuevo("b", "", x.despues || "Vacío"));
      c.appendChild(l);
    });
    if (e.cambios.length > LOG_LINEAS) {
      var mas = nuevo("button", "lg-mas", abierto ? "Ver menos" : "Ver " + (e.cambios.length - LOG_LINEAS) + " más"); mas.type = "button";
      mas.onclick = function () { registro.abiertos[e.id] = !abierto; dibujarFilasLog(); };
      c.appendChild(mas);
    }
    cuerpo.appendChild(tr);
  });
  var vacio = document.getElementById("lgVacio");
  vacio.hidden = !!filas.length || !!registro.aviso;
  vacio.textContent = todos.length ? "Ningún cambio coincide con los filtros." : "Todavía no hay cambios en estas fechas. A partir de ahora, cada vez que alguien guarde algo aparecerá aquí.";
  var ver = document.getElementById("lgVerMas");
  ver.hidden = filas.length <= registro.filas;
  ver.textContent = "Ver más (" + Math.max(0, filas.length - registro.filas) + ")";
}
function exportarLog() {
  // un renglón por cada dato que cambió, para poder filtrar en Excel
  var datos = [];
  filasLog().forEach(function (e) {
    (e.cambios.length ? e.cambios : [{}]).forEach(function (c) {
      datos.push({ "Fecha": fechaLog(e.ts), "Hora": horaLog(e.ts), "Quién": e.quien, "Equipo": e.equipo, "Sección": e.seccion, "Acción": e.accion,
        "Dónde": e.donde, "Proyecto o archivo": e.nombre || "", "Dato": c.campo || "", "Antes": c.antes || "", "Después": c.despues || "" });
    });
  });
  var h = XLSX.utils.json_to_sheet(datos);
  h["!cols"] = [11, 7, 22, 20, 16, 10, 24, 40, 30, 36, 36].map(function (n) { return { wch: n }; });
  h["!autofilter"] = { ref: h["!ref"] };
  var libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, h, "Log de cambios");
  XLSX.writeFile(libro, "log-de-cambios-" + hoyISO() + ".xlsx");
}
function imprimirLog() {
  var estilo = document.createElement("style"), antes = registro.filas;
  estilo.textContent = "@page { size: landscape; margin: 10mm; }";
  document.head.appendChild(estilo);
  registro.filas = Infinity; dibujarFilasLog();   // en papel salen todos los renglones filtrados
  window.print();
  setTimeout(function () { estilo.remove(); registro.filas = antes; dibujarFilasLog(); }, 1000);
}
function prepararLog() {
  ["lgPersona", "lgEquipo", "lgSeccion"].forEach(function (id) { document.getElementById(id).onchange = function () { registro.filas = LOG_FILAS; dibujarFilasLog(); }; });
  document.getElementById("lgBuscar").oninput = function () { registro.filas = LOG_FILAS; dibujarFilasLog(); };
  document.getElementById("lgFechas").onchange = function () { registro.filas = LOG_FILAS; cargarLog(); };
  document.getElementById("lgActualizar").onclick = function () { subirLog().then(cargarLog); };
  document.getElementById("lgExcel").onclick = exportarLog;
  document.getElementById("lgImprimir").onclick = imprimirLog;
  document.getElementById("lgVerMas").onclick = function () { registro.filas += LOG_FILAS; dibujarFilasLog(); };
  subirLog();   // si la vez pasada algo quedó sin subir
}
