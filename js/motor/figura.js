// La figura de la memoria: dibuja una fotografia de la traza (ver traza.js) como un
// SVG. A la izquierda la pila, con una caja por cada funcion en curso y una casilla
// por variable; a la derecha el montículo, con los bloques en tres grupos:
//
//   la lista       lo que se alcanza desde las "cabezas" (en el orden en que se llega,
//                  asi una lista queda de izquierda a derecha)
//   sin enlazar    bloques que solo senalan variables de la funcion en curso (el nodo que
//                  se acaba de crear): se unen a la lista cuando algo de afuera los senala.
//                  Van en una fila aparte, sin titulo (los rotulos son para lo anomalo)
//   inalcanzable   bloques a los que no llega ninguna variable, aunque otro bloque (tambien perdido) los senale
//                  (una fuga), en punteado
//
// De cada puntero sale una flecha que va por canales y carriles, sin cruzar los bloques.
// Un bloque liberado se ve mientras algo lo siga senalando, y esa flecha sigue con su punta,
// continua pero en rojo (el puntero todavia apunta; lo que ya no vale es la memoria). Al pasar el cursor por una variable o un bloque se describe lo que tiene y se
// resaltan sus flechas.
//
//   const figura = new Figura(contenedor, { cabezas: ['lista'] });
//   figura.mostrar(foto, anterior, { animar: true, duracion: 450 });
//
// "cabezas" son los nombres de las variables que guardan el comienzo de la estructura. Sin
// ellas, la lista es lo que alcanzan las variables de las funciones que llamaron a la
// que esta en curso (con una sola funcion, todo es la lista).
//
// "anterior" es la fotografia del paso anterior: lo que cambio desde entonces se
// resalta, tambien la flecha que salio de una casilla que cambio (en ambar y mas gruesa).
// Un paso con movimiento tiene tres tiempos: se anima la flecha (se dibuja hacia el bloque, que
// todavia esta donde estaba, o se redirige: la punta se desliza del destino viejo al nuevo; si el
// puntero pasa a NULL, se desvanece), una pausa con todo quieto, y los bloques se reubican; tambien las
// cajas de la pila: la de una funcion que termina se cierra (de abajo hacia arriba) y las de abajo suben, y la de una
// llamada se abre (de arriba hacia abajo) y las de abajo bajan. mostrar() devuelve
// cuanto dura todo, para que quien reproduce espere. Los nombres de las flechas se ven si se
// pide (fijarNombres), o al senalar una flecha, una variable o un bloque; un clic en una flecha la deja fija. Adonde apuntaba antes un
// puntero que cambio se dice en la descripcion al pasar el cursor. Los colores salen de las
// variables de css/estilo.css.

const NS = 'http://www.w3.org/2000/svg';
let contadorDeCortes = 0; // para dar un id distinto a cada recorte de una caja que se abre o se cierra
// Lo que no interviene en un paso (las flechas de afuera) se atenua hasta esta opacidad.
import { tiempo } from './tiempo.js';

const ATENUADO = 0.38;
// Un parpadeo: aparece, casi se apaga y vuelve a aparecer.
// Algo que aparece, se queda y se va (el & de la direccion de una variable).
const APARECE = [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }];
// Un pulso: se enciende, se queda un momento y se apaga. Los de una llamada (planDeLlamada) usan este y no el parpadeo.
const PULSO = [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }];
const PARPADEO = [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.1, offset: 0.45 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }];
const CW = 52; // ancho de una casilla
const CH = 26; // alto de una casilla
const PAD = 6;
const LETRA = 7.4; // ancho aproximado de una letra
const MAX_ELEMENTOS = 14;
const ENCABEZADO = 12; // lo que ocupa la direccion sobre un bloque
// (vista simplificada) Una cadena que el programa recorre letra por letra se dibuja con una casilla angosta por letra.
const CL = 26;
// ¿Es un arreglo de letras (una cadena, o un char[] que todavia no la tiene)?
const esDeLetras = (v) => v.k === 'arr' && v.elems.length > 0 && v.elems.every((e) => (e.k === 'num' || e.k === 'sinvalor') && e.t === 'char');
// La cadena partida en letras: el mismo arreglo, sin el texto (asi no es una casilla sola) y marcado (casillas angostas).
const enLetras = (v) => ({ k: 'arr', t: v.t, elems: v.elems, letras: true });
// Cuantas letras se dibujan: hasta el primer \0 y dos mas; si despues del \0 quedan letras (de antes, o escritas al correr la cadena
// para insertar algo), hasta la ultima de ellas y una mas. Si no hay \0, como un arreglo.
function cantidadDeLetras(v) {
  const fin = v.elems.findIndex((e) => e.k === 'num' && e.v === 0);
  if (fin >= 0) {
    let ultima = fin;
    v.elems.forEach((e, i) => {
      if (i > fin && e.k === 'num' && e.v !== 0) ultima = i;
    });
    return Math.min(v.elems.length, Math.max(fin + 3, ultima + 2));
  }
  let ultima = -1;
  v.elems.forEach((e, i) => {
    if (e.k !== 'sinvalor') ultima = i;
  });
  return Math.min(v.elems.length, MAX_ELEMENTOS, Math.max(FILAS_MINIMAS, ultima + 2));
}
// (vista simplificada) Una celda de indice: el cuerpo, la muesca que senala hacia arriba y lo que ocupa cada renglon de ellas.
const ALTO_INDICE = 17;
const PUNTA_INDICE = 5;
const RENGLON_INDICE = ALTO_INDICE + PUNTA_INDICE + 4;
const SEPARACION_INDICE = 5; // (entre los numeros de las casillas y la muesca: el numero crece cuando se lo resalta)
// La forma de una celda de indice: un globo de esquinas redondeadas con una muesca arriba, en el medio, que senala la casilla (las
// referencias la dibujan igual).
export function formaDeCeldaIndice(w, t = PUNTA_INDICE, h = ALTO_INDICE) {
  const r = 3;
  const c = w / 2;
  return `M${r},${t} L${c - 4},${t} L${c},0 L${c + 4},${t} L${w - r},${t} Q${w},${t} ${w},${t + r} L${w},${t + h - r} Q${w},${t + h} ${w - r},${t + h} L${r},${t + h} Q0,${t + h} 0,${t + h - r} L0,${t + r} Q0,${t} ${r},${t} Z`;
}
// La de una fila de una tabla, a su derecha: la muesca a la izquierda, en el medio, senala la fila. "w" cuenta la muesca.
export function formaDeCeldaIndiceCostado(w, t = PUNTA_INDICE, h = ALTO_INDICE) {
  const r = 3;
  const c = h / 2;
  return `M${t + r},0 L${w - r},0 Q${w},0 ${w},${r} L${w},${h - r} Q${w},${h} ${w - r},${h} L${t + r},${h} Q${t},${h} ${t},${h - r} L${t},${c + 4} L0,${c} L${t},${c - 4} L${t},${r} Q${t},0 ${t + r},0 Z`;
}
const SEPARACION_COSTADO = 6; // (entre el borde derecho de una tabla y la muesca de sus celdas de indice)
const HUECO_FILAS = 54; // entre una fila de bloques y la que sigue: lugar para los carriles
const RADIO = 7;

function el(nombre, atributos = {}, hijos = []) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) if (v != null) e.setAttribute(k, v);
  for (const h of hijos) e.append(h);
  return e;
}

const texto = (x, y, contenido, clase, extra = {}) => {
  const t = el('text', { x, y, class: clase, ...extra });
  t.textContent = contenido;
  return t;
};

const clave = (id, ruta) => `${id}|${ruta.join('/')}`;

// ------------------------------------------------------------------ medidas

// Lo que dice una casilla con un valor.
function etiqueta(v) {
  switch (v.k) {
    case 'num': {
      if (v.enum) return v.enum;
      if (v.t === 'char' && v.v >= 32 && v.v < 127) return `'${String.fromCharCode(v.v)}'`;
      return Number.isInteger(v.v) ? String(v.v) : String(Number(v.v.toFixed(4)));
    }
    case 'sinvalor':
      return '?';
    case 'nulo':
      return 'NULL';
    default:
      return '';
  }
}

// El valor de una casilla de una escena (la variable o el bloque "a", y adentro "ruta").
function valorEnEscena(escena, a, ruta) {
  const d = escena.datos && escena.datos.get(a);
  let v = d && d.reserva ? d.reserva.valor : null;
  for (const paso of ruta || []) {
    if (!v) return null;
    if (typeof paso === 'number') v = v.elems ? v.elems[paso] : null;
    else v = v.campos ? (v.campos.find((c) => c.n === paso) || {}).v : null;
  }
  return v || null;
}

// La direccion que guarda un puntero (la misma que escribe el motor en una condicion), si se sabe sin contar tamaños: un puntero
// al comienzo de un bloque o de una variable. Si no, null.
function direccionEnEscena(escena, v) {
  if (!v || v.k !== 'ptr' || v.muerto || v.fuera) return null;
  const d = escena.datos && escena.datos.get(v.a);
  const dir = d && d.reserva ? d.reserva.dir : null;
  if (dir == null || !(v.ruta || []).every((x) => x === 0)) return null;
  return dir;
}

// Una casilla de puntero mide siempre lo mismo (CW), guarde una direccion (el punto), NULL o nada: asi no cambia de
// tamano, ni el bloque que la contiene, cuando el puntero recibe una direccion.
const anchoDeCasilla = (v) => (v.k === 'ptr' ? CW : Math.max(CW, etiqueta(v).length * LETRA + 14));

// Una cadena: todo el texto en una sola casilla.
const esCadena = (v) => v.k === 'arr' && v.texto !== undefined;
const anchoDeCadena = (v) => Math.max(CW, (v.texto.length + 2) * LETRA + 14);

// Un bloque de una sola posicion (lo que da malloc(sizeof(T))) se dibuja sin el arreglo.
function sinEnvoltura(valor) {
  return valor.k === 'arr' && valor.elems.length === 1 && !esCadena(valor) ? { v: valor.elems[0], ruta: [0] } : { v: valor, ruta: [] };
}

// ---- un arreglo de estructuras se dibuja como una tabla: una fila por elemento, con su indice a la izquierda, y los nombres de los campos una sola
// vez, arriba (una estructura dentro de otra es un grupo de columnas con su nombre encima). Asi ocupa el ancho de UNA estructura y crece hacia abajo.
const ANCHO_INDICE = 22;
const FILAS_MINIMAS = 8; // las filas que se dibujan aunque no tengan valor (si hay mas elementos, un "…")
const LINEA_ROTULO = 13; // lo que ocupa una linea de nombres de campos
const esTabla = (v) => v.k === 'arr' && !esCadena(v) && v.elems.length > 0 && v.elems.every((e) => e.k === 'est');
// Una cadena sin valor (todas sus letras sin valor) se dibuja en la tabla como una sola casilla "?": si no, ensancharia la columna entera.
const esCadenaSinValor = (v) => v.k === 'arr' && !esCadena(v) && v.elems.length > 0 && v.elems.every((e) => e.k === 'sinvalor' && e.t === 'char');
const hojaDeTabla = (v) => (esCadenaSinValor(v) ? { k: 'sinvalor', t: 'char' } : v);
// ¿Alguna parte de este valor ya recibio un valor?
const tieneValor = (v) => (v.k === 'sinvalor' ? false : v.k === 'est' ? v.campos.some((c) => tieneValor(c.v)) : v.k === 'arr' ? v.elems.some(tieneValor) : true);
// Cuantas filas se dibujan: 8 (casi nunca se usan mas) o hasta la ultima que ya recibio algun valor, con un tope.
const filasDeTabla = (v) => {
  if (v.letras) return cantidadDeLetras(v);
  let ultima = -1;
  v.elems.forEach((e, i) => {
    if (tieneValor(e)) ultima = i;
  });
  return Math.min(v.elems.length, MAX_ELEMENTOS, Math.max(FILAS_MINIMAS, ultima + 1));
};

// Las columnas de las estructuras de una tabla: [{ n, j, hoja, w }] o, si el campo es una estructura, [{ n, j, hijos }]. "elems" son los valores de ese nivel.
function columnasDe(elems) {
  return elems[0].campos.map((c, j) => {
    if (c.v.k === 'est') return { n: c.n, j, hijos: columnasDe(elems.map((e) => e.campos[j].v)) };
    const medidas = elems.map((e) => medir(hojaDeTabla(e.campos[j].v)));
    return { n: c.n, j, hoja: true, w: Math.max(c.n.length * 6 + 8, ...medidas.map((m) => m.w)), h: Math.max(...medidas.map((m) => m.h)) };
  });
}
const altoDeColumna = (c) => (c.hoja ? 1 : 1 + Math.max(...c.hijos.map(altoDeColumna)));
function anchoDeColumna(c) {
  if (c.hoja) return c.w;
  const suma = c.hijos.reduce((s, h) => s + anchoDeColumna(h), 0) + (c.hijos.length - 1) * (PAD / 2);
  const falta = c.n.length * 6 + 8 - suma;
  if (falta > 0) {
    // el nombre del grupo es mas ancho que sus columnas: la ultima columna se ensancha
    let u = c.hijos[c.hijos.length - 1];
    while (!u.hoja) u = u.hijos[u.hijos.length - 1];
    u.w += falta;
    return suma + falta;
  }
  return suma;
}
const alturaDeFila = (columnas) => Math.max(CH, ...columnas.map((c) => (c.hoja ? c.h : alturaDeFila(c.hijos))));

function disenoDeTabla(v) {
  const n = filasDeTabla(v);
  const columnas = columnasDe(v.elems.slice(0, n));
  const lineas = Math.max(...columnas.map(altoDeColumna));
  const ancho = columnas.reduce((s, c) => s + anchoDeColumna(c), 0) + (columnas.length - 1) * (PAD / 2);
  const fila = alturaDeFila(columnas) + 4;
  return { n, columnas, lineas, ancho, fila };
}

function medirTabla(v) {
  const t = disenoDeTabla(v);
  return { w: Math.max(ANCHO_INDICE + t.ancho, CW), h: t.lineas * LINEA_ROTULO + t.n * t.fila - 4 + (v.elems.length > t.n ? 16 : 0) };
}

function medir(v) {
  if (v.k === 'est') {
    let w = 0;
    let h = 0;
    for (const c of v.campos) {
      const m = medir(c.v);
      w += Math.max(m.w, c.n.length * 6 + 8) + PAD / 2;
      h = Math.max(h, m.h);
    }
    return { w: Math.max(w - PAD / 2, CW), h: h + 13 };
  }
  if (esCadena(v)) return { w: anchoDeCadena(v), h: CH };
  if (esTabla(v)) return medirTabla(v);
  if (v.k === 'arr') {
    const n = filasDeTabla(v); // (8 casillas, o hasta la ultima que ya recibio un valor: ver filasDeTabla)
    let w = 0;
    let h = CH;
    for (let i = 0; i < n; i++) {
      const m = v.letras ? { w: CL, h: CH } : medir(v.elems[i]);
      w += m.w + 2;
      h = Math.max(h, m.h);
    }
    if (v.elems.length > n) w += 22;
    return { w: Math.max(w - 2, CW), h: h + 12 };
  }
  return { w: anchoDeCasilla(v), h: CH };
}

// ------------------------------------------------------------ lo que cambio

// Una clave por casilla y su contenido, para saber que cambio entre dos pasos.
function planoDe(foto) {
  const plano = new Map();
  const recorrer = (v, id, ruta) => {
    if (v.k === 'est') v.campos.forEach((c) => recorrer(c.v, id, [...ruta, c.n]));
    else if (esCadena(v)) {
      plano.set(clave(id, ruta), `c${v.texto}`); // (una cadena es una sola casilla: cambia cuando cambia su texto)
      // (y cada letra, por si se la dibuja partida: ver enLetras)
      v.elems.forEach((e, i) => plano.set(clave(id, [...ruta, i]), e.k === 'num' ? `n${e.v}` : e.k));
    }
    else if (v.k === 'arr') {
      // (una cadena sin valor, dentro de una tabla, tambien es una sola casilla)
      if (esCadenaSinValor(v)) plano.set(clave(id, ruta), 'cs');
      v.elems.forEach((e, i) => recorrer(e, id, [...ruta, i]));
    }
    else plano.set(clave(id, ruta), v.k === 'num' ? `n${v.v}` : v.k === 'ptr' ? `p${v.a}:${v.ruta.join('/')}` : v.k);
  };
  const todas = [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo];
  for (const r of todas) {
    plano.set(clave(r.id, ['#vivo']), r.vivo ? 'v' : 'x');
    recorrer(r.valor, r.id, []);
  }
  return plano;
}

// A donde apuntaba cada casilla de puntero: clave de la casilla -> { a, ruta }.
function destinosDe(foto) {
  const mapa = new Map();
  const recorrer = (v, id, ruta) => {
    if (v.k === 'est') v.campos.forEach((c) => recorrer(c.v, id, [...ruta, c.n]));
    else if (v.k === 'arr') v.elems.forEach((e, i) => recorrer(e, id, [...ruta, i]));
    else if (v.k === 'ptr') mapa.set(clave(id, ruta), { a: v.a, ruta: v.ruta, muerto: Boolean(v.muerto) });
  };
  for (const r of [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo]) recorrer(r.valor, r.id, []);
  return mapa;
}

// Las casillas de punteros que no tienen direccion (se dibujan con su flecha a un "?" si la ayuda esta encendida).
function inciertosDe(foto) {
  const conjunto = new Set();
  const recorrer = (v, id, ruta) => {
    if (v.k === 'est') v.campos.forEach((c) => recorrer(c.v, id, [...ruta, c.n]));
    else if (v.k === 'arr') v.elems.forEach((e, i) => recorrer(e, id, [...ruta, i]));
    else if (v.k === 'sinvalor' && v.ptr) conjunto.add(clave(id, ruta));
  };
  for (const r of [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo]) recorrer(r.valor, r.id, []);
  return conjunto;
}

// ¿Hay algun puntero (con direccion, NULL o sin direccion) en este valor?
function tienePuntero(v) {
  if (v.k === 'ptr' || v.k === 'nulo' || (v.k === 'sinvalor' && v.ptr)) return true;
  if (v.k === 'est') return v.campos.some((c) => tienePuntero(c.v));
  if (v.k === 'arr') return v.elems.some(tienePuntero);
  return false;
}

// La clave de una casilla (id|ruta) de vuelta como id y ruta.
function desdeClave(k) {
  const [id, ruta] = k.split('|');
  return { id: Number(id), ruta: ruta ? ruta.split('/').map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : [] };
}

// Las variables y bloques de una fotografia por su id: id -> { reserva, bloque }.
function indexar(foto) {
  const mapa = new Map();
  for (const r of [...foto.globales, ...foto.marcos.flatMap((m) => m.variables)]) mapa.set(r.id, { reserva: r, bloque: false });
  for (const b of foto.monticulo) mapa.set(b.id, { reserva: b, bloque: true });
  return mapa;
}

// ------------------------------------------------------ que bloques y donde

// Los punteros que hay en un valor.
function punterosDe(v, salida = []) {
  if (v.k === 'ptr') salida.push(v);
  else if (v.k === 'est') v.campos.forEach((c) => punterosDe(c.v, salida));
  else if (v.k === 'arr') v.elems.forEach((e) => punterosDe(e, salida));
  return salida;
}

// Las cajas de una recursion que se pliegan (ayuda "Plegar las cajas de una recursion"): en un tramo de dos o mas cajas seguidas de la misma funcion
// queda completa la ultima (la que esta en curso) y, solo cuando esa va a devolver un valor, tambien la que la llamo (a la que llega); las demas se
// pliegan, todas juntas en un solo bloque (ver la pila en "construir"). Una caja a cuyas variables apunta alguna flecha no se pliega (la flecha
// quedaria apuntando a la nada). Devuelve los indices de "foto.marcos".
function marcosAPlegar(foto) {
  const n = foto.marcos.length;
  const plegar = new Set();
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && foto.marcos[j + 1].funcion === foto.marcos[i].funcion) j++;
    if (j - i + 1 >= 2) {
      const completas = j === n - 1 && foto.retorno ? 2 : 1;
      for (let k = i; k <= j - completas; k++) plegar.add(k);
    }
    i = j + 1;
  }
  if (!plegar.size) return plegar;
  const apuntadas = new Set();
  for (const v of [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo]) for (const q of punterosDe(v.valor)) apuntadas.add(q.a);
  for (const k of [...plegar]) if (foto.marcos[k].variables.some((v) => apuntadas.has(v.id))) plegar.delete(k);
  return plegar;
}

// El renglon de una caja plegada: la llamada con los valores de sus parametros (de un puntero, su nombre: no tiene un valor que se pueda escribir).
function textoPlegado(marco) {
  const args = marco.variables.slice(0, marco.parametros || 0).map((v) => {
    const x = v.valor;
    return x.k === 'num' ? etiqueta(x) : x.k === 'sinvalor' ? '?' : x.k === 'nulo' ? 'NULL' : v.nombre;
  });
  return `${marco.funcion}(${args.join(', ')})`;
}

// Un valor sin contenido (para una variable que todavia no se declaro): conserva la forma.
function vaciar(v) {
  if (v.k === 'est') return { ...v, campos: v.campos.map((c) => ({ n: c.n, v: vaciar(c.v) })) };
  if (v.k === 'arr') return { ...v, elems: v.elems.map(vaciar), texto: undefined };
  return { k: 'sinvalor', t: v.t || 'puntero' };
}

// Cuando en este paso una caja de la pila gana variables (se entra a un bloque y se declara una local), la fotografia
// anterior con esas variables ya en su caja, todavia sin declarar (atenuadas): la caja se agranda y las de abajo se
// corren antes de cualquier otra animacion. Si ninguna caja gana variables (o hay otros cambios en la pila), null.
function fotoConLugar(foto, anterior) {
  if (foto.marcos.length !== anterior.marcos.length) return null;
  let crece = false;
  const marcos = [];
  for (let i = 0; i < foto.marcos.length; i++) {
    const nuevo = foto.marcos[i];
    const viejo = anterior.marcos[i];
    if (nuevo.funcion !== viejo.funcion) return null;
    if (nuevo.variables.length < viejo.variables.length) return null;
    const delViejo = new Map(viejo.variables.map((v) => [v.nombre, v]));
    if (viejo.variables.some((v) => !nuevo.variables.some((x) => x.nombre === v.nombre))) return null;
    if (nuevo.variables.length > viejo.variables.length) crece = true;
    const variables = nuevo.variables.map((v) =>
      delViejo.get(v.nombre) || { ...v, id: -(v.id + 1000000), pendiente: true, vivo: true, dir: null, tam: null, valor: vaciar(v.valor) }
    );
    marcos.push({ ...viejo, variables });
  }
  if (!crece) return null;
  return { ...anterior, marcos, accesos: undefined, escrituras: undefined, condicion: undefined, muestra: undefined, lectura: undefined, error: undefined };
}

// Las casillas que se encienden en violeta en este paso: de las que salieron los valores de un printf y las que recibieron los de
// un scanf.
function enciende(foto) {
  const celdas = [...(foto.muestra ? foto.muestra.celdas : []), ...(foto.lectura ? foto.lectura.celdas : [])];
  return celdas.length ? { celdas, lectura: Boolean(foto.lectura) } : null;
}

// Cuando en este paso se reserva un bloque (malloc) y ademas se recorre una flecha (*p = malloc(...), p->sig = malloc(...)):
// la fotografia anterior con el bloque ya puesto y sin ninguna flecha nueva. El bloque aparece primero (es lo que C hace
// primero: malloc, y despues busca donde guardar la direccion) y, desde ahi, el paso de verdad: el recorrido y la flecha,
// que si el puntero ya apuntaba a algo se redirige (el bloque ya existe en la figura de partida). Si no, null.
function fotoConBloque(foto, anterior) {
  const antes = new Set(anterior.monticulo.map((b) => b.id));
  const nuevos = foto.monticulo.filter((b) => b.vivo && !antes.has(b.id));
  if (!nuevos.length) return null;
  if (!(foto.accesos || []).some((h) => h.de)) return null;
  // ("enCamino": los bloques recien reservados, que van a recibir su flecha en el paso de verdad: todavia no estan "inalcanzables")
  return { ...anterior, monticulo: [...anterior.monticulo, ...nuevos], enCamino: nuevos.map((b) => b.id), accesos: undefined, escrituras: undefined, condicion: undefined, pregunta: undefined, muestra: undefined, lectura: undefined, error: undefined };
}

// Cuando en este paso algo sale de su ambito (termina una funcion, o un bloque { } con variables que tienen punteros) a la vez que la
// sentencia hace algo, el efecto va primero: la fotografia de ahora con lo que sale todavia en su lugar (la caja de la funcion que
// termina, las variables del bloque). Desde ahi, el paso siguiente las desvanece y la pila se acomoda. Los pasos con una condicion
// (pregunta o condicion) y los que no sacan nada, o solo numeros, se animan de una vez: null.
function fotoConSalida(foto, anterior) {
  if (foto.pregunta || foto.condicion || foto.error) return null;
  let sale = false;
  // Las variables a las que apunta algun puntero: si una de ellas sale (la local de un bloque o de una funcion), se ve
  // primero que el puntero la alcanza y despues que ella se va.
  const apuntados = new Set();
  for (const r of [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo.filter((b) => b.vivo)]) for (const p of punterosDe(r.valor)) apuntados.add(p.a);
  // Lo ultimo que valian las que salen (la sentencia pudo cambiarlas justo antes: y = 4;), y ahi siguen vivas.
  const ultimos = new Map((foto.salieron || []).map((v) => [v.id, { ...v, vivo: true, muerte: null }]));
  const vuelven = new Set();
  const reponer = (v) => {
    vuelven.add(v.id);
    return ultimos.get(v.id) || v;
  };
  const marcos = [];
  for (let i = 0; i < anterior.marcos.length; i++) {
    const viejo = anterior.marcos[i];
    const nuevo = foto.marcos[i];
    if (!nuevo) {
      marcos.push({ ...viejo, variables: viejo.variables.map((v) => (v.pendiente ? v : reponer(v))) }); // la caja de una funcion que termina
      sale = true;
      continue;
    }
    if (nuevo.funcion !== viejo.funcion) return null;
    const idsNuevos = new Set(nuevo.variables.map((v) => v.id));
    const salen = viejo.variables.filter((v) => !v.pendiente && !idsNuevos.has(v.id));
    if (!salen.length) {
      marcos.push(nuevo);
      continue;
    }
    if (salen.some((v) => tienePuntero(v.valor) || apuntados.has(v.id))) sale = true;
    const variables = nuevo.variables.slice();
    for (const v of salen) {
      // en su lugar: despues de la que la precedia en la caja de antes
      let lugar = 0;
      for (let k = viejo.variables.indexOf(v) - 1; k >= 0; k--) {
        const en = variables.findIndex((x) => x.id === viejo.variables[k].id);
        if (en >= 0) {
          lugar = en + 1;
          break;
        }
      }
      variables.splice(lugar, 0, reponer(v));
    }
    marcos.push({ ...nuevo, variables });
  }
  if (!sale) return null;
  // Un puntero a una de las que vuelven apunta a algo que, en este momento, todavia esta: no es "muerto" (rojo) hasta el segundo tiempo.
  const reviva = (v) => {
    if (v.k === 'ptr') return v.muerto && vuelven.has(v.a) ? { ...v, muerto: false } : v;
    if (v.k === 'est') return { ...v, campos: v.campos.map((c) => ({ ...c, v: reviva(c.v) })) };
    if (v.k === 'arr') return { ...v, elems: v.elems.map(reviva) };
    return v;
  };
  const conValor = (r) => ({ ...r, valor: reviva(r.valor) });
  return {
    ...foto,
    globales: foto.globales.map(conValor),
    marcos: marcos.map((m) => ({ ...m, variables: m.variables.map(conValor) })),
    monticulo: foto.monticulo.map(conValor),
    // Las cajas del final que ya terminaron (y estan solo para verse irse): para repartir los bloques no cuentan como la funcion en curso.
    saliendo: Math.max(0, anterior.marcos.length - foto.marcos.length),
  };
}

// Los bloques que se ven: los reservados, el que se libera en este paso, los liberados que algun
// puntero (de una variable o de un bloque en uso) todavia senala y los ultimos liberados, que quedan
// a la vista (con su aviso) aunque el puntero ya sea NULL: la memoria liberada no desaparece.
const MAX_LIBERADOS = 4;
function bloquesVisibles(foto, anterior) {
  const apuntados = new Set();
  const fuentes = [...foto.globales, ...foto.marcos.flatMap((m) => m.variables), ...foto.monticulo.filter((b) => b.vivo)];
  for (const r of fuentes) for (const p of punterosDe(r.valor)) apuntados.add(p.a);
  const vivosAntes = new Set(anterior ? anterior.monticulo.filter((b) => b.vivo).map((b) => b.id) : []);
  const recientes = new Set(foto.monticulo.filter((b) => !b.vivo).slice(-MAX_LIBERADOS).map((b) => b.id));
  return foto.monticulo.filter((b) => b.vivo || apuntados.has(b.id) || vivosAntes.has(b.id) || recientes.has(b.id));
}

// Reparte los bloques visibles en la lista, los sin enlazar y los inalcanzables.
function repartir(foto, visibles, cabezas) {
  const nodos = new Map();
  const todas = [
    ...foto.globales.map((v) => ({ v, marco: -1 })),
    ...foto.marcos.flatMap((m, i) => m.variables.filter((v) => !v.pendiente).map((v) => ({ v, marco: i }))),
  ];
  for (const x of todas) nodos.set(x.v.id, { valor: x.v.valor, bloque: null });
  for (const b of visibles) nodos.set(b.id, { valor: b.valor, bloque: b });
  const vistos = new Set();
  const orden = [];
  const visitar = (id) => {
    const n = nodos.get(id);
    if (!n || vistos.has(id)) return;
    vistos.add(id);
    if (n.bloque) orden.push(n.bloque);
    for (const p of punterosDe(n.valor)) visitar(p.a);
  };
  // La funcion en curso es la ultima caja que no esta por irse: asi un bloque no cambia de grupo mientras la caja de la funcion que
  // devuelve el bloque todavia se ve (el puntero de quien lo recibe ya es una local de la funcion en curso, no algo "de afuera").
  const activas = foto.marcos.length - (foto.saliendo || 0);
  let raices;
  if (cabezas && cabezas.length) raices = todas.filter((x) => cabezas.includes(x.v.nombre));
  else if (activas > 1) raices = todas.filter((x) => x.marco < activas - 1);
  else raices = todas.filter((x) => x.marco < Math.max(activas, 1));
  for (const x of raices) visitar(x.v.id);
  const lista = orden.slice();
  for (const x of todas) visitar(x.v.id);
  const nuevos = orden.slice(lista.length);
  // Un bloque liberado que ya no esta en la lista no es un nodo sin enlazar: va con los de afuera.
  const sueltos = nuevos.filter((b) => b.vivo);
  const sinPuntero = [...nuevos.filter((b) => !b.vivo), ...visibles.filter((b) => !vistos.has(b.id))];
  return { lista, sueltos, sinPuntero };
}

// ------------------------------------------------------------------ pintor

class Pintor {
  constructor(foto, anterior, ayudas = {}) {
    this.ayudas = ayudas; // las ayudas visuales (ver js/ajustes.js): aqui, las que cambian como se dibuja una casilla
    this.capa = el('g');
    this.anclas = new Map();
    this.flechas = [];
    this.cambios = new Set();
    this.enTabla = 0; // cuantas tablas (arreglos de estructuras) se estan dibujando
    this.rectas = new Map(); // el rectangulo de cada casilla, por su clave (para marcar a la que apunta una flecha de la pila)
    this.bloque = null; // el bloque que se esta dibujando (las coordenadas son locales)
    this.marco = null; // la caja de la pila que se esta dibujando (las coordenadas son locales a ella)
    this.dueno = null;
    this.previos = anterior ? destinosDe(anterior) : new Map();
    this.eraNulo = new Set(); // las casillas que en el paso anterior valian NULL
    this.ahoraNulo = new Set(); // y las que valen NULL ahora
    this.eraIncierto = new Set(); // las casillas de punteros que antes no tenian direccion (con la ayuda, su flecha iba a un "?")
    if (anterior) {
      const antes = planoDe(anterior);
      for (const [k, v] of planoDe(foto)) {
        if (antes.get(k) !== v) this.cambios.add(k);
        if (v === 'nulo') this.ahoraNulo.add(k);
      }
      for (const [k, v] of antes) if (v === 'nulo') this.eraNulo.add(k);
      if (ayudas.punterosSinValor) this.eraIncierto = inciertosDe(anterior);
    }
    // Las casillas en las que se escribio en este paso, aunque sea con el mismo valor: van en ambar como las que cambiaron (una cadena
    // en una sola casilla, si se escribio alguna de sus letras). Un puntero reescrito con la misma direccion no se redirige: su flecha
    // solo pasa a ambar, sin engrosarse (ver "reescrita").
    this.escritas = new Set();
    if (anterior) {
      for (const c of foto.escritas || []) {
        this.escritas.add(clave(c.a, c.ruta));
        if (c.ruta.length) this.escritas.add(clave(c.a, c.ruta.slice(0, -1)));
      }
    }
  }

  ancla(id, ruta, x, y, w, h) {
    // "lateral": una parte de una tabla; una flecha de la pila llega a ella por el costado, no desde arriba (cruzaria las filas de arriba)
    this.anclas.set(clave(id, ruta), { bloque: this.bloque, marco: this.marco, x, y, w, h, lateral: this.enTabla > 0 });
  }

  // Un arreglo de estructuras: una fila por elemento (ver disenoDeTabla).
  tabla(v, x, y, id, ruta) {
    const t = disenoDeTabla(v);
    const xc = x + ANCHO_INDICE;
    this.enTabla++;
    // los nombres de los campos, una sola vez, alineados abajo (los de un grupo, una linea mas arriba que los de sus columnas)
    const rotular = (columnas, cx) => {
      for (const c of columnas) {
        const w = anchoDeColumna(c);
        this.capa.append(texto(cx + w / 2, y + 9 + LINEA_ROTULO * (t.lineas - altoDeColumna(c)), c.n, 'rep-campo', { 'text-anchor': 'middle' }));
        if (!c.hoja) rotular(c.hijos, cx);
        cx += w + PAD / 2;
      }
    };
    rotular(t.columnas, xc);
    const y0 = y + t.lineas * LINEA_ROTULO;
    const celdas = (columnas, campos, cx, ry, rr) => {
      for (const c of columnas) {
        const w = anchoDeColumna(c);
        const campo = campos[c.j].v;
        if (c.hoja) {
          const valor = hojaDeTabla(campo);
          // Cada casilla ocupa todo el ancho de su columna. Una cadena, con el texto a la izquierda (empieza en la primera posicion); lo
          // demas (y el "?" de una cadena sin valor), centrado. Un arreglo que no es una cadena, centrado en la columna.
          if (esCadena(valor) && !valor.letras) this.cadenaDeTabla(valor, cx, ry, w, id, [...rr, c.n]);
          else if (valor.k !== 'arr' && valor.k !== 'est') this.valor(valor, cx, ry, id, [...rr, c.n], w);
          else {
            const mc = medir(valor);
            this.valor(valor, cx + (w - mc.w) / 2, ry, id, [...rr, c.n]);
          }
        } else {
          this.ancla(id, [...rr, c.n], cx, ry, w, CH);
          celdas(c.hijos, campo.campos, cx, ry, [...rr, c.n]);
        }
        cx += w + PAD / 2;
      }
    };
    for (let i = 0; i < t.n; i++) {
      const ry = y0 + i * t.fila;
      this.ancla(id, [...ruta, i], xc, ry, t.ancho, CH);
      this.anclas.get(clave(id, [...ruta, i])).filaDeTabla = i; // (el & de su direccion va junto al numero: ver marcaDeDireccion)
      // el recuadro de la fila: solo se ve cuando una flecha llega a ella (rep-apuntada)
      const recuadro = el('rect', { x: xc - 3, y: ry - 3, width: t.ancho + 6, height: CH + 6, rx: 5, class: 'rep-celda rep-fila-tabla' });
      this.capa.append(recuadro);
      this.rectas.set(clave(id, [...ruta, i]), recuadro);
      this.capa.append(texto(xc - 5, ry + CH / 2 + 4, String(i), 'rep-indice', { 'text-anchor': 'end', 'data-i': clave(id, [...ruta, i]) }));
      celdas(t.columnas, v.elems[i].campos, xc, ry, [...ruta, i]);
    }
    if (v.elems.length > t.n) this.capa.append(texto(xc, y0 + t.n * t.fila + 8, '…', 'rep-campo'));
    this.enTabla--;
  }

  // Dibuja un valor con su esquina en (x, y) y registra donde quedo cada parte.
  // "ancho": el de la columna de una tabla, para una casilla simple (un numero, un enumerado, un puntero, "?"): asi toda la columna es pareja.
  valor(v, x, y, id, ruta, ancho = null) {
    const m = ancho != null && v.k !== 'arr' && v.k !== 'est' ? { ...medir(v), w: ancho } : medir(v);
    this.ancla(id, ruta, x, y, m.w, m.h);
    if (esTabla(v)) {
      this.tabla(v, x, y, id, ruta);
      return m;
    }
    if (v.k === 'est') {
      let cx = x;
      for (const c of v.campos) {
        const mc = medir(c.v);
        const ancho = Math.max(mc.w, c.n.length * 6 + 8);
        this.capa.append(texto(cx + ancho / 2, y + 9, c.n, 'rep-campo', { 'text-anchor': 'middle' }));
        this.valor(c.v, cx + (ancho - mc.w) / 2, y + 13, id, [...ruta, c.n]);
        cx += ancho + PAD / 2;
      }
      return m;
    }
    if (esCadena(v)) {
      this.casilla(x, y, m.w, CH, `"${v.texto}"`, 'rep-cadena', clave(id, ruta));
      return m;
    }
    if (v.k === 'arr') {
      let cx = x;
      const n = filasDeTabla(v); // (8 casillas, o hasta la ultima que ya recibio un valor: ver filasDeTabla)
      const fin = v.letras ? v.elems.findIndex((e) => e.k === 'num' && e.v === 0) : -1;
      for (let i = 0; i < n; i++) {
        const mi = v.letras ? { w: CL, h: CH } : medir(v.elems[i]);
        if (v.letras) this.letra(v.elems[i], cx, y, id, [...ruta, i], fin >= 0 && i > fin);
        else this.valor(v.elems[i], cx, y, id, [...ruta, i]);
        this.capa.append(texto(cx + mi.w / 2, y + m.h - 2, String(i), 'rep-indice', { 'text-anchor': 'middle', 'data-i': clave(id, [...ruta, i]) }));
        cx += mi.w + 2;
      }
      if (v.elems.length > n) this.capa.append(texto(cx + 8, y + CH / 2 + 4, '…', 'rep-campo'));
      return m;
    }
    const k = clave(id, ruta);
    if (v.k === 'ptr') {
      this.casilla(x, y, m.w, CH, '', 'rep-puntero', k);
      this.capa.append(el('circle', { cx: x + m.w / 2, cy: y + CH / 2, r: 4, class: 'rep-punto' + (v.muerto ? ' rep-muerto' : ''), 'data-k': k }));
      const nombre =
        this.dueno && this.dueno.nombre
          ? ruta.reduce((s, r) => (typeof r === 'number' ? `${s}[${r}]` : `${s}.${r}`), this.dueno.nombre)
          : null;
      this.flechas.push({
        origen: { bloque: this.bloque, marco: this.marco, x, y, w: m.w, h: CH },
        deId: this.dueno ? this.dueno.id : null,
        nombre: this.dueno && this.dueno.pila ? nombre : null,
        claveOrigen: k,
        rutaOrigen: ruta,
        a: v.a,
        ruta: v.ruta,
        muerto: v.muerto,
        fuera: v.fuera,
        cambio: this.cambios.has(k),
        reescrita: !this.cambios.has(k) && this.escritas.has(k),
      });
      return m;
    }
    // Un puntero que nunca recibio una direccion (ayuda "Punteros sin inicializar"): casilla vacia, un punto hueco y una flecha
    // punteada hacia un "?" (apunta a algun lado, pero no se sabe adonde). Sin la ayuda, la casilla dice "?".
    if (v.k === 'sinvalor' && v.ptr && this.ayudas.punterosSinValor) {
      this.casilla(x, y, m.w, CH, '', 'rep-puntero rep-vacia', k);
      this.capa.append(el('circle', { cx: x + m.w / 2, cy: y + CH / 2, r: 4, class: 'rep-punto rep-punto-incierto', 'data-k': k }));
      const nombre =
        this.dueno && this.dueno.nombre
          ? ruta.reduce((s, r) => (typeof r === 'number' ? `${s}[${r}]` : `${s}.${r}`), this.dueno.nombre)
          : null;
      this.flechas.push({
        origen: { bloque: this.bloque, marco: this.marco, x, y, w: m.w, h: CH },
        deId: this.dueno ? this.dueno.id : null,
        nombre: this.dueno && this.dueno.pila ? nombre : null,
        claveOrigen: k,
        rutaOrigen: ruta,
        a: null,
        ruta: [],
        muerto: false,
        fuera: false,
        incierta: true,
        cambio: this.cambios.has(k),
      });
      return m;
    }
    const clase = v.k === 'sinvalor' ? 'rep-vacia' : v.k === 'nulo' ? 'rep-nulo' : '';
    this.casilla(x, y, m.w, CH, etiqueta(v), clase, k);
    return m;
  }

  // (vista simplificada) Una letra de una cadena que se recorre: casilla angosta, la letra sin comillas; el \0 escrito asi, tenue y en
  // cursiva (es donde terminan los recorridos); lo que esta despues del primer \0 ("despues"), tenue.
  letra(v, x, y, id, ruta, despues) {
    const k = clave(id, ruta);
    this.ancla(id, ruta, x, y, CL, CH);
    const fin = v.k === 'num' && v.v === 0;
    const contenido = v.k === 'sinvalor' ? '?' : fin ? '\\0' : v.v >= 32 && v.v < 127 ? String.fromCharCode(v.v) : String(v.v);
    const clase = 'rep-letra' + (v.k === 'sinvalor' ? ' rep-vacia' : '') + (fin ? ' rep-fin-cadena' : '') + (despues ? ' rep-tras-fin' : '');
    this.casilla(x, y, CL, CH, '', clase, k);
    const marca = (fin ? ' rep-texto-fin' : '') + (despues ? ' rep-texto-tras-fin' : '');
    this.capa.append(texto(x + CL / 2, y + CH / 2 + 4, contenido, 'rep-texto' + marca, { 'text-anchor': 'middle', 'data-k': k }));
  }

  // (una tabla) Una cadena con el ancho de su columna: el texto a la izquierda, con el mismo margen que deja la cadena mas larga.
  cadenaDeTabla(v, x, y, w, id, ruta) {
    const k = clave(id, ruta);
    this.ancla(id, ruta, x, y, w, CH);
    this.casilla(x, y, w, CH, '', 'rep-cadena', k);
    this.capa.append(texto(x + 7, y + CH / 2 + 4, `"${v.texto}"`, 'rep-texto', { 'text-anchor': 'start', 'data-k': k }));
  }

  casilla(x, y, w, h, contenido, clase, k) {
    const cambio = this.cambios.has(k) || this.escritas.has(k) ? ' rep-cambio' : '';
    const rect = el('rect', { x, y, width: w, height: h, rx: 3, class: `rep-celda ${clase}${cambio}` });
    this.capa.append(rect);
    this.rectas.set(k, rect);
    if (contenido) this.capa.append(texto(x + w / 2, y + h / 2 + 4, contenido, 'rep-texto', { 'text-anchor': 'middle', 'data-k': k }));
  }
}

// Cuanto mide la cabeza de una flecha (y de que grosor es su trazo) segun como se dibuja (ver grupoDeFlecha): la que llega (ambar), la que se
// retira y la que acaba de pasar a rojo son mas gruesas (3), y la cabeza escala con el grosor (6 o 7 veces).
const PUNTA_GRUESA = 14; // (la punta de una flecha gruesa, en px: ver los marcadores "-gruesa" en construir)
function medidasDeCabeza(f) {
  const llega = Boolean(f.cambio) && !f.retirada;
  // (la de un puntero sin direccion, hacia un "?", se retira con su grosor: es corta y sale del medio de la casilla)
  const gruesa = llega || (Boolean(f.retirada) && !f.incierta) || Boolean(f.recienLiberada && f.muerto);
  const grosor = gruesa ? 3 : 1.6;
  return { grosor, gruesa, cabeza: gruesa ? PUNTA_GRUESA : 7 * grosor };
}

const largoDe = (puntos) => puntos.slice(1).reduce((suma, p, i) => suma + Math.hypot(p.x - puntos[i].x, p.y - puntos[i].y), 0);

// Los primeros "largo" pixeles de una linea quebrada (null si es casi nada).
function recortar(puntos, largo) {
  if (largo < 1) return null;
  const salida = [puntos[0]];
  let resto = largo;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1];
    const b = puntos[i];
    const tramo = Math.hypot(b.x - a.x, b.y - a.y);
    if (tramo >= resto) {
      const k = tramo === 0 ? 0 : resto / tramo;
      salida.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
      return salida.length > 1 ? salida : null;
    }
    salida.push(b);
    resto -= tramo;
  }
  return salida;
}

// Una linea quebrada entre dos: se igualan en cantidad de puntos (repitiendo uno del medio, para
// no dejar la punta con una direccion indefinida) y se mezclan, de la primera (k = 0) a la segunda (k = 1).
function unir(a, b, k) {
  const igualar = (p, n) => {
    const q = [...p];
    while (q.length < n) q.splice(1, 0, q[1] || q[0]);
    return q;
  };
  const n = Math.max(a.length, b.length);
  const x = igualar(a, n);
  const y = igualar(b, n);
  return x.map((p, i) => ({ x: p.x + (y[i].x - p.x) * k, y: p.y + (y[i].y - p.y) * k }));
}

// Una linea quebrada que pasa de un recorrido a otro de a poco (k de 0 a 1): las dos se recorren por partes iguales de su largo
// y cada punto de una va hacia el que le toca en la otra. A diferencia de "unir", sirve aunque los recorridos tengan otra forma
// (por ejemplo, de bajar a un nodo a rodear por la derecha y entrarle por abajo): la flecha se deforma sin saltar.
function mezclar(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const N = 48;
  const muestrear = (p) => {
    const largos = [0];
    for (let i = 1; i < p.length; i++) largos.push(largos[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
    const total = largos[largos.length - 1] || 1;
    const salida = [];
    let j = 1;
    for (let n = 0; n <= N; n++) {
      const s = (total * n) / N;
      while (j < p.length - 1 && largos[j] < s) j++;
      const tramo = largos[j] - largos[j - 1];
      const t = tramo > 0 ? (s - largos[j - 1]) / tramo : 0;
      salida.push({ x: p[j - 1].x + (p[j].x - p[j - 1].x) * t, y: p[j - 1].y + (p[j].y - p[j - 1].y) * t });
    }
    return salida;
  };
  if (a.length < 2 || b.length < 2) return b;
  const x = muestrear(a);
  const y = muestrear(b);
  return x.map((p, i) => ({ x: p.x + (y[i].x - p.x) * k, y: p.y + (y[i].y - p.y) * k }));
}

// Una linea quebrada con las esquinas redondeadas.
function camino(todos) {
  // (sin puntos repetidos: un ultimo tramo de largo cero deja la punta de la flecha sin direccion, y el navegador la pone hacia la
  // derecha; pasaba al comenzar un paso, con la flecha todavia sin moverse, como en p++ sobre una cadena. Solo los repetidos: un tramo
  // diminuto pero real conserva su direccion, y si se lo descartara la punta tomaria la del tramo anterior, que puede ir de costado)
  const unicos = todos.filter((p, i) => i === 0 || Math.abs(p.x - todos[i - 1].x) > 1e-9 || Math.abs(p.y - todos[i - 1].y) > 1e-9);
  // (sin los puntos intermedios de un tramo casi recto: una flecha que se deforma de un recorrido a otro tiene decenas de puntos muy juntos,
  // y con tramos tan cortos sus esquinas no se redondeaban. Se conservan el primero, el ultimo y los dobleces.)
  const puntos = unicos.length <= 3 ? unicos : [unicos[0]];
  if (unicos.length > 3) {
    for (let i = 1; i < unicos.length - 1; i++) {
      const a = puntos[puntos.length - 1];
      const b = unicos[i];
      const c = unicos[i + 1];
      const ab = Math.atan2(b.y - a.y, b.x - a.x);
      const bc = Math.atan2(c.y - b.y, c.x - b.x);
      let giro = Math.abs(bc - ab);
      if (giro > Math.PI) giro = 2 * Math.PI - giro;
      if (giro > 0.05) puntos.push(b);
    }
    puntos.push(unicos[unicos.length - 1]);
    // (un doblez que quedo partido en dos puntos casi juntos, uno a cada lado de la esquina: uno solo, en el medio, asi se redondea)
    for (let i = 1; i < puntos.length - 2; i++) {
      const p = puntos[i];
      const q = puntos[i + 1];
      if (Math.hypot(q.x - p.x, q.y - p.y) < 3) puntos.splice(i, 2, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    }
  }
  if (puntos.length < 2) puntos.push(todos[todos.length - 1]);
  let d = `M${puntos[0].x},${puntos[0].y}`;
  for (let i = 1; i < puntos.length - 1; i++) {
    const a = puntos[i - 1];
    const b = puntos[i];
    const c = puntos[i + 1];
    const antes = Math.hypot(b.x - a.x, b.y - a.y);
    const despues = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(RADIO, antes / 2, despues / 2);
    if (r < 1) {
      d += ` L${b.x},${b.y}`;
      continue;
    }
    const p1 = { x: b.x - ((b.x - a.x) / antes) * r, y: b.y - ((b.y - a.y) / antes) * r };
    const p2 = { x: b.x + ((c.x - b.x) / despues) * r, y: b.y + ((c.y - b.y) / despues) * r };
    d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`;
  }
  const u = puntos[puntos.length - 1];
  return d + ` L${u.x},${u.y}`;
}

// ------------------------------------------------------------------ figura

const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const suavizar = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// Lo que dice el rotulo de una condicion compuesta sobre el 0 y el 1 (mientras hay un numero suelto como operando de && o ||) y sobre un cortocircuito.
const LEYENDA_LOGICA = '0 es falso; cualquier otro valor es verdadero';
const hayNumeroLogico = (partes) => partes.some((p) => p.logico && /^-?\d+(\.\d+)?$/.test(p.t));
// "corto": { ordinal (la condicion simple que decidio), verdad, quedan (las que no se evaluan) }
const notaDelCorto = (corto) => {
  const resto = corto.quedan === 1 ? `la ${corto.ordinal + 1}.ª no se evalúa` : 'las que siguen no se evalúan';
  return `la ${corto.ordinal}.ª es ${corto.verdad ? 'verdadera' : 'falsa'}: ${resto}`;
};

// Escribe en "parte" el texto de una parte del rotulo y, si es el numero de un enumerado, su nombre debajo, chico (2 y LISTO).
function escribirParte(parte, texto, nombre = null) {
  parte.textContent = texto;
  parte.classList.toggle('rep-con-nombre', Boolean(nombre));
  if (!nombre) return;
  const debajo = document.createElement('span');
  debajo.className = 'rep-nombre-enum';
  debajo.textContent = nombre;
  parte.append(debajo);
}

// El texto de "nodo" pasa a las "partes" de un paso (ver pasosDeCondicion) a partir de "cuando" (ms): solo lo que cambio se contrae hasta
// desaparecer y de ahi emerge lo nuevo, con un destello; el resto del texto no se mueve. "antes" y "despues" rodean al texto (la
// pregunta: "¿ " y " ?"). Una parte vieja sale en 0,6 u y la nueva emerge en 1,1 u, con un rebote suave.
export function textoPorPartes(nodo, partes, cuando, u, { antes = '¿ ', despues = ' ?', halo = '#3b82f6' } = {}) {
  const construir = (nuevo) => {
    const cambiantes = [];
    nodo.replaceChildren(document.createTextNode(antes));
    for (const p of partes) {
      if (!p.nuevo && !p.logico && !p.nombre) {
        nodo.append(document.createTextNode(p.t));
        continue;
      }
      const parte = document.createElement('span');
      parte.className = 'rep-pregunta-parte' + (p.logico && (nuevo || !p.nuevo) ? ' rep-logico-' + p.logico : '');
      if (nuevo || !p.nuevo) escribirParte(parte, p.t, p.nombre);
      else parte.textContent = p.antes;
      nodo.append(parte);
      if (p.nuevo) cambiantes.push([parte, p]);
    }
    nodo.append(document.createTextNode(despues));
    return cambiantes;
  };
  if (sinMovimiento() || !nodo.animate) {
    tiempo.esperar(() => construir(true), cuando);
    return;
  }
  const sale = 0.6 * u;
  let cambiantes = [];
  tiempo.esperar(() => {
    cambiantes = construir(false);
    for (const [parte] of cambiantes) parte.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.2)' }], { duration: sale, easing: 'ease-in', fill: 'both' });
  }, cuando);
  tiempo.esperar(() => {
    const destello = `color-mix(in srgb, ${halo} 45%, transparent)`;
    for (const [parte, p] of cambiantes) {
      for (const a of parte.getAnimations()) a.cancel();
      escribirParte(parte, p.t, p.nombre);
      if (p.logico) parte.classList.add('rep-logico-' + p.logico);
      parte.animate(
        [
          { opacity: 0, transform: 'scale(0.2)', backgroundColor: destello },
          // crece un poco de mas, se hunde un poco y se asienta: un rebote suave (cada tramo con su suavizado)
          { opacity: 1, transform: 'scale(1.12)', backgroundColor: destello, offset: 0.4, easing: 'ease-in-out' },
          { opacity: 1, transform: 'scale(0.97)', backgroundColor: destello, offset: 0.65, easing: 'ease-in-out' },
          { opacity: 1, transform: 'scale(1)', backgroundColor: destello, offset: 0.85 },
          { opacity: 1, transform: 'scale(1)', backgroundColor: 'transparent' },
        ],
        { duration: 1.1 * u, easing: 'ease-out' }
      );
    }
  }, cuando + sale);
}

export class Figura {
  constructor(contenedor, opciones = {}) {
    this.contenedor = contenedor;
    this.cabezas = opciones.cabezas || null;
    // La vista: 'memoria' (la de siempre) o 'abstracta' (ver disponerAbstracta). Si se la pasa al crearla, queda fija.
    this.vista = opciones.vista === 'abstracta' ? 'abstracta' : 'memoria';
    this.vistaFija = Boolean(opciones.vista);
    this.previas = new Map(); // id de bloque -> donde estaba
    this.raf = null;
    this.enfoque = null;
    this.escena = null;
    this.datos = new Map();
    this.escalaModo = { modo: 'ajustar', zoom: 1, alto: false };
    this.escalaActual = 1;
    this.fase = 'FIN';
    this.factorLectura = 1; // cuanto dura el paso de un scanf, respecto de lo normal (menos si la cinta de la entrada no se ve)
    this.fundir = false; // se hacen los fundidos de color (cuando hay animacion)
    this.dDestello = 0; // lo que dura la expansion de las flechas que pasan a rojo
    this.nulosAnimados = new Set(); // los NULL que aparecen o se van durante el tiempo A (se les devuelve su estado al terminar)
    this.puntosAnimados = new Set(); // y los puntos que crecen o se achican
    this.retrasoFlechas = 0; // cuando empiezan, contado desde que el bloque empieza a cambiar
    this.animandoA = false; // las flechas que cambiaron se estan animando, cuadro por cuadro
    this.kA = 1; // cuanto de esa animacion (0 a 1)
    this.mostrarNombres = false;
    this.sinMonticulo = false; // el programa nunca pide memoria: la figura no reserva la columna del monticulo (lo decide quien conoce la traza entera)
    this.cadenasRecorridas = new Set(); // las cadenas que el programa recorre letra por letra ('funcion|nombre'; idem): se dibujan partidas
    // (vista simplificada) Los renglones de celdas de indice que llego a necesitar cada arreglo (id -> renglones): ver medirCeldasIndice.
    this.conArreglos = false; // el programa recorre un arreglo con un indice o lo senala con un puntero (idem): la vista simplificada vale aunque no pida memoria
    this.ayudas = { brilloCopias: true, brilloAsignaciones: false, brilloCondiciones: false, detalleCondiciones: false }; // ayudas visuales que se pueden apagar (ver js/ajustes.js)
    this.enfoqueFlecha = null; // la flecha que se esta senalando
    this.fijada = null; // la flecha a la que se le hizo clic
    contenedor.classList.add('rep-figura-base');
    // Si se la desplaza a mano, la figura deja de seguir la accion hasta el paso siguiente (ver seguirAccion).
    this.tocada = false;
    const alTocar = () => (this.tocada = true);
    contenedor.addEventListener('wheel', alTocar, { passive: true });
    contenedor.addEventListener('touchmove', alTocar, { passive: true });
    // (la zona de datos de la vista simplificada acompana el desplazamiento de costado: ver aplicarZonaFija)
    contenedor.addEventListener('scroll', () => this.aplicarZonaFija(), { passive: true });
    this.tip = document.createElement('div');
    this.tip.className = 'rep-tip';
    this.tip.hidden = true;
    this.tip.setAttribute('role', 'tooltip');
  }

  get svg() {
    return this.escena ? this.escena.svg : null;
  }

  // "duracion" es la unidad de movimiento. Devuelve cuanto dura la animacion de este paso (0 si no hay).
  // "flujo": el paso viene de avanzar uno (se animan los accesos por puntero que hizo la sentencia, si los hubo).
  // Muestra la fotografia (ver mostrarBase) y, aparte, lo que se ve fijo en este paso: la pregunta de una condicion o
  // su respuesta (ver fijarEstado). Devuelve lo que dura la animacion.
  mostrar(foto, anterior = null, opciones = {}) {
    if (this.recolectando) return this.mostrarInterno(foto, anterior, opciones);
    // Las animaciones de la figura nueva se crean sobre elementos que todavia no estan en la pagina (la figura vieja se
    // sigue viendo mientras corre el recorrido) y el navegador no las lista en ninguna parte: se las junta aca para que
    // el reproductor pueda detenerlas cuando detiene el reloj ("animacionesDelPaso").
    const original = Element.prototype.animate;
    const lista = [];
    Element.prototype.animate = function (...args) {
      const animacion = original.apply(this, args);
      lista.push(animacion);
      return animacion;
    };
    this.recolectando = true;
    try {
      return this.mostrarInterno(foto, anterior, opciones);
    } finally {
      Element.prototype.animate = original;
      this.recolectando = false;
      this.animacionesDelPaso = lista;
    }
  }

  mostrarInterno(foto, anterior = null, opciones = {}) {
    this.etapas = [];
    this.destello = null;
    this.nodoFijo = null;
    // "omitirRotulo": lo pide quien ya muestra la pregunta de este paso en otro lado (la tabla del trazado): no se arma el rotulo.
    this.sinRotulo = Boolean(this.omitirRotulo && this.omitirRotulo(foto));
    if (this.franja) this.franja.replaceChildren();
    tiempo.cancelar(this.finEnfoque);
    tiempo.cancelar(this.relojRespuesta);
    // Las flechas que salen de estas casillas quedan a la vista en el paso de una pregunta; las demas se atenuan.
    const enfoque = foto.pregunta && foto.pregunta.enfoque ? foto.pregunta.enfoque : [];
    this.enfoquePregunta = enfoque.length ? new Set(enfoque.map((e) => clave(e.a, e.ruta))) : null;
    const dur = this.mostrarBase(foto, anterior, opciones);
    // Si la expansion de una caja va primero, lo fijo lo pone la segunda parte del paso.
    if (!this.expansionPendiente) this.fijarEstado(foto, opciones.animar ? dur : 0, Boolean(opciones.animar && opciones.flujo));
    return dur;
  }

  // Una etapa de la animacion de este paso: algo con nombre que empieza en el momento "t" (en ms, desde que empieza el
  // paso). El reproductor las lee de "etapas" apenas termina mostrar() para detenerse entre una y otra.
  // Si lo anterior fue un resalte que termina justo ahora, la pausa de esta etapa cae en la meseta de ese resalte (cuando
  // esta del todo encendido: "pausa"), no cuando ya se apago: asi se ve en que estado quedo la etapa anterior.
  anotar(t, nombre) {
    if (!this.etapas) return;
    const e = { t, nombre };
    const d = this.destello;
    if (d && Math.abs(d.fin - t) < 30 && d.meseta < t) e.pausa = d.meseta;
    this.destello = null;
    this.etapas.push(e);
  }

  // Como se llama una casilla (a: id de su variable o bloque, ruta: donde dentro de ella): «lista» de «main»,
  // «sig» del bloque en 5000.
  nombreCelda(escena, a, ruta = []) {
    const d = escena && escena.datos ? escena.datos.get(a) : null;
    if (!d || !d.reserva) return 'una casilla';
    const r = d.reserva;
    let rr = ruta || [];
    if (d.bloque && r.valor && r.valor.k === 'arr' && r.valor.elems.length === 1 && typeof rr[0] === 'number') rr = rr.slice(1);
    const camino = rr.map((x) => (typeof x === 'number' ? `[${x}]` : `.${x}`)).join('');
    if (d.bloque) return camino ? `«${camino.replace(/^\./, '')}» del bloque en ${r.dir}` : `el bloque en ${r.dir}`;
    return `«${r.nombre}${camino}»` + (d.funcion ? ` de «${d.funcion.replace(/\(\)$/, '')}»` : '');
  }

  // Lo que dura mostrar "foto" desde "intermedia" (que se alcanza desde "anterior"), medido en una figura de prueba
  // (fuera de la pagina) que repite los pasos. Las etapas de esa figura quedan en "etapasMedidas".
  medirPaso(anterior, intermedia, foto, opciones) {
    const sombra = new Figura(document.createElement('div'), { cabezas: this.cabezas });
    if (this.escena && this.escena.vista === 'abstracta') sombra.mostrar(anterior, null, { animar: false });
    sombra.mostrar(intermedia, anterior, { animar: false, congelar: true });
    const dura = sombra.mostrar(foto, intermedia, opciones);
    this.etapasMedidas = sombra.etapas || [];
    sombra.terminarFlujo();
    if (sombra.raf) cancelAnimationFrame(sombra.raf);
    for (const reloj of [sombra.finAtenuado, sombra.finAparte, sombra.finEnfoque, sombra.expansionPendiente]) tiempo.cancelar(reloj);
    return dura;
  }

  // "expandir": false cuando ya se hizo la fase de expansion de este paso (ver fotoConLugar); "bloquePrimero": false
  // cuando ya se hizo la del bloque nuevo (ver fotoConBloque).
  mostrarBase(foto, anterior = null, { animar = false, duracion = 450, flujo = false, expandir = true, bloquePrimero = true, salidaDespues = true, congelar = false } = {}) {
    this.seguirPendiente = null; // (lo que habia que seguir del paso anterior ya no importa)
    this.terminarFlujo();
    tiempo.cancelar(this.expansionPendiente);
    this.expansionPendiente = null;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    // (lo que se dibujo en la otra vista no sirve para animar desde ahi: se dibuja de nuevo, sin movimiento)
    const previa = this.escena && this.escena.vista === (this.esAbstracta(foto) ? 'abstracta' : 'memoria') ? this.escena : null;
    // La caja de una funcion que gana una variable se expande antes que cualquier otra animacion: primero se muestra
    // la fotografia con el lugar ya hecho y despues, desde ahi, el paso de verdad.
    // (en la vista abstracta no hay cajas que agrandar)
    if (expandir && flujo && animar && previa && anterior && duracion > 0 && !sinMovimiento() && previa.vista !== 'abstracta') {
      const intermedia = fotoConLugar(foto, anterior);
      if (intermedia) {
        const expansion = this.mostrar(intermedia, anterior, { animar: true, duracion, flujo: false, expandir: false });
        const resto = this.medirPaso(anterior, intermedia, foto, { animar, duracion, flujo, expandir: false });
        this.etapas = [{ t: 0, nombre: 'Se agranda la caja de la función' }, ...this.etapasMedidas.map((m) => ({ ...m, t: m.t + expansion, ...(m.pausa != null ? { pausa: m.pausa + expansion } : {}) }))];
        this.expansionPendiente = tiempo.esperar(() => {
          this.expansionPendiente = null;
          this.mostrar(foto, intermedia, { animar, duracion, flujo, expandir: false });
        }, expansion);
        return expansion + resto;
      }
    }
    // Un bloque que se reserva en un paso con recorrido aparece antes que el recorrido (y una pausa corta despues).
    if (bloquePrimero && flujo && animar && previa && anterior && duracion > 0 && !sinMovimiento()) {
      const intermedia = fotoConBloque(foto, anterior);
      if (intermedia) {
        const aparicion = this.mostrar(intermedia, anterior, { animar: true, duracion, flujo: false, expandir: false, bloquePrimero: false });
        const espera = aparicion + 0.3 * duracion;
        const resto = this.medirPaso(anterior, intermedia, foto, { animar, duracion, flujo, expandir: false, bloquePrimero: false });
        this.etapas = [{ t: 0, nombre: 'Aparece el bloque reservado' }, ...this.etapasMedidas.map((m) => ({ ...m, t: m.t + espera, ...(m.pausa != null ? { pausa: m.pausa + espera } : {}) }))];
        this.expansionPendiente = tiempo.esperar(() => {
          this.expansionPendiente = null;
          this.mostrar(foto, intermedia, { animar, duracion, flujo, expandir: false, bloquePrimero: false });
        }, espera);
        return espera + resto;
      }
    }
    // Lo que sale de su ambito (la caja de una funcion que termina, las variables con punteros de un bloque que termina) va despues
    // del efecto de la sentencia: primero se ve ese efecto (las flechas que cambian, los bloques que se reubican) con lo que va a salir
    // todavia en su lugar, y recien despues se desvanece y la pila se acomoda (main sube, la caja se achica).
    if (salidaDespues && flujo && animar && previa && anterior && duracion > 0 && !sinMovimiento()) {
      const intermedia = fotoConSalida(foto, anterior);
      if (intermedia) {
        this.intermediaFoto = intermedia; // (la fotografia de en medio del paso encadenado; la usan las pruebas)
        const siguiente = { animar, duracion, flujo: false, expandir: false, bloquePrimero: false, salidaDespues: false };
        // (en la vista abstracta, el efecto no reubica nada: lo que sale se desvanece y despues todo se reubica una sola vez, ver congelar)
        const efecto = this.mostrar(intermedia, anterior, { animar: true, duracion, flujo: true, salidaDespues: false, congelar: true });
        // Si la sentencia no hizo nada que se vea, no hay nada que esperar: se desvanece de una vez.
        if (efecto <= 1) return this.mostrar(foto, intermedia, siguiente);
        const etapasDelEfecto = this.etapas || [];
        const espera = efecto + 0.3 * duracion;
        const resto = this.medirPaso(anterior, intermedia, foto, siguiente);
        this.etapas = [...etapasDelEfecto, ...this.etapasMedidas.map((m) => ({ ...m, t: m.t + espera, ...(m.pausa != null ? { pausa: m.pausa + espera } : {}) }))];
        this.expansionPendiente = tiempo.esperar(() => {
          this.expansionPendiente = null;
          this.mostrar(foto, intermedia, siguiente);
        }, espera);
        return espera + resto;
      }
    }
    // Donde estaban los bloques (ahora, aunque se estuvieran moviendo), contados desde el borde del monticulo.
    // (de una pieza, tambien el ancho de su rotulo: si cambia, la casilla se queda donde estaba y el rotulo se acomoda a su izquierda)
    const posiciones = previa ? new Map([...previa.bloques].map(([id, b]) => [id, { rx: b.actual.x - previa.x0, y: b.actual.y, wNombre: b.wNombre, deFuncion: b.deFuncion }])) : new Map();
    const corrimiento = (b, antes) => (antes.wNombre != null && b.wNombre != null ? antes.wNombre - b.wNombre : 0);
    // Y donde estaban las cajas de la pila.
    const posicionesMarcos = previa ? new Map([...previa.marcosG].map(([k, m]) => [k, m.actual.y])) : new Map();
    const escena = this.construir(foto, anterior, previa);
    // "congelar" (vista abstracta, el efecto de un paso del que despues sale algo, ver fotoConSalida): todo se queda donde estaba
    // y solo se animan las flechas; la reubicacion queda para el tramo siguiente, despues de que se desvanece lo que sale.
    // (si aparece algo nuevo, necesita su lugar: entonces se reubica como siempre)
    if (congelar && previa && escena.vista === 'abstracta' && [...escena.bloques.keys()].every((id) => posiciones.has(id))) {
      for (const b of escena.bloques.values()) {
        const antes = posiciones.get(b.id);
        b.hasta = { x: escena.x0 + antes.rx + corrimiento(b, antes), y: antes.y };
      }
      escena.filas = escena.filasPrevias;
      for (const f of escena.flechas) if (f.previo) f.final = f.previo;
      escena.alto = Math.max(escena.alto, previa.alto);
      escena.congelada = true;
    }
    this.escena = escena;
    this.dibujada = { foto, anterior }; // (para volver a acomodar la vista abstracta si cambia el ancho: ver aplicarEscala)
    this.contenedor.replaceChildren(escena.svg);
    this.aplicarZonaFija();
    escena.svg.classList.toggle('rep-con-nombres', this.mostrarNombres);
    this.aplicarEscala();
    this.tip.hidden = true;
    this.enfoque = null;
    this.enfoqueFlecha = null;
    this.fijada = null;

    const u = duracion;
    this.involucradas = new Set((foto.accesos || []).filter((h) => h.de).map((h) => clave(h.de.a, h.de.ruta)));
    tiempo.cancelar(this.finAtenuado);
    this.finAtenuado = null;
    tiempo.cancelar(this.finAparte);
    this.finAparte = null;
    // Antes de que cambie nada, se ve por donde se llega a lo que la sentencia toca.
    // (los accesos de una llamada, argumento y parametro, se animan al final, con la caja de la funcion ya abierta)
    // (los de un elemento de un arreglo solo se animan con la ayuda que marca su indice)
    // (en una condicion tambien se animan, con el brillo de las condiciones: el valor del elemento o del campo que se lee se expande)
    const conBrilloDeCondicion = Boolean(foto.condicion) && this.ayudas.brilloCondiciones;
    const accesosDelFlujo = (foto.accesos || []).filter(
      (h) => !h.llamada && (h.tipo === 'elemento' ? this.ayudas.resaltarIndice || conBrilloDeCondicion : h.tipo === 'campo' ? conBrilloDeCondicion : true)
    );
    // (vista simplificada) El origen de un argumento que no se ve en la figura nueva (una fila de una tabla de main que se pasa por valor:
    // al entrar en la funcion, la tabla ya no esta) pulsa antes, en la figura anterior: asi se ve de donde sale la copia.
    if (previa && previa.anclas) {
      for (const h of (foto.accesos || []).filter((x) => x.llamada && x.tipo !== 'parametro' && x.de)) {
        const k = clave(h.de.a, h.de.ruta);
        if (!escena.anclas.has(k) && previa.anclas.has(k)) accesosDelFlujo.push({ de: null, a: h.de });
      }
    }
    this.direccionesCopiadas = []; // (las direcciones que muestra el recorrido al copiar un puntero: ver pasarDireccion)
    const retardo =
      flujo && animar && !sinMovimiento() && u > 0 && previa && (accesosDelFlujo.length || foto.condicion || foto.muestra || foto.lectura)
        ? this.iniciarFlujo(previa, accesosDelFlujo, u, escena, foto.condicion, enciende(foto), foto.indices || [])
        : 0;
    const mueve = animar && !sinMovimiento() && u > 0 && Boolean(previa);
    this.fundir = mueve;
    // El fundido de lo que se acaba de liberar (la flecha, el borde del bloque y su aviso) dura una unidad y
    // empieza cuando termina el flujo; cuenta como parte de lo que dura el paso.
    const fundidosDeBloque = [...escena.svg.querySelectorAll('.rep-fundido-bloque, .rep-aviso-nuevo')];
    const hayFundido = mueve && (fundidosDeBloque.length > 0 || escena.flechas.some((f) => f.recienLiberada));
    // El borde y el aviso de un bloque que se queda sin nadie que lo apunte aparecen cuando la flecha termina de irse.
    const huerfanosNuevos = mueve ? [...escena.svg.querySelectorAll('.rep-huerfano-nuevo')] : [];
    const aparecerHuerfanos = (demora) => {
      for (const e of huerfanosNuevos) if (e.animate) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 0.5 * u, delay: demora, easing: 'ease-in-out', fill: 'both' });
    };
    // Primero cambia el bloque (el borde y su aviso, en el flujo que termino de recorrer la flecha de quien lo libera) y,
    // cuando va por la mitad, las flechas que lo apuntaban se expanden y pasan al rojo: se ve que quedaron colgando
    // como consecuencia.
    this.dDestello = mueve && escena.flechas.some((f) => f.recienLiberada && f.muerto) ? 0.9 * u : 0;
    this.retrasoFlechas = this.dDestello && fundidosDeBloque.length ? 0.5 * u : 0;
    for (const e of fundidosDeBloque) {
      const sale = e.classList.contains('rep-fundido-bloque');
      if (!mueve) {
        if (sale) e.remove();
      } else if (e.animate) {
        e.animate(sale ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: u, delay: retardo, easing: 'ease-in-out', fill: 'both' });
      }
    }
    // Lo que acaba de recibir la direccion (un bloque que reservo malloc, una variable con &) parpadea cuando la flecha llego.
    // Los que reciben una flecha que se anima en el tiempo A parpadean apenas ella termina de llegar (antes de que los
    // bloques se reubiquen); los de una flecha hacia un bloque que acaba de aparecer, cuando se termina de dibujar.
    const objetivos = mueve ? this.objetivosDeParpadeo(escena) : { alLlegar: [], alFinal: [] };
    // Los argumentos de una llamada y sus parametros (ver planDeLlamada): lo que señalan sus flechas lo resalta el plan.
    const plan = mueve ? this.planDeLlamada(escena, foto, u) : null;
    if (plan) {
      objetivos.alFinal = objetivos.alFinal.filter((k) => !plan.destinos.has(k));
      // La caja se abre con los parametros todavia sin valor: lo reciben despues de su pulso.
      plan.ocultarParametros();
    }
    // Una copia de valor (de una casilla a otra): cuando llega la figura nueva, el valor ya puesto resplandece en las dos casillas.
    // (Con un puntero a un bloque no: ahi estan la flecha y el bloque; con una cuenta tampoco: no sale de una casilla.)
    const copiasDeValor = this.ayudas.brilloCopias && flujo && mueve ? (foto.accesos || []).filter((h) => !h.llamada && h.tipo === 'valor' && h.de && h.para) : [];
    // Un valor nuevo que no sale de otra casilla (un literal, una cuenta, NULL): resplandece solo el destino.
    const escrituras = this.ayudas.brilloAsignaciones && flujo && mueve ? foto.escrituras || [] : [];
    const dBrillo = copiasDeValor.length || escrituras.length ? 0.8 * u : 0;
    for (const h of copiasDeValor) this.brillar(escena, [clave(h.de.a, h.de.ruta), clave(h.para.a, h.para.ruta)], retardo, dBrillo);
    for (const c of escrituras) this.brillar(escena, [clave(c.a, c.ruta)], retardo, dBrillo);
    const dLlegar = objetivos.alLlegar.length ? 0.9 * u : 0;
    const dFinal = objetivos.alFinal.length ? 0.9 * u : 0;
    const dPlan = plan ? plan.duracion : 0;
    this.dFundido = mueve ? u : 450;
    this.retardoFundido = retardo;
    let seMueven = false;
    for (const b of escena.bloques.values()) {
      const antes = posiciones.get(b.id);
      b.desde = mueve && antes ? { x: escena.x0 + antes.rx + corrimiento(b, antes), y: antes.y } : { ...b.hasta };
      b.actual = { ...b.desde };
      b.nuevo = mueve && !antes;
      // (vista simplificada) Una celda de indice que aparece o que senala otra casilla que en la figura anterior: la figura la sigue (ver
      // seguirAccion), aunque el paso no se anime.
      if (b.celdaIndice) {
        const vieja = previa ? previa.bloques.get(b.id) : null;
        b.indiceCambia = !vieja || vieja.g.getAttribute('data-i') !== b.g.getAttribute('data-i');
      }
      // Un bloque nuevo aparece (fundido) aunque nada mas se mueva: asi se lo ve antes de que llegue la flecha que lo apunta.
      if (Math.abs(b.desde.x - b.hasta.x) > 0.5 || Math.abs(b.desde.y - b.hasta.y) > 0.5 || b.nuevo) seMueven = true;
      b.g.setAttribute('transform', `translate(${b.actual.x},${b.actual.y})`);
      // (vista abstracta) Una pieza cuyo nombre deja de repetirse (o empieza a repetirse): el renglon de la funcion se desvanece (o
      // aparece) y el nombre baja (o sube) a su lugar, de a poco.
      if (mueve && antes && (antes.deFuncion || null) !== (b.deFuncion || null) && b.g.classList.contains('rep-pieza')) {
        const nombre = b.g.querySelector('.rep-nombre');
        const opciones = { duration: 0.7 * u, delay: retardo, easing: 'ease-in-out', fill: 'both' };
        if (nombre && nombre.animate) {
          const salto = antes.deFuncion ? -5 : 5;
          nombre.animate([{ transform: `translate(0px, ${salto}px)` }, { transform: 'translate(0px, 0px)' }], opciones);
        }
        if (antes.deFuncion && !b.deFuncion && nombre) {
          const linea = texto(b.wNombre - 8, Number(nombre.getAttribute('y')) + 7, antes.deFuncion, 'rep-nombre-funcion', { 'text-anchor': 'end' });
          b.g.append(linea);
          if (linea.animate) linea.animate([{ opacity: 1 }, { opacity: 0 }], opciones).onfinish = () => linea.remove();
          else linea.remove();
        }
        const funcion = b.g.querySelector('.rep-nombre-funcion');
        if (!antes.deFuncion && funcion && funcion.animate) funcion.animate([{ opacity: 0 }, { opacity: 1 }], opciones);
      }
    }
    // Las cajas de la pila: las que siguen suben o bajan, las nuevas se abren y las que ya no estan
    // se ven (quietas) hasta el tiempo B, en que se cierran.
    for (const m of escena.marcosG.values()) {
      const antes = posicionesMarcos.get(m.clave);
      m.desde = mueve && antes != null ? { y: antes } : { y: m.hasta.y };
      m.actual = { ...m.desde };
      m.nuevo = mueve && antes == null;
      // Una caja que ya estaba y ahora es mas alta (gano una variable): crece desde el alto que tenia.
      const antesDeLaCaja = previa && previa.marcosG.get(m.clave);
      m.crece = mueve && antesDeLaCaja && m.alto > antesDeLaCaja.alto + 0.5 ? antesDeLaCaja.alto / m.alto : null;
      if (Math.abs(m.desde.y - m.hasta.y) > 0.5 || m.nuevo || m.crece != null) seMueven = true;
      m.g.setAttribute('transform', `translate(0,${m.actual.y})`);
    }
    // Las variables con punteros que se van de una caja que sigue (termina un bloque { } o el cuerpo de un for): su casilla y su
    // flecha se desvanecen en su lugar, y la caja conserva su alto hasta que todo se reubica.
    const variablesQueSalen = [];
    // (tambien las que no tienen punteros pero a las que apunta una flecha que las sobrevive: se ven irse antes de que la flecha retroceda)
    const objetivosQueSeVan = new Set(escena.flechas.filter((f) => f.destinoSeVa).map((f) => f.a));
    if (mueve && previa) {
      for (const [k, mp] of previa.marcosG) {
        const m = escena.marcosG.get(k);
        if (!m) continue;
        let salen = 0;
        for (const g of mp.g.querySelectorAll('.rep-var')) {
          const id = Number(g.getAttribute('data-id'));
          const d = previa.datos.get(id);
          if (escena.datos.has(id) || g.classList.contains('rep-pendiente') || !d || !d.reserva || (!tienePuntero(d.reserva.valor) && !objetivosQueSeVan.has(id))) continue;
          variablesQueSalen.push({ g, y: mp.actual.y });
          salen++;
        }
        if (salen && m.alto < mp.alto - 0.5) {
          m.encoge = mp.alto;
          m.rect.setAttribute('height', mp.alto);
        }
      }
      if (variablesQueSalen.length) seMueven = true;
    }
    // Las cajas de funciones que terminan: se desvanecen en su lugar (con sus flechas) y despues la pila se acomoda.
    const cajasQueSalen = mueve && previa ? [...previa.marcosG].filter(([k]) => !escena.marcosG.has(k)).map(([, m]) => m) : [];
    if (cajasQueSalen.length) seMueven = true;
    // (vista abstracta) Las variables que dejan de verse (las de una funcion que termina, o las que no son punteros de la funcion que
    // llama, al entrar en otra): su pieza se desvanece en su lugar.
    const piezasQueSalen = mueve && previa && previa.vista === 'abstracta' ? [...previa.bloques].filter(([id, b]) => !escena.bloques.has(id) && b.g.classList.contains('rep-pieza')).map(([, b]) => b) : [];
    if (piezasQueSalen.length) seMueven = true;
    // Si el paso nuevo es mas bajo (se fue una caja de la pila), lo que todavia esta donde estaba
    // quedaria cortado: se conserva el alto del paso anterior y se ajusta mientras todo se reubica.
    escena.altoFinal = escena.alto + 10;
    escena.altoActual = escena.altoFinal;
    escena.altoDesde = previa && previa.altoActual ? previa.altoActual : escena.altoFinal;
    if (mueve && seMueven && escena.altoDesde > escena.altoFinal) this.ponerAlto(escena.altoDesde);
    // (la congelada: todo sigue donde estaba, con el alto de antes)
    if (escena.congelada) this.ponerAlto(escena.altoFinal);
    if (seMueven) {
      for (const b of escena.bloques.values()) if (b.nuevo) b.g.style.opacity = '0';
      for (const m of escena.marcosG.values()) {
        if (m.nuevo) this.abrirCaja(m, 0, escena);
        else if (m.crece != null) this.abrirCaja(m, m.crece, escena);
      }
    }
    // La llamada que sale de un bloque plegado: su renglon (en color) se desvanece a la vez que se abre su caja, que brilla del mismo color.
    const conFantasmas = [...escena.marcosG.values()].filter((m) => m.fantasmas);
    const hayEco = mueve && seMueven && conFantasmas.length > 0;
    for (const m of conFantasmas) {
      if (!hayEco) {
        for (const f of m.fantasmas.fantasmas) f.el.remove();
        m.fantasmas = null;
        continue;
      }
      for (const c of m.fantasmas.corridos) c.el.setAttribute('transform', `translate(0,${c.desp})`);
      if (m.alto < m.fantasmas.altoAntes - 0.5) {
        m.encoge = m.fantasmas.altoAntes;
        m.rect.setAttribute('height', m.encoge);
      }
    }
    if (hayEco) for (const m of escena.marcosG.values()) if (m.nuevo) m.g.classList.add('rep-resplandor');
    // Tiempo A: las flechas que cambiaron se animan (se dibujan, se redirigen o se retraen o se desvanecen) con los
    // bloques todavia donde estaban; despues, una pausa. Tiempo B: los bloques se reubican. FIN: todo
    // en su lugar. Si nada se mueve, solo hay tiempo A.
    const hayRetiradas = escena.retiradas.some((r) => r.viejo);
    const hayA = escena.flechas.some((f) => f.cambio && !f.tarde) || hayRetiradas || variablesQueSalen.length > 0 || cajasQueSalen.length > 0 || piezasQueSalen.length > 0 || escena.destinoSeVa;
    const conFlechaAntes = mueve && seMueven && hayA;
    this.fase = !mueve || !seMueven ? 'FIN' : conFlechaAntes ? 'A' : 'B';
    // (la reubicacion de este paso todavia no empezo: si no, mientras espera, las flechas se verian un instante donde quedan al final)
    this.kB = 0;
    for (const b of escena.bloques.values()) if (b.nuevo && !seMueven) b.nuevo = false;
    const animA = mueve && (seMueven ? hayA : escena.flechas.some((f) => f.cambio) || hayRetiradas);
    this.animandoA = animA;
    this.kA = animA ? 0 : 1;
    this.kPre = 0;
    // (con la misma ayuda) Un puntero que recibe una direccion que no sale de la casilla de otro puntero (p = malloc(...), q = &x, el
    // return malloc(...) de una funcion): solo los pasos 4 a 6 de una copia (ver pasarDireccion). Si su flecha va a un bloque que acaba
    // de aparecer, se dibuja al final (es "tarde") y la direccion llega despues de ella; si no, como en una copia.
    const direccionesTardias = [];
    if (mueve && flujo && this.ayudas.brilloCondiciones) {
      const ya = new Set(this.direccionesCopiadas.map((x) => clave(x.para.a, x.para.ruta)));
      const recibidas = [...(foto.escrituras || []), ...(foto.accesos || []).filter((h) => !h.llamada && h.tipo === 'copia' && !h.de && h.para).map((h) => h.para)];
      for (const c of recibidas) {
        const k = clave(c.a, c.ruta);
        if (ya.has(k)) continue;
        ya.add(k);
        const v = valorEnEscena(escena, c.a, c.ruta);
        const dir = direccionEnEscena(escena, v);
        if (dir == null) continue;
        const flecha = escena.flechas.find((f) => clave(f.deId, f.rutaOrigen) === k);
        const x = { k: null, dir, v, para: { a: c.a, ruta: c.ruta }, sinOrigen: true };
        if (flecha && flecha.tarde && seMueven) direccionesTardias.push(x);
        else this.direccionesCopiadas.push(x);
      }
    }
    // Lo que no interviene se atenua mientras dura el paso (hay flechas que se animan o que cambian).
    const quitarAtenuado = () => escena.svg.classList.remove('rep-atenua');
    const atenuar = mueve && (seMueven || animA) && (this.involucradas.size > 0 || escena.flechas.some((f) => f.cambio) || escena.retiradas.length > 0);
    if (atenuar) escena.svg.classList.add('rep-atenua');
    if (animA && previa) {
      for (const [id, b] of previa.bloques) {
        if (escena.bloques.has(id) || !escena.retiradas.some((r) => r.desvanece && r.a === id)) continue;
        const clon = b.g.cloneNode(true);
        clon.style.pointerEvents = 'none';
        for (const e of clon.querySelectorAll('[data-id]')) e.removeAttribute('data-id');
        clon.setAttribute('transform', `translate(${b.actual.x},${b.actual.y})`);
        (b.fija && escena.zonaFija ? escena.zonaFija.g : escena.raiz).append(clon);
        escena.desvanecen.push({ g: clon });
      }
      for (const s of variablesQueSalen) {
        const clon = s.g.cloneNode(true);
        clon.style.pointerEvents = 'none';
        clon.removeAttribute('data-id');
        for (const e of clon.querySelectorAll('[data-id]')) e.removeAttribute('data-id');
        clon.setAttribute('transform', `translate(0,${s.y})`);
        escena.raiz.append(clon);
        escena.desvanecen.push({ g: clon });
      }
      for (const b of piezasQueSalen) {
        const clon = b.g.cloneNode(true);
        clon.style.pointerEvents = 'none';
        clon.removeAttribute('data-id');
        for (const e of clon.querySelectorAll('[data-id]')) e.removeAttribute('data-id');
        clon.setAttribute('transform', `translate(${b.actual.x},${b.actual.y})`);
        (b.fija && escena.zonaFija ? escena.zonaFija.g : escena.raiz).append(clon);
        escena.desvanecen.push({ g: clon });
      }
      for (const m of cajasQueSalen) {
        const clon = m.g.cloneNode(true);
        clon.style.pointerEvents = 'none';
        for (const e of clon.querySelectorAll('[data-id]')) e.removeAttribute('data-id');
        clon.setAttribute('transform', `translate(0,${m.actual.y})`);
        escena.raiz.append(clon);
        clon.removeAttribute('clip-path');
        const borde = clon.querySelector('.rep-marco');
        if (borde) borde.setAttribute('height', m.alto);
        escena.desvanecen.push({ g: clon });
      }
    }
    this.pintarFlechas();
    this.retardoFundido = 0;
    // Las etapas del cambio de la figura (despues del flujo, que ya anoto las suyas): lo que se libera, las flechas
    // que cambian de destino y los bloques y cajas que se mueven. "tFlecha" y "tTarde": cuando se dibujan las flechas.
    const marcarCambio = (tFlecha, tTarde, tMover) => {
      if (!mueve) return;
      let algo = false;
      let acomodo = false;
      if (hayFundido && (escena.flechas.some((x) => x.recienLiberada) || fundidosDeBloque.some((e) => e.classList.contains('rep-fundido-bloque')))) {
        this.anotar(retardo, 'Se libera el bloque: queda marcado como liberado');
        algo = true;
        if (this.dDestello) this.anotar(retardo + this.retrasoFlechas, 'Las flechas que apuntaban al bloque quedan colgando');
      }
      for (const x of escena.flechas) {
        if (!x.cambio || !x.final || x.muerto || x.fuera) continue;
        if (x.tarde && plan && plan.flechas.has(clave(x.deId, x.rutaOrigen))) continue;
        this.anotar(x.tarde ? tTarde : tFlecha, `La flecha de ${this.nombreCelda(escena, x.deId, x.rutaOrigen)} pasa a apuntar ${this.nombreCelda(escena, x.a, x.ruta).replace(/^el /, 'al ').replace(/^(?!al )/, 'a ')}`);
        algo = true;
      }
      // Un puntero que pasa a NULL: su flecha se recoge hasta su casilla. Las variables con punteros de un bloque que termina se desvanecen.
      for (const r of escena.retiradas) {
        if (!r.viejo || !r.haciaNulo) continue;
        const { id, ruta } = desdeClave(r.claveOrigen);
        this.anotar(tFlecha, `La flecha de ${this.nombreCelda(escena, id, ruta)} se recoge: el puntero pasa a NULL`);
        algo = true;
      }
      if (variablesQueSalen.length) {
        this.anotar(tFlecha, 'Se desvanecen las variables del bloque que termina');
        algo = true;
      }
      if (piezasQueSalen.length) {
        this.anotar(tFlecha, 'Se desvanecen las variables que dejan de verse');
        algo = true;
      }
      for (const x of escena.flechas) {
        if (!x.destinoSeVa) continue;
        this.anotar(tFlecha + 0.8 * u, `La flecha de ${this.nombreCelda(escena, x.deId, x.rutaOrigen)} retrocede: lo que señalaba ya no existe`);
        algo = true;
      }
      if (seMueven) {
        const nueva = [...escena.marcosG.values()].some((m) => m.nuevo);
        const sale = cajasQueSalen.length > 0;
        const bloqueNuevo = [...escena.bloques.values()].some((b) => b.nuevo && !b.celdaIndice && !b.franja);
        if (nueva) this.anotar(tMover, 'Se abre la caja de la función que empieza');
        if (sale) this.anotar(tFlecha, 'Se desvanece la caja de la función que termina');
        if (bloqueNuevo && !nueva) this.anotar(tMover, 'Aparece el bloque nuevo');
        // (vista simplificada) Las celdas de indice que aparecen o que pasan a otra casilla (el indice cambio).
        const deIndice = [...escena.bloques.values()].filter((b) => b.celdaIndice);
        const textoDe = (b) => `«${b.id.split('|').slice(2).join('|')}»`;
        const aparecen = deIndice.filter((b) => b.nuevo);
        const pasan = deIndice.filter((b) => !b.nuevo && (Math.abs(b.desde.x - b.hasta.x) > 0.5 || Math.abs(b.desde.y - b.hasta.y) > 0.5));
        if (aparecen.length) this.anotar(tMover, `Aparece la celda de índice ${aparecen.map(textoDe).join(' y ')}`);
        if (pasan.length) this.anotar(tMover, `La celda de índice ${pasan.map(textoDe).join(' y ')} pasa a su casilla nueva`);
        const soloIndices = (aparecen.length || pasan.length) && !bloqueNuevo;
        if (soloIndices) algo = true;
        acomodo = !nueva && !sale && !bloqueNuevo && !soloIndices;
        if (!acomodo) algo = true;
      }
      // El valor que llega a una casilla (a = b, nuevo->dato = x): resplandece en las dos (con la ayuda de las copias) o en el destino.
      const brilla = this.ayudas.brilloCopias ? ': brillan las dos casillas' : '';
      for (const h of (foto.accesos || []).filter((y) => !y.llamada && y.tipo === 'valor' && y.de && y.para)) {
        this.anotar(retardo, `Se guarda el valor de ${this.nombreCelda(escena, h.de.a, h.de.ruta)} en ${this.nombreCelda(escena, h.para.a, h.para.ruta)}${brilla}`);
        algo = true;
      }
      // (un for que se detuvo en su llave de cierre: al ejecutarla se hace lo del final de la vuelta, i++, y se vuelve a la cabecera)
      if (foto.finDeVuelta) {
        this.anotar(retardo, `Fin de la vuelta: se ejecuta ${foto.finDeVuelta}`);
        algo = true;
      }
      for (const c of foto.escrituras || []) {
        this.anotar(retardo, `Se guarda un valor nuevo en ${this.nombreCelda(escena, c.a, c.ruta)}${this.ayudas.brilloAsignaciones ? ': brilla la casilla' : ''}`);
        algo = true;
      }
      if (!algo && acomodo) this.anotar(tMover, 'Se acomodan los bloques y las cajas');
      else if (!algo) this.anotar(retardo, 'Cambia la figura');
    };
    if (!mueve || (!animA && !seMueven)) {
      // Cambio el valor de una casilla (no un puntero) a la que llega alguna flecha: las flechas quedan difuminadas un
      // momento, para que se vea la casilla en ambar, y despues recuperan su color con un fundido.
      const aparte = mueve && this.valorApuntadoCambio(escena, foto) ? 0.6 * u : 0;
      if (aparte) {
        const svg = escena.svg;
        svg.classList.add('rep-aparte');
        this.finAparte = tiempo.esperar(() => {
          svg.classList.remove('rep-aparte');
          svg.classList.add('rep-vuelve');
          this.finAparte = tiempo.esperar(() => svg.classList.remove('rep-vuelve'), 400);
        }, retardo + aparte);
      }
      marcarCambio(retardo, retardo, retardo);
      aparecerHuerfanos(retardo);
      // (una copia de un puntero cuya flecha no cambia: la direccion aparece en la casilla que la recibe enseguida)
      const dDir = mueve ? this.pasarDireccion(escena, this.direccionesCopiadas, retardo, u) : 0;
      const dura = Math.max(hayFundido ? u : 0, this.dDestello ? this.retrasoFlechas + this.dDestello : 0, dBrillo, dDir);
      this.dDestello = 0;
      return retardo + dura + aparte;
    }
    // Si habia una flecha antes (se va a redirigir o a desvanecer), primero se la ve resaltada y quieta.
    // (solo las flechas que se contraen o se redirigen se ven antes, resaltadas y quietas; lo que se desvanece no)
    const hayFlechaPrevia = escena.flechas.some((f) => f.cambio && f.viejo) || escena.retiradas.some((r) => r.viejo && !r.seVa);
    const hayVieja = retardo > 0 && (foto.accesos || []).some((h) => h.tipo === 'vieja');
    // (la de un puntero sin direccion que recibe una, siempre: en ese tiempo pasa a continua y ambar y se ensancha, ver pintarFlechas)
    const conIncierta = escena.flechas.some((f) => f.desdeIncierto && f.viejo);
    const retencion = animA && hayFlechaPrevia && (!hayVieja || conIncierta) ? u * 0.6 : 0;
    if (mueve && retencion && conIncierta) {
      for (const f of escena.flechas.filter((x) => x.desdeIncierto && x.viejo)) {
        const nombre = this.nombreCelda(escena, f.deId, f.rutaOrigen);
        this.anotar(retardo, `La flecha de ${nombre} al «?» pasa a continua y ámbar: ya tiene una dirección`);
        this.anotar(retardo + retencion / 2, `La flecha de ${nombre} se ensancha`);
      }
    }
    // Si en el tiempo A solo se desvanece lo que sale (no se dibuja, contrae ni redirige nada), es mas corto.
    const soloSalidas = animA && !hayFlechaPrevia && !escena.flechas.some((f) => f.cambio && !f.tarde);
    // La flecha cuyo destino se va: primero se desvanece lo que se va (hasta el 40 %) y despues la flecha retrocede (desde el 50 %).
    const dA = animA && escena.destinoSeVa ? 1.6 * u : soloSalidas ? 0.7 * u : u;
    const duracionA = animA ? retencion + dA : 0;
    aparecerHuerfanos(retardo + duracionA);
    // La pausa entre la flecha y la reubicacion es tambien el lugar del parpadeo de lo que la flecha acaba de alcanzar.
    // (una copia de un puntero: cuando la flecha llego, la direccion aparece en la casilla que la recibe y despues todas vuelven a ser
    // puntos; los bloques se reubican recien entonces, para que los numeros no viajen con ellos)
    const dDir = this.pasarDireccion(escena, this.direccionesCopiadas, retardo + duracionA, u);
    const pausa = Math.max(conFlechaAntes ? (soloSalidas ? 0.2 * u : Math.max(u * 1.1, dLlegar + u * 0.2)) : 0, dDir && seMueven ? dDir + 0.1 * u : 0);
    const espera = duracionA + pausa;
    const duracionB = seMueven ? u : 0;
    const hayTarde = seMueven && escena.flechas.some((f) => f.tarde);
    // Entre que aparece el bloque y se dibuja la flecha que lo apunta, una pausa corta.
    const pausaNuevo = 0.2 * u;
    // (la direccion que recibe un puntero cuya flecha va a un bloque nuevo: cuando esa flecha termina de dibujarse)
    const tTardia = retardo + espera + duracionB + pausaNuevo + u;
    const dDirTarde = hayTarde ? this.pasarDireccion(escena, direccionesTardias, tTardia, u) : 0;
    // Un puntero sin direccion que recibe la de un bloque nuevo (nuevo = malloc(...)): su flecha al "?" se ve igual mientras corre lo
    // de antes; mientras aparece el bloque, pasa a ambar continua y se ensancha; y cuando el bloque ya esta, se redirige a el (en el
    // tiempo en que se dibujaria una flecha nueva). Ver flechaDesdeIncierta.
    const inciertasTarde = mueve && seMueven ? escena.flechas.filter((f) => f.desdeIncierto && f.viejoIncierto) : [];
    this.inciertaTarde = inciertasTarde.length ? { pre: 0, k: 0 } : null;
    for (const f of inciertasTarde) {
      const nombre = this.nombreCelda(escena, f.deId, f.rutaOrigen);
      this.anotar(retardo + espera, `La flecha de ${nombre} al «?» pasa a continua y ámbar: ya tiene una dirección`);
      this.anotar(retardo + espera + duracionB / 2, `La flecha de ${nombre} se ensancha`);
    }
    marcarCambio(retardo + retencion, retardo + espera + duracionB + pausaNuevo, retardo + espera);
    if (plan) for (const e of plan.etapas) this.anotar(retardo + espera + duracionB + e.t, e.nombre);
    const inicio = tiempo.ahora() + retardo;
    const paso = (ahora) => {
      const t = tiempo.ahora(ahora) - inicio;
      if (this.animandoA && t < duracionA) {
        this.kA = suavizar(Math.max(0, t - retencion) / dA);
        this.kPre = retencion ? Math.max(0, Math.min(1, t / retencion)) : 1; // (la retencion: ver flechaDesdeIncierta)
        this.pintarFlechas();
        this.raf = requestAnimationFrame(paso);
        return;
      }
      if (this.animandoA) {
        this.animandoA = false;
        this.kA = 1;
        this.pintarFlechas();
        this.parpadear(escena, objetivos.alLlegar, dLlegar, 0);
      }
      if (!seMueven) {
        this.raf = null;
        this.finAtenuado = tiempo.esperar(quitarAtenuado, dLlegar + 50);
        return;
      }
      if (t < espera) {
        this.raf = requestAnimationFrame(paso);
        return;
      }
      if (this.fase === 'A') this.fase = 'B';
      const k = Math.min(1, (t - espera) / duracionB);
      if (this.inciertaTarde) this.inciertaTarde = { pre: k, k: 0 };
      this.fotograma(suavizar(k));
      if (k < 1) {
        this.raf = requestAnimationFrame(paso);
        return;
      }
      this.raf = null;
      this.fase = 'FIN';
      for (const sa of this.escena.salientes) sa.g.remove();
      this.escena.salientes = [];
      this.pintarFlechas();
      this.dDestello = 0;
      this.retrasoFlechas = 0;
      // Las flechas hacia bloques que acaban de aparecer se dibujan al final.
      this.dibujarNuevas('.rep-tarde', u, hayTarde ? pausaNuevo : 0, plan ? plan.flechas : null);
      if (this.inciertaTarde) {
        // (la flecha del "?" hacia el bloque nuevo: se redirige en el tiempo en que se dibujan las nuevas)
        this.inciertaTarde = { pre: 1, k: 0 };
        this.pintarFlechas();
        const desde = tiempo.ahora() + pausaNuevo;
        const redirigir = (ahora) => {
          if (!this.inciertaTarde || this.escena !== escena) return;
          const k = Math.min(1, Math.max(0, (tiempo.ahora(ahora) - desde) / u));
          this.inciertaTarde = k < 1 ? { pre: 1, k: suavizar(k) } : null;
          this.pintarFlechas();
          if (k < 1) requestAnimationFrame(redirigir);
        };
        requestAnimationFrame(redirigir);
      }
      this.parpadear(escena, objetivos.alFinal, dFinal, hayTarde ? pausaNuevo + u : 0);
      if (plan) plan.ejecutar();
      // Si el reloj se detuvo justo aca (una pausa de etapa), lo que se acaba de crear nace detenido tambien.
      if (tiempo.pausado && escena.svg.getAnimations) for (const a of escena.svg.getAnimations({ subtree: true })) if (a.playState === 'running') a.pause();
      this.finAtenuado = tiempo.esperar(quitarAtenuado, Math.max((hayTarde ? pausaNuevo + u : 0) + dFinal, dPlan) + 50);
    };
    this.raf = requestAnimationFrame(paso);
    return Math.max(retardo + espera + duracionB + Math.max((hayTarde ? pausaNuevo + u : 0) + dFinal, dPlan) + (seMueven ? 0 : Math.max(dLlegar, dDir)), dDirTarde ? tTardia + dDirTarde : 0);
  }

  // ¿Cambio en este paso el valor de una casilla que no es un puntero y a la que llega alguna flecha (a ella, a la
  // variable que la contiene o a algo que ella contiene)?
  valorApuntadoCambio(escena, foto) {
    const plano = planoDe(foto);
    for (const k of escena.cambios) {
      const [id, ruta] = k.split('|');
      if (ruta === '#vivo') continue;
      const valor = plano.get(k);
      if (valor === undefined || valor.startsWith('p') || valor === 'sinvalor') continue;
      const relacionada = (r) => r === ruta || r === '' || ruta === '' || ruta.startsWith(r + '/') || r.startsWith(ruta + '/');
      if (escena.flechas.some((f) => !f.fuera && !f.muerto && String(f.a) === id && relacionada(f.ruta.join('/')))) return true;
    }
    return false;
  }

  // La casilla o el bloque que se resalta cuando un puntero recibe su direccion: un bloque del montículo entero
  // (el puntero a su comienzo), si no la casilla a la que apunta.
  claveDeResalte(escena, id, ruta) {
    const entero = escena.bloques.has(id) && (ruta.length === 0 || (ruta.length === 1 && ruta[0] === 0));
    return clave(id, entero ? [] : ruta);
  }

  // Los destinos de las flechas que cambiaron en este paso: lo que acaba de recibir una direccion (tambien si la
  // direccion era la de otro puntero: antes parpadeo con la flecha copiada, y ahora, al llegar la flecha nueva).
  // "alLlegar": la flecha se anima en el tiempo A; "alFinal": va hacia un bloque que recien aparece (se dibuja al final).
  objetivosDeParpadeo(escena) {
    const salida = { alLlegar: [], alFinal: [] };
    for (const f of escena.flechas) {
      if (!f.cambio || !f.final || f.muerto || f.fuera || f.incierta) continue;
      const k = this.claveDeResalte(escena, f.a, f.ruta);
      if (!escena.anclas.get(k)) continue;
      const lista = f.tarde ? salida.alFinal : salida.alLlegar;
      if (!salida.alLlegar.includes(k) && !salida.alFinal.includes(k)) lista.push(k);
    }
    return salida;
  }

  parpadear(escena, objetivos, duracion, retraso, cuadros = PARPADEO) {
    if (!escena.capaResalte || !duracion || sinMovimiento()) return;
    for (const k of objetivos) {
      const ancla = escena.anclas.get(k);
      const caja = ancla ? this.absolutoDe(escena, ancla) : null;
      if (caja) this.parpadeo(escena.capaResalte, caja, duracion, retraso, cuadros);
    }
  }

  // Un & junto a una casilla: lo que se pasa de ella no es su contenido sino su direccion.
  marcaDeDireccion(escena, k, duracion, retraso) {
    if (!escena.capaResalte || !duracion || sinMovimiento()) return;
    const ancla = escena.anclas.get(k);
    const caja = ancla ? this.absolutoDe(escena, ancla) : null;
    if (!caja) return;
    const marca = el('g', { class: 'rep-ampersand' });
    marca.style.opacity = '0';
    // (una fila de una tabla: a la izquierda de su numero, donde despues llega la flecha; arriba a la derecha taparia la fila de arriba)
    const x0 = ancla.filaDeTabla != null ? caja.x - 8 - String(ancla.filaDeTabla).length * 6.6 - 24 : caja.x + caja.w - 19;
    const y0 = ancla.filaDeTabla != null ? caja.y + (caja.h - 19) / 2 : caja.y - 13;
    marca.append(el('rect', { x: x0, y: y0, width: 22, height: 19, rx: 4 }));
    marca.append(texto(x0 + 11, y0 + 15, '&', 'rep-ampersand-texto', { 'text-anchor': 'middle' }));
    escena.capaResalte.append(marca);
    if (marca.animate) {
      const a = marca.animate(APARECE, { duration: duracion, delay: retraso, fill: 'both' });
      a.onfinish = () => marca.remove();
    }
  }

  // El indice (el numero de debajo) de un elemento de un arreglo, o de una matriz sus dos indices, pulsa un instante: crece y toma el color de
  // acento. "raiz" es el dibujo donde estan los indices; devuelve cuantos animo.
  pulsarIndice(raiz, objetivo, retraso, duracion) {
    if (!raiz || !objetivo || !objetivo.ruta || !duracion || sinMovimiento()) return 0;
    const halo = getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6';
    const sin = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent)' };
    const con = { transform: 'scale(1.4)', fill: halo, filter: `drop-shadow(0 0 4px ${halo})` };
    let animados = 0;
    for (let n = 1; n <= objetivo.ruta.length; n++) {
      if (typeof objetivo.ruta[n - 1] !== 'number') continue;
      const k = clave(objetivo.a, objetivo.ruta.slice(0, n));
      for (const x of raiz.querySelectorAll('text.rep-indice')) {
        if (x.getAttribute('data-i') !== k || !x.animate) continue;
        animados++;
        x.style.transformBox = 'fill-box';
        x.style.transformOrigin = 'center';
        x.animate([{ ...sin }, { ...con, offset: 0.3 }, { ...con, offset: 0.7 }, { ...sin }], { duration: duracion, delay: retraso, easing: 'ease-in-out' });
      }
      // (vista simplificada) La celda de indice que senala esa casilla, a la par: crece desde la muesca, resplandece y toma el mismo color.
      for (const g of raiz.querySelectorAll(`g.rep-indice-g[data-i="${k}"]`)) {
        const cuerpo = g.querySelector('.rep-indice-cuerpo');
        if (!cuerpo || !cuerpo.animate) continue;
        cuerpo.style.transformBox = 'fill-box';
        cuerpo.style.transformOrigin = g.classList.contains('rep-indice-costado') ? 'left center' : 'center top';
        const opciones = { duration: duracion, delay: retraso, easing: 'ease-in-out' };
        const crece = { transform: 'scale(1.08)', filter: `drop-shadow(0 0 3px ${halo})` };
        cuerpo.animate([{ ...sin }, { ...crece, offset: 0.3 }, { ...crece, offset: 0.7 }, { ...sin }], opciones);
        const borde = cuerpo.querySelector('.rep-celda-indice');
        const letra = cuerpo.querySelector('.rep-texto-indice');
        if (borde) borde.animate([{}, { stroke: halo, offset: 0.3 }, { stroke: halo, offset: 0.7 }, {}], opciones);
        if (letra) letra.animate([{}, { fill: halo, offset: 0.3 }, { fill: halo, offset: 0.7 }, {}], opciones);
      }
    }
    return animados;
  }

  // El texto del valor de estas casillas (por su clave) resplandece y crece un instante: el valor que se acaba de copiar,
  // en el origen y en el destino a la vez. El resplandor se ve poco sobre el fondo ambar de lo que cambio; el cambio de
  // tamaño se nota igual (tambien con la figura chica o sin distinguir colores).
  brillar(escena, claves, retraso, duracion) {
    let animados = 0;
    if (!escena.svg || !duracion || sinMovimiento()) return animados;
    for (const k of claves) {
      for (const t of escena.svg.querySelectorAll(`text[data-k="${k}"]`)) {
        if (!t.animate) continue;
        animados++;
        t.style.transformBox = 'fill-box';
        // (un texto alineado a la izquierda, como una cadena de una tabla, crece desde su comienzo: el principio de la cadena queda quieto)
        t.style.transformOrigin = t.getAttribute('text-anchor') === 'start' ? 'left center' : 'center';
        const halo = getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6';
        const sin = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent)' };
        const con = { transform: 'scale(1.3)', filter: `drop-shadow(0 0 5px ${halo})` };
        t.animate([{ ...sin }, { ...con, offset: 0.3 }, { ...con, offset: 0.6 }, { ...sin }], { duration: duracion, delay: retraso, easing: 'ease-in-out' });
      }
    }
    return animados;
  }

  // (una condicion) La direccion que guarda un puntero: aparece en su casilla en lugar del punto y, encima de lo que senala, la misma
  // direccion (en el mapa de memoria, si es un bloque, la que ya tiene escrita arriba resplandece); resplandecen como los demas valores de la condicion, se quedan a la vista hasta "hasta" (cuando se ve
  // la respuesta) y en "vuelta" vuelven de a poco a como estaban.
  // "despues" (una copia): la figura que viene, para que la direccion de encima de un nodo no quede donde va a llegar la flecha nueva.
  direccionLeida(clon, previa, capa, x, hasta, vuelta, u, rotuladas, despues = null) {
    if (sinMovimiento()) return;
    const { punto, dir, v, desde } = x;
    const largo = Math.max(hasta + vuelta - desde, 1);
    const en = (s) => Math.max(0, Math.min(1, s / largo));
    const dBrillo = 0.8 * u;
    // (las marcas en orden: el brillo puede ser mas largo que lo que queda hasta la respuesta)
    const quieto = Math.max(en(dBrillo), en(hasta - desde));
    const halo = getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6';
    const sin = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent)' };
    const con = { transform: 'scale(1.3)', filter: `drop-shadow(0 0 5px ${halo})` };
    const cuadros = [
      { opacity: 0, ...sin, offset: 0 },
      { opacity: 1, ...con, offset: en(0.3 * dBrillo) },
      { opacity: 1, ...con, offset: en(0.6 * dBrillo) },
      { opacity: 1, ...sin, offset: en(dBrillo) },
      { opacity: 1, ...sin, offset: quieto },
      // (sin "vuelta", la de una copia: se queda a la vista; la figura nueva la sigue mostrando)
      { opacity: vuelta ? 0 : 1, ...sin, offset: 1 },
    ];
    // (la suavidad va en cada tramo, no en toda la animacion: si no, el comienzo se estira y el punto se veia encima del numero)
    for (const c of cuadros) c.easing = 'ease-in-out';
    const opciones = { duration: largo, delay: desde, fill: 'both' };
    const animar = (nodo) => {
      nodo.style.transformBox = 'fill-box';
      nodo.style.transformOrigin = 'center';
      nodo.style.opacity = '0';
      if (nodo.animate) nodo.animate(cuadros, opciones);
    };
    // En la casilla: el numero en lugar del punto.
    const cx = Number(punto.getAttribute('cx'));
    const cy = Number(punto.getAttribute('cy'));
    const numero = texto(cx, cy + 4, String(dir), 'rep-texto rep-direccion-leida', { 'text-anchor': 'middle' });
    punto.parentNode.append(numero);
    animar(numero);
    if (punto.animate) {
      punto.animate([{ opacity: 1, offset: 0 }, { opacity: 0, offset: en(0.2 * dBrillo) }, { opacity: 0, offset: quieto }, { opacity: vuelta ? 1 : 0, offset: 1 }].map((c) => ({ ...c, easing: 'ease-in-out' })), opciones);
    }
    // Encima de lo que senala (una vez, aunque lo senalen dos punteros de la condicion): su direccion.
    const llave = clave(v.a, v.ruta);
    if (rotuladas.has(llave)) return;
    rotuladas.add(llave);
    // (mapa de memoria) Un bloque ya tiene su direccion escrita arriba: esa resplandece a la par del numero de la casilla.
    const escrita = previa.vista !== 'abstracta' ? clon.querySelector(`g.rep-bloque-g[data-id="${v.a}"] > text.rep-direccion`) : null;
    if (escrita) {
      escrita.style.transformBox = 'fill-box';
      escrita.style.transformOrigin = 'center';
      if (escrita.animate) escrita.animate(cuadros.map(({ opacity, ...resto }) => resto), opciones);
      return;
    }
    const ancla = previa.anclas && (previa.anclas.get(llave) || previa.anclas.get(clave(v.a, [])));
    const caja = ancla ? this.absolutoDe(previa, ancla) : null;
    if (!caja) return;
    // (sobre la linea de arriba del bloque, si es un nodo; si es una variable, sobre su casilla)
    const bloque = previa.bloques.get(v.a);
    const borde = bloque && bloque.g && bloque.actual ? bloque.g.querySelector('rect.rep-bloque') : null;
    // (en un nodo, sobre la linea de arriba, donde no lo tape la punta de una flecha)
    const lugar = borde ? this.lugarDeDireccion(previa, v.a, borde, dir, false, null, despues) : null;
    if (lugar) x.lugar = lugar.anchor; // (la figura nueva lo deja ahi si puede: ver pasarDireccion)
    const rotulo = borde
      ? texto(bloque.actual.x + lugar.x, bloque.actual.y + Number(borde.getAttribute('y') || 0) - 4, String(dir), 'rep-direccion rep-direccion-leida', { 'text-anchor': lugar.anchor })
      : texto(caja.x + 2, caja.y - 4, String(dir), 'rep-direccion rep-direccion-leida');
    capa.append(rotulo);
    animar(rotulo);
  }

  // (vista abstracta) Donde va la direccion encima de un nodo: sobre su linea de arriba, donde no llega la punta de ninguna flecha (a
  // la izquierda; si no, a la derecha; si no, al medio; si no hay lugar, a la izquierda). "conPrevio": tambien donde llegaban las flechas
  // antes (en la figura nueva, mientras se redirigen). Devuelve { x, anchor }, contado desde el borde izquierdo del bloque.
  // "preferido": el anchor del lugar donde ya se veia (en la figura anterior): si sigue libre, se queda ahi.
  // "despues": la figura que viene (en el recorrido, antes de que se dibuje): tambien cuentan las flechas que van a llegar.
  lugarDeDireccion(escena, id, borde, dir, conPrevio = false, preferido = null, despues = null) {
    const bx = Number(borde.getAttribute('x') || 0);
    const bw = Number(borde.getAttribute('width') || 0);
    const puntas = [];
    const medir = (esc, momentos, lugarDe = null) => {
      const bloque = esc.bloques.get(id);
      if (!bloque) return;
      // (la figura que viene se mide con los bloques donde todavia estan mientras se dibuja la flecha: donde estaban en esta)
      const guardadas = lugarDe ? [...esc.bloques.values()].map((b) => [b, b.actual]) : [];
      for (const [b] of guardadas) b.actual = lugarDe(b);
      try {
        const arriba = bloque.actual.y + Number(borde.getAttribute('y') || 0);
        const izquierda = bloque.actual.x + bx;
        for (const f of esc.flechas || []) {
          if (f.a !== id || f.muerto || f.fuera) continue;
          for (const [d, filas] of momentos(f)) {
            if (!d) continue;
            let puntos = null;
            try {
              puntos = this.rutaPuntos(f, d, filas, esc);
            } catch {
              continue;
            }
            const p = puntos && puntos[puntos.length - 1];
            if (p && Math.abs(p.y - arriba) < 14) puntas.push(p.x - izquierda);
          }
        }
      } finally {
        for (const [b, actual] of guardadas) b.actual = actual;
      }
    };
    medir(escena, (f) => (conPrevio ? [[f.final, escena.filas], [f.previo, escena.filasPrevias || escena.filas]] : [[f.final, escena.filas]]));
    if (despues) {
      const lugarDe = (b) => {
        const antes = escena.bloques.get(b.id);
        if (!antes || !antes.actual) return b.hasta;
        const corrimiento = antes.wNombre != null && b.wNombre != null ? antes.wNombre - b.wNombre : 0;
        return { x: despues.x0 + (antes.actual.x - escena.x0) + corrimiento, y: antes.actual.y };
      };
      medir(despues, (f) => [[f.final, despues.filas]], lugarDe);
    }
    const ancho = String(dir).length * 6.2 + 2;
    const lugares = [
      { x: bx + 2, anchor: 'start', desde: 2, hasta: 2 + ancho },
      { x: bx + bw - 2, anchor: 'end', desde: bw - 2 - ancho, hasta: bw - 2 },
      { x: bx + bw / 2, anchor: 'middle', desde: (bw - ancho) / 2, hasta: (bw + ancho) / 2 },
    ];
    const estaLibre = (l) => puntas.every((px) => px < l.desde - 8 || px > l.hasta + 8);
    const anterior = preferido ? lugares.find((l) => l.anchor === preferido) : null;
    if (anterior && estaLibre(anterior)) return anterior;
    return lugares.find(estaLibre) || anterior || lugares[0];
  }

  // (una copia de un puntero, en la figura nueva) La direccion que se copia (ver recorrer en iniciarFlujo) sigue a la vista en la casilla
  // de origen y encima de lo que senala mientras se dibuja la flecha nueva. En "t5", cuando la flecha llego, aparece con su brillo en la
  // casilla que la recibe (y la de encima del bloque resplandece otra vez); despues todas vuelven de a poco a ser puntos. Devuelve lo que
  // dura desde "t5" (0 si no hay nada que mostrar).
  pasarDireccion(escena, copiadas, t5, u) {
    if (!copiadas || !copiadas.length || sinMovimiento() || !escena.svg) return 0;
    const dBrillo = 0.8 * u;
    const vuelta = 0.6 * u;
    const fin = t5 + dBrillo + vuelta;
    const en = (s) => Math.max(0, Math.min(1, s / fin));
    const halo = getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6';
    const sin = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent)' };
    const con = { transform: 'scale(1.3)', filter: `drop-shadow(0 0 5px ${halo})` };
    const suave = (cuadros) => cuadros.map((c) => ({ ...c, easing: 'ease-in-out' }));
    const opciones = { duration: fin, fill: 'both' };
    // Lo que ya se veia: quieto hasta que termina el brillo del destino; despues se va.
    const queda = suave([{ opacity: 1, ...sin, offset: 0 }, { opacity: 1, ...sin, offset: en(t5) }, { opacity: 1, ...con, offset: en(t5 + 0.3 * dBrillo) }, { opacity: 1, ...con, offset: en(t5 + 0.6 * dBrillo) }, { opacity: 1, ...sin, offset: en(t5 + dBrillo) }, { opacity: 0, ...sin, offset: 1 }]);
    const quedaSinBrillo = suave([{ opacity: 1, offset: 0 }, { opacity: 1, offset: en(t5 + dBrillo) }, { opacity: 0, offset: 1 }]);
    // Lo que aparece en el destino.
    const aparece = suave([{ opacity: 0, ...sin, offset: 0 }, { opacity: 0, ...sin, offset: en(t5) }, { opacity: 1, ...con, offset: en(t5 + 0.3 * dBrillo) }, { opacity: 1, ...con, offset: en(t5 + 0.6 * dBrillo) }, { opacity: 1, ...sin, offset: en(t5 + dBrillo) }, { opacity: 0, ...sin, offset: 1 }]);
    const animar = (nodo, cuadros) => {
      nodo.style.transformBox = 'fill-box';
      nodo.style.transformOrigin = 'center';
      return nodo.animate ? nodo.animate(cuadros, opciones) : null;
    };
    // Lo que se agrega esta oculto por si mismo (lo muestra su animacion) y se quita cuando termina: si no, una copia de la figura
    // (el recorrido del paso siguiente, lo que se desvanece) lo mostraria quieto encima del punto.
    const agregado = (nodo, cuadros) => {
      nodo.style.opacity = '0';
      const a = animar(nodo, cuadros);
      if (a) a.finished.then(() => nodo.remove(), () => {});
      else nodo.remove();
    };
    const numeroEn = (punto, dir, cuadros) => {
      const n = texto(Number(punto.getAttribute('cx')), Number(punto.getAttribute('cy')) + 4, String(dir), 'rep-texto rep-direccion-leida', { 'text-anchor': 'middle' });
      punto.parentNode.append(n);
      agregado(n, cuadros);
    };
    const punto = (k) => escena.svg.querySelector(`circle.rep-punto[data-k="${k}"]`);
    const rotuladas = new Set();
    let hay = 0;
    for (const x of copiadas) {
      // (sin origen: una direccion que no sale de la casilla de otro puntero, como la de malloc o la de &x)
      const origen = x.k ? punto(x.k) : null;
      const destino = punto(clave(x.para.a, x.para.ruta));
      if (origen) {
        numeroEn(origen, x.dir, quedaSinBrillo);
        if (origen.animate) origen.animate(suave([{ opacity: 0, offset: 0 }, { opacity: 0, offset: en(t5 + dBrillo) }, { opacity: 1, offset: 1 }]), opciones);
        hay++;
      }
      if (destino) {
        numeroEn(destino, x.dir, aparece);
        if (destino.animate) destino.animate(suave([{ opacity: 1, offset: 0 }, { opacity: 1, offset: en(t5) }, { opacity: 0, offset: en(t5 + 0.2 * dBrillo) }, { opacity: 0, offset: en(t5 + dBrillo) }, { opacity: 1, offset: 1 }]), opciones);
        hay++;
      }
      // Encima de lo que senala (una vez por bloque): en el mapa de memoria resplandece la direccion que ya tiene escrita; en la vista
      // abstracta, la que se puso en el recorrido sigue en su lugar (dentro del bloque: si el bloque se mueve, va con el).
      const llave = clave(x.v.a, x.v.ruta);
      if (rotuladas.has(llave)) continue;
      rotuladas.add(llave);
      const bloque = escena.bloques.get(x.v.a);
      // Sin origen, la de encima aparece junto con la del destino; salvo la de un bloque nuevo (malloc), que aparece con el bloque.
      const rotulo0 = x.sinOrigen && !(bloque && bloque.nuevo) ? aparece : queda;
      if (!bloque || !bloque.g) {
        // (una variable de la pila, en el mapa de memoria: encima de su casilla)
        const ancla = escena.anclas && (escena.anclas.get(llave) || escena.anclas.get(clave(x.v.a, [])));
        const caja = ancla ? this.absolutoDe(escena, ancla) : null;
        if (!caja || !escena.capaResalte) continue;
        const rotulo = texto(caja.x + 2, caja.y - 4, String(x.dir), 'rep-direccion rep-direccion-leida');
        escena.capaResalte.append(rotulo);
        agregado(rotulo, rotulo0);
        continue;
      }
      const escrita = escena.vista !== 'abstracta' ? bloque.g.querySelector(':scope > text.rep-direccion') : null;
      if (escrita) {
        animar(escrita, queda.map(({ opacity, ...resto }) => resto));
        continue;
      }
      const borde = bloque.g.querySelector('rect.rep-bloque');
      if (!borde) {
        // (una variable de la vista simplificada, como x en q = &x: encima de su casilla, igual que en una condicion; va con ella si se mueve)
        const celda = bloque.g.querySelector('rect.rep-celda');
        if (!celda) continue;
        const rotulo = texto(Number(celda.getAttribute('x') || 0) + 2, Number(celda.getAttribute('y') || 0) - 4, String(x.dir), 'rep-direccion rep-direccion-leida');
        bloque.g.append(rotulo);
        agregado(rotulo, rotulo0);
        continue;
      }
      // (sobre la linea de arriba, donde no lo tape la punta de una flecha: la que se esta dibujando o las que ya estaban)
      const lugar = this.lugarDeDireccion(escena, x.v.a, borde, x.dir, true, x.lugar);
      const rotulo = texto(lugar.x, Number(borde.getAttribute('y') || 0) - 4, String(x.dir), 'rep-direccion rep-direccion-leida', { 'text-anchor': lugar.anchor });
      bloque.g.append(rotulo);
      agregado(rotulo, rotulo0);
    }
    if (!hay) return 0;
    const recibe = copiadas.map((x) => this.nombreCelda(escena, x.para.a, x.para.ruta)).join(' y ');
    this.anotar(t5, `Aparece la dirección en ${recibe}, que la recibe`);
    this.anotar(t5 + dBrillo, 'Las direcciones vuelven a ser puntos');
    return dBrillo + vuelta;
  }

  // El trazo de una flecha que parpadea (como cuando un acceso la recorre).
  parpadeoDeFlecha(escena, flecha, duracion, retraso, cuadros = PARPADEO) {
    if (!escena.capaResalte || !duracion || sinMovimiento()) return;
    const trazo = el('path', { d: camino(this.rutaPuntos(flecha, flecha.final, escena.filas, escena)), class: 'rep-flujo' });
    trazo.style.opacity = '0';
    escena.capaResalte.append(trazo);
    if (trazo.animate) {
      const a = trazo.animate(cuadros, { duration: duracion, delay: retraso, fill: 'both' });
      a.onfinish = () => trazo.remove();
    }
  }

  // Lo que se ve al pasar los argumentos de una llamada, con la caja de la funcion ya abierta. Por cada argumento, de a
  // uno: parpadea la casilla de la que sale (si sale de una; con un puntero tambien su flecha y el bloque, como en
  // q = p), parpadea la del parametro y, si el parametro es un puntero, se dibuja su flecha y parpadea lo que señala
  // (salvo que ya haya parpadeado). Con mas de tres argumentos, cada paso se hace para todos a la vez.
  // Devuelve null si no es una llamada, o { acciones, duracion, destinos, flechas, ejecutar }: "destinos" son las casillas
  // que señalan las flechas de los parametros (el plan las resalta) y "flechas", las claves de esas flechas (se dibujan aparte).
  planDeLlamada(escena, foto, u) {
    const parejas = [];
    let origen = null;
    for (const h of (foto.accesos || []).filter((x) => x.llamada)) {
      if (h.tipo === 'parametro') {
        parejas.push({ origen, param: clave(h.a.a, h.a.ruta), nombre: this.nombreCelda(escena, h.a.a, h.a.ruta) });
        origen = null;
      } else origen = h;
    }
    if (!parejas.length || !escena.capaResalte) return null;
    const juntos = parejas.length > 3;
    // Cada pulso dura una unidad; el siguiente empieza un poco antes de que termine el anterior (lo que se copia "pasa" de
    // una casilla a la otra) y el & de una direccion queda hasta que ya empezo el del parametro.
    const dPulso = u;
    const adelanto = 0.8 * u;
    const acciones = [];
    const destinos = new Set();
    const flechas = new Set();
    const resaltado = new Set();
    let fin = 0;
    const dura = (en, d) => {
      fin = Math.max(fin, en + d);
    };

    // Cada uno devuelve cuanto hay que esperar para que empiece lo que sigue.
    const origenDe = (p, en) => {
      const h = p.origen;
      if (!h) return 0;
      const celda = clave(h.de.a, h.de.ruta);
      resaltado.add(celda);
      dura(en, dPulso);
      if (h.tipo !== 'copia') {
        acciones.push(() => {
          this.parpadear(escena, [celda], dPulso, en, PULSO);
          if (h.direccion) this.marcaDeDireccion(escena, celda, 1.4 * u, en);
        });
        if (h.direccion) dura(en, 1.4 * u);
        return adelanto;
      }
      const flecha = escena.flechas.find((f) => f.claveOrigen === celda && f.final);
      const bloque = this.claveDeResalte(escena, h.a.a, h.a.ruta);
      resaltado.add(bloque);
      acciones.push(() => {
        this.parpadear(escena, [celda, bloque], dPulso, en, PULSO);
        if (flecha) this.parpadeoDeFlecha(escena, flecha, dPulso, en, PULSO);
      });
      return adelanto;
    };
    // El parametro recibe su valor cuando termina de destellar (se va apagando el marco) y ahi resplandece el valor, tambien
    // en la casilla de la que sale si el argumento es un valor (no la direccion de algo, ni un puntero a un bloque).
    const recibe = 0.6 * u;
    const dBrillo = this.ayudas.brilloCopias ? 0.8 * u : 0;
    const parametroDe = (p, en) => {
      resaltado.add(p.param);
      dura(en, recibe + dBrillo);
      const h = p.origen;
      const copiaDeValor = h && h.tipo === 'valor' && !h.direccion;
      acciones.push(() => {
        this.parpadear(escena, [p.param], dPulso, en, PULSO);
        this.revelar(escena, p.param, en + recibe, 0.2 * u);
        this.brillar(escena, copiaDeValor ? [p.param, clave(h.de.a, h.de.ruta)] : [p.param], en + recibe, dBrillo);
      });
      return dPulso;
    };
    const flechaDe = (p, en) => {
      const f = escena.flechas.find((x) => x.claveOrigen === p.param && x.tarde && x.final);
      if (!f) return 0;
      const destino = this.claveDeResalte(escena, f.a, f.ruta);
      destinos.add(destino);
      flechas.add(p.param);
      if (!juntos) etapas.push({ t: en, nombre: `Se dibuja la flecha de ${p.nombre} hasta ${this.nombreCelda(escena, f.a, f.ruta)}` });
      dura(en, u);
      acciones.push(() => this.dibujarNuevas(`.rep-tarde[data-k="${p.param}"]`, u, en));
      if (resaltado.has(destino)) return u;
      resaltado.add(destino);
      dura(en + u, dPulso);
      acciones.push(() => this.parpadear(escena, [destino], dPulso, en + u, PULSO));
      return u + dPulso;
    };

    let t = 0;
    const etapas = [];
    if (juntos) etapas.push({ t: 0, nombre: 'Se pasan los argumentos a los parámetros' });
    if (juntos) {
      for (const hacer of [origenDe, parametroDe, flechaDe]) {
        let mas = 0;
        for (const p of parejas) mas = Math.max(mas, hacer(p, t));
        t += mas;
      }
    } else {
      for (const p of parejas) {
        const h = p.origen;
        etapas.push({ t, nombre: h && h.de ? `Se pasa ${this.nombreCelda(escena, h.de.a, h.de.ruta)} al parámetro ${p.nombre}` : `Se pasa el argumento al parámetro ${p.nombre}` });
        t += origenDe(p, t);
        t += parametroDe(p, t);
        t += flechaDe(p, t);
      }
    }
    // Los valores de los parametros se esconden desde que llega la figura (la caja se abre sin ellos): ver revelar.
    const ocultarParametros = () => {
      for (const p of parejas) {
        for (const e of escena.svg.querySelectorAll(`[data-k^="${p.param.split('|')[0]}|"]`)) e.style.opacity = '0';
      }
    };
    return { acciones, etapas, duracion: Math.max(t, fin), destinos, flechas, ejecutar: () => acciones.forEach((a) => a()), ocultarParametros };
  }

  // El valor de una casilla (y todo lo de su variable) aparece: estaba escondido (opacidad 0) y se muestra con un fundido.
  revelar(escena, k, retraso, duracion) {
    const id = k.split('|')[0];
    for (const e of escena.svg.querySelectorAll(`[data-k^="${id}|"]`)) {
      if (!e.animate || sinMovimiento()) {
        e.style.opacity = '';
        continue;
      }
      const a = e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracion, delay: retraso, fill: 'both' });
      a.onfinish = () => {
        e.style.opacity = '';
        a.cancel();
      };
    }
  }

  // Un marco que parpadea alrededor de una casilla o de un bloque (y se quita al terminar).
  parpadeo(capa, caja, duracion, retraso, cuadros = PARPADEO) {
    const marco = el('rect', { x: caja.x - 3, y: caja.y - 3, width: caja.w + 6, height: caja.h + 6, rx: 4, class: 'rep-acceso' });
    marco.style.opacity = '0';
    capa.append(marco);
    if (marco.animate) {
      const a = marco.animate(cuadros, { duration: duracion, delay: retraso, fill: 'both' });
      a.onfinish = () => marco.remove();
    }
    return marco;
  }

  // ------------------------------------------------------------------ flujo de un acceso

  // Donde esta ahora una casilla de una escena (ver rutaPuntos).
  // (una casilla de la zona de datos fija: con lo que se corrio, ver aplicarZonaFija)
  absolutoDe(escena, a) {
    if (a.bloque != null) {
      const b = escena.bloques.get(a.bloque);
      const dx = b && b.fija && escena.zonaFija ? this.corrimientoFijo(escena.zonaFija.g) : 0;
      return b ? { x: b.actual.x + a.x + dx, y: b.actual.y + a.y, w: a.w, h: a.h } : null;
    }
    if (a.marco != null) {
      const m = escena.marcosG.get(a.marco);
      return m ? { x: a.x, y: a.y + m.actual.y, w: a.w, h: a.h } : null;
    }
    return a;
  }

  // Sobre la figura del paso anterior (todavia como estaba), por cada acceso: un destello que viaja por la
  // flecha del puntero hasta lo que alcanza, y esa casilla se resalta un instante. En un acceso de dos
  // saltos (**pp) el destello pasa por el puntero del medio. Devuelve lo que dura (0 si no hay nada que ver).
  // Mientras tanto la figura nueva queda esperando: se la pone cuando termina.
  // Si el paso evaluo una condicion ("condicion": { texto, valor }), se ve la pregunta (un rotulo con la condicion), las
  // casillas que se leen (con borde discontinuo) y, despues de una pausa para leer, la respuesta.
  iniciarFlujo(previa, accesos, u, escena, condicion = null, muestra = null, indices = []) {
    const dFlecha = 0.8 * u;
    const dResalte = 0.5 * u;
    const clon = previa.svg.cloneNode(true);
    // Los velos de un fundido que ya termino no se copian: la figura anterior se ve como quedo.
    // (tampoco las direcciones que mostro el paso anterior, si todavia no se habian ido)
    for (const e of clon.querySelectorAll('.rep-fundido, .rep-fundido-bloque, .rep-acceso:not(.rep-consulta), .rep-direccion-leida')) e.remove();
    // Lo que cambio en el paso anterior (en ambar) ya no es novedad: en este paso se ve con el color de siempre.
    for (const g of clon.querySelectorAll('.rep-flecha-g.rep-nueva')) {
      g.classList.remove('rep-nueva');
      for (const p of g.querySelectorAll('[marker-end="url(#rep-punta-nueva)"]')) p.setAttribute('marker-end', 'url(#rep-punta)');
      for (const p of g.querySelectorAll('[marker-end$="-gruesa)"]')) p.setAttribute('marker-end', p.getAttribute('marker-end').replace('-gruesa)', ')'));
    }
    for (const g of clon.querySelectorAll('.rep-flecha-g.rep-reescrita')) {
      g.classList.remove('rep-reescrita');
      for (const p of g.querySelectorAll('[marker-end="url(#rep-punta-reescrita)"]')) p.setAttribute('marker-end', 'url(#rep-punta)');
    }
    for (const e of clon.querySelectorAll('.rep-etiqueta-nueva')) e.classList.remove('rep-etiqueta-nueva');
    for (const e of clon.querySelectorAll('.rep-celda.rep-cambio')) e.classList.remove('rep-cambio');
    // Tampoco lo es el grosor 3 de una flecha que se retiro o que acababa de pasar a rojo: vuelven al grosor de siempre
    // (con una transicion corta, antes de que empiece el recorrido) y conservan su color.
    const gruesas = [...clon.querySelectorAll('.rep-flecha-g.rep-retirada, .rep-flecha-g.rep-roja-nueva')];
    for (const g of gruesas) {
      g.classList.remove('rep-retirada', 'rep-roja-nueva');
      for (const trazo of g.querySelectorAll('.rep-flecha')) {
        const marca = trazo.getAttribute('marker-end');
        if (marca && marca.endsWith('-gruesa)')) trazo.setAttribute('marker-end', marca.replace('-gruesa)', ')'));
        if (trazo.animate) trazo.animate([{ strokeWidth: '3px' }, { strokeWidth: '1.6px' }], { duration: 0.2 * u, easing: 'ease-out' });
      }
    }
    // Si algun acceso recorre una flecha, todas arrancan atenuadas (una entrada breve) y cada una se enciende, con su destello,
    // cuando le toca, y sigue encendida: queda el rastro de lo que intervino. Sin flechas que recorrer no se atenua nada.
    const grupos = new Map();
    for (const g of clon.querySelectorAll('.rep-flecha-g')) grupos.set(g.getAttribute('data-k'), g);
    const conFlecha = accesos.some((h) => h.de && grupos.has(clave(h.de.a, h.de.ruta)));
    // Si el paso anterior era la pregunta de una condicion, las flechas que no intervienen ya estan atenuadas y las
    // que intervienen a la vista: no se vuelve a atenuar todo (se veria un parpadeo).
    const enFoco = previa.svg.classList.contains('rep-foco-pregunta');
    const entrada = enFoco ? 0 : 0.2 * u;
    if (conFlecha && !enFoco) {
      for (const g of grupos.values()) if (g.animate) g.animate([{ opacity: 1 }, { opacity: ATENUADO }], { duration: entrada, fill: 'both' });
    }
    const encendidas = new Set();
    const encender = (h, cuando) => {
      const k = clave(h.de.a, h.de.ruta);
      const g = grupos.get(k);
      if (!conFlecha || enFoco || !g || encendidas.has(k)) return;
      encendidas.add(k);
      if (g.animate) g.animate([{ opacity: ATENUADO }, { opacity: 1 }], { duration: 0.2 * u, delay: cuando, fill: 'both' });
    };
    const capa = el('g');
    clon.append(capa);
    let t = Math.max(conFlecha ? entrada : 0, gruesas.length ? 0.2 * u : 0);
    // Deja encendido un resalte de un recorrido (la casilla de destino) un rato mas.
    const extender = (ultimo, extra) => {
      const { marco, animacion, delay, duracion } = ultimo;
      animacion.cancel();
      const largo = duracion + extra;
      const borde = (0.25 * duracion) / largo;
      marco.animate([{ opacity: 0 }, { opacity: 1, offset: borde }, { opacity: 1, offset: 1 - borde }, { opacity: 0 }], { duration: largo, delay, fill: 'both' });
      this.destello = { fin: delay + largo, meseta: delay + largo * (1 - borde) };
    };
    // El ultimo resalte de un recorrido: si es el de la casilla donde se va a guardar una copia (despues de mostrar lo
    // que se guarda), queda encendido una pausa corta antes de que se dibuje la flecha nueva.
    let ultimoResalte = null;
    const hayCopia = accesos.some((h) => h.tipo === 'copia' || h.tipo === 'valor');
    // Una copia termina resaltando la casilla que recibe el valor (si no la resalto ya el recorrido hasta ella).
    let pendientePara = null;
    const resaltadas = new Set();
    // "dura": lo que dura el resalte (una condicion con brillo lo alarga hasta lo que dura el brillo, para que terminen juntos).
    const pulso = (casilla, consulta = false, dura = dResalte) => {
      const marco = el('rect', { x: casilla.x - 3, y: casilla.y - 3, width: casilla.w + 6, height: casilla.h + 6, rx: 4, class: 'rep-acceso' + (consulta ? ' rep-consulta' : '') });
      marco.style.opacity = '0';
      capa.append(marco);
      if (marco.animate) {
        const animacion = marco.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
          { duration: dura, delay: t, fill: 'both' }
        );
        ultimoResalte = { marco, animacion, delay: t, duracion: dura };
      }
      this.destello = { fin: t + dura, meseta: t + 0.75 * dura };
      t += dura;
    };
    // Antes de resaltar la casilla de un elemento de un arreglo (v[i]), su indice (el numero que esta debajo) se marca un instante: es lo que
    // dice cual es dentro del arreglo, sobre todo cuando la flecha llega al primero y se toca otro. Con matrices se marcan los dos indices.
    const dIndice = 0.5 * u;
    const marcados = new Set(); // las casillas cuyo indice ya se marco en este recorrido
    const origenes = new Map(indices.map((x) => [clave(x.a, x.ruta), x.de]));
    const pulsoDeIndice = (objetivo) => {
      if (!this.ayudas.resaltarIndice || !objetivo || !objetivo.ruta || sinMovimiento()) return;
      if (marcados.has(clave(objetivo.a, objetivo.ruta))) return;
      // Antes del indice, se expande el valor de las variables de las que sale (i en v[i], n en v[n - 1]); en una condicion ya se hizo al
      // comienzo (con las demas variables que se leen).
      if (!condicion) {
        const celdasFuente = [];
        for (let n = 1; n <= objetivo.ruta.length; n++) celdasFuente.push(...(origenes.get(clave(objetivo.a, objetivo.ruta.slice(0, n))) || []));
        const fuentes = celdasFuente.map((c) => clave(c.a, c.ruta));
        if (fuentes.length && this.brillar({ svg: clon }, fuentes, t, dIndice)) {
          this.anotar(t, `Se expande el valor de ${celdasFuente.map((c) => this.nombreCelda(previa, c.a, c.ruta)).join(' y ')}, de donde sale el índice`);
          this.destello = { fin: t + dIndice, meseta: t + 0.7 * dIndice };
          t += dIndice;
        }
      }
      if (!this.pulsarIndice(clon, objetivo, t, dIndice)) return;
      marcados.add(clave(objetivo.a, objetivo.ruta));
      const indice = objetivo.ruta[objetivo.ruta.length - 1];
      this.anotar(t, `Se marca el índice ${indice}${typeof indice === 'number' ? ' de ' + this.nombreCelda(previa, objetivo.a, objetivo.ruta.slice(0, -1)).replace(/^el /, '') : ''}`);
      this.destello = { fin: t + dIndice, meseta: t + 0.7 * dIndice };
      t += dIndice;
    };
    const resaltarDestino = () => {
      if (!pendientePara) return;
      const pendiente = pendientePara;
      const k = clave(pendiente.a, pendiente.ruta);
      pendientePara = null;
      if (resaltadas.has(k)) return;
      const ancla = previa.anclas && previa.anclas.get(k);
      const casilla = ancla ? this.absolutoDe(previa, ancla) : null;
      if (casilla) {
        pulsoDeIndice(pendiente);
        this.anotar(t, `Se resalta ${this.nombreCelda(previa, pendiente.a, pendiente.ruta)}, que va a recibir el valor`);
        pulso(casilla);
      }
    };
    // El rotulo de la condicion (si hay uno) y su detalle: las etapas en que pasa por la condicion con los valores puestos y las cuentas hechas.
    let r = null;
    let pregunta = null;
    let detalle = null;
    if (condicion && !this.sinRotulo) {
      // La respuesta no ocupa lugar hasta que le toca aparecer: el rotulo se ensancha recien entonces, no mientras corre el flujo.
      r = this.crearRotulo(condicion.completo || condicion.texto, condicion.valor, false, null, condicion.casos || null);
      pregunta = r.caja;
      detalle = this.ayudas.detalleCondiciones && condicion.pasos && condicion.partes && condicion.pasos.length > 1 ? condicion.pasos : null;
    }
    // La leyenda del 0 y el 1 (solo mientras se ve un numero suelto como operando de && o ||) y la nota del cortocircuito.
    let leyendaVista = false;
    const poner = (nodo, texto, cuando) => {
      tiempo.esperar(() => {
        nodo.textContent = texto || '';
        nodo.hidden = !texto;
      }, cuando);
    };
    // Una etapa del detalle: el rotulo cambia (lo que cambia emerge, ver textoPorPartes) y se queda dos unidades.
    const etapa = (i, texto) => {
      this.anotar(t, texto);
      this.cambiarPartes(r.texto, condicion.partes[i], t, u, r.antes, r.despues);
      // (un switch: en la ultima etapa, cuando lo que evalua llega a su numero, los case que son constantes de un enumerado pasan al suyo)
      if (condicion.casos && i === detalle.length - 1) {
        const halo = getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6';
        for (const f of r.fichas) if (f.caso.n) textoPorPartes(f.letra, [{ t: f.caso.n, antes: f.caso.t, nuevo: true, nombre: f.caso.t }], t, u, { antes: '', despues: '', halo });
      }
      const leyenda = hayNumeroLogico(condicion.partes[i]);
      if (leyenda !== leyendaVista) {
        poner(r.leyenda, leyenda ? LEYENDA_LOGICA : '', t + 0.6 * u);
        leyendaVista = leyenda;
      }
      t += 2 * u;
    };
    // Las etapas de la condicion simple "j" (todas, si la condicion no es compuesta) y, si ella decidio el resultado, la nota del cortocircuito.
    const etapasDe = (j, ultimo) => {
      const gruposDePaso = condicion.grupoDePaso;
      for (let i = 1; i < detalle.length; i++) {
        if ((gruposDePaso ? gruposDePaso[i] : ultimo) !== j) continue;
        if (condicion.casos) etapa(i, `Se resuelve el valor del switch: ${detalle[i]}`);
        else etapa(i, i === 1 ? `Se ponen los valores en la condición: ${detalle[i]}` : `Se resuelve la condición: ${detalle[i]}`);
      }
      const corto = (condicion.cortos || []).find((c) => c.ordinal === j + 1);
      if (corto) {
        // La nota tiene una etapa propia: el rotulo se queda quieto el tiempo de leerla (segun lo que dice, no menos de 2 unidades).
        const nota = notaDelCorto(corto);
        poner(r.nota, nota, t);
        this.anotar(t, `Se explica el cortocircuito: ${nota}`);
        t += Math.max(2 * u, 0.07 * u * nota.length);
      }
    };
    // Los valores que se leen para responder una condicion resplandecen primero (los punteros a un bloque no tienen texto: no
    // se ven); despues viene el recorrido por las flechas y, al final, el resultado.
    // Un puntero cuyo valor va a la pregunta (aux en aux != NULL; lista de main en *lista == NULL, no la lista que
    // solo se recorre para llegar a ella): en su casilla, en lugar del punto, aparece la direccion que guarda, la misma que se ve en el
    // rotulo, y encima de lo que senala, esa direccion; las dos resplandecen y, cuando se ve la respuesta, vuelven de a poco a como
    // estaban (ver direccionLeida). Solo si se sabe la direccion: un puntero al comienzo de un bloque o de una variable. En las dos vistas.
    const conDirecciones = Boolean(condicion) && this.ayudas.brilloCondiciones;
    const recorridas = new Set(accesos.filter((h) => h.de).map((h) => clave(h.de.a, h.de.ruta)));
    const direcciones = [];
    const mostrarDirecciones = (celdas) => {
      if (!conDirecciones) return 0;
      let n = 0;
      for (const c of celdas) {
        const k = clave(c.a, c.ruta);
        if (recorridas.has(k) || direcciones.some((x) => x.k === k)) continue;
        const punto = clon.querySelector(`circle.rep-punto[data-k="${k}"]`);
        const v = valorEnEscena(previa, c.a, c.ruta);
        const dir = direccionEnEscena(previa, v);
        if (!punto || dir == null) continue;
        direcciones.push({ k, punto, dir, v, desde: t });
        n++;
      }
      return n;
    };
    const brillarCeldas = (celdas) => {
      if (!condicion || !celdas || !celdas.length || !this.ayudas.brilloCondiciones) return;
      const claves = celdas.map((c) => clave(c.a, c.ruta));
      const conDireccion = mostrarDirecciones(celdas);
      if (this.brillar({ svg: clon }, claves, t, 0.8 * u) + conDireccion) {
        this.anotar(t, conDireccion ? 'Brillan los valores de la condición: los punteros muestran la dirección que guardan' : 'Brillan los valores de la condición');
        this.destello = { fin: t + 0.8 * u, meseta: t + 0.6 * 0.8 * u };
        t += 0.8 * u;
      }
    };
    // Recorre una lista de accesos (los de un paso, o los de una condicion simple de una condicion compuesta).
    const recorrer = (lista) => {
      // Los argumentos de una llamada (mas de tres: todos a la vez): cada resalte empieza donde empezo el primero.
      let juntoDesde = null;
      let juntoFin = 0;
      for (const h of lista) {
        if (h.junto) {
          if (juntoDesde === null) juntoDesde = t;
          else {
            juntoFin = Math.max(juntoFin, t);
            t = juntoDesde;
          }
        } else if (juntoDesde !== null) {
          t = Math.max(juntoFin, t);
          juntoDesde = null;
        }
        const copia = h.tipo === 'copia';
        const destino = previa.anclas && previa.anclas.get(copia ? this.claveDeResalte(previa, h.a.a, h.a.ruta) : clave(h.a.a, h.a.ruta));
        const casilla = destino ? this.absolutoDe(previa, destino) : null;
        if (!casilla) continue;
        const flecha = h.de ? previa.flechas.find((f) => f.claveOrigen === clave(h.de.a, h.de.ruta) && f.final) : null;
        if (h.tipo === 'vieja') {
          // La flecha que tenia el puntero que se sobrescribe destella antes de que cambie; la casilla de destino
          // sigue encendida mientras tanto (no se resalta el bloque al que apuntaba: no interviene).
          if (!flecha) continue;
          resaltarDestino();
          this.anotar(t, `Se ve la flecha que tenía ${this.nombreCelda(previa, h.de.a, h.de.ruta)} antes de cambiar`);
          encender(h, t);
          const dDestello = 0.8 * u;
          const trazo = el('path', { d: camino(this.rutaPuntos(flecha, flecha.final, previa.filas, previa)), class: 'rep-flujo' });
          trazo.style.opacity = '0';
          capa.append(trazo);
          if (trazo.animate) trazo.animate(PARPADEO, { duration: dDestello, delay: t, fill: 'both' });
          if (ultimoResalte) {
            extender(ultimoResalte, dDestello);
            ultimoResalte = null;
          }
          t += dDestello;
          continue;
        }
        if (copia) {
          // Un puntero que se copia: parpadean su flecha y lo que senala.
          ultimoResalte = null;
          pendientePara = h.para;
          const dParpadeo = 0.9 * u;
          // El origen de la copia (la casilla del puntero) parpadea junto con su flecha y el bloque.
          const origen = h.de && previa.anclas && previa.anclas.get(clave(h.de.a, h.de.ruta));
          const cajaOrigen = origen ? this.absolutoDe(previa, origen) : null;
          this.anotar(t, h.de ? `Se copia el puntero ${this.nombreCelda(previa, h.de.a, h.de.ruta)}: parpadean su flecha y lo que señala` : 'Se recibe el puntero que devolvió la función');
          if (cajaOrigen) this.parpadeo(capa, cajaOrigen, dParpadeo, t);
          if (flecha) {
            encender(h, t);
            const trazo = el('path', { d: camino(this.rutaPuntos(flecha, flecha.final, previa.filas, previa)), class: 'rep-flujo' });
            trazo.style.opacity = '0';
            capa.append(trazo);
            if (trazo.animate) trazo.animate(PARPADEO, { duration: dParpadeo, delay: t, fill: 'both' });
          }
          this.parpadeo(capa, casilla, dParpadeo, t);
          t += dParpadeo;
          // Termina el parpadeo y, en la casilla del puntero que se copia, aparece la direccion que guarda (y encima de lo que senala,
          // la misma). Se quedan a la vista mientras se resalta la casilla que la recibe y se dibuja su flecha (ya en la figura nueva:
          // ver pasarDireccion); despues aparece tambien en esa casilla y al final vuelven a ser puntos.
          if (h.de && h.para && this.ayudas.brilloCondiciones && !sinMovimiento()) {
            const k = clave(h.de.a, h.de.ruta);
            const punto = clon.querySelector(`circle.rep-punto[data-k="${k}"]`);
            const v = valorEnEscena(previa, h.de.a, h.de.ruta);
            const dir = direccionEnEscena(previa, v);
            if (punto && dir != null && k !== clave(h.para.a, h.para.ruta) && !direcciones.some((x) => x.k === k)) {
              direcciones.push({ k, punto, dir, v, desde: t, copia: true, para: h.para });
              this.anotar(t, `Aparece la dirección que guarda ${this.nombreCelda(previa, h.de.a, h.de.ruta)}`);
              this.destello = { fin: t + 0.8 * u, meseta: t + 0.6 * 0.8 * u };
              t += 0.8 * u;
            }
          }
          continue;
        }
        if (flecha) {
          this.anotar(t, `Se recorre la flecha de ${this.nombreCelda(previa, h.de.a, h.de.ruta)} hasta ${this.nombreCelda(previa, h.a.a, h.a.ruta)}`);
          encender(h, t);
          const puntos = this.rutaPuntos(flecha, flecha.final, previa.filas, previa);
          const largo = largoDe(puntos);
          const trozo = Math.min(28, largo * 0.4);
          const destello = el('path', { d: camino(puntos), class: 'rep-flujo' });
          destello.setAttribute('stroke-dasharray', `${trozo} ${largo + trozo}`);
          destello.style.opacity = '0';
          capa.append(destello);
          if (destello.animate) {
            destello.animate(
              [
                { strokeDashoffset: trozo, opacity: 1 },
                { strokeDashoffset: -largo, opacity: 1 },
              ],
              { duration: dFlecha, delay: t, easing: 'ease-in-out', fill: 'both' }
            );
          }
          t += dFlecha;
        }
        pulsoDeIndice(h.a);
        if (h.tipo === 'valor') {
          // Se copia el valor de una casilla en otra: primero se resalta el origen.
          pendientePara = h.para;
          if (!flecha) this.anotar(t, `Se lee el valor de ${this.nombreCelda(previa, h.a.a, h.a.ruta)}`);
          pulso(casilla);
          continue;
        }
        resaltadas.add(clave(h.a.a, h.a.ruta));
        if (!flecha) this.anotar(t, `${h.tipo === 'elemento' || h.tipo === 'campo' ? 'Se accede a' : 'Se lee'} ${this.nombreCelda(previa, h.a.a, h.a.ruta)}`);
        // En una condicion, el valor de la casilla a la que se llego siguiendo un puntero (p->dato, *p) tambien resplandece.
        let brilla = condicion && (h.de || h.tipo === 'elemento' || h.tipo === 'campo') && this.ayudas.brilloCondiciones ? this.brillar({ svg: clon }, [clave(h.a.a, h.a.ruta)], t, 0.8 * u) : 0;
        if (condicion && (h.de || h.tipo === 'elemento' || h.tipo === 'campo')) brilla += mostrarDirecciones([h.a]);
        pulso(casilla, Boolean(h.cond), brilla ? 0.8 * u : dResalte);
      }
      if (juntoDesde !== null) t = Math.max(juntoFin, t);
      resaltarDestino();
      if (hayCopia && ultimoResalte) {
        extender(ultimoResalte, 0.3 * u);
        t += 0.3 * u;
      }
    };
    // Una condicion compuesta se recorre condicion simple por condicion simple, en el orden de C: las casillas que lee, sus accesos y sus
    // etapas del detalle; una condicion simple, o cualquier otro paso, todo junto.
    const porGrupos = Boolean(condicion && condicion.grupos && condicion.grupos.length > 1);
    if (porGrupos) {
      condicion.grupos.forEach((g, j) => {
        brillarCeldas(g.celdas);
        recorrer(accesos.filter((h) => (h.g === undefined ? 0 : h.g) === j));
        if (r && detalle) etapasDe(j, condicion.grupos.length - 1);
      });
    } else {
      brillarCeldas(condicion && condicion.celdas);
      recorrer(accesos);
    }
    // Los valores que acaba de mostrar un printf: sus casillas se encienden en violeta, quedan un rato y se apagan (el texto de
    // la consola se resalta a la vez: ver alMuestra).
    if (muestra && muestra.celdas.length) {
      // (una lectura que no pasa por la cinta de la entrada, porque no se ve, dura menos: ver factorLectura)
      const dura = (muestra.lectura ? this.factorLectura : 1) * 2 * u;
      let hay = false;
      for (const celda of muestra.celdas) {
        const ancla = previa.anclas && previa.anclas.get(clave(celda.a, celda.ruta));
        const caja = ancla ? this.absolutoDe(previa, ancla) : null;
        if (!caja) continue;
        hay = true;
        const marco = el('rect', { x: caja.x - 3, y: caja.y - 3, width: caja.w + 6, height: caja.h + 6, rx: 4, class: 'rep-acceso rep-muestra' });
        marco.style.opacity = '0';
        capa.append(marco);
        if (marco.animate) {
          marco.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: dura, delay: t, fill: 'both' });
        }
      }
      if (hay) {
        this.anotar(t, 'Se muestran en la consola los valores impresos');
        if (this.alMuestra) this.alMuestra(t, t + dura, muestra);
        t += dura;
      }
    }
    // La respuesta de una condicion: el rotulo con la pregunta (que ya se veia en el paso anterior) se completa con
    // "verdadero" o "falso" despues de los accesos que haya, y se deja un momento a la vista.
    let tRespuesta = null;
    if (r) {
      if (detalle && !porGrupos) etapasDe(0, 0);
      tRespuesta = t;
      const elegido = condicion.casos ? condicion.casos.lista[condicion.casos.elegido] : null;
      this.anotar(t, condicion.casos ? (elegido ? `Entra en el case ${elegido.t}` : 'No entra en ningún case') : `La condición da ${condicion.valor ? 'verdadero' : 'falso'}`);
      if (r.recorrerCasos) {
        // (un switch: la flecha y el recorrido por los case; despues, un momento a la vista)
        t += r.recorrerCasos(t + 30, u, getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6') + 0.8 * u;
      } else {
        tiempo.cancelar(this.relojRespuesta);
        this.relojRespuesta = tiempo.esperar(() => {
          r.respuesta.hidden = false;
          r.caja.querySelector('.rep-pregunta').classList.add(condicion.valor ? 'rep-pregunta-si' : 'rep-pregunta-no');
          this.llamarLaAtencion(r.caja, 0, false);
          if (r.respuesta.animate) r.respuesta.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 0.2 * u, fill: 'both' });
        }, t + 30);
        // (con el detalle, la respuesta se deja mas tiempo a la vista: el rotulo explica lo que se acaba de resolver)
        t += detalle ? 1.5 * u : 0.8 * u;
      }
    }
    const leidas = direcciones.filter((x) => !x.copia);
    if (leidas.length) {
      const vuelta = 0.6 * u;
      const desdeVuelta = tRespuesta ?? t;
      this.anotar(desdeVuelta, 'Las direcciones vuelven a ser puntos');
      t = Math.max(t, desdeVuelta + vuelta);
      const rotuladas = new Set();
      for (const x of leidas) this.direccionLeida(clon, previa, capa, x, desdeVuelta, vuelta, u, rotuladas);
    }
    // (las de una copia se quedan hasta el final del recorrido: siguen en la figura nueva, ver pasarDireccion)
    this.direccionesCopiadas = direcciones.filter((x) => x.copia);
    if (this.direccionesCopiadas.length) {
      const rotuladas = new Set();
      for (const x of this.direccionesCopiadas) this.direccionLeida(clon, previa, capa, x, t + 0.1 * u, 0, u, rotuladas, escena);
    }
    if (!t) return 0;
    const total = t + 0.1 * u;
    // El flujo termina un poco despues de su ultimo resalte: lo que sigue (la figura nueva) empieza en "total".
    if (this.destello && Math.abs(this.destello.fin - t) < 1) this.destello.fin = total;
    this.contenedor.replaceChildren(clon);
    this.aplicarZonaFija();
    if (pregunta) this.ponerRotulo(pregunta);
    this.flujoActivo = { svg: escena.svg, temporizador: tiempo.esperar(() => this.terminarFlujo(), total) };
    return total;
  }

  // La figura nueva reemplaza a la del paso anterior, que se mostraba mientras corria el flujo.
  terminarFlujo() {
    const f = this.flujoActivo;
    if (!f) return;
    this.flujoActivo = null;
    tiempo.cancelar(f.temporizador);
    this.contenedor.replaceChildren(f.svg);
    this.aplicarZonaFija();
    if (this.nodoFijo) this.ponerRotulo(this.nodoFijo);
    // (lo que se quiso seguir mientras se veia la figura anterior)
    const pendiente = this.seguirPendiente;
    this.seguirPendiente = null;
    if (pendiente) this.seguirAccion(pendiente);
  }

  // (vista simplificada) Una variable que ya no se va a usar: lo que se dibujo en su pieza pasa a un grupo atenuado, del mismo tamaño.
  // "recien": se retira en este paso, y se atenua de a poco.
  atenuarPieza(g, recien) {
    const cuerpo = el('g', { class: 'rep-retirada' });
    cuerpo.append(...g.childNodes);
    g.append(cuerpo);
    if (recien && !sinMovimiento() && cuerpo.animate) cuerpo.animate([{ opacity: 1 }, { opacity: 0.4 }], { duration: 600, easing: 'ease-in-out' });
  }

  // El rotulo de una condicion: "¿ condicion ?" y, si ya se sabe, "→ verdadero" o "→ falso" (visible o por aparecer).
  // Con "detalle" ({ partes, cortos }) el texto se arma con las partes de la ultima etapa (los operandos de && y || con su color) y se
  // ven la leyenda del 0 y el 1 y la nota del cortocircuito que correspondan.
  // El de un switch ("casos": { lista: [{ t, n }], elegido, numeros }): "¿ lo que evalua ? →" y los valores de los case en fila (con
  // sus numeros, si "numeros"); la respuesta resalta el que coincide y atenua los demas o, si no coincide ninguno (y no hay default),
  // los atenua todos y termina en una ✗ (ver recorrerCasos).
  crearRotulo(texto, valor, visible = true, detalle = null, casos = null) {
    const antes = '¿ ';
    const despues = ' ?';
    const caja = document.createElement('div');
    caja.className = 'rep-pregunta-g';
    caja.setAttribute('aria-hidden', 'true');
    const rotulo = document.createElement('span');
    rotulo.className = 'rep-pregunta';
    const letras = document.createElement('span');
    letras.className = 'rep-pregunta-texto';
    if (detalle) {
      letras.append(document.createTextNode(antes));
      for (const p of detalle.partes) {
        if (!p.logico && !p.nombre) letras.append(document.createTextNode(p.t));
        else {
          const parte = document.createElement('span');
          parte.className = 'rep-pregunta-parte' + (p.logico ? ' rep-logico-' + p.logico : '');
          escribirParte(parte, p.t, p.nombre);
          letras.append(parte);
        }
      }
      letras.append(document.createTextNode(despues));
    } else letras.textContent = antes + texto + despues;
    rotulo.append(letras);
    // (un switch: despues de la pregunta, una flecha y los valores de los case en fila; pasan a otro renglon si no entran)
    const fichas = [];
    let flecha = null;
    let cruz = null;
    if (casos) {
      flecha = document.createElement('span');
      flecha.className = 'rep-switch-flecha';
      flecha.textContent = '→';
      rotulo.append(flecha);
      const fila = document.createElement('span');
      fila.className = 'rep-casos';
      for (const c of casos.lista) {
        const ficha = document.createElement('span');
        ficha.className = 'rep-caso' + (c.t === 'default' ? ' rep-caso-default' : '');
        const letra = document.createElement('span');
        letra.className = 'rep-caso-texto';
        if (casos.numeros && c.n) escribirParte(letra, c.n, c.t);
        else letra.textContent = c.t;
        ficha.append(letra);
        fila.append(ficha);
        fichas.push({ ficha, letra, caso: c });
      }
      cruz = document.createElement('span');
      cruz.className = 'rep-caso-ninguno';
      cruz.textContent = '✗';
      cruz.hidden = true;
      fila.append(cruz);
      rotulo.append(fila);
    }
    // Dos avisos debajo de la condicion, escondidos hasta que corresponden.
    const leyenda = document.createElement('span');
    leyenda.className = 'rep-pregunta-aviso';
    const nota = document.createElement('span');
    nota.className = 'rep-pregunta-aviso';
    leyenda.hidden = !(detalle && hayNumeroLogico(detalle.partes));
    leyenda.textContent = leyenda.hidden ? '' : LEYENDA_LOGICA;
    const corto = detalle && detalle.cortos && detalle.cortos.length ? detalle.cortos[detalle.cortos.length - 1] : null;
    nota.hidden = !corto;
    nota.textContent = corto ? notaDelCorto(corto) : '';
    const respuesta = document.createElement('span');
    respuesta.className = 'rep-pregunta-resp ' + (valor ? 'rep-si' : 'rep-no');
    // (un switch: se resalta el valor que coincide y los demas se atenuan; si no coincide ninguno, se atenuan todos y aparece la ✗)
    const marcarCaso = () => {
      const elegida = fichas[casos.elegido];
      for (const f of fichas) if (f !== elegida) f.ficha.classList.add('rep-caso-descartado');
      if (elegida) elegida.ficha.classList.add('rep-caso-elegido');
      else cruz.hidden = false;
      rotulo.classList.add(elegida ? 'rep-pregunta-si' : 'rep-pregunta-no');
    };
    // El recorrido de un switch, desde "cuando" (ms): un destello cruza la flecha y pasa por los case en orden (cada uno se ilumina un
    // instante y, si no es el que coincide, queda atenuado) hasta el que coincide; si no coincide ninguno, sigue hasta default o, sin
    // default, quedan todos atenuados y aparece la ✗. Todo el recorrido dura a lo sumo 2,4 unidades. Devuelve lo que dura.
    const recorrerCasos = (cuando, u, halo) => {
      if (sinMovimiento() || !rotulo.animate) {
        tiempo.esperar(marcarCaso, cuando);
        return 0.3 * u;
      }
      const elegida = fichas[casos.elegido];
      const comunes = fichas.filter((f) => f.caso.t !== 'default');
      const porDefault = Boolean(elegida) && !comunes.includes(elegida);
      const visitadas = elegida && !porDefault ? comunes.slice(0, comunes.indexOf(elegida) + 1) : [...comunes, ...(porDefault ? [elegida] : [])];
      const dFlecha = 0.5 * u;
      const dCaso = Math.min(0.45 * u, (2.4 * u) / Math.max(1, visitadas.length));
      const brillo = `color-mix(in srgb, ${halo} 40%, transparent)`;
      tiempo.esperar(() => {
        flecha.animate([{ transform: 'scale(1)' }, { color: halo, transform: 'scale(1.6)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: dFlecha, easing: 'ease-in-out' });
      }, cuando);
      let t = cuando + dFlecha;
      for (const f of visitadas) {
        tiempo.esperar(() => {
          f.ficha.animate([{ transform: 'scale(1)' }, { backgroundColor: brillo, transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: dCaso, easing: 'ease-in-out' });
        }, t);
        if (f !== elegida) tiempo.esperar(() => f.ficha.classList.add('rep-caso-descartado'), t + dCaso);
        t += dCaso;
      }
      tiempo.esperar(marcarCaso, t);
      return t - cuando + 0.2 * u;
    };
    if (casos) {
      respuesta.hidden = true;
      if (valor != null && visible) marcarCaso();
    } else if (valor === undefined || valor === null) respuesta.hidden = true;
    else {
      respuesta.textContent = valor ? ' → ✓ verdadero' : ' → ✗ falso';
      respuesta.hidden = !visible;
      // El borde (y el fondo de la franja) toman el color del resultado cuando se sabe.
      if (visible) rotulo.classList.add(valor ? 'rep-pregunta-si' : 'rep-pregunta-no');
    }
    rotulo.append(respuesta, leyenda, nota);
    caja.append(rotulo);
    return { caja, respuesta, texto: letras, leyenda, nota, antes, despues, fichas, ...(casos ? { recorrerCasos } : {}) };
  }

  // El texto del rotulo de una condicion pasa a las "partes" de un paso (ver textoPorPartes).
  cambiarPartes(nodo, partes, cuando, u, antes = '¿ ', despues = ' ?') {
    textoPorPartes(nodo, partes, cuando, u, { antes, despues, halo: getComputedStyle(this.contenedor).getPropertyValue('--acento').trim() || '#3b82f6' });
  }

  // Donde queda una casilla cuando termina el paso (ver absolutoDe).
  // ("conCorrimiento" en falso: sin lo que se corrio la zona de datos fija, para dibujar adentro de ella)
  absolutoFinal(escena, a, conCorrimiento = true) {
    if (a.bloque != null) {
      const b = escena.bloques.get(a.bloque);
      const dx = conCorrimiento && b && b.fija && escena.zonaFija ? this.corrimientoFijo(escena.zonaFija.g) : 0;
      return b ? { x: b.hasta.x + a.x + dx, y: b.hasta.y + a.y, w: a.w, h: a.h } : null;
    }
    if (a.marco != null) {
      const m = escena.marcosG.get(a.marco);
      return m ? { x: a.x, y: a.y + m.hasta.y, w: a.w, h: a.h } : null;
    }
    return a;
  }

  // Lo que se ve fijo mientras se esta en este paso: la pregunta de una condicion (el rotulo y las casillas que se
  // leen, con borde discontinuo; aparecen cuando termina la animacion del paso, "retraso") o, en el paso siguiente,
  // el rotulo con la respuesta.
  fijarEstado(foto, retraso, adelante = false) {
    this.nodoFijo = null;
    const escena = this.escena;
    if (!escena || (!foto.pregunta && !foto.condicion)) return;
    const aparecer = (e) => {
      if (retraso > 0 && e.animate) {
        e.style.opacity = '0';
        e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: retraso, fill: 'both' });
      }
    };
    let nodo = null;
    if (foto.pregunta) {
      if (!this.sinRotulo) {
        nodo = this.crearRotulo(foto.pregunta.completo || foto.pregunta.texto, null, true, null, foto.pregunta.casos ? { lista: foto.pregunta.casos } : null).caja;
        // Al avanzar, el rotulo llama la atencion: baja desde arriba y destella (al terminar la animacion del paso).
        if (adelante) this.llamarLaAtencion(nodo, retraso, true);
        else aparecer(nodo);
      }
      // Las flechas que no intervienen en la pregunta se atenuan cuando termina la animacion del paso.
      if (this.enfoquePregunta) {
        const svg = escena.svg;
        if (retraso > 0) this.finEnfoque = tiempo.esperar(() => svg.classList.add('rep-foco-pregunta'), retraso);
        else svg.classList.add('rep-foco-pregunta');
      }
      for (const c of foto.pregunta.celdas) {
        const ancla = escena.anclas.get(clave(c.a, c.ruta));
        // (la de una casilla de la zona de datos va adentro de ella: asi sigue a la casilla si se desplaza la figura)
        const bloque = ancla && ancla.bloque != null ? escena.bloques.get(ancla.bloque) : null;
        const enFija = Boolean(bloque && bloque.fija && escena.zonaFija);
        const caja = ancla ? this.absolutoFinal(escena, ancla, !enFija) : null;
        if (!caja) continue;
        const marco = el('rect', { x: caja.x - 3, y: caja.y - 3, width: caja.w + 6, height: caja.h + 6, rx: 4, class: 'rep-acceso rep-consulta' });
        (enFija ? escena.zonaFija.capa : escena.capaResalte).append(marco);
        aparecer(marco);
      }
    } else if (!this.sinRotulo) {
      // Con el detalle de las condiciones, el rotulo de la respuesta dice la condicion ya resuelta (la que se vio al final de la animacion).
      const pasos = this.ayudas.detalleCondiciones && foto.condicion.pasos && foto.condicion.pasos.length > 1 ? foto.condicion.pasos : null;
      const detalle = pasos && foto.condicion.partes ? { partes: foto.condicion.partes[pasos.length - 1], cortos: foto.condicion.cortos } : null;
      const casos = foto.condicion.casos ? { ...foto.condicion.casos, numeros: Boolean(pasos) } : null;
      nodo = this.crearRotulo(pasos ? pasos[pasos.length - 1] : foto.condicion.completo || foto.condicion.texto, foto.condicion.valor, true, detalle, casos).caja;
    }
    this.nodoFijo = nodo;
    // Si el paso muestra todavia la figura anterior (el recorrido previo), el rotulo se pone cuando termina.
    if (nodo && !this.flujoActivo) this.ponerRotulo(nodo);
  }

  // El rotulo de una condicion llama la atencion: llega desde la izquierda como un resorte (se pasa, vuelve, rebota dos veces y
  // queda fijo) y despues su borde destella una vez ("entrada"); si ya estaba (llega la respuesta), un empujon corto. Con
  // "retraso" ms de demora y sin movimiento reducido.
  // Una animacion de CSS empieza cuando el elemento entra en la pagina, y el rotulo puede entrar despues de lo previsto (si
  // antes corre el recorrido por las flechas): por eso se anota cuando tiene que empezar y la demora se calcula al ponerlo.
  llamarLaAtencion(caja, retraso, entrada) {
    if (sinMovimiento()) return;
    caja.atencion = { cuando: tiempo.ahora() + retraso, entrada };
    if (caja.isConnected) this.empezarAtencion(caja);
  }

  empezarAtencion(caja) {
    const a = caja.atencion;
    if (!a) return;
    caja.atencion = null;
    const espera = Math.max(0, a.cuando - tiempo.ahora());
    const rotulo = caja.querySelector('.rep-pregunta');
    if (a.entrada) {
      caja.classList.add('rep-pregunta-entra');
      caja.style.animationDelay = espera + 'ms';
    }
    if (rotulo) {
      // Al entrar: el resorte del rotulo y, cuando queda quieto (1,1 s), un destello suave. Si ya estaba (llega la respuesta
      // y se ensancha): un empujon corto.
      rotulo.classList.remove('rep-pregunta-llama', 'rep-pregunta-empuja');
      rotulo.style.animationDelay = espera + (a.entrada ? 1100 : 0) + 'ms';
      void rotulo.offsetWidth; // reinicia la animacion si ya estaba
      rotulo.classList.add(a.entrada ? 'rep-pregunta-llama' : 'rep-pregunta-empuja');
    }
  }

  // El rotulo de una condicion va en la franja reservada arriba de la figura (pantallas grandes: ahi no tapa nada y queda
  // cerca del codigo) y, si no hay franja a la vista, flotando arriba de la figura.
  // El rotulo con la respuesta de una condicion se retira (con un fundido) cuando el cursor pasa a la linea siguiente: el reproductor lo
  // pide al terminar la animacion de ese paso.
  retirarRotulo(ms = 250) {
    const n = this.nodoFijo;
    if (!n || !n.isConnected) return;
    this.nodoFijo = null;
    const quitar = () => n.remove();
    if (!n.animate || sinMovimiento() || ms <= 0) quitar();
    else n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both' }).onfinish = quitar;
  }

  ponerRotulo(nodo) {
    this.empezarAtencion(nodo); // antes de ponerlo: la animacion empieza al entrar en la pagina
    if (this.franja && this.franja.offsetParent !== null) this.franja.replaceChildren(nodo);
    else this.contenedor.prepend(nodo);
  }

  // Las ayudas visuales que se pueden apagar: { brilloCopias }. Valen desde el proximo paso que se muestre.
  fijarAyudas(ayudas) {
    this.ayudas = { ...this.ayudas, ...ayudas };
  }

  // Los nombres de las flechas (de las que salen de una variable) se ven siempre, o solo al senalarlas.
  fijarNombres(si) {
    this.mostrarNombres = Boolean(si);
    if (this.svg) this.svg.classList.toggle('rep-con-nombres', this.mostrarNombres);
  }

  // La escala del dibujo. "ajustar": que entre en el ancho (y en el alto, si "alto"), hasta
  // 1,5 veces su tamano natural y sin bajar de 0,7 (mas chico no se lee: se desplaza). "fijo": "zoom" veces.
  fijarEscala(opciones) {
    this.escalaModo = { ...this.escalaModo, ...opciones };
    this.aplicarEscala();
  }

  // (vista abstracta) El ancho en que se acomodan las filas: el del lugar que tiene la figura, a la escala de ahora (al ajustar, 1: la figura
  // ocupa todo el ancho y las filas se cortan donde termina). Sin lugar medible (fuera de la pagina), 560.
  anchoDisponible() {
    const cw = this.contenedor.clientWidth;
    if (!cw) return 560;
    const k = this.escalaModo.modo === 'ajustar' ? 1 : this.escalaModo.zoom || 1;
    return Math.max(300, (cw - 14) / k);
  }

  aplicarEscala() {
    const svg = this.svg;
    if (!svg) return;
    // La vista abstracta se acomoda al ancho: si cambio (se giro el celular, se agrando la ventana, se cambio el zoom), se vuelve a dibujar el
    // paso, sin animacion.
    const escena = this.escena;
    if (escena.vista === 'abstracta' && escena.anchoDisponible && this.dibujada && !this.reacomodando && Math.abs(this.anchoDisponible() - escena.anchoDisponible) > 24) {
      this.reacomodando = true;
      try {
        this.escena = null;
        this.mostrar(this.dibujada.foto, this.dibujada.anterior, { animar: false });
      } finally {
        this.reacomodando = false;
      }
      return;
    }
    const [, , nw, nh] = svg.getAttribute('viewBox').split(' ').map(Number);
    const { modo, zoom, alto } = this.escalaModo;
    let k = zoom;
    if (modo === 'ajustar') {
      k = Math.min((this.contenedor.clientWidth - 14) / nw, 1.5);
      if (alto && this.contenedor.clientHeight > 40) k = Math.min(k, (this.contenedor.clientHeight - 14) / nh);
      k = Math.max(k, 0.7);
    }
    if (!(k > 0)) k = 1;
    svg.setAttribute('width', nw * k);
    svg.setAttribute('height', nh * k);
    this.escalaActual = k;
    this.aplicarZonaFija();
  }

  // (vista simplificada) Cuanto se corre la zona de datos (en unidades del dibujo) para que parezca fija: lo que se desplazo la figura de
  // costado, si se la puede fijar (ninguna flecha llega a ella: ver construir) y entra a lo ancho en la vista; si no, nada.
  corrimientoFijo(g) {
    return this.seFija(g) ? this.contenedor.scrollLeft / (this.escalaActual || 1) : 0;
  }

  seFija(g) {
    return Boolean(g) && g.getAttribute('data-libre') === '1' && Number(g.getAttribute('data-ancho')) * (this.escalaActual || 1) <= this.contenedor.clientWidth;
  }

  // (vista simplificada) La zona de datos (las variables que no son punteros) acompana el desplazamiento horizontal de la figura: al recorrer
  // un arreglo largo, las variables siguen a la vista. Se aplica a cada dibujo que este en la figura (tambien la copia del paso anterior).
  aplicarZonaFija() {
    for (const g of this.contenedor.querySelectorAll('g.rep-zona-fija')) {
      const dx = this.corrimientoFijo(g);
      if (dx) g.setAttribute('transform', `translate(${dx},0)`);
      else g.removeAttribute('transform');
    }
  }

  // El rectangulo (en la pantalla) de la casilla de una celda ({ a, ruta }) de la figura que se ve ahora, o null si no esta.
  rectaDeCelda(celda) {
    const t = this.contenedor.querySelector(`text[data-k="${clave(celda.a, celda.ruta)}"]`);
    return t ? t.getBoundingClientRect() : null;
  }

  // La figura sigue la accion: se desplaza (con el scroll del contenedor) para que lo que pasa en este paso quede a la vista: las casillas que
  // cambian, la fila o el bloque al que llega una flecha y los extremos de las flechas nuevas. Si todo junto entra, se muestra todo; si no, lo
  // ultimo (el destino). "nuevoPaso" vuelve a empezar (una figura que se desplazo a mano se deja en paz hasta el paso siguiente).
  seguirAccion({ nuevoPaso = false, suave = true } = {}) {
    if (nuevoPaso) this.tocada = false;
    const cont = this.contenedor;
    const svg = this.svg;
    if (this.tocada || !svg || !cont.clientHeight || !cont.clientWidth) return;
    // Mientras corre el flujo se ve la figura del paso anterior y la nueva todavia no esta en la pagina: no se la puede medir (todo daria 0
    // y la vista se iria arriba). Se sigue la accion apenas aparece (ver terminarFlujo).
    if (!svg.isConnected) {
      this.seguirPendiente = { suave };
      return;
    }
    if (cont.scrollHeight <= cont.clientHeight + 1 && cont.scrollWidth <= cont.clientWidth + 1) return; // entra entera: no hay nada que seguir
    const rc = cont.getBoundingClientRect();
    const aContenido = (r) => ({ x: r.left - rc.left + cont.scrollLeft, y: r.top - rc.top + cont.scrollTop, w: r.width, h: r.height });
    // Todo se mide donde QUEDA cuando termina el paso, no donde esta ahora: al empezar, las cajas todavia no se corrieron (la caja nueva esta cerrada y
    // las de abajo, en su lugar de antes), y apuntar a esa disposicion se queda corto; asi la vista ya esta bien cuando empieza la animacion.
    const escena = this.escena;
    const rs = svg.getBoundingClientRect();
    const k = this.escalaActual || 1;
    const deDibujo = (a) => ({ x: rs.left - rc.left + cont.scrollLeft + a.x * k, y: rs.top - rc.top + cont.scrollTop + a.y * k, w: a.w * k, h: a.h * k });
    // lo que falta para que el grupo (caja de la pila o bloque) de un elemento llegue a su lugar, en pixeles
    const faltaPara = (e) => {
      for (const m of escena.marcosG ? escena.marcosG.values() : []) if (m.actual && m.g.contains(e)) return { dx: 0, dy: (m.hasta.y - m.actual.y) * k };
      for (const b of escena.bloques ? escena.bloques.values() : []) if (b.actual && b.g.contains(e)) return { dx: (b.hasta.x - b.actual.x) * k, dy: (b.hasta.y - b.actual.y) * k };
      return { dx: 0, dy: 0 };
    };
    // las puntas de las flechas nuevas (de donde salen y adonde llegan)
    const puntas = [];
    for (const f of escena.flechas || []) {
      if (!f.cambio || f.retirada || !f.final || !f.final.destino) continue;
      const salida = this.absolutoFinal(escena, f.origen);
      const llegada = this.absolutoFinal(escena, f.final.destino);
      if (salida) puntas.push(deDibujo(salida));
      if (llegada) puntas.push(deDibujo({ ...llegada, x: llegada.x + (f.final.corrido || 0) }));
    }
    const margen = 14;
    // (vista simplificada) Lo de la zona de datos fija ("fija") se ve siempre de costado: solo cuenta su altura.
    const zona = escena.zonaFija && this.seFija(escena.zonaFija.g) ? escena.zonaFija.g : null;
    const caja = (lista) => {
      const y0 = Math.min(...lista.map((o) => o.y));
      const h = Math.max(...lista.map((o) => o.y + o.h)) - y0;
      const conX = lista.filter((o) => !o.fija);
      if (!conX.length) return { x: cont.scrollLeft + margen, y: y0, w: 0, h, fija: true };
      const x0 = Math.min(...conX.map((o) => o.x));
      return { x: x0, y: y0, w: Math.max(...conX.map((o) => o.x + o.w)) - x0, h };
    };
    const cabe = (c) => c.w <= cont.clientWidth - 2 * margen && c.h <= cont.clientHeight - 2 * margen;
    // las casillas que cambian
    const elementos = [...svg.querySelectorAll('.rep-celda.rep-cambio')];
    // (cada una con el nombre de su variable, a la izquierda: asi lo que se ve es "vidas" con la casilla que cambia, no solo la casilla; en
    // "sueltas", sin el nombre: la casilla de un arreglo largo, lejos de su nombre, se muestra sola antes que volver al principio)
    const sueltas = [];
    const celdas = elementos.map((e) => {
      const r = aContenido(e.getBoundingClientRect());
      const f = faltaPara(e);
      const celda = { ...r, x: r.x + f.dx, y: r.y + f.dy, fija: Boolean(zona && zona.contains(e)) };
      sueltas.push(celda);
      const grupo = e.closest('.rep-var');
      const nombre = grupo ? grupo.querySelector('.rep-nombre') : null;
      if (!nombre) return celda;
      const n = aContenido(nombre.getBoundingClientRect());
      const x0 = Math.min(celda.x, n.x + f.dx);
      return { ...celda, x: x0, w: celda.x + celda.w - x0 };
    });
    // Las cajas (de la pila o del monticulo) que aparecen en este paso, enteras; y, aunque no sean nuevas (el paso no se animo, o se llego por otro
    // camino), la caja de la pila donde cambia algo si entra en la vista: asi se ve con su titulo y con el nombre de cada variable.
    const cajas = [];
    for (const m of escena.marcosG ? escena.marcosG.values() : []) {
      const entera = deDibujo({ x: 8, y: m.hasta.y, w: m.ancho, h: m.alto });
      if (m.nuevo || (elementos.some((e) => m.g.contains(e)) && cabe(entera))) cajas.push(entera);
    }
    for (const b of escena.bloques ? escena.bloques.values() : []) if (b.nuevo && !b.celdaIndice && !b.franja) cajas.push({ ...deDibujo({ x: b.hasta.x, y: b.hasta.y, w: b.w, h: b.h + ENCABEZADO }), fija: Boolean(zona && b.fija) });
    // (vista simplificada) Las celdas de indice que aparecen o pasan a otra casilla, cada una con la casilla que senala (arriba de ella): en un
    // arreglo largo, es lo que hay que ver, mas que la variable del indice (que suele quedar lejos, al principio).
    const indices = [];
    for (const b of escena.bloques ? escena.bloques.values() : []) {
      if (!b.celdaIndice || !b.indiceCambia) continue;
      const celda = { ...deDibujo({ x: b.hasta.x, y: b.hasta.y, w: b.w, h: b.h }), fija: Boolean(zona && b.fija) };
      // (la casilla por su lugar en el dibujo, no por su texto: el de un espacio no mide nada)
      const ancla = escena.anclas && escena.anclas.get(b.g.getAttribute('data-i'));
      const casilla = ancla ? this.absolutoFinal(escena, ancla) : null;
      indices.push(casilla ? caja([celda, { ...deDibujo(casilla), fija: celda.fija }]) : celda);
    }
    const objetivos = [...puntas, ...cajas, ...indices, ...celdas];
    if (!objetivos.length) return;
    // Si no aparece nada (ni cajas ni flechas nuevas) y lo que cambia ya esta a la vista (las casillas, aunque no su nombre, y las celdas de indice
    // que se mueven), la figura no se mueve: asi no va y viene en un arreglo largo que el alumno desplazo hasta donde trabaja el indice.
    const aLaVista = (o) => (o.fija || (o.x >= cont.scrollLeft && o.x + o.w <= cont.scrollLeft + cont.clientWidth)) && o.y >= cont.scrollTop && o.y + o.h <= cont.scrollTop + cont.clientHeight;
    if (!puntas.length && !cajas.length && [...indices, ...sueltas].every(aLaVista)) return;
    // La caja de la funcion en curso, de contexto (es la que se sigue con el codigo), si entra en la vista.
    const enCurso = [...(escena.marcosG ? escena.marcosG.values() : [])].find((m) => m.rect && m.rect.classList.contains('rep-actual'));
    const enteraEnCurso = enCurso ? deDibujo({ x: 8, y: enCurso.hasta.y, w: enCurso.ancho, h: enCurso.alto }) : null;
    const contexto = enteraEnCurso && cabe(enteraEnCurso) ? [enteraEnCurso] : [];
    // Lo que se muestra, en orden de preferencia: todo junto; las cajas nuevas enteras con las puntas de las flechas; las cajas nuevas enteras (ahi
    // empieza la flecha: un parametro puntero de una funcion que se abre); las dos puntas de las flechas; las casillas que cambian (donde empieza la
    // flecha, si el paso no se anima y no hay cajas nuevas); solo adonde llega la ultima. Cada una, si entra, con la caja en curso. Si nada entra,
    // el comienzo de lo que cambia. (Las casillas sin su nombre, si con el nombre no entran.)
    // (las celdas de indice que se mueven van antes que lo demas: con las puntas de las flechas, si entran, o solas)
    const candidatas = [objetivos, [...indices, ...puntas], indices, indices.slice(-1), [...cajas, ...puntas], cajas, puntas, celdas, sueltas, puntas.slice(-1), sueltas.slice(-1)].filter((l) => l.length);
    // (primero todas con la caja en curso, de la mas completa a la mas chica; recien despues sin ella: se prefiere la caja en curso con lo que cambia
    // antes que la caja entera de main sin la funcion)
    const preferencias = contexto.length ? [...candidatas.map((l) => [...l, ...contexto]), ...candidatas] : candidatas;
    let r = preferencias.map(caja).find(cabe);
    if (!r) r = caja([indices.length ? indices[indices.length - 1] : puntas.length ? puntas[puntas.length - 1] : sueltas.length ? sueltas[sueltas.length - 1] : caja(objetivos)]);
    const ajustar = (desde, tam, vista, actual) => {
      if (tam > vista - 2 * margen) return desde - margen;
      if (desde < actual + margen) return desde - margen;
      if (desde + tam > actual + vista - margen) return desde + tam - vista + margen;
      return actual;
    };
    const left = Math.max(0, Math.min(ajustar(r.x, r.w, cont.clientWidth, cont.scrollLeft), cont.scrollWidth - cont.clientWidth));
    const top = Math.max(0, Math.min(ajustar(r.y, r.h, cont.clientHeight, cont.scrollTop), cont.scrollHeight - cont.clientHeight));
    if (Math.abs(left - cont.scrollLeft) < 1 && Math.abs(top - cont.scrollTop) < 1) return;
    cont.scrollTo({ left, top, behavior: suave && !sinMovimiento() ? 'smooth' : 'auto' });
  }

  // Las flechas (sus grupos) que cumplen el selector se van dibujando desde su origen hasta su destino. La punta
  // viaja con el extremo del trazo: un trazo punteado que avanza dejaria la punta ya puesta en el destino.
  // "excluir": las claves (data-k) de las flechas que se dibujan aparte.
  dibujarNuevas(selector, milisegundos, retraso = 0, excluir = null) {
    if (!this.escena || sinMovimiento()) return;
    const grupos = [...this.escena.capaFlechas.querySelectorAll(selector)].filter((g) => g.puntosCompletos && !(excluir && excluir.has(g.getAttribute('data-k'))));
    if (!grupos.length) return;
    const inicio = tiempo.ahora() + retraso;
    // Devuelve si todavia queda algo por dibujar.
    const dibujar = (k) => {
      const avance = 1 - (1 - k) * (1 - k);
      let vivas = false;
      for (const g of grupos) {
        if (!g.isConnected) continue;
        vivas = true;
        const trozo = k < 1 ? recortar(g.puntosCompletos, largoDe(g.puntosCompletos) * avance) : g.puntosCompletos;
        g.style.visibility = trozo ? '' : 'hidden';
        // El nombre de la flecha aparece cuando ya llego.
        for (const r of g.querySelectorAll('.rep-etiqueta-g')) r.style.visibility = k < 1 ? 'hidden' : '';
        if (trozo) {
          // (sin punta mientras la flecha es mas corta que ella: ver grupoDeFlecha)
          const corta = largoDe(trozo) < 20;
          for (const trazo of g.querySelectorAll('.rep-flecha')) {
            trazo.setAttribute('d', camino(trozo));
            if (corta && trazo.hasAttribute('marker-end')) {
              trazo.dataset.punta = trazo.getAttribute('marker-end');
              trazo.removeAttribute('marker-end');
            } else if (!corta && trazo.dataset.punta) {
              trazo.setAttribute('marker-end', trazo.dataset.punta);
              delete trazo.dataset.punta;
            }
          }
        }
      }
      return vivas && k < 1;
    };
    // El primer estado (sin dibujar) se pone ya: si se esperara al proximo cuadro, se veria un instante la flecha completa.
    if (!dibujar(0)) return;
    const paso = (ahora) => {
      if (dibujar(Math.min(1, Math.max(0, (tiempo.ahora(ahora) - inicio) / milisegundos)))) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  // Una caja de la pila que llega se abre (y una que se va se cierra) de arriba hacia abajo: su borde crece o se achica
  // y el contenido se va mostrando con el. "k" va de 0 (cerrada) a 1 (abierta). Se mueve junto con las de abajo, asi no se pisan.
  abrirCaja(caja, k, escena = this.escena) {
    if (!caja.rect) return;
    if (k >= 1) {
      if (caja.clip) {
        caja.g.removeAttribute('clip-path');
        caja.clip.parentNode.remove();
        caja.clip = null;
      }
      caja.rect.setAttribute('height', caja.alto);
      return;
    }
    if (!caja.clip) {
      const id = 'rep-clip-' + (++contadorDeCortes);
      const corte = el('clipPath', { id });
      caja.clip = el('rect', { x: -4, y: -4, width: caja.ancho + 24, height: 0 });
      corte.append(caja.clip);
      escena.svg.querySelector('defs').append(corte);
      caja.g.setAttribute('clip-path', `url(#${id})`);
    }
    const alto = Math.max(0, caja.alto * k);
    caja.rect.setAttribute('height', alto);
    caja.clip.setAttribute('height', alto > 0 ? alto + 6 : 0);
  }

  // Cambia el alto que se ve (sin tocar la escala): el area visible es mas alta que el paso nuevo mientras se anima.
  ponerAlto(h) {
    const escena = this.escena;
    const svg = escena.svg;
    const [, , nw] = svg.getAttribute('viewBox').split(' ').map(Number);
    escena.altoActual = h;
    svg.setAttribute('viewBox', `0 0 ${nw} ${h}`);
    svg.setAttribute('height', h * this.escalaActual);
  }

  fotograma(e) {
    this.kB = e; // (cuanto de la reubicacion: las flechas que cambian de recorrido pasan del viejo al nuevo a la par, ver pintarFlechas)
    const { altoDesde, altoFinal } = this.escena;
    if (altoDesde > altoFinal) this.ponerAlto(altoDesde + (altoFinal - altoDesde) * e);
    for (const b of this.escena.bloques.values()) {
      b.actual = { x: b.desde.x + (b.hasta.x - b.desde.x) * e, y: b.desde.y + (b.hasta.y - b.desde.y) * e };
      b.g.setAttribute('transform', `translate(${b.actual.x},${b.actual.y})`);
      if (b.nuevo) b.g.style.opacity = String(e);
    }
    for (const m of this.escena.marcosG.values()) {
      m.actual = { y: m.desde.y + (m.hasta.y - m.desde.y) * e };
      m.g.setAttribute('transform', `translate(0,${m.actual.y})`);
      if (m.nuevo) this.abrirCaja(m, e);
      else if (m.crece != null) this.abrirCaja(m, m.crece + (1 - m.crece) * e);
      else if (m.encoge != null) m.rect.setAttribute('height', m.encoge + (m.alto - m.encoge) * e);
      if (m.fantasmas) {
        for (const f of m.fantasmas.fantasmas) f.el.style.opacity = String(1 - e);
        for (const c of m.fantasmas.corridos) c.el.setAttribute('transform', `translate(0,${c.desp * (1 - e)})`);
      }
    }
    // La caja que se va se cierra, de abajo hacia arriba, a la vez que la de abajo sube a su lugar.
    for (const sa of this.escena.salientes) this.abrirCaja(sa, 1 - e);
    this.pintarFlechas();
  }

  // ---------------------------------------------------------- construccion

  // La vista de memoria: a la izquierda la pila, con una caja por funcion; a la derecha el monticulo, en tres grupos.
  disponerMemoria(p, raiz, foto, anterior, previa, datos) {
    // ---- la pila: la funcion en curso arriba
    let y = 24;
    let anchoPila = 150;
    raiz.append(texto(8, 14, 'Pila', 'rep-titulo'));
    const cajas = [];
    if (foto.globales.length) cajas.push({ clave: 'globales', titulo: 'globales', variables: foto.globales.map((v) => (esDeLetras(v.valor) && this.cadenasRecorridas.has(`global|${v.nombre}`) ? { ...v, valor: enLetras(v.valor) } : v)) });
    // (con la ayuda "Plegar las cajas de una recursion", las mas viejas de una recursion son UN solo bloque con un renglon por llamada, sin variables ni
    // flechas; con muchas llamadas, los renglones de las mas cercanas y "... y N mas": la altura no crece con la profundidad)
    const plegadas = this.ayudas.plegarPila ? marcosAPlegar(foto) : new Set();
    for (let i = foto.marcos.length - 1; i >= 0; i--) {
      const m = foto.marcos[i];
      if (plegadas.has(i)) {
        let k = i;
        while (k - 1 >= 0 && plegadas.has(k - 1)) k--;
        const grupo = foto.marcos.slice(k, i + 1).reverse(); // (la mas reciente primero)
        const textos = grupo.map(textoPlegado);
        cajas.push({
          // (la clave es la de la caja mas vieja del bloque: se mantiene mientras el bloque crece)
          clave: `${k}:${m.funcion}`,
          titulo: `${m.funcion}: ${grupo.length} ${grupo.length === 1 ? 'llamada anterior' : 'llamadas anteriores'}`,
          variables: [],
          actual: false,
          plegada: true,
          idPlegada: -(k + 1),
          grupo,
          lineas: textos.length <= 4 ? textos : [...textos.slice(0, 3), `… y ${textos.length - 3} más`],
        });
        i = k;
        continue;
      }
      // (una cadena que el programa recorre letra por letra: partida en letras, como en la vista simplificada; ver cadenasRecorridas)
      const variables = m.variables.map((v) => (esDeLetras(v.valor) && this.cadenasRecorridas.has(`${m.funcion}|${v.nombre}`) ? { ...v, valor: enLetras(v.valor) } : v));
      cajas.push({ clave: `${i}:${m.funcion}`, titulo: `${m.funcion}()`, variables, actual: i === foto.marcos.length - 1 });
    }
    const marcosG = new Map();
    // Una flecha de la pila que apunta dentro de una variable de la pila (un elemento de un arreglo, un campo) llega desde arriba, por un
    // carril encima de su fila, y no cruzando las demas casillas: la fila reserva un poco de lugar encima para ese carril.
    const variablesDePila = cajas.flatMap((c) => c.variables); // (las de una caja plegada no se dibujan)
    const idsDePila = new Set(variablesDePila.map((v) => v.id));
    const haciaFila = new Map();
    for (const v of variablesDePila) for (const q of punterosDe(v.valor)) if (q.ruta.length && idsDePila.has(q.a)) haciaFila.set(q.a, (haciaFila.get(q.a) || 0) + 1);
    const lugarDelCarril = (n) => (n ? 14 + 4 * Math.min(n - 1, 2) : 0);
    for (const caja of cajas) {
      const etiquetaAncho = Math.max(0, ...caja.variables.map((v) => v.nombre.length)) * LETRA + 12;
      // (una tabla recibe las flechas por el costado: no necesita el carril de encima)
      const filas = caja.variables.map((v) => ({ v, m: medir(v.valor), extra: esTabla(v.valor) ? 0 : lugarDelCarril(haciaFila.get(v.id) || 0) }));
      const ancho = Math.max(120, etiquetaAncho + Math.max(0, ...filas.map((f) => f.m.w)) + 22, caja.titulo.length * LETRA + 22, ...(caja.plegada ? caja.lineas.map((l) => l.length * 6.6 + 34) : []));
      const alto = caja.plegada ? 22 + caja.lineas.length * 14 + 6 : 22 + filas.reduce((s, f) => s + f.extra + f.m.h + 8, 0) + (filas.length ? 2 : 6);
      // Cada caja es un grupo con coordenadas propias: asi se la puede mover.
      const gm = el('g', { class: 'rep-marco-g' + (caja.plegada ? ' rep-plegada-g' : '') });
      raiz.append(gm);
      const bordeMarco = el('rect', { x: 8, y: 0, width: ancho, height: alto, rx: 6, class: 'rep-marco' + (caja.actual ? ' rep-actual' : '') + (caja.plegada ? ' rep-plegado' : '') });
      gm.append(bordeMarco);
      gm.append(texto(16, 15, caja.titulo, 'rep-funcion' + (caja.plegada ? ' rep-funcion-plegada-titulo' : '')));
      if (caja.plegada) {
        const nuevas = caja.lineas.map((l, j) => ({ l, j, el: texto(22, 31 + 14 * j, l, 'rep-funcion-plegada') }));
        for (const n of nuevas) gm.append(n.el);
        // Si el bloque ya estaba y perdio una llamada (salio de el: ahora tiene su caja), su renglon sigue un momento, en color, y se desvanece mientras se abre
        // la caja; los renglones que quedan suben a su lugar. (fotograma() lo anima; si no hay movimiento, se quitan.)
        const antes = previa && previa.marcosG.get(caja.clave);
        if (antes && antes.lineas) {
          const libres = antes.lineas.map((l, jo) => ({ l, jo, usada: false })).filter((o) => !o.l.startsWith('…'));
          const corridos = [];
          for (const n of nuevas) {
            const o = libres.find((x) => !x.usada && x.l === n.l);
            if (!o) continue;
            o.usada = true;
            if (o.jo !== n.j) corridos.push({ el: n.el, desp: 14 * (o.jo - n.j) });
          }
          const fantasmas = libres
            .filter((o) => !o.usada)
            .map((o) => {
              const t = texto(22, 31 + 14 * o.jo, o.l, 'rep-funcion-plegada rep-fantasma');
              gm.append(t);
              return { el: t };
            });
          if (fantasmas.length) caja.fantasmas = { fantasmas, corridos, altoAntes: antes.alto };
        }
        // El bloque plegado se puede senalar (o tocar) para ver las variables de cada llamada: tiene su propio numero (negativo, para no chocar con el de
        // una variable).
        gm.setAttribute('data-id', String(caja.idPlegada));
        datos.set(caja.idPlegada, { plegada: true, titulo: caja.titulo, funcion: caja.grupo[0].funcion, marcos: caja.grupo });
      }
      p.marco = caja.clave;
      let fy = 22;
      for (const f of filas) {
        fy += f.extra;
        const g = el('g', { class: 'rep-var' + (f.v.pendiente ? ' rep-pendiente' : ''), 'data-id': f.v.id });
        if (f.v.pendiente) g.append(el('title', {}, ['todavía no declarada']));
        gm.append(g);
        p.capa = g;
        p.dueno = { id: f.v.id, nombre: f.v.nombre, pila: true };
        // Una zona que recibe el cursor, aunque entre casilla y casilla no haya nada.
        g.append(el('rect', { x: 10, y: fy - 3, width: ancho - 4, height: f.m.h + 6, class: 'rep-zona' }));
        g.append(texto(16, fy + f.m.h / 2 + (f.v.valor.k === 'est' ? 10 : 4), f.v.nombre, 'rep-nombre' + (!f.v.vivo ? ' rep-liberado' : '')));
        p.ancla(f.v.id, [], 16 + etiquetaAncho, fy, f.m.w, f.m.h);
        p.valor(f.v.valor, 16 + etiquetaAncho, fy, f.v.id, []);
        p.capa = raiz;
        datos.set(f.v.id, { reserva: f.v, funcion: caja.titulo, bloque: false });
        fy += f.m.h + 8;
      }
      p.marco = null;
      gm.setAttribute('transform', `translate(0,${y})`);
      marcosG.set(caja.clave, { clave: caja.clave, g: gm, rect: bordeMarco, alto, ancho, hasta: { y }, lineas: caja.plegada ? caja.lineas : null, fantasmas: caja.fantasmas || null });
      anchoPila = Math.max(anchoPila, ancho + 8);
      y += alto + 10;
    }
    const derechaPila = anchoPila;
    let alto = y;

    // ---- el montículo: tres grupos, cada uno en filas
    const visibles = bloquesVisibles(foto, anterior);
    const { lista, sueltos, sinPuntero } = repartir(foto, visibles, this.cabezas);
    // Al terminar el programa (ya no hay funciones) los bloques se quedan donde estaban: reubicarlos
    // por el orden de las direcciones confundiria. Solo cambia su marca ("inalcanzable").
    const fijo = Boolean(previa) && foto.marcos.length === 0 && visibles.every((b) => previa.bloques.has(b.id));
    const x0 = fijo ? previa.x0 : derechaPila + 70;
    const limite = x0 + 460;
    const lugares = new Map(); // id -> { x, y, w, h, fila, columna }
    const filas = []; // { y, fondo }
    let by = 36; // arriba queda lugar para los carriles que pasan sobre la primera fila
    const colocar = (grupo) => {
      let bx = x0;
      let fila = null;
      let columna = 0;
      let altoFila = 0;
      const cerrar = () => {
        if (fila) fila.fondo = fila.y + ENCABEZADO + altoFila;
      };
      for (const b of grupo) {
        const { v } = sinEnvoltura(b.valor);
        const m = medir(v);
        const w = m.w + 2 * PAD;
        const h = m.h + 2 * PAD;
        if (!fila || (bx > x0 && bx + w > limite)) {
          if (fila) {
            cerrar();
            by = fila.fondo + HUECO_FILAS;
          }
          fila = { y: by, fondo: by };
          filas.push(fila);
          bx = x0;
          columna = 0;
          altoFila = 0;
        }
        lugares.set(b.id, { x: bx, y: fila.y, w, h, fila: filas.length - 1, columna });
        altoFila = Math.max(altoFila, h);
        bx += w + 40;
        columna++;
      }
      cerrar();
      if (fila) by = fila.fondo + HUECO_FILAS;
    };
    // (un programa que nunca pide memoria no reserva la columna del monticulo: ni su titulo ni su ancho; ver sinMonticulo)
    const sinMont = this.sinMonticulo && visibles.length === 0;
    if (!sinMont) raiz.append(texto(x0, 14, 'Montículo', 'rep-titulo'));
    if (fijo) {
      for (const f of previa.filas) filas.push({ ...f });
      for (const b of visibles) {
        const pb = previa.bloques.get(b.id);
        lugares.set(b.id, { x: pb.hasta.x, y: pb.hasta.y, w: pb.w, h: pb.h, fila: pb.fila, columna: pb.columna });
      }
      by = previa.alto;
    } else {
      // Cada grupo va en su fila; los sin enlazar no llevan titulo: el bloque aparte y la flecha de la variable local bastan.
      colocar(lista);
      colocar(sueltos);
      colocar(sinPuntero);
    }
    alto = Math.max(alto, by);
    const ancho = sinMont ? derechaPila + 30 : Math.max(limite + 20, ...[...lugares.values()].map((l) => l.x + l.w + 20));

    // ---- dibujar cada bloque con su origen en (0, 0): despues se lo mueve
    const bloques = new Map();
    const enLista = new Set(lista.map((b) => b.id));
    const enSueltos = new Set(sueltos.map((b) => b.id));
    const vivosPrevios = new Set(anterior ? anterior.monticulo.filter((x) => x.vivo).map((x) => x.id) : []);
    const huerfanos = new Set(); // los que ahora ya nadie apunta
    for (const b of visibles) {
      const lugar = lugares.get(b.id);
      if (!lugar) continue;
      const { v, ruta } = sinEnvoltura(b.valor);
      const g = el('g', { class: 'rep-bloque-g' + (b.vivo ? '' : ' rep-g-liberado'), 'data-id': b.id });
      raiz.append(g);
      p.capa = g;
      p.bloque = b.id;
      p.dueno = { id: b.id, nombre: null, pila: false };
      const huerfano = b.vivo && !enLista.has(b.id) && !enSueltos.has(b.id) && !(foto.enCamino && foto.enCamino.includes(b.id));
      if (huerfano) huerfanos.add(b.id);
      // Si hasta recien alguien lo apuntaba: se queda sin nadie cuando la flecha termina de irse, no antes (el borde de
      // "inalcanzable" y su aviso aparecen despues de que la flecha se va; ver mostrar).
      const recienHuerfano = huerfano && Boolean(previa && previa.bloques.has(b.id) && previa.huerfanos && !previa.huerfanos.has(b.id));
      const clases = 'rep-bloque' + (b.vivo ? '' : ' rep-liberado') + (huerfano && !recienHuerfano ? ' rep-huerfano' : '');
      g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: clases }));
      if (recienHuerfano) g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: 'rep-bloque rep-huerfano rep-huerfano-nuevo' }));
      // Recien liberado: encima va el borde de antes, que se desvanece (ver mostrar).
      const recienLiberado = !b.vivo && vivosPrevios.has(b.id);
      if (recienLiberado) g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: 'rep-bloque rep-fundido-bloque' }));
      g.append(texto(2, 8, String(b.dir), 'rep-direccion'));
      p.ancla(b.id, [], 0, ENCABEZADO, lugar.w, lugar.h);
      p.valor(v, PAD, ENCABEZADO + PAD, b.id, ruta);
      // El aviso va a la derecha de la direccion; si el bloque es tan chico que no entran los dos
      // (6 px por cifra, 5,6 por letra), va debajo del bloque, centrado. Como las flechas se dibujan encima, si de una
      // casilla del bloque sale una flecha que pasaria por el aviso, este se corre a la izquierda (junto a la direccion).
      const aviso = !b.vivo ? 'liberado' : huerfano ? 'inalcanzable' : '';
      if (aviso) {
        const claseAviso = 'rep-aviso' + (recienLiberado ? ' rep-aviso-nuevo' : '') + (recienHuerfano ? ' rep-huerfano-nuevo' : '');
        const anchoDir = String(b.dir).length * 6;
        const anchoAviso = aviso.length * 5.6;
        const entra = lugar.w >= anchoDir + anchoAviso + 10;
        const salidas = p.flechas.filter((f) => f.origen.bloque === b.id).map((f) => f.origen.x + f.origen.w / 2);
        const cruza = (desde, hasta) => salidas.some((cx) => cx >= desde - 6 && cx <= hasta + 6);
        if (!entra) g.append(texto(lugar.w / 2, ENCABEZADO + lugar.h + 11, aviso, claseAviso, { 'text-anchor': 'middle' }));
        else if (!cruza(lugar.w - 2 - anchoAviso, lugar.w - 2)) g.append(texto(lugar.w - 2, 8, aviso, claseAviso, { 'text-anchor': 'end' }));
        else g.append(texto(2 + anchoDir + 6, 8, aviso, claseAviso, { 'text-anchor': 'start' }));
      }
      p.bloque = null;
      p.capa = raiz;
      bloques.set(b.id, { id: b.id, g, hasta: { x: lugar.x, y: lugar.y }, ...lugar });
      datos.set(b.id, { reserva: b, funcion: null, bloque: true });
    }
    return { marcosG, bloques, filas, alto, ancho, x0, derechaPila, huerfanos, visibles };
  }

  // ¿Esta fotografia va en la vista abstracta? Si se la eligio, si el programa usa memoria dinamica o recorre arreglos (por ahora, la
  // vista abstracta es para las listas en el monticulo y los arreglos de una dimension) y si no hay una recursion (la misma funcion dos veces en la pila: ahi la vista de memoria es
  // mas clara, con una caja por llamada).
  esAbstracta(foto) {
    if (this.vista !== 'abstracta' || (this.sinMonticulo && !this.conArreglos)) return false;
    const funciones = foto.marcos.map((m) => m.funcion);
    return new Set(funciones).size === funciones.length;
  }

  // La vista: 'memoria' (cajas de funciones y monticulo) o 'abstracta'. Una vista fijada al crear la figura (desde el JSON) no cambia.
  fijarVista(vista) {
    if (!this.vistaFija) this.vista = vista === 'abstracta' ? 'abstracta' : 'memoria';
  }

  // La vista abstracta: sin cajas de funciones, en dos zonas separadas por una linea. Arriba, la zona de datos (lo que no es puntero);
  // abajo, la zona de la lista: los nodos y todos los punteros, cada uno encima de lo que senala, con una flecha corta hacia abajo (si
  // varios senalan lo mismo, van uno al lado del otro; un puntero a otro puntero, apilado encima de el). Cada variable es una pieza que
  // se mueve como un bloque: cuando un puntero pasa al nodo siguiente, su casilla se desliza hasta alli.
  disponerAbstracta(p, raiz, foto, anterior, previa, datos) {
    const visibles = bloquesVisibles(foto, anterior);
    const { lista, sueltos, sinPuntero } = repartir(foto, visibles, this.cabezas);
    const enVista = new Set(visibles.map((b) => b.id));
    // Que variables se ven: las globales y todas las de la funcion en curso; de las demas funciones, los punteros (y las estructuras con
    // punteros) y lo que algo visible senala (una int de main que la funcion cambia por medio de un puntero).
    const enCurso = foto.marcos.length - 1;
    const candidatas = [
      ...foto.globales.map((v) => ({ v, funcion: 'global', propia: true })),
      ...foto.marcos.flatMap((m, i) => m.variables.filter((v) => !v.pendiente).map((v) => ({ v, funcion: m.funcion, propia: i === enCurso }))),
    ];
    const vistas = new Set(candidatas.filter((x) => x.propia || tienePuntero(x.v.valor)).map((x) => x.v.id));
    const porId = new Map(candidatas.map((x) => [x.v.id, x]));
    const senaladas = [...vistas].flatMap((id) => punterosDe(porId.get(id).v.valor)).concat(visibles.flatMap((b) => punterosDe(b.valor)));
    while (senaladas.length) {
      const q = senaladas.pop();
      if (!porId.has(q.a) || vistas.has(q.a)) continue;
      vistas.add(q.a);
      senaladas.push(...punterosDe(porId.get(q.a).v.valor));
    }
    const todas = candidatas.filter((x) => vistas.has(x.v.id));
    // Un nombre que esta en dos de las que se ven lleva la funcion: lista (main).
    const veces = new Map();
    for (const x of todas) veces.set(x.v.nombre, (veces.get(x.v.nombre) || 0) + 1);
    // Dos zonas. Arriba, la zona de datos: las variables que no son punteros. Abajo, la zona de la lista: los nodos y todos los punteros
    // (tambien los parametros como TNodo **lista y los que todavia no tienen valor), cada uno encima de lo que senala:
    //   un nodo (o una estructura cuyos punteros van todos al mismo nodo, como una TLista), encima del nodo;
    //   otro puntero (TNodo **lista hacia la lista de main), apilado encima de ese puntero;
    //   lo demas, en una fila libre al comienzo de la zona: el que vale NULL (con NULL escrito en su casilla, como el sig del
    //   ultimo nodo: no senala nada), el que no tiene valor (con su flecha al "?", como en el mapa de memoria) y el que senala un dato.
    const sobreDe = (v) => {
      if (v.valor.k !== 'ptr' && v.valor.k !== 'est') return null;
      const ps = punterosDe(v.valor);
      if (!ps.length) return null;
      return ps.every((q) => q.a === ps[0].a) && enVista.has(ps[0].a) ? ps[0].a : null;
    };
    // Una cadena que el programa recorre letra por letra (s[i], o un puntero que avanza por ella): partida en letras, como un arreglo.
    for (const x of todas) if (esDeLetras(x.v.valor) && this.cadenasRecorridas.has(`${x.funcion}|${x.v.nombre}`)) x.v = { ...x.v, valor: enLetras(x.v.valor) };
    // ---- (arreglos) Un arreglo de una dimension, de casillas simples (no una cadena ni una tabla): los punteros a sus elementos van encima
    // de la casilla que senalan y sus celdas de indice, debajo. Todos van en la zona de la lista, como un nodo.
    const lineal = (v) => Boolean(v) && v.k === 'arr' && !esCadena(v) && v.elems.length > 0 && v.elems.every((e) => e.k !== 'arr' && e.k !== 'est');
    const porIdVar = new Map(todas.map((x) => [x.v.id, x]));
    const bloquePorId = new Map(visibles.map((b) => [b.id, b]));
    // El arreglo de un id (una variable a la vista, o un bloque del monticulo con mas de un elemento): { a, v, pila } o null.
    const arregloDe = (a) => {
      const x = porIdVar.get(a);
      if (x) return lineal(x.v.valor) ? { a, v: x.v.valor, pila: true } : null;
      const b = bloquePorId.get(a);
      return b && b.valor.k === 'arr' && b.valor.elems.length > 1 && lineal(b.valor) ? { a, v: b.valor, pila: false } : null;
    };
    // La casilla de un arreglo que senala un puntero: { a, v, pila, k } o null.
    const celdaDePuntero = (v) => {
      if (!v || v.k !== 'ptr' || v.muerto || v.ruta.length > 1 || (v.ruta.length === 1 && typeof v.ruta[0] !== 'number')) return null;
      const arr = arregloDe(v.a);
      return arr ? { ...arr, k: v.ruta.length ? v.ruta[0] : 0 } : null;
    };
    // Las celdas de indice que se ven (ver celdasDeIndice en traza.js), por arreglo: las de un arreglo a la vista (con w[i], las del arreglo
    // al que llega w, corridas desde donde apunta) y, la de una variable, si esa variable se ve. id del arreglo -> [{ texto, k, arr }]
    const celdasIndice = new Map();
    for (const c of foto.celdasIndice || []) {
      if (c.de != null && !porIdVar.has(c.de)) continue;
      const t = porIdVar.get(c.a);
      if (!t) continue;
      // (una tabla de la pila: sus celdas van a la derecha de las filas, ver medirCeldasCostado)
      const directo = arregloDe(c.a) || (esTabla(t.v.valor) ? { a: c.a, v: t.v.valor, pila: true } : null);
      const p = directo ? null : celdaDePuntero(t.v.valor);
      const destino = directo ? { ...directo, k: c.k } : p ? { ...p, k: p.k + c.k } : null;
      if (!destino) continue;
      if (!celdasIndice.has(destino.a)) celdasIndice.set(destino.a, []);
      // (la casilla del error de este paso: se leyo sin valor o se quiso llegar afuera del arreglo con este indice)
      // (en una tabla, cualquier parte de la fila: lista[i].costo)
      const enError = foto.errorEn && foto.errorEn.a === destino.a && (foto.errorEn.ruta.length === 1 || esTabla(destino.v)) && foto.errorEn.ruta[0] === destino.k;
      celdasIndice.get(destino.a).push({ texto: c.texto, k: destino.k, funcion: c.funcion, arr: destino.v, error: Boolean(enError), fila: c.fila });
    }
    // (el mismo indice de dos funciones bajo el mismo arreglo: con la funcion, como i (main))
    for (const lista of celdasIndice.values()) {
      for (const c of lista) if (lista.some((o) => o !== c && o.texto === c.texto)) c.rotulo = `${c.texto} (${c.funcion})`;
    }
    // (todos los arreglos de una dimension van en la zona de la lista, recorridos o no: asi no cambian de zona cuando un puntero empieza
    // a senalarlos; tambien los de estructuras, que se dibujan como una tabla)
    const arreglosEnLista = new Set(todas.filter((x) => lineal(x.v.valor) || esTabla(x.v.valor)).map((x) => x.v.id));
    const arreglosPila = [];
    const datosZona = [];
    const punteros = [];
    for (const x of todas) {
      // Si dos variables a la vista se llaman igual, la funcion de cada una va debajo del nombre, mas chica (10 px) y en gris: asi el
      // rotulo casi no se ensancha y los bloques no se corren cuando el nombre pasa a repetirse.
      x.rotulo = x.v.nombre;
      x.deFuncion = veces.get(x.v.nombre) > 1 ? `(${x.funcion})` : null;
      x.m = medir(x.v.valor);
      x.wNombre = Math.max(x.rotulo.length * LETRA, x.deFuncion ? (x.deFuncion.length * LETRA * 10) / 12 : 0) + 8;
      x.w = x.wNombre + x.m.w;
      x.h = Math.max(x.m.h, CH);
      x.hijos = [];
      if (arreglosEnLista.has(x.v.id)) arreglosPila.push(x);
      else (tienePuntero(x.v.valor) ? punteros : datosZona).push(x);
    }
    // Lo que va encima de las casillas de cada arreglo (id del arreglo -> [punteros]): los punteros a sus elementos.
    const enCeldas = new Map();
    const ponerEnCelda = (x, c) => {
      x.celda = c;
      x.sobre = c.a;
      if (!enCeldas.has(c.a)) enCeldas.set(c.a, []);
      enCeldas.get(c.a).push(x);
    };
    const esPuntero = new Map(punteros.map((x) => [x.v.id, x]));
    const sombreros = new Map(); // nodo -> las torres que van encima
    const libres = [];
    for (const x of punteros) {
      const c = celdaDePuntero(x.v.valor);
      if (c) {
        ponerEnCelda(x, c);
        continue;
      }
      const s = sobreDe(x.v);
      if (s != null) {
        x.sobre = s;
        if (!sombreros.has(s)) sombreros.set(s, []);
        sombreros.get(s).push(x);
        continue;
      }
      // Un puntero a otro puntero (a la variable entera): encima de el.
      const v = x.v.valor;
      const padre = v.k === 'ptr' && !v.ruta.length && v.a !== x.v.id ? esPuntero.get(v.a) : null;
      if (padre) {
        x.sobre = padre.v.id;
        padre.hijos.push(x);
      } else libres.push(x);
    }
    // Una torre: un puntero con los que lo senalan apilados encima. Se mide desde el centro de su casilla (de donde sale la flecha): L a la
    // izquierda (el nombre sobresale de ese lado) y R a la derecha; con un solo hijo, las dos casillas quedan una sobre la otra.
    const SUBIDA = 26; // (lo que mide la flecha corta entre una casilla y lo que senala)
    const medirTorre = (t, profundidad = 0) => {
      const hijos = profundidad < 6 ? t.hijos.map((h) => medirTorre(h, profundidad + 1)) : [];
      let L = t.wNombre + t.m.w / 2;
      let R = t.m.w / 2;
      if (hijos.length === 1) {
        L = Math.max(L, hijos[0].L);
        R = Math.max(R, hijos[0].R);
      } else if (hijos.length > 1) {
        const g = hijos.reduce((s, h) => s + h.L + h.R, 0) + 10 * (hijos.length - 1);
        L = Math.max(L, g / 2);
        R = Math.max(R, g / 2);
      }
      return { t, hijos, L, R, alto: t.h + (hijos.length ? SUBIDA + Math.max(...hijos.map((h) => h.alto)) : 0) };
    };
    // Unas torres una al lado de la otra, centradas en cx (si es una sola, su casilla justo en cx).
    const medirGrupo = (torres) => {
      if (torres.length === 1) return { L: torres[0].L, R: torres[0].R };
      const g = torres.reduce((s, h) => s + h.L + h.R, 0) + 10 * Math.max(0, torres.length - 1);
      return { L: g / 2, R: g / 2 };
    };
    // Las torres encima de un nodo (o del NULL): la primera con su casilla justo sobre el centro del nodo (su flecha baja derecho al
    // medio) y las demas a su derecha (entran por el costado derecho del nodo).
    const medirSobre = (torres) => ({ L: torres[0].L, R: torres[0].R + torres.slice(1).reduce((s, h) => s + 10 + h.L + h.R, 0) });
    const lugares = new Map(); // id -> { x, y, w, h, fila, columna, sobre? }
    const colocarTorre = (m, cx, abajo, fila) => {
      const t = m.t;
      const y = abajo - t.h;
      lugares.set(t.v.id, { x: cx - t.wNombre - t.m.w / 2, y, w: t.w, h: t.h, fila, columna: null, sobre: t.sobre ?? null, pieza: true });
      colocarGrupo(m.hijos, cx, y - SUBIDA, fila);
    };
    const colocarGrupo = (torres, cx, abajo, fila) => {
      if (!torres.length) return;
      if (torres.length === 1) return colocarTorre(torres[0], cx, abajo, fila);
      let x = cx - medirGrupo(torres).L;
      for (const m of torres) {
        colocarTorre(m, x + m.L, abajo, fila);
        x += m.L + m.R + 10;
      }
    };

    // (arreglos) El centro de la casilla k, contado desde la primera: k = -1 es el lugar de una casilla a la izquierda (un indice
    // negativo), y despues de la ultima, el de una casilla mas (un indice que se paso); si no se dibujan todas, la que falta es el "…".
    const centroDeCelda = (v, k) => {
      if (k < 0) return -2 - CW / 2;
      const n = filasDeTabla(v);
      let x = 0;
      const ancho = (i) => (v.letras ? CL : medir(v.elems[i]).w);
      for (let i = 0; i < Math.min(k, n); i++) x += ancho(i) + 2;
      if (k < n) return x + ancho(k) / 2;
      if (k < v.elems.length) return x + 8;
      return x + (v.elems.length > n ? 22 : 0) + (v.letras ? CL : CW) / 2;
    };
    const PISO = 12; // (entre dos pisos de lo que va encima de un arreglo)
    // Los punteros a los elementos de un arreglo, cada uno sobre su casilla (si dos van a la misma, el segundo a la derecha del primero). Si
    // no entran uno al lado del otro, en pisos: uno va un piso mas arriba si chocaria con otro de su piso, si su flecha pasaria por uno de mas
    // abajo o si la flecha de uno de mas arriba pasaria por el. "inicio": donde empiezan las casillas, desde el borde izquierdo del arreglo.
    // Devuelve { items, pisos, alto, minX, maxX } (x desde el borde izquierdo).
    const medirSombrero = (lista, arr, inicio) => {
      const items = lista.map((x) => ({ x, m: medirTorre(x), k: x.celda.k }));
      items.sort((a, b) => a.k - b.k);
      let antes = null;
      for (const it of items) {
        it.cx = antes && antes.k === it.k ? antes.cx + antes.m.R + 10 + it.m.L : inicio + centroDeCelda(arr, it.k);
        it.x0 = it.cx - it.m.L;
        it.x1 = it.cx + it.m.R;
        antes = it;
      }
      const pisos = [];
      for (const it of items) {
        let p = 0;
        const choca = (o) =>
          o !== it &&
          o.piso != null &&
          ((o.piso === p && it.x0 < o.x1 + 8 && o.x0 < it.x1 + 8) ||
            (o.piso < p && it.cx >= o.x0 - 6 && it.cx <= o.x1 + 6) ||
            (o.piso > p && o.cx >= it.x0 - 6 && o.cx <= it.x1 + 6));
        while (items.some(choca)) p++;
        it.piso = p;
        pisos[p] = Math.max(pisos[p] || 0, it.m.alto);
      }
      const alto = pisos.reduce((s, h) => s + h, 0) + PISO * Math.max(0, pisos.length - 1);
      return { items, pisos, alto, minX: Math.min(0, ...items.map((i) => i.x0)), maxX: Math.max(0, ...items.map((i) => i.x1)) };
    };
    // Las celdas de indice de un arreglo: debajo de sus indices (los numeros), cada una bajo su casilla, con la muesca hacia arriba. Si dos
    // chocan (dos indices en la misma casilla, o una cuenta mas ancha que una casilla), la segunda va en un renglon de mas abajo.
    // "inicio": donde empiezan las casillas. Devuelve { items: [{ texto, k, x, w, renglon, estado }], alto } (x desde el borde izquierdo).
    // "estado": '' si senala una casilla con valor; 'latente' si senala una sin valor o una fuera del arreglo (no es un error: en un ciclo
    // de carga se escribe justo ahi, y al terminar un for el indice queda uno despues de la ultima); 'error' si en este paso se leyo esa
    // casilla sin valor o se quiso llegar a esa posicion de afuera (el motor la dice en el error: errorEn).
    // Cada celda va en el primer renglon donde no choca con otra (primero las que aparecieron antes: ver tramosDeIndice). El arreglo ocupa
    // solo los renglones que necesita ahora: no reserva lugar.
    const medirCeldasIndice = (id, inicio) => {
      const lista = celdasIndice.get(id);
      if (!lista || !lista.length) return null;
      const items = lista
        .map((c) => {
          const texto = c.rotulo || c.texto;
          const w = Math.max(22, texto.length * 6.6 + 12);
          const cx = inicio + centroDeCelda(c.arr, c.k);
          const afuera = c.k < 0 || c.k >= c.arr.elems.length;
          const sinValor = !afuera && c.arr.elems[c.k].k === 'sinvalor';
          return { texto, k: c.k, w, x: cx - w / 2, fila: c.fila ?? 0, estado: c.error ? 'error' : afuera || sinValor ? 'latente' : '' };
        })
        .sort((a, b) => a.fila - b.fila || a.k - b.k || a.texto.localeCompare(b.texto));
      const choca = (it, r) => items.some((o) => o !== it && o.renglon === r && it.x < o.x + o.w + 4 && o.x < it.x + it.w + 4);
      let renglones = 0;
      for (const it of items) {
        let r = 0;
        while (choca(it, r)) r++;
        it.renglon = r;
        renglones = Math.max(renglones, r + 1);
      }
      return { items, alto: SEPARACION_INDICE + renglones * RENGLON_INDICE, minX: Math.min(0, ...items.map((i) => i.x)), maxX: Math.max(0, ...items.map((i) => i.x + i.w)) };
    };
    // Las celdas de indice de una tabla: a la derecha, cada una a la altura de su fila, con la muesca hacia la izquierda. Dos en la misma
    // fila (o que se tocan) van una al lado de la otra: cada una en el primer carril donde no choca. Una fila que no se dibuja (despues de
    // las que se ven), a la altura del "…"; un indice negativo, a la de los nombres de los campos; uno que se paso, una fila mas abajo (con
    // lugar siempre: asi lo que sigue no se corre cuando el ciclo termina). Los estados, como en un arreglo (ver medirCeldasIndice).
    // Devuelve { items: [{ texto, k, x, y, w, estado }], ancho, abajo } (x desde el borde derecho de la tabla, y desde su borde de arriba).
    const medirCeldasCostado = (id, v) => {
      const lista = celdasIndice.get(id);
      if (!lista || !lista.length) return null;
      const t = disenoDeTabla(v);
      const y0 = t.lineas * LINEA_ROTULO;
      const conPuntos = v.elems.length > t.n;
      const centro = (k) => (k < 0 ? y0 - 9 : k < t.n ? y0 + k * t.fila + CH / 2 : k < v.elems.length ? y0 + t.n * t.fila + 4 : y0 + t.n * t.fila + (conPuntos ? 16 : 0) + CH / 2);
      const h = ALTO_INDICE;
      const items = lista
        .map((c) => {
          const texto = c.rotulo || c.texto;
          const afuera = c.k < 0 || c.k >= v.elems.length;
          const sinValor = !afuera && (c.k >= t.n || !tieneValor(v.elems[c.k]));
          return { texto, k: c.k, w: Math.max(22, texto.length * 6.6 + 12) + PUNTA_INDICE, y: centro(c.k) - h / 2, fila: c.fila ?? 0, estado: c.error ? 'error' : afuera || sinValor ? 'latente' : '' };
        })
        .sort((a, b) => a.fila - b.fila || a.k - b.k || a.texto.localeCompare(b.texto));
      const carriles = [];
      const choca = (it, r) => items.some((o) => o !== it && o.carril === r && Math.abs(o.y - it.y) < h + 3);
      for (const it of items) {
        let r = 0;
        while (choca(it, r)) r++;
        it.carril = r;
        carriles[r] = Math.max(carriles[r] || 0, it.w);
      }
      const inicios = [];
      let x = SEPARACION_COSTADO;
      carriles.forEach((w, r) => {
        inicios[r] = x;
        x += w + 4;
      });
      for (const it of items) it.x = inicios[it.carril];
      return { items, ancho: x - 4, abajo: 4 + CH / 2 + h / 2 + 1 };
    };
    const celdasCostado = new Map(); // id de la tabla -> { medida, x, y }: su borde derecho y su borde de arriba
    const celdasAbajo = new Map(); // id del arreglo -> { medida, x, y }: donde va el borde izquierdo del arreglo y donde empiezan sus celdas
    // (con lugar, siempre, para la del indice que se pasa por uno: asi lo que sigue no se corre cuando el ciclo termina)
    const medirAbajo = (id, inicio, arr) => {
      const m = medirCeldasIndice(id, inicio);
      if (m) m.maxX = Math.max(m.maxX, inicio + centroDeCelda(arr, arr.elems.length) + CW / 2);
      return m;
    };

    const X0 = 16;
    // (las filas se cortan donde termina el lugar que tiene la figura: ver anchoDisponible)
    const disponible = this.anchoDisponible();
    const LIMITE = disponible - 8;
    const filas = [];
    // (12 px mas que lo justo: el lugar de la direccion que aparece encima de una variable de la primera fila, como x en q = &x)
    let y = 22;

    // ---- la zona de datos: nombre y valor, uno al lado del otro (siempre con el alto de una fila, aunque este vacia: asi la zona de la
    // lista no sube y baja al entrar y salir de las funciones)
    let fila = { y, fondo: y + CH };
    filas.push(fila);
    let fx = X0;
    // Una variable que ya no se va a usar en el resto del programa se atenua: sigue ahi (existe hasta que termina su bloque), pero deja
    // de pedir atencion.
    const retiradas = new Set(foto.retiradas || []);
    for (const x of datosZona) {
      // (un arreglo con celdas de indice: lleva debajo sus renglones y, si alguna se sale hacia un costado, su lugar)
      const abajo = celdasIndice.has(x.v.id) ? medirAbajo(x.v.id, x.wNombre, x.v.valor) : null;
      x.retirada = retiradas.has(x.v.id);
      const izquierda = abajo ? -abajo.minX : 0;
      const ancho = abajo ? izquierda + Math.max(x.w, abajo.maxX) : x.w;
      if (fx > X0 && fx + ancho > LIMITE) {
        y = fila.fondo + 16;
        fila = { y, fondo: y + CH };
        filas.push(fila);
        fx = X0;
      }
      lugares.set(x.v.id, { x: fx + izquierda, y: fila.y, w: x.w, h: x.h, fila: filas.length - 1, columna: null, pieza: true });
      fila.fondo = Math.max(fila.fondo, fila.y + x.h + (abajo ? abajo.alto : 0));
      if (abajo) celdasAbajo.set(x.v.id, { medida: abajo, x: fx + izquierda, y: fila.y + x.h });
      fx += ancho + 24;
    }
    const ySeparador = fila.fondo + 14;
    y = ySeparador + 18;

    // ---- la zona de la lista. Primero, la fila libre: los punteros que no senalan un nodo ni otro puntero (con lugar a la derecha para
    // la flecha al "?" de uno sin valor)
    const torresLibres = libres.map((x) => medirTorre(x));
    if (torresLibres.length) {
      let tramo = [];
      const cerrar = () => {
        const alto = Math.max(...tramo.map((m) => m.alto));
        const f = { y, fondo: y + alto };
        filas.push(f);
        let cx = X0;
        for (const m of tramo) {
          colocarTorre(m, cx + m.L, f.fondo, filas.length - 1);
          cx += m.L + m.R + 48;
        }
        y = f.fondo + 40;
        tramo = [];
      };
      let ancho = 0;
      for (const m of torresLibres) {
        if (tramo.length && X0 + ancho + m.L + m.R > LIMITE) {
          cerrar();
          ancho = 0;
        }
        tramo.push(m);
        ancho += m.L + m.R + 48;
      }
      cerrar();
    }

    // ---- los nodos en filas, cada uno con sus punteros encima
    // (primero los arreglos de la pila que se recorren, cada uno como una pieza con su nombre a la izquierda)
    const grupos = [arreglosPila.map((x) => ({ x })), lista.map((b) => ({ b })), sueltos.map((b) => ({ b })), sinPuntero.map((b) => ({ b }))];
    for (const grupo of grupos) {
      // Cada ranura: el nodo y, encima, las torres de sus punteros; su casilla (o el grupo) sobre el centro del nodo. Un arreglo lleva
      // encima, en cambio, lo que va sobre sus casillas (ver medirSombrero).
      const ranuras = grupo.map((r) => {
        const id = r.b ? r.b.id : r.x.v.id;
        const m = r.b ? medir(sinEnvoltura(r.b.valor).v) : null;
        const w = r.b ? m.w + 2 * PAD : r.x.w;
        const h = r.b ? m.h + 2 * PAD : r.x.h;
        const arr = arregloDe(id);
        const inicio = r.b ? PAD : r.x.wNombre;
        let ranura;
        if (arr && enCeldas.has(id)) {
          const s = medirSombrero(enCeldas.get(id), arr.v, inicio);
          const izquierda = -s.minX;
          ranura = { ...r, id, w, h, torres: [], sombrero: s, altoEncima: s.alto, ancho: izquierda + Math.max(w, s.maxX), centro: izquierda + w / 2 };
        } else {
          const torres = (sombreros.get(id) || []).map((x) => medirTorre(x));
          const g = torres.length ? medirSobre(torres) : { L: 0, R: 0 };
          const izquierda = Math.max(w / 2, g.L);
          const derecha = Math.max(w / 2, g.R);
          ranura = { ...r, id, w, h, torres, altoEncima: Math.max(0, ...torres.map((t) => t.alto)), ancho: izquierda + derecha, centro: izquierda };
        }
        // Las celdas de indice, debajo: si se salen hacia un costado, la ranura se ensancha.
        const abajo = arr && celdasIndice.has(id) ? medirAbajo(id, inicio, arr.v) : null;
        if (abajo) {
          const borde = ranura.centro - w / 2;
          const corre = Math.max(0, -(borde + abajo.minX));
          ranura.centro += corre;
          ranura.ancho = Math.max(ranura.ancho + corre, borde + corre + abajo.maxX);
          ranura.abajo = abajo;
        }
        // Las de una tabla, a su derecha: la ranura se ensancha (y abajo, el lugar de la del indice que se pasa por uno).
        const costado = !r.b && esTabla(r.x.v.valor) && celdasIndice.has(id) ? medirCeldasCostado(id, r.x.v.valor) : null;
        if (costado) {
          ranura.ancho = Math.max(ranura.ancho, ranura.centro + w / 2 + costado.ancho);
          ranura.costado = costado;
        }
        return ranura;
      });
      // Se corta en filas por el ancho.
      const tramos = [];
      let tramo = [];
      let bx = X0;
      for (const r of ranuras) {
        if (tramo.length && bx + r.ancho > LIMITE) {
          tramos.push(tramo);
          tramo = [];
          bx = X0;
        }
        tramo.push(r);
        bx += r.ancho + 40;
      }
      if (tramo.length) tramos.push(tramo);
      for (const t of tramos) {
        const altoEncima = Math.max(0, ...t.map((r) => r.altoEncima));
        let filaEncima = null;
        if (altoEncima) {
          filaEncima = { y, fondo: y + altoEncima };
          filas.push(filaEncima);
          y = filaEncima.fondo + SUBIDA - ENCABEZADO; // (la flecha corta; el bloque empieza ENCABEZADO mas abajo de su lugar)
        }
        const altoBloques = Math.max(...t.map((r) => r.h + (r.abajo ? r.abajo.alto : 0) + (r.costado ? r.costado.abajo : 0)));
        const filaBloques = { y, fondo: y + ENCABEZADO + altoBloques };
        filas.push(filaBloques);
        let cx = X0;
        t.forEach((r, columna) => {
          const centro = cx + r.centro;
          // (un arreglo de la pila es una pieza, sin el renglon de la direccion de un bloque: sus casillas a la altura de las de un nodo)
          const yb = r.b ? y : y + ENCABEZADO;
          lugares.set(r.id, { x: centro - r.w / 2, y: yb, w: r.w, h: r.h, fila: filas.length - 1, columna, ...(r.b ? {} : { pieza: true }) });
          if (r.abajo) celdasAbajo.set(r.id, { medida: r.abajo, x: centro - r.w / 2, y: y + ENCABEZADO + r.h });
          if (r.costado) celdasCostado.set(r.id, { medida: r.costado, x: centro + r.w / 2, y: yb + r.h - r.x.m.h });
          if (r.sombrero) {
            const x0 = centro - r.w / 2;
            let base = filaEncima.fondo;
            const bases = r.sombrero.pisos.map((alto) => {
              const b = base;
              base -= alto + PISO;
              return b;
            });
            for (const it of r.sombrero.items) colocarTorre(it.m, x0 + it.cx, bases[it.piso], filas.length - 2);
          }
          let tx = centro;
          r.torres.forEach((m, k) => {
            if (k) tx += m.L;
            colocarTorre(m, tx, filaEncima.fondo, filas.length - 2);
            tx += m.R + 10;
          });
          cx += r.ancho + 40;
        });
        y = filaBloques.fondo + 46; // (debajo, lugar para los carriles de una flecha que baja a la fila siguiente)
      }
    }
    const alto = Math.max(y - 20, ySeparador + 40);
    // (todo el ancho disponible: lo que se mueve durante la animacion no se corta, y la linea entre las zonas va de lado a lado)
    const ancho = Math.max(disponible, ...[...lugares.values()].map((l) => l.x + l.w + 24), ...[...celdasAbajo.values()].map((c) => c.x + c.medida.maxX + 24), ...[...celdasCostado.values()].map((c) => c.x + c.medida.ancho + 24));
    // La linea que separa las dos zonas (detras de todo).
    raiz.append(el('line', { x1: 8, y1: ySeparador, x2: ancho - 8, y2: ySeparador, class: 'rep-separador' }));
    // La zona de datos va en un grupo propio: al desplazar la figura de costado, se corre con el desplazamiento y parece fija (ver
    // aplicarZonaFija). Su capa de resaltes va adentro (las marcas que quedan durante el paso, como las de una pregunta, van con ella).
    const fijas = new Set(datosZona.map((x) => x.v.id));
    const zonaFija = el('g', { class: 'rep-zona-fija' });
    raiz.append(zonaFija);

    // ---- dibujar: cada pieza con su origen en (0, 0), y despues se la mueve
    const bloques = new Map();
    const enLista = new Set(lista.map((b) => b.id));
    const enSueltos = new Set(sueltos.map((b) => b.id));
    const vivosPrevios = new Set(anterior ? anterior.monticulo.filter((x) => x.vivo).map((x) => x.id) : []);
    const huerfanos = new Set();
    for (const b of visibles) {
      const lugar = lugares.get(b.id);
      if (!lugar) continue;
      const { v, ruta } = sinEnvoltura(b.valor);
      const g = el('g', { class: 'rep-bloque-g' + (b.vivo ? '' : ' rep-g-liberado'), 'data-id': b.id });
      raiz.append(g);
      p.capa = g;
      p.bloque = b.id;
      p.dueno = { id: b.id, nombre: null, pila: false };
      const huerfano = b.vivo && !enLista.has(b.id) && !enSueltos.has(b.id) && !(foto.enCamino && foto.enCamino.includes(b.id));
      if (huerfano) huerfanos.add(b.id);
      const recienHuerfano = huerfano && Boolean(previa && previa.bloques.has(b.id) && previa.huerfanos && !previa.huerfanos.has(b.id));
      const recienLiberado = !b.vivo && vivosPrevios.has(b.id);
      g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: 'rep-bloque' + (b.vivo ? '' : ' rep-liberado') + (huerfano && !recienHuerfano ? ' rep-huerfano' : '') }));
      if (recienHuerfano) g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: 'rep-bloque rep-huerfano rep-huerfano-nuevo' }));
      if (recienLiberado) g.append(el('rect', { x: 0, y: ENCABEZADO, width: lugar.w, height: lugar.h, rx: 5, class: 'rep-bloque rep-fundido-bloque' }));
      // (sin direccion: es la vista abstracta; el aviso de liberado o inalcanzable si va, arriba)
      const aviso = !b.vivo ? 'liberado' : huerfano ? 'inalcanzable' : '';
      if (aviso) g.append(texto(2, 8, aviso, 'rep-aviso' + (recienLiberado ? ' rep-aviso-nuevo' : '') + (recienHuerfano ? ' rep-huerfano-nuevo' : '')));
      p.ancla(b.id, [], 0, ENCABEZADO, lugar.w, lugar.h);
      p.valor(v, PAD, ENCABEZADO + PAD, b.id, ruta);
      p.bloque = null;
      p.capa = raiz;
      bloques.set(b.id, { id: b.id, g, hasta: { x: lugar.x, y: lugar.y }, ...lugar });
      datos.set(b.id, { reserva: b, funcion: null, bloque: true });
    }
    // Las variables: el nombre a la izquierda y la casilla (una estructura, con sus campos) a la derecha.
    for (const x of todas) {
      const lugar = lugares.get(x.v.id);
      if (!lugar) continue;
      const g = el('g', { class: 'rep-var rep-pieza', 'data-id': x.v.id });
      (fijas.has(x.v.id) ? zonaFija : raiz).append(g);
      p.capa = g;
      p.bloque = x.v.id;
      p.dueno = { id: x.v.id, nombre: x.v.nombre, pila: lugar.sobre == null }; // (encima de lo que senala, el nombre ya esta a la vista)
      g.append(el('rect', { x: -3, y: -3, width: lugar.w + 6, height: lugar.h + 6, class: 'rep-zona' }));
      const vy = lugar.h - x.m.h; // (la casilla, abajo: de su centro sale la flecha)
      // (una tabla: el nombre a la altura de los nombres de los campos, encima de las filas; asi una flecha que llega de costado a una
      // fila no pasa por el)
      const base = esTabla(x.v.valor) ? vy + 10 + LINEA_ROTULO * (disenoDeTabla(x.v.valor).lineas - 1) : vy + x.m.h / 2 + (x.v.valor.k === 'est' ? 10 : 4);
      const liberado = !x.v.vivo ? ' rep-liberado' : '';
      if (!x.deFuncion) g.append(texto(0, base, x.rotulo, 'rep-nombre' + liberado));
      else {
        // (dos renglones alineados a la derecha, pegados a la casilla: el nombre y, debajo, la funcion)
        const derecha = x.wNombre - 8;
        g.append(texto(derecha, base - 5, x.rotulo, 'rep-nombre' + liberado, { 'text-anchor': 'end' }));
        g.append(texto(derecha, base + 7, x.deFuncion, 'rep-nombre-funcion' + liberado, { 'text-anchor': 'end' }));
      }
      p.valor(x.v.valor, x.wNombre, vy, x.v.id, []);
      if (x.retirada) this.atenuarPieza(g, Boolean(anterior && !(anterior.retiradas || []).includes(x.v.id)));
      p.bloque = null;
      p.capa = raiz;
      bloques.set(x.v.id, { id: x.v.id, g, hasta: { x: lugar.x, y: lugar.y }, ...lugar, wNombre: x.wNombre, deFuncion: x.deFuncion, fija: fijas.has(x.v.id) });
      datos.set(x.v.id, { reserva: x.v, funcion: `${x.funcion}()`, bloque: false });
    }
    // Las celdas de indice: cada una es una pieza (asi se desliza a la casilla nueva cuando el indice cambia, aparece y se desvanece como
    // una variable): un globo hueco con la muesca hacia arriba, hacia el numero de la casilla. Punteado si lo que senala no tiene valor o
    // esta fuera del arreglo; rojo si en este paso se accedio ahi con error (ver medirCeldasIndice).
    for (const [id, c] of celdasAbajo) {
      for (const it of c.medida.items) {
        const llave = `ci|${id}|${it.texto}`;
        const w = it.w;
        const t = PUNTA_INDICE;
        const h = ALTO_INDICE;
        // ("data-i": la casilla que senala, con la misma clave que su numero, para resaltarla junto con el: ver pulsarIndice)
        const g = el('g', { class: 'rep-pieza rep-indice-g' + (it.estado ? ' rep-indice-' + it.estado : ''), 'data-celda-indice': llave, 'data-i': clave(id, [it.k]) });
        (fijas.has(id) ? zonaFija : raiz).append(g);
        // (el globo y el texto van en un grupo propio, sin la posicion de la pieza: asi se lo puede agrandar desde la muesca)
        const cuerpo = el('g', { class: 'rep-indice-cuerpo' });
        g.append(cuerpo);
        cuerpo.append(el('path', { d: formaDeCeldaIndice(w, t, h), class: 'rep-celda-indice' }));
        cuerpo.append(texto(w / 2, t + h / 2 + 4, it.texto, 'rep-texto-indice', { 'text-anchor': 'middle' }));
        const hasta = { x: c.x + it.x, y: c.y + SEPARACION_INDICE + it.renglon * RENGLON_INDICE };
        bloques.set(llave, { id: llave, g, hasta, ...hasta, w, h: t + h, fila: null, columna: null, celdaIndice: true, fija: fijas.has(id) });
      }
    }
    // (las de una tabla, a la derecha de sus filas, con la muesca hacia la izquierda)
    for (const [id, c] of celdasCostado) {
      // La fila a la que apunta un indice lleva una franja de fondo suave, detras de la tabla, desde el numero de la fila hasta la muesca de
      // la celda: une las dos puntas de una fila ancha. Una por fila (la del primer indice que llega a ella); no en una fila latente (sin
      // valor o que no se dibuja). Es una pieza con la clave de su celda: se desliza con ella cuando el indice cambia de fila.
      const pieza = bloques.get(id);
      const tabla = porIdVar.get(id);
      if (pieza && tabla) {
        const t = disenoDeTabla(tabla.v.valor);
        const y0 = t.lineas * LINEA_ROTULO;
        const conFranja = new Set();
        for (const it of c.medida.items) {
          if (it.estado || it.k < 0 || it.k >= t.n || conFranja.has(it.k)) continue;
          conFranja.add(it.k);
          const llave = `fi|${id}|${it.texto}`;
          const x0 = pieza.hasta.x + tabla.wNombre - 2;
          const hasta = { x: x0, y: c.y + y0 + it.k * t.fila - 4 };
          const w = c.x + SEPARACION_COSTADO - x0;
          const h = CH + 8;
          const g = el('g', { class: 'rep-pieza rep-franja-g', 'data-franja': llave });
          g.append(el('rect', { x: 0, y: 0, width: w, height: h, rx: 6, class: 'rep-franja-indice' }));
          pieza.g.parentNode.insertBefore(g, pieza.g);
          bloques.set(llave, { id: llave, g, hasta, ...hasta, w, h, fila: null, columna: null, franja: true, fija: false });
        }
      }
      for (const it of c.medida.items) {
        const llave = `ci|${id}|${it.texto}`;
        const g = el('g', { class: 'rep-pieza rep-indice-g rep-indice-costado' + (it.estado ? ' rep-indice-' + it.estado : ''), 'data-celda-indice': llave, 'data-i': clave(id, [it.k]) });
        raiz.append(g);
        const cuerpo = el('g', { class: 'rep-indice-cuerpo' });
        g.append(cuerpo);
        cuerpo.append(el('path', { d: formaDeCeldaIndiceCostado(it.w), class: 'rep-celda-indice' }));
        cuerpo.append(texto(PUNTA_INDICE + (it.w - PUNTA_INDICE) / 2, ALTO_INDICE / 2 + 4, it.texto, 'rep-texto-indice', { 'text-anchor': 'middle' }));
        const hasta = { x: c.x + it.x, y: c.y + it.y };
        bloques.set(llave, { id: llave, g, hasta, ...hasta, w: it.w, h: ALTO_INDICE, fila: null, columna: null, celdaIndice: true, fija: false });
      }
    }
    const capaFija = el('g', { 'pointer-events': 'none' });
    zonaFija.append(capaFija);
    // (hasta donde llega la zona de datos: si es mas ancha que la vista, no se la fija)
    const anchoFijo = Math.max(0, ...[...fijas].map((id) => (lugares.has(id) ? lugares.get(id).x + lugares.get(id).w : 0)), ...[...celdasAbajo].filter(([id]) => fijas.has(id)).map(([, c]) => c.x + c.medida.maxX));
    const fija = { g: zonaFija, capa: capaFija, ids: fijas, ancho: anchoFijo + 8 };
    return { marcosG: new Map(), bloques, filas, alto, ancho, x0: X0, derechaPila: 0, huerfanos, visibles, anchoDisponible: disponible, zonaFija: fija };
  }

  construir(foto, anterior, previa = null) {
    const p = new Pintor(foto, anterior, this.ayudas);
    const raiz = p.capa;
    const datos = new Map();
    this.datos = datos;
    const defs = el('defs');
    defs.innerHTML =
      '<marker id="rep-punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza"/></marker>' +
      '<marker id="rep-punta-mala" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-mala"/></marker>' +
      '<marker id="rep-punta-incierta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-incierta"/></marker>' +
      // (las puntas de las flechas gruesas, la que llega, la que se retira y la que acaba de pasar a roja, miden 14 px fijos: no crecen con
      // el trazo, que las hacia de 18 a 21 px y en una flecha corta tapaban el cuerpo)
      '<marker id="rep-punta-nueva" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="' + PUNTA_GRUESA + '" markerHeight="' + PUNTA_GRUESA + '" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-nueva"/></marker>' +
      // (la del trazo azul que se expande y se desvanece al liberar el bloque: de tamano fijo, el de una punta normal; si creciera con el
      // trazo, por un instante seria enorme)
      '<marker id="rep-punta-fija" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11.2" markerHeight="11.2" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza"/></marker>' +
      '<marker id="rep-punta-gruesa" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="' + PUNTA_GRUESA + '" markerHeight="' + PUNTA_GRUESA + '" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza"/></marker>' +
      '<marker id="rep-punta-mala-gruesa" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="' + PUNTA_GRUESA + '" markerHeight="' + PUNTA_GRUESA + '" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-mala"/></marker>' +
      '<marker id="rep-punta-incierta-gruesa" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="' + PUNTA_GRUESA + '" markerHeight="' + PUNTA_GRUESA + '" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-incierta"/></marker>' +
      // (la de un puntero que se reescribio con la misma direccion: ambar, del tamano de siempre)
      '<marker id="rep-punta-reescrita" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-nueva"/></marker>' +
      '<marker id="rep-punta-vieja" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="rep-cabeza-vieja"/></marker>' +
      // El rayado de los bloques liberados: lineas diagonales, para que no dependa solo del color.
      '<pattern id="rep-rayado" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="rep-rayado-linea"/></pattern>';

    // La disposicion: donde va cada caja, variable y bloque (ver disponerMemoria y disponerAbstracta).
    const abstracta = this.esAbstracta(foto);
    const { marcosG, bloques, filas, alto, ancho, x0, derechaPila, huerfanos, visibles, anchoDisponible, zonaFija } = abstracta
      ? this.disponerAbstracta(p, raiz, foto, anterior, previa, datos)
      : this.disponerMemoria(p, raiz, foto, anterior, previa, datos);

    // ---- las flechas: para cada una, como va en la disposicion de ahora y, si los bloques que une
    // ya estaban en el paso anterior, como iba en esa (asi se la dibuja antes de que se muevan)
    const contador = () => ({ canales: 0, carriles: new Map(), llegadas: new Map() });
    const describirEn = (f, bloquesDe, ct, marcosDe) => {
      let ancla = p.anclas.get(clave(f.a, f.ruta));
      let corrido = 0;
      // Un puntero a la posicion que sigue a la ultima: se apunta al borde de la ultima.
      if (!ancla && typeof f.ruta[f.ruta.length - 1] === 'number' && f.ruta[f.ruta.length - 1] > 0) {
        ancla = p.anclas.get(clave(f.a, [...f.ruta.slice(0, -1), f.ruta[f.ruta.length - 1] - 1]));
        corrido = ancla ? ancla.w : 0;
      }
      const lo = f.origen.bloque != null ? bloquesDe.get(f.origen.bloque) : null;
      const ld = ancla && ancla.bloque != null ? bloquesDe.get(ancla.bloque) : null;
      // Un extremo que no estaba en esa disposicion: no hay como dibujarla.
      if ((f.origen.bloque != null && !lo) || (ancla && ancla.bloque != null && !ld)) return null;
      if ((f.origen.marco != null && !marcosDe.has(f.origen.marco)) || (ancla && ancla.marco != null && !marcosDe.has(ancla.marco))) return null;
      let tipo;
      if (!ancla) tipo = 'perdida';
      else if (!lo) tipo = ld ? (ld.columna === 0 ? 'pila-izquierda' : 'pila-arriba') : ancla.marco != null && f.ruta.length && !ancla.lateral ? 'pila-sobre' : 'pila-pila';
      else if (!ld) tipo = 'recta';
      else if (ld.fila === lo.fila && ld.columna === lo.columna + 1) tipo = 'recta';
      else if (ld.fila > lo.fila) tipo = 'bajo';
      else if (ld.fila < lo.fila) tipo = 'alto';
      else tipo = 'mismo';
      // (vista abstracta) Un puntero encima de lo que senala: una flecha corta hacia abajo.
      // (y mientras se anima, la de un puntero que todavia esta en otro lugar y baja hasta lo que va a senalar: rodea lo que hay en el medio)
      if (lo && ld && lo.pieza && ((lo.sobre != null && lo.sobre === ld.id) || ld.fila > lo.fila)) tipo = 'encima';
      // (vista simplificada) A una fila de una tabla: por la izquierda, sin pasar por las otras filas (ver rutaPuntos).
      if (abstracta && lo && ld && ancla && ancla.lateral && f.ruta.length === 1 && typeof f.ruta[0] === 'number') tipo = 'costado';
      const d = { tipo, destino: ancla, corrido, lo, ld, ranura: 0, corrimientoEtiqueta: 0 };
      const carril = (clase, fila) => {
        const k = `${clase}:${fila}`;
        const n = ct.carriles.get(k) || 0;
        ct.carriles.set(k, n + 1);
        return n % 6;
      };
      // Varias flechas al mismo lugar: cada una entra en su ranura y su etiqueta se corre.
      if (ancla) {
        const llave = clave(f.a, f.ruta);
        const ya = ct.llegadas.get(llave) || { n: 0, etiquetas: 0 };
        d.ranura = ya.n;
        d.corrimientoEtiqueta = ya.etiquetas;
        ct.llegadas.set(llave, { n: ya.n + 1, etiquetas: ya.etiquetas + (f.nombre ? f.nombre.length * 6 + 12 : 0) });
      }
      if (tipo === 'pila-izquierda' || tipo === 'pila-pila') d.canal = ct.canales++;
      if (tipo === 'pila-sobre') {
        d.canal = ct.canales++;
        d.carril = carril('sobre', f.a);
      }
      if (tipo === 'pila-arriba') {
        d.canal = ct.canales++;
        d.carril = carril('arriba', ld.fila);
      }
      if (tipo === 'bajo' || tipo === 'mismo') d.carril = carril('abajo', lo.fila);
      if (tipo === 'alto') d.carril = carril('arribaDe', lo.fila);
      return d;
    };
    const flechas = [];
    const vivosAntes = new Set(anterior ? anterior.monticulo.filter((b) => b.vivo).map((b) => b.id) : []);
    const liberadosVisibles = new Set(visibles.filter((b) => !b.vivo).map((b) => b.id));
    const ctFinal = contador();
    const ctPrevio = contador();
    for (const f of p.flechas) {
      const final = describirEn(f, bloques, ctFinal, marcosG);
      const previo = previa && anterior ? describirEn(f, previa.bloques, ctPrevio, previa.marcosG) : null;
      // Una flecha nueva hacia un bloque que acaba de aparecer espera al final del movimiento.
      flechas.push({
        ...f,
        final,
        previo,
        tarde: Boolean(f.cambio && !previo),
        desdeNulo: p.eraNulo.has(f.claveOrigen),
        recienLiberada: Boolean(f.muerto && vivosAntes.has(f.a)),
        // Sale de un bloque liberado: es un dato viejo que quedo en la memoria, no un enlace que valga.
        deLiberado: f.origen.bloque != null && liberadosVisibles.has(f.origen.bloque),
      });
    }

    // Una flecha que seguia a una variable de un bloque o de una funcion que ya no esta: antes iba a esa variable (en la escena
    // anterior) y ahora termina en una "×". Se ve la caja desvanecerse y, despues, la flecha retroceder hasta la cruz.
    if (previa && anterior) {
      for (const fl of flechas) {
        if (fl.cambio || !fl.final || fl.final.tipo !== 'perdida' || fl.incierta) continue;
        const fp = previa.flechas.find((x) => x.claveOrigen === fl.claveOrigen && x.a === fl.a && x.final && x.final.tipo !== 'perdida' && x.final.destino && x.final.destino.marco != null);
        if (!fp) continue;
        fl.destinoSeVa = true;
        fl.destinoViejo = { f: fp, d: fp.final, escena: previa };
      }
    }
    const svg = el('svg', {
      viewBox: `0 0 ${ancho} ${alto + 10}`,
      width: ancho,
      height: alto + 10,
      class: 'rep-svg',
      role: 'img',
      'aria-label': describir(foto),
    });
    const capaFlechas = el('g');
    const capaResalte = el('g', { 'pointer-events': 'none' }); // los parpadeos de lo que acaba de recibir una direccion
    svg.append(defs, raiz, capaFlechas, capaResalte);
    this.alAire(svg);
    // La casilla a la que llega una flecha desde arriba (el primer elemento de un arreglo, por ejemplo) se marca con un borde de color.
    for (const fl of flechas) {
      if (fl.final && (fl.final.tipo === 'pila-sobre' || fl.final.tipo === 'costado' || (fl.final.tipo === 'pila-pila' && fl.final.destino && fl.final.destino.lateral))) {
        const rect = p.rectas.get(clave(fl.a, fl.ruta));
        if (rect) rect.classList.add('rep-apuntada');
      }
    }
    // Un puntero que cambio de destino: como iba hacia el viejo (para deslizar la flecha). Un puntero
    // que dejo de apuntar (paso a NULL): una flecha que solo se ve retrayendose.
    const ctViejo = contador();
    const bloquesViejos = previa ? previa.bloques : bloques;
    const marcosViejos = previa ? previa.marcosG : marcosG;
    for (const fl of flechas) {
      if (!fl.cambio) continue;
      const prev = p.previos.get(fl.claveOrigen);
      // Un puntero que no tenia direccion (su flecha iba a un "?") y ahora apunta a algo: la flecha del "?" pasa a continua y ambar, se
      // ensancha (con la punta chica: el recorrido al "?" es corto) y se redirige al destino, con la punta creciendo (ver pintarFlechas).
      // Si el destino acaba de aparecer (nuevo = malloc(...): la flecha es "tarde", se dibuja al final), lo mismo, pero en otros tiempos:
      // pasa a ambar y se ensancha mientras aparece el bloque, y se redirige cuando ya esta (ver inciertaTarde en mostrarBase).
      if (!prev && p.eraIncierto.has(fl.claveOrigen)) {
        fl.desdeIncierto = true;
        const alIncierto = describirEn({ ...fl, a: null, ruta: [] }, bloquesViejos, ctViejo, marcosViejos);
        if (fl.tarde) fl.viejoIncierto = alIncierto;
        else fl.viejo = alIncierto;
        continue;
      }
      if (!prev || (prev.a === fl.a && prev.ruta.join('/') === fl.ruta.join('/'))) continue;
      if (!p.anclas.get(clave(prev.a, prev.ruta))) continue; // el destino viejo ya no esta a la vista
      fl.viejo = describirEn({ ...fl, a: prev.a, ruta: prev.ruta }, bloquesViejos, ctViejo, marcosViejos);
    }
    const retiradas = [];
    const conFlecha = new Set(p.flechas.map((f) => f.claveOrigen));
    for (const [llave, prev] of p.previos) {
      if (!p.cambios.has(llave) || conFlecha.has(llave)) continue;
      const origen = p.anclas.get(llave);
      // Un bloque liberado que ya nadie senala deja de dibujarse: se lo ve desvanecerse junto con la flecha.
      const seVaDeLaVista = Boolean(previa && previa.bloques.has(prev.a) && !bloques.has(prev.a));
      if (!origen || !(p.anclas.get(clave(prev.a, prev.ruta)) || seVaDeLaVista)) continue;
      // El puntero sigue ahi y su flecha termina (pasa a NULL): la flecha se contrae hasta su casilla.
      const r = { origen, deId: null, nombre: null, a: prev.a, ruta: prev.ruta, muerto: Boolean(prev.muerto), fuera: false, cambio: true, tarde: false, retirada: true, claveOrigen: llave, haciaNulo: p.ahoraNulo.has(llave) };
      if (seVaDeLaVista) Object.assign(r, { escenaOrigen: previa, desvanece: true });
      r.viejo = describirEn(r, bloquesViejos, ctViejo, marcosViejos);
      retiradas.push(r);
    }
    // Un puntero que no tenia direccion (su flecha iba a un "?") y ahora es NULL o apunta a algo: esa flecha tambien se contrae.
    const desdeIncierto = new Set(flechas.filter((f) => f.desdeIncierto && f.tarde && !f.viejoIncierto).map((f) => f.claveOrigen));
    for (const llave of p.eraIncierto) {
      if (!p.cambios.has(llave) || (conFlecha.has(llave) && !desdeIncierto.has(llave))) continue;
      const origen = p.anclas.get(llave);
      if (!origen) continue;
      const r = { origen, deId: null, nombre: null, a: null, ruta: [], muerto: false, fuera: false, cambio: true, tarde: false, retirada: true, incierta: true, marcaFija: true, claveOrigen: llave, haciaNulo: p.ahoraNulo.has(llave) };
      r.viejo = describirEn(r, bloquesViejos, ctViejo, marcosViejos);
      retiradas.push(r);
    }
    // (vista abstracta) Como iba cada flecha en el paso anterior: su ranura (por donde entraba, si varias llegan al mismo lugar) y sus
    // carriles son los que tenia entonces, no los de contarlas de nuevo ahora; si no, al empezar a moverse se correria de golpe.
    if (abstracta && previa) {
      const antes = new Map(previa.flechas.filter((x) => x.final && x.claveOrigen != null).map((x) => [x.claveOrigen, x.final]));
      const igualar = (d, llave) => {
        const v = antes.get(llave);
        if (!d || !v || v.tipo !== d.tipo || !v.destino || !d.destino || v.destino.bloque !== d.destino.bloque || v.destino.marco !== d.destino.marco) return;
        for (const campo of ['ranura', 'carril', 'canal', 'corrimientoEtiqueta']) if (v[campo] != null) d[campo] = v[campo];
      };
      for (const fl of flechas) {
        igualar(fl.previo, fl.claveOrigen);
        igualar(fl.viejo, fl.claveOrigen);
      }
      for (const r of retiradas) igualar(r.viejo, r.claveOrigen);
    }
    // Un puntero que desaparece (se va la caja de su funcion, o termina el bloque { } donde estaba declarado): su flecha se
    // desvanece en su lugar, en el mismo tiempo en que se dibujan las nuevas (la de main que recibe la direccion).
    if (previa && anterior) {
      for (const fp of previa.flechas) {
        // (en la vista abstracta, la de una variable que deja de verse: su pieza tambien se desvanece, ver mostrarBase)
        const dePiezaQueSeVa = fp.origen.bloque != null && previa.vista === 'abstracta' && !bloques.has(fp.origen.bloque) && previa.datos.get(fp.origen.bloque)?.bloque === false;
        if ((fp.origen.marco == null && !dePiezaQueSeVa) || p.anclas.has(fp.claveOrigen) || !fp.final) continue;
        // Con retirada: si apuntaba a un bloque liberado se desvanece toda en rojo (y no con el cuerpo ambar de lo nuevo).
        retiradas.push({ ...fp, deId: null, nombre: null, cambio: true, retirada: true, tarde: false, previo: null, viejo: fp.final, escenaOrigen: previa, seVa: true });
      }
    }
    // (vista simplificada) La zona de datos se fija solo si ninguna flecha llega a ella (la de un puntero a un int, por ejemplo): la flecha
    // sale de la zona de la lista, que se desplaza, y quedaria cortada. Lo que hace falta para fijarla va en el grupo (asi lo tienen sus copias).
    if (zonaFija) {
      const llega = (d) => Boolean(d && d.destino && d.destino.bloque != null && zonaFija.ids.has(d.destino.bloque));
      zonaFija.libre = ![...flechas, ...retiradas].some((f) => llega(f.final) || llega(f.previo) || llega(f.viejo));
      zonaFija.g.setAttribute('data-ancho', String(zonaFija.ancho));
      if (zonaFija.libre) zonaFija.g.setAttribute('data-libre', '1');
    }

    return {
      svg,
      bloques,
      filas,
      retiradas,
      desvanecen: [],
      destinoSeVa: flechas.some((f) => f.destinoSeVa),
      huerfanos,
      capaResalte,
      anclas: p.anclas,
      alto,
      marcosG,
      raiz,
      salientes: [],
      filasPrevias: previa ? previa.filas : filas,
      flechas,
      capaFlechas,
      derechaPila,
      x0,
      datos,
      cambios: p.cambios,
      previos: p.previos,
      datosAnterior: anterior ? indexar(anterior) : new Map(),
      vista: abstracta ? 'abstracta' : 'memoria',
      anchoDisponible,
      zonaFija,
    };
  }

  // ----------------------------------------------------------------- flechas

  // Los puntos de la ruta de una flecha, con los bloques donde estan ahora.
  // "escena" es la del paso anterior para la flecha de una caja que ya se fue.
  rutaPuntos(f, d, filas, escena = this.escena) {
    const { bloques, marcosG, derechaPila } = escena;
    const absoluto = (a) => {
      if (a.bloque != null) {
        const pos = bloques.get(a.bloque).actual;
        return { x: pos.x + a.x, y: pos.y + a.y, w: a.w, h: a.h };
      }
      // Una casilla de la pila va con su caja, que puede estar subiendo o bajando.
      if (a.marco != null) return { x: a.x, y: a.y + marcosG.get(a.marco).actual.y, w: a.w, h: a.h };
      return a;
    };
    const S = absoluto(f.origen);
    const sx = S.x + S.w / 2;
    const sy = S.y + S.h / 2;
    if (d.tipo === 'perdida') {
      // Apunta a algo que ya no esta (una variable de una funcion que termino).
      return [{ x: sx, y: sy }, { x: sx + 34, y: sy }];
    }
    const t0 = absoluto(d.destino);
    const T = { x: t0.x + d.corrido, y: t0.y, w: t0.w, h: t0.h };
    const tx = T.x + T.w / 2;
    const ty = T.y + T.h / 2;
    // (vista abstracta) Por donde entra por arriba una flecha que baja a un nodo: al medio, salvo que el nodo tenga punteros encima (su
    // flecha llega al medio); entonces por el costado de donde viene, al lado de la de ellos, sin pasar por sus casillas.
    const abstracta = escena.vista === 'abstracta';
    const entradaArriba = (desde = sx) => {
      const ocupado = d.destino.bloque != null && [...bloques.values()].some((b) => b.sobre != null && b.sobre === d.destino.bloque && b.g);
      if (!ocupado) return tx;
      const lado = 6 * Math.min(d.ranura, 2);
      return desde > tx ? T.x + T.w - 8 - lado : T.x + 8 + lado;
    };
    switch (d.tipo) {
      case 'pila-izquierda': {
        const cx = derechaPila + 10 + 6 * d.canal;
        const yy = ty + 6 * Math.min(d.ranura, 4);
        return [{ x: S.x + S.w, y: sy }, { x: cx, y: sy }, { x: cx, y: yy }, { x: T.x, y: yy }];
      }
      case 'pila-arriba': {
        const cx = derechaPila + 10 + 6 * d.canal;
        const lane = filas[d.ld.fila].y - 6 - 6 * d.carril;
        const xx = tx + 8 * Math.min(d.ranura, 3);
        return [{ x: S.x + S.w, y: sy }, { x: cx, y: sy }, { x: cx, y: lane }, { x: xx, y: lane }, { x: xx, y: T.y }];
      }
      case 'pila-sobre': {
        // A un elemento (o un campo) de una variable de la pila: por un carril encima de su fila y hacia abajo, sobre la casilla.
        // La bajada final es lo que mide la cabeza (menos medio trazo): asi la base de la cabeza queda a la altura del borde de arriba del carril.
        const { grosor, cabeza } = medidasDeCabeza(f);
        const cx = derechaPila + 8 + 6 * d.canal;
        const lane = T.y - (cabeza - grosor / 2) - (grosor + 1.5) * Math.min(d.carril, 2);
        const xx = tx + 6 * Math.min(d.ranura, 3);
        return [{ x: S.x + S.w, y: sy }, { x: cx, y: sy }, { x: cx, y: lane }, { x: xx, y: lane }, { x: xx, y: T.y }];
      }
      case 'pila-pila': {
        const cx = derechaPila + 8 + 6 * d.canal;
        const yy = ty + 6 * Math.min(d.ranura, 4);
        return [{ x: S.x + S.w, y: sy }, { x: cx, y: sy }, { x: cx, y: yy }, { x: T.x + T.w, y: yy }];
      }
      case 'recta': {
        const x1 = S.x + S.w;
        const recta = Math.abs(ty - sy) < 3 ? [{ x: x1, y: sy }, { x: T.x, y: sy }] : [{ x: x1, y: sy }, { x: x1 + 16, y: sy }, { x: T.x - 16, y: ty }, { x: T.x, y: ty }];
        // (vista abstracta) Mientras se anima, el nodo todavia no esta a la derecha (viene de otra fila a ponerse al lado): la flecha
        // entra por arriba hasta que el nodo llega. Mientras el nodo esta bien abajo, baja desde la casilla como 'bajo'; cuando ya
        // esta casi a la altura, sale por la derecha, baja (o sube) hasta justo encima del nodo y entra por arriba; y cuando el nodo
        // llega a la derecha, es la flecha recta. Entre una forma y la otra pasa de a poco (con "mezclar"), sin saltos.
        const enLugar = (v, desde, hasta) => Math.max(0, Math.min(1, (v - desde) / (hasta - desde)));
        const aLaDerecha = enLugar(T.x, x1 + 20, x1 + 48);
        if (!abstracta || aLaDerecha >= 1) return recta;
        const y1 = S.y + S.h;
        const xe = entradaArriba(Infinity); // (siempre por el costado derecho: no salta de lado cuando el nodo pasa por debajo)
        const xc = x1 + 12;
        const xa = Math.min(xe, xc - 8);
        const porArriba = [{ x: x1, y: sy }, { x: xc, y: sy }, { x: xc, y: T.y - 12 }, { x: xa, y: T.y - 12 }, { x: xa, y: T.y }];
        const desdeAbajo = [{ x: sx, y: y1 }, { x: sx, y: y1 + 16 }, { x: xe, y: y1 + 16 }, { x: xe, y: T.y }];
        const abajo = enLugar(T.y - 12, y1 + 16, y1 + 56);
        return mezclar(mezclar(porArriba, desdeAbajo, abajo), recta, aLaDerecha);
      }
      case 'bajo': {
        const lane = filas[d.lo.fila].fondo + 10 + 6 * d.carril;
        const xe = abstracta ? entradaArriba() : tx;
        return [{ x: sx, y: S.y + S.h }, { x: sx, y: lane }, { x: xe, y: lane }, { x: xe, y: T.y }];
      }
      case 'mismo': {
        const lane = filas[d.lo.fila].fondo + 10 + 6 * d.carril;
        return [{ x: sx, y: S.y + S.h }, { x: sx, y: lane }, { x: tx, y: lane }, { x: tx, y: T.y + T.h }];
      }
      case 'costado': {
        // (vista simplificada) A una fila de una tabla: sale de la casilla hacia el costado de la tabla, baja (o sube) por fuera, a la
        // izquierda de su nombre, y entra a la altura de la fila hasta el numero de la fila (la fila se marca: ver rep-apuntada).
        const pieza = d.destino.bloque != null ? bloques.get(d.destino.bloque) : null;
        const px = pieza ? (pieza.actual || pieza.hasta).x : T.x - ANCHO_INDICE;
        const lado = 6 * Math.min(d.ranura, 2);
        const xl = px - 8 - lado;
        const arriba = S.y + S.h <= T.y;
        const ys = arriba ? S.y + S.h : S.y;
        const yd = arriba ? ys + 8 : ys - 8;
        const yy = ty + 4 * Math.min(d.ranura, 2);
        const fila = String(f.ruta[0]);
        const xe = T.x - 8 - fila.length * 6.6;
        return [{ x: sx, y: ys }, { x: sx, y: yd }, { x: xl, y: yd }, { x: xl, y: yy }, { x: xe, y: yy }];
      }
      case 'encima': {
        const y1 = S.y + S.h;
        const lado = 6 * Math.min(d.ranura, 2); // (varias que llegan del mismo lado no se enciman)
        // Lo que hay entre las dos alturas (entre el borde de abajo de la casilla y lo que senala: las otras casillas y los nodos), para
        // no pasar por encima. No cuenta lo que esta en movimiento: solo pasa un momento por ahi (como aux cuando baja a su lugar, al
        // pasar entre lista (insertarFinal) y lista (main)).
        const arriba = Math.min(y1, T.y);
        const abajo = Math.max(y1, T.y);
        const estorbos = [];
        for (const b of bloques.values()) {
          const pos = b.actual || b.hasta;
          if (!pos || !b.g || b.id === f.origen.bloque || b.id === d.destino.bloque) continue;
          const lejos = (q) => !q || Math.abs(pos.x - q.x) > 0.5 || Math.abs(pos.y - q.y) > 0.5;
          if (lejos(b.hasta) && lejos(b.desde)) continue;
          const alto = b.h + (b.g.classList.contains('rep-pieza') ? 0 : ENCABEZADO);
          if (pos.y + alto <= arriba + 2 || pos.y >= abajo - 2) continue;
          estorbos.push({ x0: pos.x - 6, x1: pos.x + b.w + 6 });
        }
        const libre = (x) => !estorbos.some((e) => x >= e.x0 && x <= e.x1);
        // Cuanto se mete una columna en lo que estorba (0 si esta libre): para pasar de a poco de un recorrido al otro.
        const metida = (x) => Math.max(0, ...estorbos.map((e) => (x >= e.x0 && x <= e.x1 ? Math.min(x - e.x0, e.x1 - x) : 0)));
        // Esta lejos y hay algo en el medio (mientras se anima, la casilla todavia no llego a su lugar): rodea por la derecha y entra por
        // el costado derecho del nodo, al lado de la flecha que ya llegaba. Si la columna por donde entra esta libre, dobla ahi; si no,
        // baja por el primer hueco a la derecha del nodo que no pase por ninguna casilla ni nodo entre las dos alturas.
        const rodeo = () => {
          const xx = T.x + T.w - 8 - lado;
          const salida = y1 + 8;
          // (el tramo que baja al nodo, mas largo que la punta: el cuerpo termina arriba de ella y no en su costado)
          const entrada = Math.max(salida + 4, T.y - 24);
          if (libre(xx)) return [{ x: sx, y: y1 }, { x: sx, y: salida }, { x: xx, y: salida }, { x: xx, y: T.y }];
          let xc = T.x + T.w + 18 + lado;
          for (let vueltas = 0; vueltas < 20; vueltas++) {
            const choca = estorbos.find((e) => xc >= e.x0 && xc <= e.x1);
            if (!choca) break;
            xc = choca.x1 + 8 + lado;
          }
          return [{ x: sx, y: y1 }, { x: sx, y: salida }, { x: xc, y: salida }, { x: xc, y: entrada }, { x: xx, y: entrada }, { x: xx, y: T.y }];
        };
        // La casilla esta encima del nodo: derecho hacia abajo; si esta corrida a un costado (varios punteros sobre el mismo nodo), entra
        // por ESE costado del nodo, asi no se cruza con la del puntero que esta en el medio. Vale aunque, mientras se anima, la distancia
        // crezca un momento (el nodo baja antes que la casilla): la flecha queda igual, solo mas larga.
        if (y1 <= T.y) {
          // (la columna por donde entra es la de la casilla llevada al nodo: si la casilla se corre de a poco, la flecha tambien)
          const xl = Math.max(T.x + 8 + lado, Math.min(T.x + T.w - 8 - lado, sx));
          // (el tramo final, el que baja al destino, mide al menos lo que la punta: si no, el cuerpo dobla por debajo de la base de la punta y
          // se lo ve al costado de ella, como pasaba con la punta gruesa mientras la casilla se corre, en p++ por una cadena)
          const doblez = Math.max(y1 + 3, Math.min(y1 + Math.min((T.y - y1) / 2, 13), T.y - medidasDeCabeza(f).cabeza - 2));
          const directa = Math.abs(xl - sx) < 0.5 ? [{ x: sx, y: y1 }, { x: sx, y: T.y }] : [{ x: sx, y: y1 }, { x: sx, y: doblez }, { x: xl, y: doblez }, { x: xl, y: T.y }];
          // Si una casilla que se corre empieza a pasar por encima de algo que esta quieto, la flecha no cambia de golpe al rodeo:
          // pasa de a poco, a medida que la columna se mete en lo que estorba (del todo a los 40 px).
          const peso = Math.min(1, Math.max(metida(sx), metida(xl)) / 40);
          return peso <= 0 ? directa : mezclar(directa, rodeo(), peso);
        }
        return rodeo();
      }
      default: {
        // 'alto': hacia una fila de arriba
        const lane = filas[d.lo.fila].y - 6 - 6 * d.carril;
        return [{ x: sx, y: S.y }, { x: sx, y: lane }, { x: tx, y: lane }, { x: tx, y: T.y + T.h }];
      }
    }
  }

  // El grupo de dibujo de una flecha: la zona para senalarla, el trazo y, si corresponde, su nombre.
  grupoDeFlecha(f, d, puntos, indice) {
    const fin = puntos[puntos.length - 1];
    // Una flecha que se retira (el puntero pasa a NULL, el bloque se va de la vista o termina la funcion) conserva su
    // color, azul o rojo segun adonde apuntaba, y va mas gruesa para que se vea que cambia: el ambar es solo de lo que llega.
    const retirada = Boolean(f.retirada);
    // La que acaba de pasar a rojo porque se libero el bloque que apunta: queda mas gruesa mientras se ve este paso.
    const rojaNueva = f.recienLiberada && f.muerto && d.tipo !== 'perdida' && !retirada;
    const g = el('g', {
      class: 'rep-flecha-g' + (f.cambio && !retirada ? ' rep-nueva' : '') + (f.reescrita && !retirada ? ' rep-reescrita' : '') + (retirada && !f.incierta ? ' rep-retirada' : '') + (rojaNueva ? ' rep-roja-nueva' : '') + (f.tarde ? ' rep-tarde' : ''),
      'data-o': f.deId,
      'data-d': f.a,
      'data-i': indice,
      'data-k': f.claveOrigen || '',
    });
    // Mientras se atenuan las flechas que no intervienen: la que cambia o la que recorre un acceso queda como estaba.
    if (f.cambio || f.reescrita || f.retirada || (this.involucradas && this.involucradas.has(f.claveOrigen))) g.classList.add('rep-activa');
    if (this.enfoquePregunta && this.enfoquePregunta.has(f.claveOrigen)) g.classList.add('rep-enfocada');
    g.puntosCompletos = puntos;
    // Una flecha nueva hacia un bloque que acaba de aparecer espera a que termine el movimiento.
    if (f.tarde && this.fase !== 'FIN') g.style.opacity = '0';
    // Punteada y roja: apunta a algo que no esta (una variable que ya no existe) o fuera del arreglo.
    // Continua y roja: apunta a un bloque liberado (el puntero sigue apuntando, pero la memoria ya no es suya).
    // Punteada y de otro color: un puntero que nunca recibio una direccion (hacia un "?"): no es un error, es algo que no se sabe.
    const incierta = Boolean(f.incierta);
    const punteada = !incierta && (f.fuera || d.tipo === 'perdida');
    const liberada = f.muerto && d.tipo !== 'perdida';
    // La que sale de un bloque liberado (y no apunta a otro liberado ni a algo que no esta) se apaga en gris: el dato sigue
    // ahi, pero ya no es un enlace de la lista.
    const vieja = Boolean(f.deLiberado) && !liberada && !punteada && !f.cambio && !retirada;
    if (vieja) g.classList.add('rep-de-liberado');
    const marcaNormal = vieja ? 'url(#rep-punta-vieja)' : f.cambio && !retirada ? 'url(#rep-punta-nueva)' : f.reescrita && !retirada ? 'url(#rep-punta-reescrita)' : 'url(#rep-punta)';
    const trazado = camino(puntos);
    // Un trazo invisible y ancho, para poder senalarla con el cursor o con el dedo.
    g.append(el('path', { d: trazado, class: 'rep-flecha-zona' }));
    // (mientras la flecha mide menos que su punta, se dibuja sin ella: si no, la punta se dibuja hacia atras desde el extremo y tapa la
    // casilla de la que sale; pasa mientras una flecha nace o se recoge)
    const sinPunta = largoDe(puntos) < medidasDeCabeza(f).cabeza + 2;
    // (una flecha gruesa lleva la punta de su tamano fijo: ver PUNTA_GRUESA)
    const gruesa = medidasDeCabeza(f).gruesa && (f.cambio || retirada || rojaNueva);
    const conGrosor = (marca) => (gruesa && marca !== 'url(#rep-punta-nueva)' && marca !== 'url(#rep-punta-vieja)' ? marca.replace(')', '-gruesa)') : marca);
    g.append(
      el('path', {
        d: trazado,
        class: 'rep-flecha' + (incierta ? ' rep-flecha-incierta' : punteada ? ' rep-flecha-mala' : liberada ? ' rep-flecha-liberada' : ''),
        ...(sinPunta ? {} : { 'marker-end': conGrosor(incierta ? 'url(#rep-punta-incierta)' : punteada || liberada ? 'url(#rep-punta-mala)' : marcaNormal) }),
      })
    );
    // En el paso en que se libera el bloque, la flecha pasa de azul a rojo con un fundido.
    if (liberada && f.recienLiberada && this.fundir && this.fase === 'FIN') {
      g.append(el('path', { d: trazado, class: 'rep-flecha rep-fundido', 'marker-end': 'url(#rep-punta-fija)' }));
    }
    // Al final de la que no sabe adonde va, un "?" (magenta); al final de la que apunta a algo que ya no esta, una "×" (roja):
    // no se sabe frente a no hay nada. El "✗" queda para el falso de una condicion.
    if (d.tipo === 'perdida' && !f.marcaFija) g.append(incierta ? texto(fin.x + 6, fin.y + 4, '?', 'rep-incierto-texto') : texto(fin.x + 6, fin.y + 4, '×', 'rep-perdida-texto'));
    // El nombre de la variable de la que sale, junto a la punta.
    if (f.nombre && d.tipo !== 'perdida') {
      const w = f.nombre.length * 6 + 8;
      const previoPunto = puntos[puntos.length - 2];
      const vertical = Math.abs(previoPunto.x - fin.x) < 1;
      // Si la flecha llega desde la derecha, el nombre va a la derecha de la punta; si no, a la izquierda.
      const deLaDerecha = !vertical && previoPunto.x > fin.x;
      const corr = d.corrimientoEtiqueta;
      const bx = vertical ? fin.x + 5 + corr : deLaDerecha ? fin.x + 8 + corr : fin.x - w - 8 - corr;
      const by = vertical ? fin.y - (previoPunto.y < fin.y ? 20 : -8) : fin.y - 17;
      const rotulo = el('g', { class: 'rep-etiqueta-g' });
      rotulo.append(el('rect', { x: bx, y: by, width: w, height: 13, rx: 3, class: 'rep-etiqueta' + (f.cambio ? ' rep-etiqueta-nueva' : '') }));
      rotulo.append(texto(bx + w / 2, by + 10, f.nombre, 'rep-etiqueta-texto', { 'text-anchor': 'middle' }));
      g.append(rotulo);
    }
    return g;
  }

  // El texto (data-k) de una casilla de la escena de ahora, o null.
  textoDeCasilla(k) {
    for (const t of this.escena.svg.querySelectorAll('text[data-k]')) if (t.getAttribute('data-k') === k) return t;
    return null;
  }

  // El punto de una casilla de puntero de la escena de ahora, o null.
  puntoDeCasilla(k) {
    for (const c of this.escena.svg.querySelectorAll('circle[data-k]')) if (c.getAttribute('data-k') === k) return c;
    return null;
  }

  // Lo que la animacion le hizo a las casillas (el NULL que aparece, el punto que crece) vuelve a como esta en la figura.
  restaurarCasillas() {
    for (const t of this.nulosAnimados) {
      t.style.opacity = '';
      t.style.transform = '';
    }
    this.nulosAnimados.clear();
    for (const c of this.puntosAnimados) c.setAttribute('r', '4');
    this.puntosAnimados.clear();
  }

  // Un puntero pasa a NULL: cuando la flecha termino de contraerse (hasta 0,7 del tiempo), el punto se achica y la palabra emerge.
  puntoANulo(r, k, hijos) {
    const e = Math.max(0, (k - 0.7) / 0.3);
    const caja = this.absolutoDe(this.escena, r.origen);
    if (caja && e < 1) {
      hijos.push(el('circle', { cx: caja.x + caja.w / 2, cy: caja.y + caja.h / 2, r: 4 * (1 - e), class: 'rep-punto' + (r.incierta ? ' rep-punto-incierto' : '') }));
    }
    const t = this.textoDeCasilla(r.claveOrigen);
    if (t) {
      t.style.opacity = String(e);
      t.style.transformBox = 'fill-box';
      t.style.transformOrigin = 'center';
      t.style.transform = `scale(${0.6 + 0.4 * e})`;
      this.nulosAnimados.add(t);
    }
  }

  // Un puntero pasa de NULL a una direccion: la palabra se retira y el punto crece, antes de que la flecha empiece a salir.
  nuloQueSale(f, e, hijos) {
    const caja = this.absolutoDe(this.escena, f.origen);
    if (caja && e < 1) {
      const t = texto(caja.x + caja.w / 2, caja.y + caja.h / 2 + 4, 'NULL', 'rep-nulo-saliente', { 'text-anchor': 'middle' });
      t.style.opacity = String(1 - e);
      hijos.push(t);
    }
    const c = this.puntoDeCasilla(f.claveOrigen);
    if (c) {
      c.setAttribute('r', String(4 * e));
      this.puntosAnimados.add(c);
    }
  }

  // La flecha de un puntero que sigue ahi pero cuyo destino se va (la variable de un bloque o de una funcion que termina): quieta y
  // roja mientras lo que se va se desvanece (primer 40 % del tiempo A) y, desde el 50 %, la punta retrocede hasta el muñon de la
  // "×" mientras se vuelve punteada.
  flechaQueRetrocede(f, filas, indice, hijos) {
    const viejo = f.destinoViejo;
    const completa = this.rutaPuntos(viejo.f, viejo.d, viejo.escena.filas, viejo.escena);
    const corta = this.rutaPuntos(f, f.final, filas);
    const retro = Math.max(0, (this.kA - 0.5) / 0.5);
    const color = Math.min(1, retro * 2);
    const puntos = unir(completa, corta, retro);
    const sinNombre = { ...f, nombre: null, retirada: false };
    // Desde que empieza este tiempo el cuerpo ya es rojo (continuo: sigue yendo a la variable que se desvanece); al retroceder
    // se vuelve punteado.
    const continua = this.grupoDeFlecha({ ...sinNombre, cambio: false, muerto: true }, viejo.d, puntos, indice);
    continua.classList.add('rep-activa');
    continua.style.opacity = String(1 - color);
    hijos.push(continua);
    if (color > 0) {
      const roja = this.grupoDeFlecha({ ...sinNombre, cambio: false, marcaFija: true }, f.final, puntos, indice);
      roja.classList.add('rep-activa');
      const punta = puntos[puntos.length - 1];
      roja.append(texto(punta.x + 6, punta.y + 4, '×', 'rep-perdida-texto'));
      roja.style.opacity = String(color);
      hijos.push(roja);
    }
  }

  // Si lo que ubica una punta de una flecha (un bloque o la caja de una funcion) esta en la escena actual.
  // Calcula algo con todos los bloques puestos donde estaban ("desde") o donde van ("hasta"), y los devuelve a donde estan.
  enMomento(cual, calcular) {
    const guardadas = [];
    for (const b of this.escena.bloques.values()) {
      if (!b[cual]) continue;
      guardadas.push([b, b.actual]);
      b.actual = b[cual];
    }
    try {
      return calcular();
    } finally {
      for (const [b, actual] of guardadas) b.actual = actual;
    }
  }

  anclaPresente(a) {
    if (!a) return false;
    if (a.bloque != null) return this.escena.bloques.has(a.bloque);
    if (a.marco != null) return this.escena.marcosG.has(a.marco);
    return true;
  }

  // La flecha de un puntero que no tenia direccion (iba a un "?") y recibe una. Durante la retencion (kPre): en la primera mitad la flecha
  // del "?" pasa de magenta punteada a ambar continua (y el punto hueco de la casilla, a lleno); en la segunda, el cuerpo se ensancha,
  // con la punta de su tamano de siempre (el recorrido al "?" es corto: una punta grande lo taparia). Despues (kA) se redirige al
  // destino y la punta crece hasta la de una flecha nueva. El "?" se queda en su lugar y se desvanece mientras se redirige.
  flechaDesdeIncierta(f, d, filas, indice, hijos, pre = this.kPre ?? 1, k = this.kA) {
    const color = Math.min(1, pre / 0.5);
    const ancho = Math.max(0, Math.min(1, (pre - 0.5) / 0.5));
    const alIncierto = f.viejo || f.viejoIncierto;
    const vieja = this.rutaPuntos(f, alIncierto, filas);
    const nueva = pre < 1 ? vieja : this.rutaPuntos(f, d, filas);
    // (se deforma de un recorrido al otro, recorriendolos por partes iguales: asi la punta gira de a poco de la derecha, hacia el "?", a
    // la direccion en que llega al destino; uniendo punto con punto, el ultimo tramo tomaba enseguida la direccion final, de golpe)
    const puntos = pre < 1 ? vieja : mezclar(vieja, nueva, k);
    const { grosor: GRUESO, cabeza: CABEZA } = medidasDeCabeza({ cambio: true });
    const NORMAL = medidasDeCabeza({}).grosor;
    const chica = medidasDeCabeza({}).cabeza;
    // la punta: chica mientras se ensancha; crece mientras se redirige. Va en la direccion del tramo final del recorrido (la cuerda de
    // lo que ocupa la punta, que cambia sin saltos).
    const largo = pre < 1 ? chica : chica + (CABEZA - chica) * k;
    const total = largoDe(puntos);
    const fin = puntos[puntos.length - 1];
    const conPunta = total > largo + 2;
    let ux = 1;
    let uy = 0;
    let cuerpo = puntos;
    if (conPunta) {
      const hasta = recortar(puntos, total - largo * 0.8);
      const atras = hasta ? hasta[hasta.length - 1] : puntos[0];
      const l = Math.hypot(fin.x - atras.x, fin.y - atras.y) || 1;
      ux = (fin.x - atras.x) / l;
      uy = (fin.y - atras.y) / l;
      // el cuerpo termina adentro de la punta, asi no asoma por los costados de ella
      cuerpo = recortar(puntos, total - largo * 0.5) || puntos;
    }
    // la flecha ambar, sin su punta (va aparte, del tamano que corresponde)
    // (sin "tarde": la de un bloque nuevo la dibuja este recorrido, no dibujarNuevas)
    const grupo = this.grupoDeFlecha({ ...f, tarde: false }, d, cuerpo, indice);
    const trazo = grupo.querySelector('path.rep-flecha');
    if (trazo) {
      trazo.removeAttribute('marker-end');
      trazo.style.strokeWidth = String(NORMAL + (GRUESO - NORMAL) * ancho);
    }
    grupo.style.opacity = String(color);
    if (conPunta) {
      const bx = fin.x - ux * largo;
      const by = fin.y - uy * largo;
      const m = largo / 2;
      grupo.append(el('path', { d: `M${fin.x},${fin.y} L${bx - uy * m},${by + ux * m} L${bx + uy * m},${by - ux * m} z`, class: 'rep-cabeza-nueva' }));
    }
    // la flecha del "?" como era (magenta punteada), que se desvanece mientras aparece la ambar
    if (color < 1) {
      const antes = this.grupoDeFlecha({ ...f, cambio: false, tarde: false, incierta: true, marcaFija: true }, alIncierto, vieja, -1);
      antes.style.opacity = String(1 - color);
      hijos.push(antes);
    }
    hijos.push(grupo);
    const punta = vieja[vieja.length - 1];
    const marca = texto(punta.x + 6, punta.y + 4, '?', 'rep-incierto-texto');
    marca.style.opacity = String(pre < 1 ? 1 : Math.max(0, 1 - k));
    hijos.push(marca);
    // el punto de la casilla: hueco (magenta) -> lleno
    const punto = this.escena.svg && this.escena.svg.querySelector(`circle.rep-punto[data-k="${f.claveOrigen}"]`);
    if (punto) {
      punto.style.opacity = color < 1 ? String(color) : '';
      if (color < 1) {
        const hueco = el('circle', { cx: punto.getAttribute('cx'), cy: punto.getAttribute('cy'), r: 4, class: 'rep-punto rep-punto-incierto' });
        // (la casilla puede estar en una pieza que se mueve: el punto hueco va en la capa de las flechas, en coordenadas de la figura)
        const caja = punto.getCTM && this.escena.capaFlechas.getCTM ? punto.getCTM() : null;
        const capa = this.escena.capaFlechas.getCTM ? this.escena.capaFlechas.getCTM() : null;
        if (caja && capa) {
          const q = capa.inverse().multiply(caja);
          const cx = Number(punto.getAttribute('cx'));
          const cy = Number(punto.getAttribute('cy'));
          hueco.setAttribute('cx', q.a * cx + q.c * cy + q.e);
          hueco.setAttribute('cy', q.b * cx + q.d * cy + q.f);
        }
        hueco.style.opacity = String(1 - color);
        hijos.push(hueco);
      }
    }
  }

  pintarFlechas() {
    const { flechas, capaFlechas } = this.escena;
    // Los bloques que se van de la vista se desvanecen en el tiempo A, a la vez que la flecha que los senalaba.
    // (si hay una flecha cuyo destino se va, lo que se va se desvanece en el primer 40 % del tiempo A y la flecha retrocede despues)
    const velo = Math.max(0, 1 - this.kA / (this.escena.destinoSeVa ? 0.4 : 1));
    for (const d of this.escena.desvanecen) {
      if (this.animandoA) d.g.style.opacity = String(velo);
      else d.g.remove();
    }
    if (!this.animandoA) this.escena.desvanecen = [];
    const antes = this.fase === 'A';
    const filas = antes ? this.escena.filasPrevias : this.escena.filas;
    const hijos = [];
    flechas.forEach((f, indice) => {
      // (la de un puntero sin direccion que recibe la de un bloque nuevo, mientras corre su secuencia: ver inciertaTarde en mostrarBase)
      if (this.inciertaTarde && f.desdeIncierto && f.viejoIncierto && f.final) {
        this.flechaDesdeIncierta(f, f.final, this.fase === 'FIN' ? this.escena.filas : filas, indice, hijos, this.inciertaTarde.pre, this.inciertaTarde.k);
        return;
      }
      const d = antes ? f.previo : f.final;
      if (!d) return;
      if (this.animandoA && f.destinoSeVa) {
        this.flechaQueRetrocede(f, filas, indice, hijos);
        return;
      }
      let puntos = this.rutaPuntos(f, d, filas);
      // Mientras los bloques se reubican, una flecha cuyo recorrido cambia de forma (antes bajaba a un nodo y ahora sube a el, por
      // ejemplo) no salta de golpe del recorrido viejo al nuevo: se deforma de uno al otro a la par del movimiento.
      // (tambien si es del mismo tipo: los carriles se ubican por las filas, que cambian de las viejas a las nuevas)
      if (this.fase === 'B' && f.previo && f.previo.tipo !== 'perdida' && this.anclaPresente(f.origen) && this.anclaPresente(f.previo.destino)) {
        // (vista abstracta: los dos recorridos con todo quieto, el de antes con los bloques donde estaban y el de despues con los bloques
        // donde van; las puntas se mueven a la par de los bloques y el recorrido no cambia por lo que pasa un momento cerca)
        if (this.escena.vista === 'abstracta' && f.final) {
          const antes = this.enMomento('desde', () => this.rutaPuntos(f, f.previo, this.escena.filasPrevias));
          const despues = this.enMomento('hasta', () => this.rutaPuntos(f, f.final, this.escena.filas));
          puntos = mezclar(antes, despues, this.kB ?? 1);
        } else puntos = mezclar(this.rutaPuntos(f, f.previo, this.escena.filasPrevias), puntos, this.kB ?? 1);
      }
      // Un puntero que no tenia direccion y recibe una: la flecha del "?" (1) pasa a continua y ambar, (2) se ensancha y (3) se redirige.
      if (this.animandoA && f.desdeIncierto && f.viejo) {
        this.flechaDesdeIncierta(f, d, filas, indice, hijos);
        return;
      }
      if (this.animandoA && f.cambio) {
        // La flecha que cambio: si iba a otro lado, la punta se desliza del destino viejo al nuevo;
        // si no iba a ninguno, se va dibujando (si el puntero era NULL, primero la palabra da paso al punto).
        // (de una flecha corta a otra, en la vista simplificada, como p++ o aux = aux->sig: se deforma de un recorrido al otro; uniendo punto
        // con punto, el tramo que baja al destino empezaba casi sin largo y el cuerpo doblaba por debajo de la base de la punta)
        if (f.viejo && f.viejo.tipo === 'encima' && d.tipo === 'encima' && this.escena.vista === 'abstracta') puntos = mezclar(this.rutaPuntos(f, f.viejo, filas), puntos, this.kA);
        else if (f.viejo) puntos = unir(this.rutaPuntos(f, f.viejo, filas), puntos, this.kA);
        else if (f.desdeNulo && !f.tarde) {
          this.nuloQueSale(f, Math.min(1, this.kA / 0.25), hijos);
          puntos = recortar(puntos, largoDe(puntos) * Math.max(0, (this.kA - 0.25) / 0.75));
        } else puntos = recortar(puntos, largoDe(puntos) * this.kA);
        if (!puntos) return;
      }
      const grupo = this.grupoDeFlecha(f, d, puntos, indice);
      hijos.push(grupo);
    });
    // Las flechas que se retiran, resaltadas antes (ver "retencion" en mostrar). Si el puntero sigue ahi y su flecha termina
    // (pasa a NULL), se contrae hasta su casilla y, si es NULL, el punto se achica y la palabra emerge. Si el puntero mismo
    // desaparece (se va la caja de su funcion o termina el bloque donde estaba), la flecha se desvanece en su lugar.
    if (!this.animandoA) this.restaurarCasillas();
    if (this.animandoA) {
      for (const r of this.escena.retiradas) {
        if (!r.viejo) continue;
        const completa = this.rutaPuntos(r, r.viejo, filas, r.escenaOrigen || this.escena);
        if (r.seVa) {
          const g = this.grupoDeFlecha(r, r.viejo, completa, -1);
          g.style.opacity = String(velo);
          hijos.push(g);
          continue;
        }
        const contraccion = r.haciaNulo ? Math.min(1, this.kA / 0.7) : this.kA;
        const puntos = recortar(completa, largoDe(completa) * (1 - contraccion));
        if (puntos) hijos.push(this.grupoDeFlecha(r, r.viejo, puntos, -1));
        // El "?" se queda donde estaba y se desvanece de a poco mientras la flecha se contrae.
        if (r.incierta) {
          const punta = completa[completa.length - 1];
          const marca = texto(punta.x + 6, punta.y + 4, '?', 'rep-incierto-texto');
          marca.style.opacity = String(Math.max(0, 1 - contraccion));
          hijos.push(marca);
        }
        if (r.haciaNulo) this.puntoANulo(r, this.kA, hijos);
      }
    }
    capaFlechas.replaceChildren(...hijos);
    for (const trazo of capaFlechas.querySelectorAll('.rep-fundido')) {
      if (!trazo.animate) continue;
      const fundido = this.dFundido || 450;
      const destello = this.dDestello || 0;
      // La roja (que queda mas gruesa) se ve recien cuando la azul se desvanece: si no, asomaria por los costados.
      const roja = trazo.parentNode.querySelector('.rep-flecha-liberada');
      if (!destello) {
        trazo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fundido, delay: this.retardoFundido || 0, easing: 'ease-in-out', fill: 'both' });
        if (roja) roja.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fundido, delay: this.retardoFundido || 0, easing: 'ease-in-out', fill: 'both' });
        continue;
      }
      // Una expansion: la azul se engrosa y, desde el punto mas ancho, se desvanece hasta el grosor 3 mientras aparece la
      // roja (que se queda en ese grosor hasta el paso siguiente).
      const demora = (this.retardoFundido || 0) + (this.retrasoFlechas || 0);
      trazo.animate(
        [
          { opacity: 1, strokeWidth: '1.6px', offset: 0 },
          { opacity: 1, strokeWidth: '4.2px', offset: 0.4 },
          { opacity: 0, strokeWidth: '3px', offset: 1 },
        ],
        { duration: destello, delay: demora, easing: 'ease-in-out', fill: 'both' }
      );
      if (roja) {
        roja.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1, offset: 1 }], { duration: destello, delay: demora, easing: 'ease-in-out', fill: 'both' });
      }
    }
    this.aplicarEnfoque();
  }

  // ------------------------------------------------------------------ cursor

  alAire(svg) {
    const idDe = (e) => {
      const g = e.target.closest ? e.target.closest('[data-id]') : null;
      return g ? Number(g.getAttribute('data-id')) : null;
    };
    const flechaDe = (e) => {
      const g = e.target.closest ? e.target.closest('.rep-flecha-g') : null;
      return g ? Number(g.getAttribute('data-i')) : null;
    };
    // Con el dedo no hay cursor: un toque describe y otro toque (o fuera) cierra. Un toque es apoyar y soltar sin mover el dedo: si el dedo se mueve
    // es que se desplaza la pagina (el navegador cancela el gesto) y no se abre nada.
    let apoyo = null;
    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') apoyo = { x: e.clientX, y: e.clientY };
    });
    svg.addEventListener('pointercancel', () => (apoyo = null));
    svg.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' || !apoyo) return;
      const movio = Math.hypot(e.clientX - apoyo.x, e.clientY - apoyo.y) > 10;
      apoyo = null;
      if (movio) return;
      this.tipTactil = true;
      const i = flechaDe(e);
      if (i != null) {
        this.enfocarFlecha(i === this.enfoqueFlecha ? null : i, e);
        return;
      }
      const id = idDe(e);
      if (id == null || id === this.enfoque) this.enfocar(null);
      else this.enfocar(id, e);
    });
    svg.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const i = flechaDe(e);
      if (i != null) {
        if (i !== this.enfoqueFlecha) this.enfocarFlecha(i, e);
        return;
      }
      const id = idDe(e);
      if (id != null && id !== this.enfoque) this.enfocar(id, e);
    });
    svg.addEventListener('pointermove', (e) => {
      if (this.enfoque != null || this.enfoqueFlecha != null) this.ubicarTip(e);
    });
    svg.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      const a = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-id], .rep-flecha-g') : null;
      if (!a) this.enfocar(null);
    });
    svg.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') this.enfocar(null);
    });
    // Un clic en una flecha la deja fija (con su nombre y resaltada) hasta otro clic.
    svg.addEventListener('click', (e) => {
      const i = flechaDe(e);
      this.fijada = i != null && i !== this.fijada ? i : null;
      this.aplicarEnfoque();
    });
  }

  // El cuadro que se abrio con un toque se cierra solo cuando deja de tener sentido: un toque fuera de la figura, desplazar la pagina o la figura, o que la
  // figura salga de la pantalla (si no, se quedaba pegado a la pantalla, lejos de lo que describe).
  vigilarTip() {
    if (this.vigilando) return;
    this.vigilando = true;
    const cerrar = () => {
      if (!this.tipTactil || this.tip.hidden) return;
      this.tipTactil = false;
      this.enfocar(null);
      this.enfoqueFlecha = null;
      this.aplicarEnfoque();
    };
    const fuera = (e) => {
      if (!this.contenedor.isConnected) return;
      if (e.target instanceof Node && this.svg && this.svg.contains(e.target)) return; // (un toque en el dibujo lo maneja el propio dibujo)
      cerrar();
    };
    document.addEventListener('pointerdown', fuera, true);
    window.addEventListener('scroll', cerrar, { capture: true, passive: true });
    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver((entradas) => {
        if (entradas.some((x) => !x.isIntersecting)) cerrar();
      }).observe(this.contenedor);
    }
  }

  enfocar(id, e = null) {
    this.enfoque = id;
    this.enfoqueFlecha = null;
    this.aplicarEnfoque();
    if (id == null) {
      this.tip.hidden = true;
      return;
    }
    this.vigilarTip();
    const d = this.datos.get(id);
    if (!d) return;
    // El cuadro va sobre la pagina, no dentro del recuadro de la figura (que se desplaza).
    if (!this.tip.isConnected) document.body.append(this.tip);
    this.tip.replaceChildren(...this.descripcionLarga(d));
    this.tip.hidden = false;
    if (e) this.ubicarTip(e);
  }

  enfocarFlecha(i, e = null) {
    this.enfoque = null;
    this.enfoqueFlecha = i;
    this.aplicarEnfoque();
    if (i == null) {
      this.tip.hidden = true;
      return;
    }
    this.vigilarTip();
    if (!this.tip.isConnected) document.body.append(this.tip);
    this.tip.replaceChildren(...this.descripcionFlecha(this.escena.flechas[i]));
    this.tip.hidden = false;
    if (e) this.ubicarTip(e);
  }

  aplicarEnfoque() {
    const { svg, capaFlechas } = this.escena;
    const hay = this.enfoque != null || this.enfoqueFlecha != null || this.fijada != null;
    svg.classList.toggle('rep-enfoque', hay);
    for (const g of svg.querySelectorAll('.rep-foco, .rep-relacionado')) g.classList.remove('rep-foco', 'rep-relacionado');
    const propio = this.enfoque != null ? svg.querySelector(`[data-id="${this.enfoque}"]`) : null;
    if (propio) propio.classList.add('rep-foco');
    for (const g of capaFlechas.children) {
      const i = Number(g.getAttribute('data-i'));
      const o = g.getAttribute('data-o');
      const d = g.getAttribute('data-d');
      const deLoEnfocado = this.enfoque != null && (Number(o) === this.enfoque || Number(d) === this.enfoque);
      const viva = deLoEnfocado || i === this.enfoqueFlecha || i === this.fijada;
      g.classList.toggle('rep-viva', viva);
      if (viva) {
        // Lo que la flecha une tambien se marca.
        for (const id of [o, d]) {
          const otro = svg.querySelector(`[data-id="${id}"]`);
          if (otro && otro !== propio) otro.classList.add('rep-relacionado');
        }
      }
    }
  }

  ubicarTip(e) {
    const margen = 14;
    const ancho = this.tip.offsetWidth;
    const alto = this.tip.offsetHeight;
    let x = e.clientX + margen;
    let y = e.clientY + margen;
    // Si se sale de la ventana, pasa al otro lado del cursor.
    if (x + ancho > window.innerWidth - 8) x = Math.max(8, e.clientX - ancho - margen);
    if (y + alto > window.innerHeight - 8) y = Math.max(8, e.clientY - alto - margen);
    this.tip.style.left = `${x}px`;
    this.tip.style.top = `${y}px`;
  }

  // Lo que se dice de una flecha: de donde sale y a donde va.
  descripcionFlecha(f) {
    const datos = this.escena.datos;
    const nodo = (clase, contenido) => {
      const e = document.createElement('div');
      e.className = clase;
      e.textContent = contenido;
      return e;
    };
    const camino = (ruta) => ruta.map((x) => (typeof x === 'number' ? `[${x}]` : `.${x}`)).join('');
    const origen = datos.get(f.deId);
    let desde;
    if (!origen) desde = 'un puntero';
    else if (!origen.bloque) desde = `${f.nombre || origen.reserva.nombre}${origen.funcion ? ` de ${origen.funcion}` : ''}`;
    else {
      const r = origen.reserva.valor && origen.reserva.valor.k === 'arr' && origen.reserva.valor.elems.length === 1 ? f.rutaOrigen.slice(1) : f.rutaOrigen;
      desde = `${camino(r).replace(/^\./, '') || 'el puntero'} del bloque en ${origen.reserva.dir}`;
    }
    const destino = datos.get(f.a);
    const nombreDe = (d) => (d ? (d.bloque ? `el bloque en ${d.reserva.dir}` : `la variable ${d.reserva.nombre}${d.funcion ? ` de ${d.funcion}` : ''}`) : 'algo que ya no existe');
    const lineas = [nodo('rep-tip-titulo', `${desde} → ${nombreDe(destino)}`)];
    if (destino && destino.bloque && !destino.reserva.vivo) lineas.push(nodo('rep-tip-valor', 'El bloque ya está liberado.'));
    if (f.cambio) {
      const llave = f.deId != null ? clave(f.deId, f.rutaOrigen) : null;
      const previo = llave ? this.escena.previos.get(llave) : null;
      lineas.push(nodo('rep-tip-valor', 'Cambió con la línea anterior' + (previo ? `; antes apuntaba a ${nombreDe(this.escena.datosAnterior.get(previo.a))}` : '') + '.'));
    }
    return lineas;
  }

  // Lo que se dice de una variable o un bloque: el nombre, el tipo, la direccion y el contenido.
  descripcionLarga(d) {
    const nodo = (clase, contenido) => {
      const e = document.createElement('div');
      e.className = clase;
      e.textContent = contenido;
      return e;
    };
    // Las llamadas plegadas de una recursion: cada una con sus variables y lo que valen (las primeras, la mas reciente primero).
    if (d.plegada) {
      const lineas = [nodo('rep-tip-titulo', d.titulo), nodo('rep-tip-datos', `llamadas plegadas de ${d.funcion}`)];
      for (const m of d.marcos.slice(0, 8)) {
        lineas.push(nodo('rep-tip-valor', textoPlegado(m)));
        for (const v of m.variables) {
          const c = this.contenido(v.valor, '    ', v.id, []);
          lineas.push(nodo('rep-tip-valor', c.length === 1 ? `  ${v.nombre}: ${c[0].trim()}` : `  ${v.nombre}:`));
          if (c.length > 1) for (const l of c) lineas.push(nodo('rep-tip-valor', l));
        }
      }
      if (d.marcos.length > 8) lineas.push(nodo('rep-tip-valor', `… y ${d.marcos.length - 8} llamadas más`));
      return lineas;
    }
    const r = d.reserva;
    const titulo = d.bloque ? `Bloque reservado con malloc${r.vivo ? '' : ' (liberado)'}` : `${r.nombre}${r.pendiente ? ' (todavía no declarada)' : ''}`;
    const datosTexto = [];
    if (r.tipo) datosTexto.push(r.tipo);
    if (r.dir != null) datosTexto.push(`dirección ${r.dir}`);
    if (r.tam != null) datosTexto.push(`${r.tam} ${r.tam === 1 ? 'byte' : 'bytes'}`);
    if (d.funcion && !d.bloque) datosTexto.push(`en ${d.funcion}`);
    return [nodo('rep-tip-titulo', titulo), nodo('rep-tip-datos', datosTexto.join(' · ')), ...this.contenido(r.valor, '', r.id, []).map((l) => nodo('rep-tip-valor', l))];
  }

  // El contenido de un valor, una linea por parte: "dato: 20", "sig: apunta al bloque en 5000".
  // Un puntero que cambio con la linea anterior dice adonde apuntaba antes.
  contenido(v, sangria, id = null, ruta = []) {
    const caminoTexto = (r) => r.map((x) => (typeof x === 'number' ? `[${x}]` : `.${x}`)).join('');
    // Con la preposicion: "al bloque en 5016", "a la variable lista".
    const nombreDe = (d) => (d ? (d.bloque ? `al bloque en ${d.reserva.dir}` : `a la variable ${d.reserva.nombre}`) : 'a algo que ya no existe');
    const antes = (r) => {
      const llave = id != null ? clave(id, r) : null;
      const previo = llave && this.escena.cambios.has(llave) ? this.escena.previos.get(llave) : null;
      return previo ? ` (antes apuntaba ${nombreDe(this.escena.datosAnterior.get(previo.a))})` : '';
    };
    const decir = (c, r) => {
      switch (c.k) {
        case 'num':
          if (c.enum) return c.enum + ' (' + c.v + ')';
          return c.t === 'char' && c.v >= 32 && c.v < 127 ? `'${String.fromCharCode(c.v)}' (código ${c.v})` : String(Number.isInteger(c.v) ? c.v : Number(c.v.toFixed(6)));
        case 'sinvalor':
          return 'todavía sin valor';
        case 'nulo':
          return `NULL: no apunta a nada${antes(r)}`;
        case 'ptr': {
          const dest = this.escena.datos.get(c.a);
          const campo = c.ruta.length && dest && !dest.bloque ? ` (${caminoTexto(c.ruta)})` : '';
          return `apunta ${nombreDe(dest)}${campo}${dest && dest.bloque && !dest.reserva.vivo ? ', que ya está liberado' : ''}${antes(r)}`;
        }
        default:
          return '';
      }
    };
    if (esCadena(v)) return [`${sangria}"${v.texto}"`];
    if (v.k === 'est') {
      return v.campos.flatMap((c) => {
        const r = [...ruta, c.n];
        return c.v.k === 'est' || (c.v.k === 'arr' && !esCadena(c.v)) ? [`${sangria}${c.n}:`, ...this.contenido(c.v, sangria + '  ', id, r)] : [`${sangria}${c.n}: ${esCadena(c.v) ? `"${c.v.texto}"` : decir(c.v, r)}`];
      });
    }
    if (v.k === 'arr') {
      const lineas = v.elems.slice(0, 20).flatMap((e, i) => {
        const r = [...ruta, i];
        return e.k === 'est' ? [`${sangria}[${i}]:`, ...this.contenido(e, sangria + '  ', id, r)] : [`${sangria}[${i}]: ${decir(e, r)}`];
      });
      if (v.elems.length > 20) lineas.push(`${sangria}… (${v.elems.length} posiciones)`);
      return lineas;
    }
    return [`${sangria}${decir(v, ruta)}`];
  }
}

// Una figura suelta, sin animacion ni recuerdo del paso anterior: para probar y para usos simples.
export function dibujarFotografia(foto, anterior = null, opciones = {}) {
  const contenedor = document.createElement('div');
  const figura = new Figura(contenedor, opciones);
  figura.mostrar(foto, anterior, { animar: false });
  return figura.svg;
}

// El texto que lee un lector de pantalla: las variables y sus valores.
export function describir(foto) {
  const decir = (v) => {
    switch (v.k) {
      case 'num':
        return etiqueta(v);
      case 'sinvalor':
        return 'sin valor';
      case 'nulo':
        return 'NULL';
      case 'ptr':
        return `apunta a la reserva ${v.a}${v.muerto ? ' que ya no existe' : ''}`;
      case 'est':
        return v.campos.map((c) => `${c.n}: ${decir(c.v)}`).join(', ');
      default:
        return esCadena(v) ? `"${v.texto}"` : v.elems.map(decir).join(', ');
    }
  };
  const partes = [];
  for (const m of foto.marcos) {
    partes.push(`En ${m.funcion}: ` + (m.variables.filter((v) => !v.pendiente).map((v) => `${v.nombre} ${decir(v.valor)}`).join('; ') || 'sin variables'));
  }
  if (foto.monticulo.length) partes.push('Montículo: ' + foto.monticulo.map((b) => `${b.dir} ${b.vivo ? '' : '(liberado) '}${decir(b.valor)}`).join('; '));
  return partes.join('. ');
}
