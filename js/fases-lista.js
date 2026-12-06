// La vista conceptual de una lista enlazada: una insercion (al comienzo o al final) dibujada como una cadena de nodos, sin direcciones
// de memoria ni marcos de funcion. Usa los controles de la animacion por fases (crearAnimacion, en js/fases.js) con su propio dibujo.
//
// Reglas del dibujo:
// - los nodos van en el orden de la lista, de izquierda a derecha; cada uno tiene su lugar fijo (el que ocupa al terminar), asi nada se
//   corre sin motivo;
// - un nodo que todavia no esta enlazado (solo lo apunta "nuevo") va arriba, fuera de la cadena, y baja a su lugar cuando queda enlazado;
// - un puntero suelto (el comienzo de la lista, nuevo, aux) es una casilla como la del siguiente de un nodo, con su nombre afuera: el
//   comienzo, fijo a la izquierda; nuevo, arriba de su nodo; aux, abajo (y se desliza cuando avanza);
// - en el planteo no hay nada propio de C: lo que no apunta a nada se cruza con una diagonal (no dice NULL), lo que todavia no tiene
//   valor queda vacio (no rayado), las casillas se llaman "comienzo" y "marca", y el nodo nuevo lleva un rotulo ("nuevo") en lugar de
//   una casilla (en la idea no es una variable: es el nodo);
// - un nodo al que no llega ningun puntero queda atenuado: esta perdido;
// - nunca se oculta un enlace: si dos flechas llegan al mismo nodo, se ven las dos;
// - lo que cambia en el paso va en ambar (como lo escrito en el reproductor): un nodo nuevo, con todas sus lineas; una casilla que
//   cambia, con las suyas;
// - lo que se lee va en azul: la casilla que mira una condicion (con su flecha), que despues se pinta con la respuesta (verde si es
//   verdadera, gris si es falsa, como en el reproductor; en el planteo, arriba aparece la pregunta dicha en positivo, "¿hay algún
//   nodo?" o "¿hay otro después?", y el color es el de su respuesta); y la flecha que se copia cuando un puntero toma el valor de otro: un flujo la
//   recorre mientras crece (o se desliza) la flecha del puntero que la recibe. Un puntero que recien toma valor aparece primero sin
//   flecha.
//
// Todo sale de la ejecucion real (la traza del motor): los estados de la lista antes y despues de cada linea de la funcion, en una
// llamada elegida. La unica excepcion es el caso "invertido" (insertar al comienzo con las dos asignaciones al reves): se arma a partir
// de la ejecucion correcta, cambiando el orden de esas dos asignaciones, para mostrar que se pierde la lista.
//
// Dos niveles:
// - el planteo: una fase por grupo de pasos (crear el nodo, apuntar al primero, recorrer, enlazar), con los textos del docente;
// - el seguimiento: un paso por linea que cambia algo o evalua una condicion de la lista; los textos se arman solos.
//
// "animacion" del modulo: { tipo: 'lista', funcion, llamada, lista, nuevo, aux?, entrada }. "llamada": cual llamada a la funcion se
// anima (1 es la primera). "lista": la variable de main con el comienzo de la lista. Un caso del planteo puede cambiar "entrada" y
// "llamada", y con "invertido": true muestra las dos asignaciones de insertar al comienzo en el orden equivocado.

const BT = '`';
const n = (t) => `${BT}${t}${BT}`;

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// ----------------------------------------------------------------- de la traza a los estados

// un puntero: el id del bloque al que apunta, null (NULL) o undefined (sin valor)
const punteroDe = (v) => (!v ? undefined : v.k === 'ptr' ? v.a : v.k === 'nulo' ? null : undefined);
const valorDeVariable = (marco, nombre) => {
  const x = marco && marco.variables.find((v) => v.nombre === nombre);
  return x ? x.valor : undefined;
};

// El estado de la lista en una foto: { nodos: { id: { dato, sig } }, cabeza, nuevo, aux }. "nuevo" y "aux", solo si la foto es de la
// funcion animada.
function estadoDe(foto, a) {
  const marcos = foto.marcos || [];
  const arriba = marcos[marcos.length - 1];
  const propio = marcos.length > 1 && arriba && arriba.funcion === a.funcion;
  const nodos = {};
  for (const o of foto.monticulo || []) {
    if (!o.vivo || !o.valor || !o.valor.elems) continue;
    const e = o.valor.elems[0];
    if (!e || !e.campos) continue;
    const campo = (nombre) => (e.campos.find((c) => c.n === nombre) || {}).v;
    const d = campo('dato');
    nodos[o.id] = { dato: d && d.k === 'num' ? d.v : null, sig: punteroDe(campo('sig')) };
  }
  return {
    nodos,
    cabeza: punteroDe(valorDeVariable(marcos[0], a.lista)),
    nuevo: propio ? punteroDe(valorDeVariable(arriba, a.nuevo)) : undefined,
    aux: propio && a.aux ? punteroDe(valorDeVariable(arriba, a.aux)) : undefined,
    escritos: [],
  };
}

const copiar = (S) => ({ ...S, nodos: Object.fromEntries(Object.entries(S.nodos).map(([id, x]) => [id, { ...x }])), escritos: [] });

// los nodos a los que se llega desde un puntero, en orden (sin repetir: una lista con un ciclo termina)
function cadena(S, desde) {
  const r = [];
  let p = desde;
  while (typeof p === 'number' && S.nodos[p] && !r.includes(p)) {
    r.push(p);
    p = S.nodos[p].sig;
  }
  return r;
}

const datosDe = (S, desde = S.cabeza) => cadena(S, desde).map((id) => S.nodos[id].dato);
const lista = (S) => {
  const d = datosDe(S);
  return d.length ? d.join(' → ') : 'vacía';
};

// como queda la lista, para el final: con un solo nodo (que puede apuntarse a si mismo) o la cadena
function quedaComo(S) {
  const c = cadena(S, S.cabeza);
  const ultimo = c[c.length - 1];
  const ciclo = c.length && typeof S.nodos[ultimo].sig === 'number';
  if (c.length === 1) return `con un solo nodo, el ${S.nodos[ultimo].dato}${ciclo ? ', que se apunta a sí mismo' : ''}`;
  return lista(S);
}

// lo que cambio de A a B, como claves del dibujo: 'cabeza', 'nuevo', 'aux', 'nodo:ID' (recien creado), 'dato:ID', 'sig:ID'
function cambios(A, B) {
  const c = [];
  for (const k of ['cabeza', 'nuevo', 'aux']) if (A[k] !== B[k]) c.push(k);
  for (const id of Object.keys(B.nodos)) {
    const x = A.nodos[id];
    const y = B.nodos[id];
    if (!x) {
      c.push(`nodo:${id}`);
      continue;
    }
    if (x.dato !== y.dato) c.push(`dato:${id}`);
    if (x.sig !== y.sig) c.push(`sig:${id}`);
  }
  return c;
}

// las llamadas a la funcion: [inicio, fin) de cada una en la traza
function llamadasA(traza, funcion) {
  const r = [];
  let ini = -1;
  traza.forEach((f, k) => {
    const marcos = f.marcos || [];
    const arriba = marcos[marcos.length - 1];
    const dentro = marcos.length > 1 && arriba && arriba.funcion === funcion;
    if (dentro && ini < 0) ini = k;
    if (!dentro && ini >= 0) {
      r.push([ini, k]);
      ini = -1;
    }
  });
  if (ini >= 0) r.push([ini, traza.length]);
  return r;
}

// Los pasos de una llamada: cada linea que asigna algo o evalua una condicion de la lista (no la que pregunta si malloc fallo),
// con el estado antes y despues. { tipo: 'asigna' | 'condicion', codigo, verdad?, antes, despues }
function pasosDeLlamada(traza, a, solucion, tramo, llamada) {
  const llamadas = llamadasA(traza, a.funcion);
  const rango = llamadas[(llamada || 1) - 1];
  if (!rango) throw new Error(`${a.funcion} no se llama ${llamada} veces con esta entrada`);
  const lineas = solucion.split('\n');
  const [ini, fin] = rango;
  const pasos = [];
  for (let k = ini; k < fin; k++) {
    const f = traza[k];
    const t = (lineas[f.linea - tramo.desde] || '').trim();
    const antes = estadoDe(f, a);
    const cond = /^(?:if|while)\s*\((.*)\)\s*\{?$/.exec(t);
    if (cond) {
      if (/==\s*NULL/.test(cond[1]) && cond[1].includes(a.nuevo)) continue;
      const verdad = !!traza[k + 1] && traza[k + 1].linea === f.linea + 1;
      pasos.push({ tipo: 'condicion', linea: t.replace(/\s*\{$/, ''), codigo: cond[1], verdad, antes, despues: antes });
      continue;
    }
    if (!/[^=!<>]=[^=]/.test(t) || !/;$/.test(t)) continue;
    const despues = estadoDe(traza[k + 1] || f, a);
    despues.escritos = cambios(antes, despues);
    pasos.push({ tipo: 'asigna', linea: t, codigo: t.replace(/;$/, ''), antes, despues });
  }
  if (!pasos.length) throw new Error(`la llamada ${llamada} a ${a.funcion} no cambia nada`);
  const dato = valorDeVariable((traza[ini].marcos || []).slice(-1)[0], 'dato');
  return { pasos, dato: dato && dato.k === 'num' ? dato.v : null, final: estadoDe(traza[fin] || traza[fin - 1], a) };
}

// Insertar al comienzo con las dos asignaciones al reves: primero "*lista = nuevo" y despues "nuevo->sig = *lista".
function invertir(pasos, a) {
  const i = pasos.findIndex((p) => p.tipo === 'asigna' && p.despues.escritos.includes(`sig:${p.antes.nuevo}`) && typeof p.despues.nodos[p.antes.nuevo].sig === 'number');
  const j = i + 1;
  if (i < 0 || !pasos[j] || !pasos[j].despues.escritos.includes('cabeza')) throw new Error('el caso invertido necesita "nuevo->sig = *lista" seguido de "*lista = nuevo"');
  const s0 = pasos[i].antes;
  const s1 = copiar(s0);
  s1.cabeza = s0.nuevo;
  s1.escritos = ['cabeza'];
  const s2 = copiar(s1);
  s2.nodos[s0.nuevo].sig = s1.cabeza;
  s2.escritos = [`sig:${s0.nuevo}`];
  return [...pasos.slice(0, i), { ...pasos[j], antes: s0, despues: s1, invertido: true }, { ...pasos[i], antes: s1, despues: s2, invertido: true }];
}

// De donde sale el valor de una asignacion entre punteros: { desde, hacia } con claves del dibujo ('cabeza', 'nuevo', 'aux', 'sig:ID'),
// o null si no copia un puntero (malloc, NULL, un dato).
function copiaDe(p, a) {
  if (p.tipo !== 'asigna') return null;
  const m = /^[^=]*[^=!<>]=([^=].*)$/.exec(p.codigo);
  if (!m) return null;
  const der = m[1].replace(/\s+/g, '');
  const A = p.antes;
  let desde = null;
  if (der === `*${a.lista}`) desde = 'cabeza';
  else if (der === a.nuevo) desde = 'nuevo';
  else if (a.aux && der === a.aux) desde = 'aux';
  else {
    const s = /^(\w+)->sig$/.exec(der);
    const q = s && (s[1] === a.nuevo ? A.nuevo : s[1] === a.aux ? A.aux : undefined);
    if (typeof q === 'number') desde = `sig:${q}`;
  }
  const hacia = p.despues.escritos.find((k) => ['cabeza', 'nuevo', 'aux'].includes(k) || k.startsWith('sig:'));
  return desde && hacia ? { desde, hacia } : null;
}

// el grupo de un paso en el planteo: crear el nodo, apuntar al primero, recorrer o enlazar (una condicion sobre el comienzo se suma al
// grupo que sigue)
function grupoDe(p, a) {
  if (p.tipo === 'condicion') return a.aux && p.codigo.includes(a.aux) ? 'recorrer' : null;
  const c = p.despues.escritos;
  if (c.includes('aux')) return 'recorrer';
  if (c.includes('cabeza')) return 'enlazar';
  const sig = c.find((x) => x.startsWith('sig:'));
  if (sig) {
    const id = Number(sig.slice(4));
    if (id === p.antes.nuevo) return typeof p.despues.nodos[id].sig === 'number' ? 'apuntar' : 'crear';
    return 'enlazar';
  }
  return 'crear';
}

// a donde mira una condicion: el sig del nodo de aux, o el comienzo de la lista
const miraDe = (p, a) => (a.aux && p.codigo.includes(`${a.aux}->`) ? `sig:${p.antes.aux}` : 'cabeza');

// una condicion en el planteo: sin codigo, se muestra como una pregunta, siempre dicha en positivo (si la casilla apunta a un nodo);
// la respuesta (verde si, gris no) es la de esa pregunta, no la de la condicion del codigo (que puede estar dicha al reves: == NULL)
function preguntaDe(p, a, estado) {
  const mira = miraDe(p, a);
  const alReves = /==\s*NULL/.test(p.codigo);
  return { mira, verdad: p.verdad !== alReves, pregunta: mira === 'cabeza' ? '¿hay algún nodo?' : '¿hay otro después?', estado };
}

// Los pasos del planteo o del seguimiento, y el lugar de cada nodo (el de la lista al terminar la insercion correcta).
export function pasosDeLista(traza, a, solucion, tramo, modo, fuente, caso) {
  const llamada = (caso && caso.llamada) || a.llamada || 1;
  const { pasos: correctos, dato, final } = pasosDeLlamada(traza, a, solucion, tramo, llamada);
  const lugares = {};
  cadena(final, final.cabeza).forEach((id, k) => (lugares[id] = k));
  for (const id of Object.keys(final.nodos)) if (!(id in lugares)) lugares[id] = Object.keys(lugares).length;
  const pasos = caso && caso.invertido ? invertir(correctos, a) : correctos;
  const inicial = { ...pasos[0].antes, escritos: [] };
  const ultimo = pasos[pasos.length - 1].despues;

  if (modo === 'planteo') {
    const fases = [{ ev: [], pre: inicial, fin: inicial }];
    let previo = inicial;
    let pendientes = [];
    let grupo = null;
    let actual = null;
    for (const p of pasos) {
      const g = grupoDe(p, a);
      const ev = p.tipo === 'condicion' ? preguntaDe(p, a, previo) : { estado: p.despues, copia: copiaDe(p, a) };
      if (g === null) {
        pendientes.push(ev);
        continue;
      }
      if (!actual || g !== grupo) {
        actual = { ev: [], pre: { ...previo, escritos: [] } };
        fases.push(actual);
        grupo = g;
      }
      actual.ev.push(...pendientes, ev);
      pendientes = [];
      previo = p.tipo === 'condicion' ? previo : p.despues;
    }
    // el estado final de cada fase muestra en ambar todo lo que cambio en ella
    for (const f of fases.slice(1)) {
      const ultimoEv = f.ev[f.ev.length - 1].estado;
      f.fin = { ...ultimoEv, escritos: cambios(f.pre, ultimoEv) };
    }
    const textos = fuente.fases;
    if (textos.length !== fases.length - 1) throw new Error(`el planteo${caso ? ` (caso "${caso.nombre}")` : ''} tiene ${textos.length} textos y la ejecución da ${fases.length - 1} fases`);
    return { lugares, pasos: fases.map((f, k) => ({ ...(k === 0 ? fuente.inicio || {} : textos[k - 1]), fase: f })) };
  }

  // el seguimiento
  const cabeza = n(`*${a.lista}`);
  const r = [
    {
      titulo: 'Al empezar',
      texto: `Se llama a ${n(a.funcion)} con ${n('dato')} = ${dato}. ${cabeza} es la lista de quien llama: ${inicial.cabeza === null ? `está vacía (${n('NULL')})` : lista(inicial)}.`,
      fase: { ev: [], pre: inicial, fin: inicial },
    },
  ];
  let previo = inicial;
  for (const p of pasos) {
    const ev = p.tipo === 'condicion' ? { mira: miraDe(p, a), verdad: p.verdad, estado: { ...previo, escritos: [] } } : { estado: p.despues, copia: copiaDe(p, a) };
    r.push({ titulo: p.linea, texto: textoDelPaso(p, a), fase: { ev: [ev], pre: { ...previo, escritos: [] }, fin: ev.estado } });
    previo = ev.estado;
  }
  const alTerminar = { ...ultimo, nuevo: undefined, aux: undefined, escritos: [] };
  const locales = [a.nuevo, a.aux].filter(Boolean).map(n);
  const perdidos = Object.keys(ultimo.nodos).length - cadena(ultimo, ultimo.cabeza).length;
  r.push({
    titulo: 'Al terminar',
    texto:
      `Termina ${n(a.funcion)}: ${locales.join(' y ')} ${locales.length > 1 ? 'dejan' : 'deja'} de existir, pero los nodos siguen en la memoria. ` +
      `La lista de quien llama queda ${quedaComo(ultimo)}.` +
      (perdidos ? ` ${perdidos === 1 ? 'Un nodo quedó perdido' : `${perdidos} nodos quedaron perdidos`}: ocupan memoria y ningún puntero llega a ellos.` : ''),
    fase: { ev: [{ estado: alTerminar }], pre: { ...ultimo, escritos: [] }, fin: alTerminar },
  });
  return { lugares, pasos: r };
}

// el texto de un paso del seguimiento, segun lo que cambio
function textoDelPaso(p, a) {
  const A = p.antes;
  const B = p.despues;
  const el = (id) => `el nodo del ${B.nodos[id] ? B.nodos[id].dato : A.nodos[id].dato}`;
  const al = (id) => `al nodo del ${B.nodos[id] ? B.nodos[id].dato : A.nodos[id].dato}`;
  const cod = n(p.codigo);
  const cabeza = n(`*${a.lista}`);
  if (p.tipo === 'condicion') {
    if (a.aux && p.codigo.includes(`${a.aux}->`)) {
      const x = A.aux;
      const s = A.nodos[x].sig;
      return p.verdad
        ? `${cod} es verdadero: después ${el(x).replace(/^el /, 'del ')} viene ${el(s)}, así que ${el(x)} no es el último y ${n(a.aux)} tiene que avanzar.`
        : `${cod} es falso: ${el(x)} no tiene siguiente, es el último. ${n(a.aux)} se queda ahí.`;
    }
    return p.verdad
      ? `${cod} es verdadero: la lista está vacía, así que el nodo nuevo va a ser el primero.`
      : `${cod} es falso: la lista tiene nodos, así que hay que buscar el último para enlazar ahí el nuevo.`;
  }
  const c = B.escritos;
  if (c.some((x) => x.startsWith('nodo:'))) return `${cod}: se pide memoria para un nodo y ${n(a.nuevo)} lo apunta. Todavía no tiene valores.`;
  const dato = c.find((x) => x.startsWith('dato:'));
  if (dato) return `${cod}: el nodo nuevo guarda el ${B.nodos[dato.slice(5)].dato}.`;
  if (c.includes('cabeza')) {
    const viejo = A.cabeza;
    if (viejo === null) return `${cod}: la lista, que estaba vacía, ahora tiene un solo nodo: ${el(B.cabeza)}.`;
    if (p.invertido)
      return `${cod}: la lista empieza ahora en el nodo nuevo, pero el nodo nuevo todavía no apunta a ningún otro. Ya no queda ninguna flecha hacia ${el(viejo)}: el resto de la lista quedó perdido.`;
    return `${cod}: la lista empieza ahora en el nodo nuevo. Queda ${lista(B)}.`;
  }
  if (c.includes('aux')) {
    return A.aux === undefined ? `${cod}: ${n(a.aux)} arranca en el primer nodo, ${el(B.aux)}.` : `${cod}: ${n(a.aux)} pasa al siguiente, ${el(B.aux)}.`;
  }
  const sig = c.find((x) => x.startsWith('sig:'));
  if (sig) {
    const id = Number(sig.slice(4));
    const destino = B.nodos[id].sig;
    if (id === A.nuevo) {
      if (destino === null)
        return p.codigo.includes(`*${a.lista}`)
          ? `${cod}: la lista está vacía (${cabeza} es ${n('NULL')}), así que el nodo nuevo no apunta a ningún otro: va a ser el único.`
          : `${cod}: el nodo nuevo va a ser el último, así que no apunta a ningún otro.`;
      if (destino === id)
        return `${cod}: ${cabeza} ya apunta al nodo nuevo, así que el nodo nuevo se apunta a sí mismo. Los nodos perdidos siguen ocupando memoria, y ya no hay forma de llegar a ellos.`;
      return `${cod}: el nodo nuevo apunta al que hasta ahora es el primero, ${el(destino)}. Por un momento, dos flechas llegan ${al(destino)}: la de ${cabeza} y la del nodo nuevo. La lista todavía empieza en ${el(destino)}.`;
    }
    return `${cod}: el último nodo, ${el(id)}, apunta al nodo nuevo: ${el(destino)} queda enlazado al final. Queda ${lista(B)}.`;
  }
  throw new Error(`no hay texto para "${p.codigo}"`);
}

// ----------------------------------------------------------------- el dibujo

const DATO = 38; // ancho de la casilla del dato
const SIG = 34; // ancho de la casilla del puntero al siguiente
const NODO = DATO + SIG;
const ALTO = 34; // alto de un nodo
const LUGAR = 100; // de un nodo al siguiente
const IZQ = 92; // el primer nodo (a la izquierda, la casilla del comienzo)
const CASILLA = 34; // lado de la casilla de un puntero suelto
const X_COMIENZO = 16; // la casilla del comienzo de la lista
const SEPARA = 12; // de la casilla de nuevo o aux a su nodo (lo que mide la flechita)
const NOMBRE = 16; // alto del nombre de una casilla
const DE_FILA = 84; // de la fila de afuera a la de la lista
const MEDIO = ALTO / 2;

// "conNombres": el seguimiento (las etiquetas con los nombres del codigo)
export function dibujoDeLista(a, pasos, lugares, conNombres) {
  const cuantos = Math.max(1, ...Object.values(lugares).map((k) => k + 1));
  const ancho = IZQ + (cuantos - 1) * LUGAR + NODO + 8;
  // (arriba del nodo de afuera: en el seguimiento, la casilla de nuevo con su nombre; en el planteo, solo el rotulo)
  const Y_AFUERA = conNombres ? NOMBRE + CASILLA + SEPARA + 4 : NOMBRE + 6;
  const Y_FILA = Y_AFUERA + DE_FILA;
  // (abajo de la fila: la casilla de aux con su nombre, o el lazo del caso invertido)
  const alto = Y_FILA + ALTO + (a.aux ? SEPARA + CASILLA + NOMBRE + 4 : 44);
  const nombres = conNombres ? { cabeza: `*${a.lista}`, nuevo: a.nuevo, aux: a.aux } : { cabeza: 'comienzo', nuevo: 'nuevo', aux: 'marca' };

  // el lugar de cada nodo: su columna fija; arriba si solo lo alcanza "nuevo" (todavia no esta enlazado)
  function posiciones(S) {
    const enLista = new Set(cadena(S, S.cabeza));
    const delNuevo = new Set(cadena(S, S.nuevo));
    const P = {};
    for (const id of Object.keys(S.nodos)) {
      const k = id in lugares ? lugares[id] : cuantos - 1;
      P[id] = { x: IZQ + k * LUGAR, y: !enLista.has(Number(id)) && delNuevo.has(Number(id)) ? Y_AFUERA : Y_FILA };
    }
    return P;
  }

  // a donde llega una flecha que apunta al nodo "id": a su borde izquierdo (o, si es el mismo nodo, por arriba)
  const entrada = (P, id) => ({ x: P[id].x, y: P[id].y + MEDIO });

  // lo que se ve con el estado S y los lugares P; "marcas": { clave: 'leido' | 'si' | 'no' } (lo que se lee y la respuesta de una
  // condicion), para la casilla y la flecha de esa clave
  function vista(S, P, marcas = {}) {
    const esc = new Set(S.escritos || []);
    const alcanzados = new Set([...cadena(S, S.cabeza), ...cadena(S, S.nuevo), ...cadena(S, S.aux)]);
    const v = { nodos: {}, flechas: {}, etiquetas: {} };
    for (const [id, x] of Object.entries(S.nodos)) {
      const perdido = !alcanzados.has(Number(id));
      v.nodos[id] = {
        x: P[id].x,
        y: P[id].y,
        o: 1,
        dato: x.dato,
        sig: x.sig,
        perdido,
        escritoNodo: esc.has(`nodo:${id}`),
        escritoDato: esc.has(`dato:${id}`),
        escritoSig: esc.has(`sig:${id}`),
        marcaSig: marcas[`sig:${id}`],
      };
      if (typeof x.sig === 'number' && P[x.sig]) {
        const x1 = P[id].x + DATO + SIG / 2;
        const y1 = P[id].y + MEDIO;
        const lazo = x.sig === Number(id);
        const fin = lazo ? { x: P[id].x + 14, y: P[id].y + ALTO } : entrada(P, x.sig);
        v.flechas[`sig:${id}`] = { x1, y1, x2: fin.x, y2: fin.y, lazo, o: 1, escrita: esc.has(`sig:${id}`), perdida: perdido };
      }
    }
    // el comienzo de la lista: una casilla fija a la izquierda, en la fila
    const yc = Y_FILA + MEDIO;
    v.etiquetas.cabeza = { x: X_COMIENZO, y: yc - CASILLA / 2, o: 1, texto: nombres.cabeza, nulo: S.cabeza === null, escrita: esc.has('cabeza') };
    if (typeof S.cabeza === 'number' && P[S.cabeza]) {
      const fin = entrada(P, S.cabeza);
      v.flechas.cabeza = { x1: X_COMIENZO + CASILLA / 2, y1: yc, x2: fin.x, y2: fin.y, o: 1, escrita: esc.has('cabeza') };
    }
    // nuevo y aux: una casilla junto a su nodo (nuevo arriba, aux abajo) con una flechita; en el planteo, nuevo es un rotulo del nodo
    for (const k of ['nuevo', 'aux']) {
      const id = S[k];
      if (typeof id !== 'number' || !P[id]) continue;
      const arriba = k === 'nuevo';
      const cx = P[id].x + DATO / 2;
      if (arriba && !conNombres) {
        v.etiquetas[k] = { x: cx - CASILLA / 2, y: P[id].y - NOMBRE - 2, o: 1, texto: nombres[k], rotulo: true, escrita: esc.has(k) };
        continue;
      }
      const y = arriba ? P[id].y - SEPARA - CASILLA : P[id].y + ALTO + SEPARA;
      v.etiquetas[k] = { x: cx - CASILLA / 2, y, o: 1, texto: nombres[k], abajo: !arriba, escrita: esc.has(k) };
      v.flechas[k] = { x1: cx, y1: y + CASILLA / 2, x2: cx, y2: arriba ? P[id].y : P[id].y + ALTO, o: 1, recta: true, escrita: esc.has(k) };
    }
    for (const [k, m] of Object.entries(marcas)) {
      if (v.flechas[k]) v.flechas[k].marca = m;
      if (v.etiquetas[k]) v.etiquetas[k].marca = m;
    }
    return v;
  }

  // ---- de una vista a otra (t de 0 a 1): lo que esta en las dos se interpola; una flecha nueva se va dibujando sobre su recorrido
  // final (y una que desaparece, al reves)
  const entre = (p, q, t) => p + (q - p) * t;
  function mezclar(v0, v1, t) {
    const v = { nodos: {}, flechas: {}, etiquetas: {} };
    for (const [id, b] of Object.entries(v1.nodos)) {
      const x = v0.nodos[id];
      v.nodos[id] = x ? { ...b, x: entre(x.x, b.x, t), y: entre(x.y, b.y, t) } : { ...b, o: t };
    }
    for (const [id, x] of Object.entries(v0.nodos)) if (!v1.nodos[id]) v.nodos[id] = { ...x, o: 1 - t };
    for (const [k, b] of Object.entries(v1.flechas)) {
      const x = v0.flechas[k];
      if (x) v.flechas[k] = { ...b, x1: entre(x.x1, b.x1, t), y1: entre(x.y1, b.y1, t), x2: entre(x.x2, b.x2, t), y2: entre(x.y2, b.y2, t) };
      else v.flechas[k] = { ...b, crece: t };
    }
    for (const [k, x] of Object.entries(v0.flechas)) if (!v1.flechas[k]) v.flechas[k] = { ...x, crece: 1 - t };
    for (const [k, b] of Object.entries(v1.etiquetas)) {
      const x = v0.etiquetas[k];
      v.etiquetas[k] = x ? { ...b, x: entre(x.x, b.x, t), y: entre(x.y, b.y, t) } : { ...b, o: t };
    }
    for (const [k, x] of Object.entries(v0.etiquetas)) if (!v1.etiquetas[k]) v.etiquetas[k] = { ...x, o: 1 - t };
    return v;
  }

  // ---- dibujar una vista (se reusan los elementos: asi se puede llamar en cada cuadro de una animacion)
  const ns = 'http://www.w3.org/2000/svg';
  // lo que se lee (azul) y la respuesta de una condicion (verde o gris)
  function marcar(e, m) {
    for (const c of ['leido', 'si', 'no']) e.classList.toggle(`lista-${c}`, m === c);
  }
  // una casilla de puntero que no apunta a nada: NULL en el seguimiento; en el planteo, cruzada con una diagonal
  function nulo(e, es) {
    e.textContent = es && conNombres ? 'NULL' : '';
    e.classList.toggle('lista-nulo', es && conNombres);
    e.classList.toggle('lista-nada', es && !conNombres);
  }
  function dibujar(zona, v) {
    let svg = zona.querySelector('svg.lista-svg');
    if (!svg) {
      svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'lista-svg');
      svg.setAttribute('width', String(ancho));
      svg.setAttribute('height', String(alto));
      svg.setAttribute('aria-hidden', 'true');
      zona.appendChild(svg);
    }
    // los nodos
    const quedan = new Set();
    for (const [id, x] of Object.entries(v.nodos)) {
      let e = zona.querySelector(`.lista-nodo[data-id="${id}"]`);
      if (!e) {
        e = nodo('div', 'lista-nodo');
        e.dataset.id = id;
        e.append(nodo('div', 'lista-dato'), nodo('div', 'lista-sig'));
        zona.appendChild(e);
      }
      quedan.add(e);
      e.style.left = `${x.x}px`;
      e.style.top = `${x.y}px`;
      e.style.opacity = String(x.o);
      e.classList.toggle('lista-perdido', x.perdido);
      e.classList.toggle('lista-escrito', x.escritoNodo);
      // (cuando se consulta o cambia una casilla, todo el nodo se marca grueso; el color va solo en la casilla)
      e.classList.toggle('lista-mirado', !!x.marcaSig || (!x.escritoNodo && (x.escritoDato || x.escritoSig)));
      const [d, s] = e.children;
      d.textContent = x.dato == null ? '' : String(x.dato);
      // (en el planteo, lo que todavia no tiene valor queda vacio: la basura es cosa de C)
      d.classList.toggle('lista-sin-valor', conNombres && x.dato == null);
      d.classList.toggle('lista-escrito', x.escritoDato);
      nulo(s, x.sig === null);
      s.classList.toggle('lista-sin-valor', conNombres && x.sig === undefined);
      s.classList.toggle('lista-escrito', x.escritoSig);
      marcar(s, x.marcaSig);
    }
    zona.querySelectorAll('.lista-nodo').forEach((e) => quedan.has(e) || e.remove());
    // las casillas de los punteros sueltos (y el rotulo del nodo nuevo en el planteo)
    const etiquetas = new Set();
    for (const [k, x] of Object.entries(v.etiquetas)) {
      let e = zona.querySelector(`.lista-suelto[data-k="${k}"]`);
      if (!e) {
        e = nodo('div', 'lista-suelto');
        e.dataset.k = k;
        e.append(nodo('div', 'lista-suelto-celda'), nodo('span', 'lista-suelto-nombre'));
        zona.appendChild(e);
      }
      etiquetas.add(e);
      e.style.left = `${x.x}px`;
      e.style.top = `${x.y}px`;
      e.style.opacity = String(x.o);
      e.lastChild.textContent = x.texto;
      e.classList.toggle('lista-rotulo', !!x.rotulo);
      e.classList.toggle('lista-abajo', !!x.abajo);
      e.classList.toggle('lista-escrita', x.escrita);
      nulo(e.firstChild, !!x.nulo);
      marcar(e.firstChild, x.marca);
    }
    zona.querySelectorAll('.lista-suelto').forEach((e) => etiquetas.has(e) || e.remove());
    // la pregunta de una condicion (solo en el planteo), arriba de lo que mira, y su respuesta cuando ya se sabe
    let cartel = zona.querySelector('.lista-pregunta');
    if (v.pregunta) {
      if (!cartel) {
        cartel = nodo('div', 'lista-pregunta');
        cartel.append(nodo('span', 'lista-pregunta-texto'), nodo('span', 'lista-pregunta-respuesta'));
        zona.appendChild(cartel);
      }
      const q = v.pregunta;
      cartel.style.left = `${q.x}px`;
      cartel.style.top = `${q.y}px`;
      cartel.classList.toggle('lista-centrada', !!q.centrada);
      cartel.firstChild.textContent = q.texto;
      cartel.lastChild.textContent = q.marca === 'si' ? 'sí' : q.marca === 'no' ? 'no' : '';
      marcar(cartel, q.marca);
    } else if (cartel) cartel.remove();
    // las flechas
    const partes = [];
    // la punta (un triangulo) en (x2, y2), en la direccion que viene de (dx, dy); devuelve la base, donde termina el cuerpo (asi el
    // cuerpo no asoma por la punta)
    const punta = (x2, y2, dx, dy, clase) => {
      const largo = Math.hypot(x2 - dx, y2 - dy) || 1;
      const ux = (x2 - dx) / largo;
      const uy = (y2 - dy) / largo;
      const P = 8;
      const A = 4.5;
      const bx = x2 - ux * P;
      const by = y2 - uy * P;
      partes.push(`<path class="lista-punta ${clase}" d="M${x2} ${y2} L${bx - uy * A} ${by + ux * A} L${bx + uy * A} ${by - ux * A} Z"/>`);
      return [bx + ux * 0.5, by + uy * 0.5];
    };
    // una curva de (x1, y1) a (x2, y2) con sus controles, y la punta al final
    const curva = (x1, y1, c1, c2, x2, y2, clase) => {
      const [bx, by] = punta(x2, y2, c2[0], c2[1], clase);
      partes.push(`<path class="lista-flecha ${clase}" d="M${x1} ${y1} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${bx} ${by}"/>`);
    };
    for (const [k, f] of Object.entries(v.flechas)) {
      const clase = (f.escrita ? 'lista-escrita' : '') + (f.perdida ? ' lista-perdida' : '') + (f.marca ? ` lista-${f.marca}` : '');
      const o = `opacity="${f.o}"`;
      if (Math.hypot(f.x2 - f.x1, f.y2 - f.y1) < 2) continue;
      partes.push(`<g ${o} data-k="${k}"${f.crece != null && f.crece < 1 ? ` data-crece="${Math.max(0, f.crece)}"` : ''}>`);
      if (f.lazo) {
        // vuelve al mismo nodo: baja, da la vuelta por debajo y entra por abajo (arriba esta la etiqueta de nuevo)
        curva(f.x1, f.y1, [f.x1 + 26, f.y1 + 50], [f.x2 - 10, f.y2 + 34], f.x2, f.y2, clase);
      } else if (!f.recta && Math.abs(f.y2 - f.y1) > 2) {
        // de una fila a la otra (desde o hacia un nodo que todavia no esta enlazado): una curva que sale y entra horizontal
        const k2 = Math.max(24, Math.abs(f.x2 - f.x1) / 2);
        curva(f.x1, f.y1, [f.x1 + k2, f.y1], [f.x2 - k2, f.y2], f.x2, f.y2, clase);
      } else {
        const [bx, by] = punta(f.x2, f.y2, f.x1, f.y1, clase);
        partes.push(`<path class="lista-flecha ${clase}" d="M${f.x1} ${f.y1} L${bx} ${by}"/>`);
      }
      // (el punto de origen, encima del cuerpo)
      partes.push(`<circle class="lista-origen ${clase}" cx="${f.x1}" cy="${f.y1}" r="3"/>`);
      partes.push('</g>');
    }
    svg.innerHTML = partes.join('');
    // una flecha que se esta dibujando: el cuerpo hasta la fraccion "crece" de su largo, y la punta ahi
    for (const g of svg.querySelectorAll('g[data-crece]')) {
      const cuerpo = g.querySelector('path.lista-flecha');
      const tri = g.querySelector('path.lista-punta');
      if (!cuerpo || !cuerpo.getTotalLength) continue;
      const largo = cuerpo.getTotalLength();
      const hecho = largo * Number(g.dataset.crece);
      cuerpo.setAttribute('stroke-dasharray', `${hecho} ${largo + 20}`);
      if (!tri) continue;
      if (hecho < 3) {
        tri.remove();
        continue;
      }
      const q = cuerpo.getPointAtLength(hecho);
      const r = cuerpo.getPointAtLength(Math.max(0, hecho - 2));
      const lu = Math.hypot(q.x - r.x, q.y - r.y) || 1;
      const ux = (q.x - r.x) / lu;
      const uy = (q.y - r.y) / lu;
      const x2 = q.x + ux * 8;
      const y2 = q.y + uy * 8;
      tri.setAttribute('d', `M${x2} ${y2} L${q.x - uy * 4.5} ${q.y + ux * 4.5} L${q.x + uy * 4.5} ${q.y - ux * 4.5} Z`);
    }
    // el flujo: recorre la flecha que se copia (hasta la fraccion t de su largo)
    if (v.flujo) {
      const cuerpo = svg.querySelector(`g[data-k="${v.flujo.k}"] path.lista-flecha`);
      if (cuerpo && cuerpo.getTotalLength) {
        const largo = cuerpo.getTotalLength();
        const hecho = largo * Math.max(0, Math.min(1, v.flujo.t));
        const estela = document.createElementNS(ns, 'path');
        estela.setAttribute('class', 'lista-flujo');
        estela.setAttribute('d', cuerpo.getAttribute('d'));
        estela.setAttribute('stroke-dasharray', `${hecho} ${largo + 20}`);
        const q = cuerpo.getPointAtLength(hecho);
        const cabeza = document.createElementNS(ns, 'circle');
        cabeza.setAttribute('class', 'lista-flujo-punta');
        cabeza.setAttribute('cx', String(q.x));
        cabeza.setAttribute('cy', String(q.y));
        cabeza.setAttribute('r', '4.5');
        svg.append(estela, cabeza);
      }
    }
  }

  // ---- animar un cambio de vista
  const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // "extra(v, t)": agrega algo a cada cuadro (el flujo)
  async function interpolar(zona, v0, v1, ms, espera, extra) {
    if (sinMovimiento() || ms <= 0) {
      dibujar(zona, v1);
      return espera(ms);
    }
    let corte = false;
    const t0 = performance.now();
    const suave = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const cuadro = (ahora) => {
      if (corte) return;
      const t = Math.min(1, (ahora - t0) / ms);
      const ts = suave(t);
      const v = mezclar(v0, v1, ts);
      dibujar(zona, extra ? extra(v, ts) : v);
      if (t < 1) requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
    const sigue = await espera(ms);
    corte = true;
    if (sigue) dibujar(zona, v1);
    return sigue;
  }

  // lo que mira una condicion brilla (un halo, sin agrandarse)
  async function brillar(zona, mira, ms, espera) {
    const e =
      mira === 'cabeza'
        ? zona.querySelector('.lista-suelto[data-k="cabeza"] .lista-suelto-celda')
        : zona.querySelector(`.lista-nodo[data-id="${mira.slice(4)}"] .lista-sig`);
    if (e && e.animate && !sinMovimiento()) {
      const halo = getComputedStyle(zona).getPropertyValue('--acento').trim() || '#3b82f6';
      // (sin agrandarse: solo el halo)
      const sin = { filter: 'drop-shadow(0 0 0 transparent)' };
      const con = { filter: `drop-shadow(0 0 6px ${halo})` };
      e.classList.add('lista-brilla');
      e.animate([{ ...sin }, { ...con, offset: 0.3 }, { ...con, offset: 0.6 }, { ...sin }], { duration: ms, easing: 'ease-in-out' });
    }
    const sigue = await espera(ms);
    if (e) e.classList.remove('lista-brilla');
    return sigue;
  }

  function pintar(zona, fase, momento) {
    zona.replaceChildren();
    const S = momento === 'pre' ? fase.pre : fase.fin;
    dibujar(zona, vista(S, posiciones(S)));
  }

  async function animar(zona, fase, { espera, factor }) {
    pintar(zona, fase, 'pre');
    const dur = Math.max(450, Math.min(800, 2400 / Math.max(1, fase.ev.length))) * factor();
    if (!(await espera(dur * 0.4))) return false;
    let A = fase.pre;
    // un puntero que todavia no tiene valor y lo va a tomar en esta fase (aux) aparece al empezar, sin flecha: primero se ve la marca y
    // despues lo que se consulta. Mientras no tenga valor, su casilla se agrega a cada vista.
    const antes = {};
    for (const ev of fase.ev) {
      const c = ev.copia;
      if (c && c.hacia === 'aux' && A.aux === undefined && !antes.aux) {
        const casilla = vista(ev.estado, { ...posiciones(ev.estado), ...posiciones(A) }).etiquetas.aux;
        if (casilla) antes.aux = casilla;
      }
    }
    const ver = (S, P, marcas) => {
      const v = vista(S, P, marcas);
      for (const [k, e] of Object.entries(antes)) if (S[k] === undefined) v.etiquetas[k] = e;
      return v;
    };
    if (Object.keys(antes).length) {
      const P = posiciones(A);
      if (!(await interpolar(zona, vista(A, P), ver(A, P), dur * 0.6, espera))) return false;
      if (!(await espera(dur * 0.3))) return false;
    }
    for (let i = 0; i < fase.ev.length; i++) {
      const ev = fase.ev[i];
      if (ev.mira) {
        // una condicion: lo que mira brilla en azul (con su flecha) y despues se pinta con la respuesta; si lo que sigue copia esa
        // misma flecha, pasa de la respuesta directamente al azul de la copia
        const P = posiciones(A);
        // (en el planteo, con su pregunta arriba)
        const conPregunta = (marca) => {
          const v = ver(A, P, { [ev.mira]: marca });
          if (!ev.pregunta) return v;
          const sobre =
            ev.mira === 'cabeza'
              ? { x: X_COMIENZO, y: Y_FILA + MEDIO - CASILLA / 2 - NOMBRE - 36 }
              : { x: P[ev.mira.slice(4)].x + DATO + SIG / 2, y: P[ev.mira.slice(4)].y - 42, centrada: true };
          return { ...v, pregunta: { ...sobre, texto: ev.pregunta, marca } };
        };
        dibujar(zona, conPregunta('leido'));
        if (!(await brillar(zona, ev.mira, Math.max(dur, 700 * factor()), espera))) return false;
        dibujar(zona, conPregunta(ev.verdad ? 'si' : 'no'));
        if (!(await espera(Math.max(dur, 600 * factor())))) return false;
        const sigue = fase.ev[i + 1];
        if (sigue && sigue.copia && sigue.copia.desde === ev.mira) continue;
        dibujar(zona, ver(A, P));
        if (!(await espera(dur * 0.2))) return false;
        continue;
      }
      const B = ev.estado;
      const PB = posiciones(B);
      // (un nodo recien creado aparece directamente en su lugar)
      const PA = { ...PB, ...posiciones(A) };
      const c = ev.copia;
      // primero cambian las flechas y los valores (con los nodos donde estaban); despues, si hace falta, los nodos se acomodan
      if (c) {
        const leido = { [c.desde]: 'leido' };
        let v0 = ver(A, PA);
        // un puntero que todavia no tenia valor (y no aparecio al empezar) aparece primero, sin flecha
        if ((c.hacia === 'aux' || c.hacia === 'nuevo') && A[c.hacia] === undefined && !v0.etiquetas[c.hacia]) {
          const casilla = vista(B, PA).etiquetas[c.hacia];
          const con = casilla ? { ...v0, etiquetas: { ...v0.etiquetas, [c.hacia]: casilla } } : v0;
          if (!(await interpolar(zona, v0, con, dur * 0.6, espera))) return false;
          if (!(await espera(dur * 0.3))) return false;
          v0 = con;
        }
        // la flecha que se copia se resalta; despues un flujo la recorre mientras crece (o se desliza) la del que la recibe
        const fuente = !!v0.flechas[c.desde];
        if (fuente) {
          v0 = ver(A, PA, leido);
          dibujar(zona, v0);
          if (!(await espera(dur * 0.6))) return false;
        }
        const v1 = vista(B, PA, fuente ? leido : {});
        const flujo = fuente ? (v, t) => ({ ...v, flujo: { k: c.desde, t } }) : null;
        if (!(await interpolar(zona, v0, v1, dur * 1.3, espera, flujo))) return false;
        if (!(await espera(dur * 0.2))) return false;
        dibujar(zona, vista(B, PA));
      } else if (!(await interpolar(zona, ver(A, PA), ver(B, PA), dur, espera))) return false;
      const seMueve = Object.keys(PB).some((id) => PA[id] && (PA[id].x !== PB[id].x || PA[id].y !== PB[id].y));
      if (seMueve) {
        if (!(await espera(dur * 0.25))) return false;
        if (!(await interpolar(zona, ver(B, PA), ver(B, PB), dur, espera))) return false;
      }
      if (!(await espera(dur * 0.35))) return false;
      A = B;
    }
    return true;
  }

  const leyenda = conNombres
    ? null
    : [
        ['lista-punto-escrito', 'cambia en esta fase'],
        ['lista-punto-afuera', 'arriba: todavía fuera de la lista'],
        ['lista-punto-nada', 'no apunta a ningún nodo'],
        ['lista-punto-leido', 'se consulta o se copia'],
        ['lista-punto-si', 'la respuesta es sí'],
        ['lista-punto-no', 'la respuesta es no'],
        ['lista-punto-perdido', 'perdido: ningún puntero llega a él'],
      ];
  return { ancho, alto, leyenda, pintar, animar };
}
