// "Comparar en la memoria" (comparar.html): dos programas en columnas, cada uno con su codigo y su memoria como celdas con direcciones
// (todo es memoria: un arreglo ocupa celdas seguidas; los nodos de una lista, donde los puso malloc). Los controles son comunes:
// cada paso avanza los dos programas. Debajo de cada memoria, un contador de accesos: cuantas celdas del arreglo o de los nodos tocó
// el programa desde que empezo la operacion, y cuantas de ellas fueron por seguir un puntero.
//
// Todo sale de la traza real del motor (js/motor/interprete.js); las direcciones son las del simulador (inventadas, pero fijas).
// El archivo de cada comparacion esta en comparaciones/ ({ titulo, intro, medirDesde, a, b, nota }; a y b pueden traer su propio medirDesde).

import { cargarAnalizador } from './analizador.js';
import { pintar } from './editor.js';
import { DIRECCIONES } from './motor/memoria.js';

const CARPETA = 'comparaciones/';
const PALABRA = 4; // bytes de una celda del dibujo
const COLUMNAS = 8; // celdas por fila de la matriz (32 bytes)

const $ = (id) => document.getElementById(id);
function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// ----------------------------------------------------------------- de la fotografia a las celdas

const hasta = (n, al) => Math.ceil(n / al) * al;

function escalar(t) {
  const x = String(t || 'int');
  if (/\*|puntero/.test(x)) return { tam: 8, al: 8 };
  if (/char|bool/.test(x)) return { tam: 1, al: 1 };
  if (/short/.test(x)) return { tam: 2, al: 2 };
  if (/double|long/.test(x)) return { tam: 8, al: 8 };
  return { tam: 4, al: 4 };
}

// tamano y alineacion de un valor de la fotografia
function medida(v) {
  switch (v.k) {
    case 'ptr':
    case 'nulo':
      return { tam: 8, al: 8 };
    case 'sinvalor':
      return v.ptr ? { tam: 8, al: 8 } : escalar(v.t);
    case 'arr': {
      const e = v.elems.length ? medida(v.elems[0]) : { tam: PALABRA, al: PALABRA };
      return { tam: e.tam * v.elems.length, al: e.al };
    }
    case 'est': {
      let fin = 0;
      let al = 1;
      for (const c of v.campos) {
        const m = medida(c.v);
        fin = hasta(fin, m.al) + m.tam;
        al = Math.max(al, m.al);
      }
      return { tam: hasta(fin, al), al };
    }
    default:
      return escalar(v.t);
  }
}

// las celdas de una reserva: { dir, tam, ruta, v }, en orden de direccion
function hojas(v, dir, ruta, salida) {
  if (v.k === 'arr' || v.k === 'est') {
    let d = dir;
    const partes = v.k === 'arr' ? v.elems.map((e, i) => [i, e]) : v.campos.map((c) => [c.n, c.v]);
    for (const [clave, e] of partes) {
      const m = medida(e);
      d = hasta(d, m.al);
      hojas(e, d, [...ruta, clave], salida);
      d += m.tam;
    }
  } else salida.push({ dir, tam: medida(v).tam, ruta, v });
  return salida;
}

// las reservas de una fotografia, por region, con sus celdas
function reservasDe(foto) {
  const r = [];
  const agregar = (v, region) => {
    if (v.dir == null || !v.valor) return;
    r.push({ id: v.id, nombre: v.nombre, tipo: v.tipo, region, dir: v.dir, tam: v.tam, vivo: v.vivo !== false, valor: v.valor, celdas: hojas(v.valor, v.dir, [], []) });
  };
  for (const v of foto.globales || []) agregar(v, 'globales');
  for (const m of foto.marcos || []) for (const v of m.variables) if (v.vivo !== false) agregar(v, 'pila');
  for (const v of foto.monticulo || []) agregar(v, 'monticulo');
  return r;
}

const clave = (id, ruta) => `${id}|${ruta.join('.')}`;

// de que region es la celda: cuenta si es de un arreglo, de una estructura o del monticulo (no las variables sueltas)
const cuenta = (res) => res.region === 'monticulo' || res.valor.k === 'arr' || res.valor.k === 'est';

// lo que dice una celda, como la veria la maquina: un numero
function textoDe(c, porId) {
  const v = c.v;
  if (v.k === 'num') return String(v.v);
  if (v.k === 'nulo') return '0';
  if (v.k === 'ptr') return String(direccionDe(v, porId));
  return '?';
}
function direccionDe(p, porId) {
  const res = porId.get(p.a);
  if (!res) return '?';
  const c = res.celdas.find((x) => x.ruta.join('.') === p.ruta.join('.'));
  return c ? c.dir : res.dir;
}

// ----------------------------------------------------------------- accesos de un paso

// las celdas que toco la sentencia anterior: { leidas, escritas: Set de claves de celdas, saltos: Set }
function tocadas(foto) {
  const res = reservasDe(foto);
  const porId = new Map(res.map((x) => [x.id, x]));
  const leidas = new Set();
  const escritas = new Set();
  const saltos = new Set();
  const expandir = (ref, a) => {
    const x = porId.get(ref.a);
    if (!x || !cuenta(x)) return [];
    return x.celdas.filter((c) => ref.ruta.every((r, i) => c.ruta[i] === r)).map((c) => clave(x.id, c.ruta));
  };
  for (const e of foto.accesos || []) {
    if (e.tipo === 'copia' || e.tipo === 'vieja') continue;
    const celdas = [...expandir(e.a), ...(e.tipo === 'valor' && e.de ? expandir(e.de) : [])];
    for (const c of celdas) leidas.add(c);
    // un acceso con una variable puntero de origen: se siguio un puntero
    if (!e.tipo && e.de && !e.cond) for (const c of expandir(e.a)) saltos.add(c);
  }
  for (const ref of foto.escritas || []) for (const c of expandir(ref)) escritas.add(c);
  return { leidas, escritas, saltos, res, porId };
}

// ----------------------------------------------------------------- dibujo de la memoria

const REGIONES = [
  ['globales', 'Variables globales'],
  ['pila', 'Pila (las variables de las funciones)'],
  ['monticulo', 'Montículo (lo que reservó malloc)'],
];

const LINEA = {
  gruesa: '2px solid var(--texto)',
  fina: '1px solid color-mix(in srgb, var(--texto) 30%, transparent)',
  libre: '1px dashed color-mix(in srgb, var(--suave) 35%, transparent)',
};
// la linea entre dos celdas vecinas, segun a quien pertenece cada una (null: nadie, o el borde de la matriz)
const linea = (a, b) => (a === b ? (a ? LINEA.fina : LINEA.libre) : LINEA.gruesa);

// Una region como una matriz de celdas de 4 bytes, COLUMNAS por fila: cada celda esta en el lugar que le toca por su direccion, asi lo que
// esta pegado se ve pegado y lo que esta lejos se ve lejos. "fin": hasta donde llega la region en toda la ejecucion (la matriz no
// cambia de tamano mientras se avanza).
function matriz(region, lista, fin, t) {
  const base = DIRECCIONES[region];
  const filas = Math.max(1, Math.ceil((fin - base) / PALABRA / COLUMNAS));
  const total = filas * COLUMNAS;
  const dueno = new Array(total).fill(null);
  const hoja = new Array(total).fill(null);
  const palabra = (dir) => Math.floor((dir - base) / PALABRA);
  for (const x of lista) {
    for (let w = palabra(x.dir); w < Math.ceil((x.dir + x.tam - base) / PALABRA); w++) dueno[w] = x;
    for (const h of x.celdas) for (let w = palabra(h.dir); w < Math.max(palabra(h.dir) + 1, Math.ceil((h.dir + h.tam - base) / PALABRA)); w++) hoja[w] = h;
  }
  const rejilla = nodo('div', 'comparar-matriz');
  rejilla.style.gridTemplateColumns = `3.2rem repeat(${COLUMNAS}, var(--celda))`;
  // la regla de arriba: el corrimiento de cada celda dentro de la fila
  for (let c = 0; c < COLUMNAS; c++) {
    const e = nodo('div', 'comparar-regla', `+${c * PALABRA}`);
    e.style.gridRow = '1';
    e.style.gridColumn = String(c + 2);
    rejilla.appendChild(e);
  }
  for (let f = 0; f < filas; f++) {
    const d = nodo('div', 'comparar-fila-dir', String(base + f * COLUMNAS * PALABRA));
    d.style.gridRow = String(f + 2);
    d.style.gridColumn = '1';
    rejilla.appendChild(d);
  }
  for (let w = 0; w < total; ) {
    const h = hoja[w];
    const x = dueno[w];
    const largo = h && palabra(h.dir) === w ? Math.max(1, Math.ceil(h.tam / PALABRA)) : 1;
    const f = Math.floor(w / COLUMNAS);
    const c = w % COLUMNAS;
    const e = nodo('div', 'comparar-celda');
    e.style.gridRow = String(f + 2);
    e.style.gridColumn = `${c + 2} / span ${largo}`;
    const vecino = (v, mismaFila) => (v < 0 || v >= total || (mismaFila && Math.floor(v / COLUMNAS) !== f) ? null : dueno[v]);
    e.style.borderLeft = linea(x, vecino(w - 1, true));
    e.style.borderTop = linea(x, vecino(w - COLUMNAS, false));
    if (c + largo === COLUMNAS) e.style.borderRight = linea(x, null);
    if (f === filas - 1) e.style.borderBottom = linea(x, null);
    if (!x) {
      e.classList.add('libre');
      e.title = `sin usar: ${base + w * PALABRA}`;
    } else if (!h || palabra(h.dir) !== w) {
      e.classList.add('relleno');
      e.title = 'relleno: la alineación deja estos bytes sin usar';
    } else {
      e.textContent = textoDe(h, t.porId);
      e.title = `celda ${h.dir}`;
      if (!x.vivo) e.classList.add('liberada');
      if (h.v.k === 'ptr') e.classList.add('puntero');
      if (h.v.k === 'sinvalor') e.classList.add('vacia');
      const k = clave(x.id, h.ruta);
      if (t.escritas.has(k)) e.classList.add('escrita');
      else if (t.leidas.has(k)) e.classList.add('leida');
      // el nombre de la reserva, en su primera celda
      if (x.celdas[0] === h) {
        e.classList.add('con-nombre');
        const n = nodo('span', 'comparar-nombre', x.nombre || x.tipo || 'bloque');
        n.title = `${x.nombre || x.tipo || 'bloque'} · ${x.dir}`;
        e.prepend(n);
      }
    }
    rejilla.appendChild(e);
    w += largo;
  }
  return rejilla;
}

function dibujarMemoria(caja, t, fines) {
  caja.replaceChildren();
  for (const [region, nombre] of REGIONES) {
    const lista = t.res.filter((x) => x.region === region).sort((a, b) => a.dir - b.dir);
    if (!lista.length) continue;
    const bloque = nodo('div', 'comparar-region');
    bloque.appendChild(nodo('div', 'comparar-region-nombre', nombre));
    bloque.appendChild(matriz(region, lista, fines[region], t));
    caja.appendChild(bloque);
  }
}

// lo que hizo el paso, en palabras
function describir(t) {
  const partes = [];
  const celda = (k) => {
    const [id, ruta] = k.split('|');
    const x = t.porId.get(Number(id));
    const c = x.celdas.find((h) => h.ruta.join('.') === ruta);
    return { x, c };
  };
  for (const k of t.leidas) {
    if (t.escritas.has(k)) continue; // (una celda que se escribe cuenta una vez, como escrita: no se la lee ademas)
    const { x, c } = celda(k);
    const cuentaDeIndice = x.valor.k === 'arr' && typeof c.ruta[0] === 'number' && c.ruta.length === 1 ? ` (${x.dir} + ${c.ruta[0]} × ${c.tam} = ${c.dir})` : '';
    const dice = c.v.k === 'ptr' ? `guarda la dirección ${textoDe(c, t.porId)}` : `vale ${textoDe(c, t.porId)}`;
    partes.push(`Lee la celda ${c.dir}${cuentaDeIndice}, que ${dice}.`);
  }
  for (const k of t.escritas) {
    const { c } = celda(k);
    partes.push(`Escribe ${textoDe(c, t.porId)} en la celda ${c.dir}.`);
  }
  return partes.join(' ');
}

// ----------------------------------------------------------------- una columna

// cuantas celdas toco un paso: una que se lee y se escribe en el mismo paso (nuevo->dato = 6: se llega a ella por el puntero y se la escribe) cuenta una vez
const celdasTocadas = (t) => new Set([...t.leidas, ...t.escritas]).size;

// los pasos que se miden: desde la fotografia de la linea "buscar" (sin la ultima, la de despues de que main termina: ya no tiene variables)
function pasosDe(traza, buscar) {
  const ini = Math.max(0, traza.findIndex((f) => f.linea === buscar));
  return traza.slice(ini).filter((f) => f.linea != null);
}

// el total que cuenta la traza desde la linea "buscar": { accesos, punteros } (el motor lo cuenta sin traza con la opcion "contar": las
// pruebas comprueban que dan lo mismo)
export function conteoDeTraza(traza, buscar) {
  const pasos = pasosDe(traza, buscar);
  let accesos = 0;
  let punteros = 0;
  pasos.forEach((f, i) => {
    if (i === 0) return;
    const t = tocadas(f);
    accesos += celdasTocadas(t);
    punteros += t.saltos.size;
  });
  return { accesos, punteros };
}

function columna(def, medirDesde, traza) {
  const lineas = def.codigo;
  const buscar = lineas.findIndex((l) => l.includes(medirDesde)) + 1;
  const pasos = pasosDe(traza, buscar);
  // lo que toca cada paso (el primero es el estado de partida: no cuenta lo anterior)
  const toques = pasos.map((f, i) => (i === 0 ? { leidas: new Set(), escritas: new Set(), saltos: new Set(), res: reservasDe(f), porId: new Map() } : tocadas(f)));
  toques.forEach((t) => (t.porId = new Map(t.res.map((x) => [x.id, x]))));
  // hasta donde llega cada region en toda la ejecucion
  const fines = {};
  for (const f of pasos) for (const x of reservasDe(f)) fines[x.region] = Math.max(fines[x.region] || 0, x.dir + x.tam);
  const acumulado = [];
  let total = 0;
  let punteros = 0;
  for (const t of toques) {
    total += celdasTocadas(t);
    punteros += t.saltos.size;
    acumulado.push({ total, punteros });
  }

  const raiz = nodo('section', 'comparar-col');
  raiz.appendChild(nodo('h2', null, def.titulo));
  const codigo = nodo('pre', 'comparar-codigo');
  const filas = lineas.map((texto, i) => {
    const l = nodo('span', 'comparar-linea');
    if (texto) pintar(l, texto);
    else l.textContent = ' ';
    codigo.appendChild(l);
    return l;
  });
  const paso = nodo('p', 'comparar-paso');
  const memoria = nodo('div', 'comparar-memoria');
  const contador = nodo('div', 'comparar-contador');
  // (arriba lo que se compara: los contadores y la memoria; abajo, el codigo)
  const cuerpo = nodo('div', 'comparar-cuerpo');
  cuerpo.append(memoria, codigo);
  raiz.append(contador, paso, cuerpo);

  function mostrar(n) {
    const i = Math.min(n, pasos.length - 1);
    const f = pasos[i];
    filas.forEach((l, k) => l.classList.toggle('actual', f.linea === k + 1));
    paso.textContent = n > pasos.length - 1 ? 'Este programa ya terminó: el otro sigue.' : i === 0 ? 'Así está la memoria antes de la operación.' : describir(toques[i]) || 'Este paso solo cambia variables sueltas: no toca los datos.';
    dibujarMemoria(memoria, toques[i], fines);
    contador.replaceChildren();
    const a = nodo('div');
    a.append(nodo('strong', null, String(acumulado[i].total)), nodo('span', null, ' accesos a la memoria de los datos'));
    const b = nodo('div');
    b.append(nodo('strong', null, String(acumulado[i].punteros)), nodo('span', null, ' punteros seguidos'));
    contador.append(a, b);
  }
  return { raiz, mostrar, largo: pasos.length };
}

// ----------------------------------------------------------------- la pagina

const GUARDADO = 'comparar-dispersa';

async function pagina() {
  const contenido = $('contenido');
  const id = (location.hash.replace(/^#\/?/, '') || 'acceso-por-posicion').split('/')[0];
  const leer = (archivo) => fetch(`${CARPETA}${archivo}`, { cache: 'no-cache' }).then((r) => r.json());
  const [analizador, motor, def, indice] = await Promise.all([cargarAnalizador(), import('./motor/interprete.js'), leer(`${id}.json`), leer('indice.json')]);
  $('titulo').textContent = def.titulo;
  document.title = `${def.titulo} · Comparar en la memoria`;
  let dispersa = localStorage.getItem(GUARDADO) !== 'no';
  let paso = 0;

  const raiz = nodo('div', 'comparar');
  // (de que se compara: cada comparacion es un archivo de comparaciones/, listado en comparaciones/indice.json)
  if (indice.comparaciones.length > 1) {
    const elegir = nodo('label', 'comparar-eleccion');
    const lista = nodo('select');
    for (const c of indice.comparaciones) {
      const o = nodo('option', null, c.titulo);
      o.value = c.id;
      o.selected = c.id === id;
      lista.appendChild(o);
    }
    lista.addEventListener('change', () => {
      location.hash = `#${lista.value}`;
      location.reload();
    });
    elegir.append('Comparación: ', lista);
    raiz.appendChild(elegir);
  }
  raiz.appendChild(nodo('p', 'comparar-intro', def.intro));
  const mando = nodo('div', 'comparar-mando');
  const botones = {};
  const estado = nodo('span', 'estado');
  let columnas = [];
  let largo = 1;
  const ir = (n) => {
    paso = Math.max(0, Math.min(largo - 1, n));
    columnas.forEach((c) => c.mostrar(paso));
    estado.textContent = `Paso ${paso} de ${largo - 1}`;
    botones.inicio.disabled = botones.anterior.disabled = paso === 0;
    botones.siguiente.disabled = botones.final.disabled = paso === largo - 1;
  };
  const boton = (clave, texto, accion) => {
    const b = nodo('button', null, texto);
    b.type = 'button';
    b.addEventListener('click', accion);
    botones[clave] = b;
    mando.appendChild(b);
  };
  boton('inicio', '⏮ Inicio', () => ir(0));
  boton('anterior', '◀ Anterior', () => ir(paso - 1));
  boton('siguiente', 'Siguiente ▶', () => ir(paso + 1));
  boton('final', 'Final ⏭', () => ir(largo - 1));
  mando.appendChild(estado);
  // la asignacion de memoria: los nodos de una lista, uno tras otro o donde malloc encuentre lugar
  const opcion = nodo('label', 'comparar-opcion');
  const caja = nodo('input');
  caja.type = 'checkbox';
  caja.checked = dispersa;
  opcion.append(caja, ' Asignación dispersa de memoria');
  opcion.title = 'Con la opción, cada malloc deja un hueco antes de su bloque, como en un programa que ya reservó y liberó otras cosas. Sin ella, los bloques se reservan uno detrás del otro.';
  mando.appendChild(opcion);
  const cols = nodo('div', 'comparar-columnas');
  const aviso = nodo('p', 'comparar-nota');
  aviso.textContent = 'Cada celda son 4 bytes. El número de la izquierda de cada fila es la dirección de su primera celda, y lo de arriba (+0, +4…) es cuánto se corre cada celda dentro de la fila. Un puntero se ve como la dirección a la que apunta. Rayado: relleno que deja la alineación. Punteado: memoria sin usar.';
  const panelPaso = nodo('div', 'comparar-panel');
  panelPaso.append(mando, cols, aviso, nodo('p', 'comparar-nota', def.nota));
  raiz.appendChild(panelPaso);
  // las pestanas: el paso a paso (con n chico, para entender) y el grafico (con n grande, para ver como crece)
  if (def.grafico) {
    const { grafico } = await import('./comparar-grafico.js');
    const g = grafico(def, { analizador, motor });
    const panelGrafico = g.raiz;
    panelGrafico.hidden = true;
    const pestanas = nodo('div', 'comparar-pestanas');
    pestanas.setAttribute('role', 'tablist');
    const elegir = (cual) => {
      panelPaso.hidden = cual !== 'paso';
      panelGrafico.hidden = cual !== 'grafico';
      for (const [clave, b] of Object.entries(botonesPestana)) {
        b.setAttribute('aria-selected', String(clave === cual));
        b.classList.toggle('activa', clave === cual);
      }
    };
    const botonesPestana = {};
    for (const [clave, texto] of [['paso', 'Paso a paso'], ['grafico', 'Gráfico']]) {
      const b = nodo('button', 'comparar-pestana', texto);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => elegir(clave));
      botonesPestana[clave] = b;
      pestanas.appendChild(b);
    }
    raiz.insertBefore(pestanas, panelPaso);
    raiz.appendChild(panelGrafico);
    elegir('paso');
  }
  contenido.replaceChildren(raiz);

  function armar() {
    const correr = (c) => motor.ejecutar(analizador, c.codigo.join('\n') + '\n', { traza: true, preguntas: false, dispersa });
    const nuevas = [];
    for (const c of [def.a, def.b]) {
      const r = correr(c);
      if (r.error) {
        cols.replaceChildren(nodo('p', 'mensaje error', `El programa "${c.titulo}" dio un error: ${r.error.mensaje || r.error.tipo || JSON.stringify(r.error)}`));
        return;
      }
      nuevas.push(columna(c, c.medirDesde || def.medirDesde, r.traza));
    }
    columnas = nuevas;
    largo = Math.max(...columnas.map((c) => c.largo));
    cols.replaceChildren(...columnas.map((c) => c.raiz));
    ir(paso);
  }
  caja.addEventListener('change', () => {
    dispersa = caja.checked;
    localStorage.setItem(GUARDADO, dispersa ? 'si' : 'no');
    armar();
  });
  armar();
}

// (las pruebas importan este archivo para usar conteoDeTraza: sin la pagina de comparar no hay nada que armar)
if ($('contenido')) {
  pagina().catch((e) => {
    $('contenido').replaceChildren(nodo('p', 'mensaje error', `No se pudo cargar: ${e.message}`));
    console.error(e);
  });
}
