// La traza: una fotografia del estado del programa por cada paso.
//
// Una fotografia es un objeto simple (se puede guardar como JSON) con:
//   linea:     la linea que esta por ejecutarse (1 es la primera), o null al terminar
//   salida:    lo que el programa mostro hasta ahora
//   consola:   (solo si el programa tiene entrada) lo que se veria en una consola de verdad: la salida con lo que se tipeo intercalado; cada linea
//              de la entrada, con su salto, va entre ECO_ABRE y ECO_CIERRA, y aparece entera cuando se lee su primer valor
//   globales:  las variables globales
//   marcos:    las funciones en curso, de la primera llamada a la ultima, con sus variables
//   monticulo: los bloques reservados con malloc (los liberados siguen, marcados)
//   accesos:   (si los hubo) los accesos por puntero que hizo la sentencia anterior, para animarlos (y los de tipo "elemento":
//              { de: null, a, tipo: 'elemento' }, el de un elemento de un arreglo, v[i], que la figura usa para marcar su indice, y los de
//              tipo "campo", el de un campo que se lee en una condicion, alumno.nota):
//              [{ de: { a, ruta } | null, a: { a, ruta }, tipo? }], de la casilla del puntero a la casilla a la que llega;
//              tipo 'copia': se copio ese puntero a otro (se resalta su flecha y lo que senala); con devuelto: true, lo devolvio
//              una funcion: "de" es la casilla de la que lo tomo el return (de la funcion, que se ve en la fotografia anterior) o
//              null si no lo tomo de una (return malloc(...));
//              (una lectura de una condicion lleva cond: true);
//              tipo 'vieja': la flecha que tenia el puntero que se acaba de sobrescribir (destella antes del cambio);
//              tipo 'valor': se copio el valor de una casilla en otra (de: el origen); "para" (en 'copia' y 'valor') es la
//              casilla que recibe el valor, y tambien se resalta
//   pregunta:  (solo con la opcion "preguntas", en la fotografia de un if, while, do o for) { texto, celdas, enfoque }:
//              la condicion que se va a evaluar, las casillas que se leen para responderla ([{ a, ruta }]; sus lecturas ya no
//              van en "accesos") y "enfoque": las casillas de punteros de las que salen las flechas que importan (las que se
//              leen y las que la evaluacion recorre); mientras se ve la pregunta, las demas flechas se atenuan
//   muestra:   (solo con la opcion "preguntas", si la sentencia anterior fue un printf) { celdas: [{ a, ruta }] }: las casillas
//              de las que salieron los valores que acaba de mostrar
//   lectura:   (solo con la opcion "preguntas", si la sentencia anterior fue un scanf) { desde, hasta, celdas, agotada }: el trozo de
//              la entrada que se leyo (posiciones en el texto), las casillas que recibieron los valores y si la entrada ya
//              no tenia nada que leer
//   condicion: (si la sentencia anterior evaluo una condicion) { texto, valor, celdas }: la condicion tal como esta escrita,
//              si dio verdadero o falso y (con la opcion "preguntas") las casillas que se leyeron para responderla
//   (Aparte de las fotografias, el motor devuelve "llamadas": el registro de las llamadas de las funciones recursivas, con la
//   llamada, su ida, su vuelta y desde que fotografia se conoce cada cosa; la llamada de mas arriba lleva ademas "llamador":
//   quien la hace (main) y su ida y su vuelta; ver abrirRegistro y anotarLlamador en interprete.js.)
//   retorno:   (solo en una recursion) { texto }: la funcion en curso esta por devolver ese valor, calculado con una llamada a si
//              misma; la fotografia se saca justo antes de cerrar su caja, asi las cajas se cierran de a una
//   salieron:   (si desde la fotografia anterior salieron variables de su ambito: un bloque o una funcion que termina) las
//               variables, con el ultimo valor que tuvieron (la figura lo muestra un momento antes de que se vayan)
//   indices:    (si la sentencia anterior accedio a elementos de un arreglo cuyo indice sale de variables) [{ a, ruta, de: [{ a, ruta }] }]:
//               de cada elemento, las casillas de las variables del indice (v[i]: la de i)
//   condicion:  (en la fotografia que sigue a una condicion) { texto (acortado a 42 letras), completo (la condicion entera, solo si se acorto), valor, celdas, pasos, partes } y, si es compuesta (a && b), tambien
//               "grupos" (de cada condicion simple que se evaluo, en orden: sus "celdas" leidas), "grupoDePaso" (a que condicion simple
//               pertenece cada paso del detalle) y "cortos" (los cortocircuitos: { op, ordinal, verdad }); los accesos que hizo la evaluacion
//               llevan "g", el grupo en que ocurrieron
//   escrituras: (si la sentencia anterior guardo un valor que no sale de otra casilla) [{ a, ruta }]: las casillas escritas
//   escritas:  (si la sentencia anterior escribio en la memoria) [{ a, ruta }]: todas las casillas escritas, con cualquier valor (aunque sea el
//              mismo que tenian: la figura las marca en ambar igual) y de cualquier forma (asignacion, ++, scanf, gets, strcpy, una
//              declaracion con valor); de una estructura asignada entera, todos sus campos
//
//   finDeVuelta: (en la fotografia de la cabecera de un for con llaves, al volver de su llave de cierre) el texto de lo que se hace al final
//              de cada vuelta (i++), que se acaba de ejecutar
//   errorEn:   (solo en la fotografia de un error que lo sabe: leer una casilla sin valor, llegar afuera de un arreglo) { a, ruta }: la casilla
//              donde ocurrio
//   celdasIndice: (si el programa usa arreglos con un indice, v[i] o v[i + 1]) [{ a, texto, k, funcion, de?, fila }]: las celdas de indice
//              que se ven ahora, con lo que vale cada indice y su orden (ver celdasDeIndice y tramosDeIndice)
//
// Cada variable o bloque es { id, nombre, tipo, dir, tam, vivo, valor }. Un valor es:
//   { k: 'num', v, t, enum? }         un numero (t: el tipo; enum: el nombre del valor, si es de un enumerado)
//   { k: 'sinvalor', t }              todavia sin valor
//   { k: 'nulo' }                     un puntero NULL
//   { k: 'ptr', a, ruta, fuera }      un puntero al bloque o variable "a"; "ruta" es el camino
//                                     (campos y posiciones) hasta lo que apunta
//   { k: 'est', t, campos: [{ n, v }] }
//   { k: 'arr', t, elems: [...], texto }   "texto" si es una cadena de letras

import { textoDeTipo } from './tipos.js';
import { almacen } from './memoria.js';

export function rutaDe(st, objetivo) {
  if (st === objetivo) return [];
  if (st.elems) {
    for (let i = 0; i < st.elems.length; i++) {
      const r = rutaDe(st.elems[i], objetivo);
      if (r) return [i, ...r];
    }
  } else if (st.campos) {
    for (const [nombre, c] of st.campos) {
      const r = rutaDe(c, objetivo);
      if (r) return [nombre, ...r];
    }
  }
  return null;
}

export function serializarPuntero(p) {
  // (con "ptr": es un puntero que nunca recibio una direccion; la figura puede dibujarlo apuntando a un "?")
  if (p === undefined) return { k: 'sinvalor', t: 'puntero', ptr: true };
  if (p === null) return { k: 'nulo' };
  const raiz = p.reserva.raiz;
  if (p.arr) {
    const base = rutaDe(raiz, p.arr) ?? [];
    return { k: 'ptr', a: p.reserva.id, ruta: [...base, p.i], fuera: p.i < 0 || p.i >= p.arr.elems.length, muerto: !p.reserva.vivo };
  }
  return { k: 'ptr', a: p.reserva.id, ruta: (raiz && rutaDe(raiz, p.st)) || [], fuera: false, muerto: !p.reserva.vivo };
}

export function serializar(st) {
  const tipo = st.t;
  if (st.campos) {
    return { k: 'est', t: textoDeTipo(tipo), campos: [...st.campos].map(([n, c]) => ({ n, v: serializar(c) })) };
  }
  if (st.elems) {
    const salida = { k: 'arr', t: textoDeTipo(tipo), elems: st.elems.map(serializar) };
    if (tipo.de.esChar) {
      const codigos = [];
      for (const e of st.elems) {
        if (e.v === 0 || e.v === undefined) break;
        codigos.push(e.v);
      }
      if (st.elems.some((e) => e.v === 0)) salida.texto = String.fromCharCode(...codigos);
    }
    return salida;
  }
  if (tipo.k === 'ptr') return serializarPuntero(st.v);
  if (st.v === undefined) return { k: 'sinvalor', t: textoDeTipo(tipo) };
  // Un enumerado lleva ademas el nombre del valor (enum): FALSO, y no solo 0.
  const nombre = tipo.enumerados && tipo.enumerados.get(st.v);
  return { k: 'num', v: st.v, t: tipo.nombre, ...(nombre ? { enum: nombre } : {}) };
}

export const deLaReserva = (r) => ({
  id: r.id,
  nombre: r.nombre,
  tipo: r.tipo ? textoDeTipo(r.tipo) : r.tipoElemento ? textoDeTipo(r.tipoElemento) : null,
  dir: r.dir,
  tam: r.tam,
  vivo: r.vivo,
  muerte: r.muerte,
  valor: r.raiz ? serializar(r.raiz) : { k: 'sinvalor', t: 'bloque sin tipo' },
});

// Una variable que su funcion todavia no declaro: existe en el marco, sin valor.
// Tiene la forma que va a tener (los campos de una estructura, con "?"), asi la
// caja de la funcion no cambia de tamano cuando se la declara.
function pendiente(d) {
  let valor;
  try {
    valor = d.tipo.k === 'arr' && d.tipo.n == null ? { k: 'sinvalor', t: textoDeTipo(d.tipo) } : serializar(almacen(d.tipo));
  } catch (e) {
    valor = { k: 'sinvalor', t: textoDeTipo(d.tipo) };
  }
  // Todavia no se declaro: no es un puntero sin direccion, es una variable que aun no existe.
  const sinMarca = (v) => {
    if (v.k === 'est') v.campos.forEach((c) => sinMarca(c.v));
    else if (v.k === 'arr') v.elems.forEach(sinMarca);
    else delete v.ptr;
  };
  sinMarca(valor);
  return { id: -(d.id + 1), nombre: d.nombre, tipo: textoDeTipo(d.tipo), dir: null, tam: null, vivo: true, muerte: null, pendiente: true, valor };
}

// Las variables de un marco: los parametros, las declaradas en el cuerpo de la funcion
// (desde el comienzo, las que faltan como pendientes) y las de los bloques en curso.
function variablesDelMarco(m) {
  const vivas = m.ambitos.flatMap((a) => [...a.values()]);
  const porDeclaracion = new Map(vivas.filter((v) => v.reserva.declId != null).map((v) => [v.reserva.declId, v]));
  const lista = vivas.filter((v) => v.reserva.declId == null).map((v) => deLaReserva(v.reserva));
  const delCuerpo = new Set();
  for (const d of m.declaraciones || []) {
    delCuerpo.add(d.id);
    const v = porDeclaracion.get(d.id);
    lista.push(v ? deLaReserva(v.reserva) : pendiente(d));
  }
  for (const v of vivas) if (v.reserva.declId != null && !delCuerpo.has(v.reserva.declId)) lista.push(deLaReserva(v.reserva));
  return lista;
}

// Los marcadores del eco de lo que se tipeo dentro del texto de la consola (caracteres de uso privado).
export const ECO_ABRE = String.fromCharCode(0xe000);
export const ECO_CIERRA = String.fromCharCode(0xe001);

// Lo que vale cada celda de indice (ver indicesDelCodigo en interprete.js) en este momento: [{ a, texto, k, funcion, de?, e, estado }],
// con "a" el id del arreglo (o del puntero con que se lo recorre), "k" lo que vale el indice, "de" el id de la variable, si el indice es
// solo una variable, "e" el numero de la celda (su lugar en indicesFijos) y "estado": 'dentro' si la funcion en curso es la suya y se
// esta en uno de sus lugares (el ciclo donde se usa, o la sentencia), 'llamada' si su funcion llamo a otra, 'fuera' si no. Son las
// candidatas: todas las que se pueden calcular (en la ultima llamada de su funcion); al terminar, tramosDeIndice deja las que se ven.
function celdasDeIndice(motor, linea) {
  const entradas = motor.indicesFijos;
  if (!entradas || !entradas.length) return null;
  const globales = new Map(motor.memoria.globales.filter((r) => r.clave).map((r) => [r.clave, r]));
  const tope = motor.marcos.length - 1;
  const salida = [];
  for (const [ne, e] of entradas.entries()) {
    let m = -1;
    for (let i = tope; i >= 0; i--) {
      if (motor.marcos[i].funcion === e.funcion) {
        m = i;
        break;
      }
    }
    if (m < 0) continue;
    const estado = m !== tope ? 'llamada' : linea != null && e.lugares.some((l) => linea >= l.desde && linea <= l.hasta) ? 'dentro' : 'fuera';
    const delMarco = new Map();
    for (const a of motor.marcos[m].ambitos) for (const v of a.values()) if (v.reserva.clave) delMarco.set(v.reserva.clave, v.reserva);
    const buscar = (clave) => delMarco.get(clave) || globales.get(clave) || null;
    const arreglo = buscar(e.arreglo);
    if (!arreglo) continue;
    const k = calcularIndice(e.arbol, buscar, motor.macros);
    if (k == null) continue;
    const de = e.de ? buscar(e.de) : null;
    salida.push({ a: arreglo.id, texto: e.texto, k, funcion: e.funcion, ...(de ? { de: de.id } : {}), e: ne, estado });
  }
  return salida.length ? salida : null;
}

// Al terminar la ejecucion: en cada fotografia, "retiradas" (ids) son las variables a la vista que ya no se van a usar en el resto del
// programa (ni leer, ni escribir, ni nombrar, ni alcanzar con un puntero): su ultimo uso se ve en una fotografia anterior. La vista
// simplificada las achica (siguen existiendo hasta que termina su bloque). "ultimoUso": id -> la fotografia que muestra el ultimo uso.
export function marcarRetiradas(traza, ultimoUso) {
  traza.forEach((f, j) => {
    // (sin las que todavia no se declararon: esas se ven pendientes y no tienen su reserva)
    const ids = [...(f.globales || []), ...(f.marcos || []).flatMap((m) => m.variables || [])].filter((v) => !v.pendiente && v.id != null).map((v) => v.id);
    const retiradas = ids.filter((id) => (ultimoUso.get(id) ?? -1) < j);
    if (retiradas.length) f.retiradas = retiradas;
  });
}

// Al terminar la ejecucion: de las celdas candidatas de cada fotografia, deja las que se ven, cada una con su orden ("fila": la figura
// ubica primero las que aparecieron antes). Una celda se ve en sus tramos: desde que se entra a uno de sus lugares (el ciclo de mas
// afuera donde se usa, o la sentencia) hasta que se sale (sus llamadas cuentan como adentro). Entre dos tramos sigue a la vista si en el
// medio no se uso otra celda del mismo arreglo (una sin variables en comun: j - 1 no cuenta contra j); si se uso, desaparece y vuelve en
// el tramo siguiente. Antes del primero y despues del ultimo no se ve.
export function tramosDeIndice(traza, entradas) {
  const n = traza.length;
  // (dos celdas con una variable en comun, como j y j - 1, no son "otro indice": una no hace desaparecer a la otra)
  const variables = (a) => (a.k === 'var' ? [a.clave] : a.k === 'op' ? [...variables(a.l), ...variables(a.r)] : a.x ? variables(a.x) : []);
  const deCelda = entradas.map((e) => new Set(variables(e.arbol)));
  const compartenVariable = (e1, e2) => [...deCelda[e1]].some((v) => deCelda[e2].has(v));
  // de cada celda y cada arreglo (una celda puede llegar a distintos arreglos: un parametro, en dos llamadas): sus estados, paso a paso
  const series = new Map(); // `${e}|${a}` -> { e, a, estados: [] }
  traza.forEach((f, t) => {
    for (const c of f.celdasIndice || []) {
      const llave = `${c.e}|${c.a}`;
      if (!series.has(llave)) series.set(llave, { e: c.e, a: c.a, estados: new Array(n).fill(null) });
      series.get(llave).estados[t] = c.estado;
    }
  });
  // los tramos: [desde, hasta] (fotografias), de 'dentro' a 'dentro', pasando por 'llamada', sin cortes
  for (const s of series.values()) {
    s.tramos = [];
    let inicio = -1;
    let ultimo = -1;
    for (let t = 0; t <= n; t++) {
      const st = t < n ? s.estados[t] : null;
      if (st === 'dentro') {
        if (inicio < 0) inicio = t;
        ultimo = t;
      } else if (st !== 'llamada' && inicio >= 0) {
        s.tramos.push([inicio, ultimo]);
        inicio = -1;
      }
    }
  }
  const porArreglo = new Map();
  for (const s of series.values()) {
    if (!porArreglo.has(s.a)) porArreglo.set(s.a, []);
    porArreglo.get(s.a).push(s);
  }
  const visible = new Map(); // llave -> Set de fotografias
  for (const lista of porArreglo.values()) {
    for (const s of lista) {
      const ve = new Set();
      s.tramos.forEach(([d, h], i) => {
        for (let t = d; t <= h; t++) ve.add(t);
        const sig = s.tramos[i + 1];
        if (!sig) return;
        // el hueco hasta el tramo siguiente: se llena si la celda sigue calculandose y ninguna otra del arreglo tuvo un tramo ahi
        let lleno = true;
        for (let t = h + 1; t < sig[0] && lleno; t++) if (s.estados[t] == null) lleno = false;
        if (lleno) lleno = !lista.some((o) => o !== s && !compartenVariable(o.e, s.e) && o.tramos.some(([od, oh]) => od < sig[0] && oh > h));
        if (lleno) for (let t = h + 1; t < sig[0]; t++) ve.add(t);
      });
      visible.set(`${s.e}|${s.a}`, ve);
    }
  }
  // el orden en que aparecieron ("fila"): el de una celda que ya se veia se conserva; una que aparece toma el primero libre (la figura
  // ubica primero las de numero mas bajo)
  const filaDe = new Map(); // llave -> fila (mientras se ve)
  traza.forEach((f, t) => {
    if (!f.celdasIndice) return;
    const quedan = f.celdasIndice.filter((c) => visible.get(`${c.e}|${c.a}`).has(t));
    for (const c of f.celdasIndice) if (!quedan.includes(c)) filaDe.delete(`${c.e}|${c.a}`);
    const usadas = new Map(); // arreglo -> Set de renglones
    const ocupar = (c, r) => {
      if (!usadas.has(c.a)) usadas.set(c.a, new Set());
      usadas.get(c.a).add(r);
      c.fila = r;
      filaDe.set(`${c.e}|${c.a}`, r);
    };
    const nuevas = [];
    for (const c of quedan) {
      const r = filaDe.get(`${c.e}|${c.a}`);
      if (r != null) ocupar(c, r);
      else nuevas.push(c);
    }
    for (const c of nuevas) {
      let r = 0;
      while (usadas.has(c.a) && usadas.get(c.a).has(r)) r++;
      ocupar(c, r);
    }
    for (const c of quedan) {
      delete c.e;
      delete c.estado;
    }
    if (quedan.length) f.celdasIndice = quedan;
    else delete f.celdasIndice;
  });
}

// Lo que vale un indice (el arbol de indicesDelCodigo), con la cuenta de los enteros de C; null si alguna variable no tiene valor.
function calcularIndice(a, buscar, macros) {
  switch (a.k) {
    case 'num':
      return a.v;
    case 'var': {
      const r = buscar(a.clave);
      const v = r && r.raiz ? r.raiz.v : undefined;
      return typeof v === 'number' && Number.isInteger(v) ? v : null;
    }
    case 'macro': {
      const v = Number(String(macros.get(a.nombre) || '').trim());
      return Number.isInteger(v) ? v : null;
    }
    case 'neg':
    case 'pos': {
      const x = calcularIndice(a.x, buscar, macros);
      return x == null ? null : a.k === 'neg' ? -x : x;
    }
    case 'op': {
      const l = calcularIndice(a.l, buscar, macros);
      const r = calcularIndice(a.r, buscar, macros);
      if (l == null || r == null) return null;
      if ((a.op === '/' || a.op === '%') && r === 0) return null;
      return a.op === '+' ? l + r : a.op === '-' ? l - r : a.op === '*' ? l * r : a.op === '/' ? Math.trunc(l / r) : l % r;
    }
    default:
      return null;
  }
}

export function fotografia(motor, linea) {
  return {
    linea,
    salida: motor.salida,
    ...(motor.entrada.texto ? { consola: motor.consola } : {}),
    globales: motor.memoria.globales.filter((r) => r.region === 'global' && r.nombre).map(deLaReserva),
    marcos: motor.marcos.map((m) => ({
      funcion: m.funcion,
      parametros: m.parametros ?? 0, // (cuantas de sus primeras variables son parametros: la figura las nombra al plegar la caja)
      variables: variablesDelMarco(m),
    })),
    monticulo: motor.memoria.monticulo.map(deLaReserva),
    ...(() => {
      const celdas = celdasDeIndice(motor, linea);
      return celdas ? { celdasIndice: celdas } : {};
    })(),
  };
}
