// La memoria como una matriz de celdas de 4 bytes, cada una en el lugar que le
// toca por su direccion: lo que esta pegado se ve pegado y lo que esta lejos se
// ve lejos. La usan "Comparar en la memoria" (comparar.js) y la pestana "Memoria
// en celdas" del paso a paso (celdas.js). Los estilos estan en css/matriz.css.
//
// Todo sale de las fotografias de la traza del motor.

import { DIRECCIONES } from './memoria.js';

const PALABRA = 4; // bytes de una celda del dibujo
const COLUMNAS = 8; // celdas por fila de la matriz (32 bytes)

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
export function reservasDe(foto) {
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

export const clave = (id, ruta) => `${id}|${ruta.join('.')}`;

// de que region es la celda: cuenta si es de un arreglo, de una estructura o del monticulo (no las variables sueltas)
const cuenta = (res) => res.region === 'monticulo' || res.valor.k === 'arr' || res.valor.k === 'est';

// lo que dice una celda, como la veria la maquina: un numero
export function textoDe(c, porId) {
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
// "todas": tambien las de las variables sueltas (en el comparador solo interesan las de los datos).
export function tocadas(foto, todas = false) {
  const res = reservasDe(foto);
  const porId = new Map(res.map((x) => [x.id, x]));
  const leidas = new Set();
  const escritas = new Set();
  const saltos = new Set();
  const expandir = (ref) => {
    const x = porId.get(ref.a);
    if (!x || (!todas && !cuenta(x))) return [];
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

// Una region como una matriz, COLUMNAS celdas por fila. "fin": hasta donde llega la region en toda la ejecucion (la matriz no
// cambia de tamano mientras se avanza). En "t" puede venir "perdidos": los ids de los bloques que ya no tienen quien los senale.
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
  const rejilla = nodo('div', 'mem-matriz');
  rejilla.style.gridTemplateColumns = `var(--margen) repeat(${COLUMNAS}, var(--celda))`;
  // la regla de arriba: el corrimiento de cada celda dentro de la fila
  for (let c = 0; c < COLUMNAS; c++) {
    const e = nodo('div', 'mem-regla', `+${c * PALABRA}`);
    e.style.gridRow = '1';
    e.style.gridColumn = String(c + 2);
    rejilla.appendChild(e);
  }
  for (let f = 0; f < filas; f++) {
    const d = nodo('div', 'mem-fila-dir', String(base + f * COLUMNAS * PALABRA));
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
    const e = nodo('div', 'mem-celda');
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
      const perdido = Boolean(t.perdidos?.has(x.id));
      if (!x.vivo) e.classList.add('liberada');
      if (perdido) e.classList.add('perdida');
      if (h.v.k === 'ptr') e.classList.add('puntero');
      if (h.v.k === 'sinvalor') e.classList.add('vacia');
      const k = clave(x.id, h.ruta);
      if (t.escritas.has(k)) e.classList.add('escrita');
      else if (t.leidas.has(k)) e.classList.add('leida');
      // el nombre de la reserva, en su primera celda; de un bloque, tambien si se perdio o ya se libero
      if (x.celdas[0] === h) {
        e.classList.add('con-nombre');
        if (t.perdidos && region === 'monticulo') e.classList.add('de-bloque');
        const nombre = x.nombre || (!t.perdidos && x.tipo) || 'bloque';
        const n = nodo('span', 'mem-nombre', perdido ? 'perdido' : t.perdidos && !x.vivo ? 'liberado' : nombre);
        n.title = `${nombre} · ${x.dir}`;
        e.prepend(n);
      }
    }
    rejilla.appendChild(e);
    w += largo;
  }
  return rejilla;
}

export function dibujarMemoria(caja, t, fines) {
  caja.replaceChildren();
  for (const [region, nombre] of REGIONES) {
    const lista = t.res.filter((x) => x.region === region).sort((a, b) => a.dir - b.dir);
    // Una region que se usa en algun momento se ve siempre: asi se nota como se va ocupando.
    if (!lista.length && !(t.siempre && fines[region])) continue;
    const bloque = nodo('div', 'mem-region');
    bloque.appendChild(nodo('div', 'mem-region-nombre', nombre));
    bloque.appendChild(matriz(region, lista, fines[region], t));
    caja.appendChild(bloque);
  }
}
