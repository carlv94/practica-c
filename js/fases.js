// La animacion por fases de un recorrido con dos indices sobre un arreglo (por ahora, uno que lee y otro que marca donde se escribe):
// la cadena como una fila de celdas y, debajo, las celdas de indice. Cada "Siguiente" es una fase entera, que se anima sola celda por
// celda.
//
// Se usa en la pagina de examenes (js/examenes.js) en dos niveles:
// - el planteo: sin nombres ni posiciones; una fase es una racha de vueltas del mismo tipo (las que copian o las que solo avanzan) y su
//   texto lo escribe el docente (sin nombres de variables ni codigo);
// - el seguimiento: con las posiciones arriba de las celdas, los nombres en las celdas de indice, las demas celdas de indice que usa el
//   codigo (como "j - 1", huecas) y una vuelta por paso; los textos se arman solos.
//
// Las fases salen de la ejecucion real (la traza del motor), no se escriben a mano: asi no se pueden apartar del codigo. Las celdas de
// indice extra tambien: son las que el motor calcula para la figura del reproductor (foto.celdasIndice).
//
// Los controles son los del reproductor (inicio, anterior, reproducir, siguiente, final, detener, repetir, la barra de pasos, la
// velocidad, el teclado y la pantalla completa), con los mismos iconos y la misma velocidad guardada.

import { VELOCIDADES, leerVelocidad, guardarVelocidad } from './motor/reproductor.js';
import { iconoSvg, ICONOS } from './motor/iconos.js';

const PASO = 38; // de una celda a la siguiente, en px
const NORMAL = VELOCIDADES.find((v) => v.nombre === 'Normal').ms;
const BT = '`';

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// ----------------------------------------------------------------- de la traza a las fases

const caracter = (v) => (v && v.k === 'num' ? String.fromCharCode(v.v) : '?');

// El estado en una foto: los valores de los dos indices, los caracteres del arreglo y las demas celdas de indice del arreglo.
function estadoDe(foto, { arreglo, lee, escribe }) {
  const variables = (foto.marcos && foto.marcos[0] && foto.marcos[0].variables) || [];
  const v = (nombre) => variables.find((x) => x.nombre === nombre);
  const num = (nombre) => {
    const x = v(nombre);
    return x && x.valor && x.valor.k === 'num' ? x.valor.v : null;
  };
  const arr = v(arreglo);
  const extras = (foto.celdasIndice || [])
    .filter((c) => arr && c.a === arr.id && c.texto !== lee && c.texto !== escribe)
    .map((c) => ({ texto: c.texto, k: c.k }));
  return { r: num(lee), w: num(escribe), a: arr && arr.valor && arr.valor.elems ? arr.valor.elems.map(caracter) : [], extras, id: arr ? arr.id : null };
}

const igual = (x, y) => x.r === y.r && x.w === y.w && x.a.length === y.a.length && x.a.every((c, i) => c === y.a[i]);

// Las posiciones del arreglo que se leyeron en las fotos (de, hasta] (las que miro la condicion, por ejemplo).
function lecturas(traza, de, hasta, id) {
  const leidas = new Set();
  for (let k = de + 1; k <= hasta && k < traza.length; k++) {
    for (const a of traza[k].accesos || []) {
      if (a.tipo === 'elemento' && a.a && a.a.a === id && a.a.ruta && a.a.ruta.length) leidas.add(a.a.ruta[0]);
    }
  }
  return [...leidas];
}

// Las fases del tramo [desde, hasta] (lineas del programa, 1 es la primera), cuyo ciclo empieza en la linea "ciclo".
// "porVuelta": una fase por vuelta (el seguimiento); si no, las vueltas seguidas del mismo tipo forman una sola (el planteo).
// Devuelve { largo, fases: [{ tipo: 'inicio' | 'copia' | 'saltea' | 'despues', ev, pre, fin, escritas, vuelta?, leidas? }] }.
// Con un solo indice ("escribe" vacio, como en capitalizar): cada vuelta escribe en la casilla donde esta; el tipo de una vuelta es la
// rama del if que ejecuto ('si' o 'sino', con "si" la linea del if) y se escribe en el lugar, sin viajar.
export function fasesDesdeTraza(traza, { arreglo, lee, escribe, desde, hasta, ciclo, si = null, porVuelta = false }) {
  const spec = { arreglo, lee, escribe };
  const unIndice = !escribe;
  const dentro = [];
  let ultimo = -1;
  traza.forEach((f, k) => {
    if (f.linea >= desde && f.linea <= hasta) {
      dentro.push(k);
      ultimo = k;
    }
  });
  if (!dentro.length) throw new Error('la traza no pasa por el tramo del modulo');
  const cabezas = dentro.filter((k) => traza[k].linea === ciclo);
  if (cabezas.length < 1) throw new Error('la traza no pasa por la cabecera del ciclo');
  // Las celdas de indice extra que el motor no calcula en una foto (fuera del ciclo, por ejemplo) se calculan con su expresion, si es
  // "indice ± numero" con uno de los dos indices: "j - 1" sigue a j despues del ciclo.
  const textosExtra = [];
  const completar = (e) => {
    for (const t of e.extras) if (!textosExtra.includes(t.texto)) textosExtra.push(t.texto);
    for (const t of textosExtra) {
      if (e.extras.some((x) => x.texto === t)) continue;
      const m = /^(\w+)\s*([+-])\s*(\d+)$/.exec(t);
      const base = m && (m[1] === lee ? e.r : m[1] === escribe ? e.w : null);
      if (base != null) e.extras.push({ texto: t, k: m[2] === '+' ? base + Number(m[3]) : base - Number(m[3]) });
    }
    return e;
  };
  const estados = cabezas.map((k) => completar(estadoDe(traza[k], spec)));
  // despues del ciclo: cada foto del tramo que cambia algo, y la primera de afuera (lo que dejo la ultima linea del tramo)
  const fotosDespues = dentro.filter((k) => k > cabezas[cabezas.length - 1]);
  if (traza[ultimo + 1]) fotosDespues.push(ultimo + 1);
  const despues = fotosDespues.map((k) => ({ ...completar(estadoDe(traza[k], spec)), foto: k }));

  // cuantas celdas se dibujan: hasta el '\0' del principio, incluido
  const fin0 = estados[0].a.indexOf('\0');
  const largo = fin0 >= 0 ? fin0 + 1 : estados[0].a.length;
  const recortar = (e) => ({ ...e, a: e.a.slice(0, largo) });
  const id = estados[0].id;

  // lo que paso en la vuelta t (de una cabecera del ciclo a la siguiente): las lineas que ejecuto, las casillas del arreglo que escribio
  // (aunque el valor sea el mismo) y las que leyo la condicion del if (las lecturas de una linea quedan en la foto siguiente)
  const enLaVuelta = (t) => {
    const lineas = new Set();
    const escritas = new Set();
    const condicion = new Set();
    for (let k = cabezas[t]; k < cabezas[t + 1]; k++) {
      lineas.add(traza[k].linea);
      for (const c of traza[k + 1].escritas || []) if (c.a === id && c.ruta && c.ruta.length) escritas.add(c.ruta[0]);
      if (si != null && traza[k].linea === si) {
        for (const a of traza[k + 1].accesos || []) {
          if (a.tipo === 'elemento' && a.a && a.a.a === id && a.a.ruta && a.a.ruta.length) condicion.add(a.a.ruta[0]);
        }
      }
    }
    return { lineas, escritas: [...escritas], condicion: [...condicion] };
  };

  const fases = [{ tipo: 'inicio', ev: [], pre: recortar(estados[0]), fin: recortar(estados[0]), escritas: [] }];
  let actual = null;
  for (let t = 0; t + 1 < estados.length; t++) {
    const x = recortar(estados[t]);
    const y = recortar(estados[t + 1]);
    const v = enLaVuelta(t);
    const cambiadas = y.a.map((c, p) => (c !== x.a[p] ? p : -1)).filter((p) => p >= 0);
    const copia = !unIndice && (cambiadas.length > 0 || y.w !== x.w);
    // con un indice, la rama: la linea que sigue al if es la del "si"
    const tipo = unIndice ? (si != null && v.lineas.has(si + 1) ? 'si' : 'sino') : copia ? 'copia' : 'saltea';
    // lo que miro la condicion: las lecturas del if si se conocen; si no, todas las de la vuelta
    const leidas = si != null ? v.condicion : lecturas(traza, cabezas[t], cabezas[t + 1], id);
    if (porVuelta || !actual || actual.tipo !== tipo) {
      // Con un indice, en el planteo, la fase termina con la marca sobre la ultima casilla que proceso: el avance a la casilla
      // siguiente (que ya es de la fase proxima) abre la fase proxima. Asi el dibujo de cada fase muestra lo que dice su texto.
      let pre = x;
      let arrastre = null;
      const ultimo = actual && actual.ev[actual.ev.length - 1];
      if (unIndice && !porVuelta && ultimo && ultimo.c === 'mueve' && actual.ultimaX) {
        arrastre = actual.ev.pop();
        actual.fin = { ...actual.fin, r: actual.ultimaX.r, extras: actual.ultimaX.extras };
        pre = actual.fin;
      }
      actual = { tipo, ev: arrastre ? [arrastre] : [], pre, escritas: [], vuelta: t + 1, leidas };
      fases.push(actual);
    }
    actual.ultimaX = x;
    if (copia) {
      actual.ev.push({ c: 'copia', de: x.r, a: x.w, ch: y.a[x.w] });
      actual.escritas.push(x.w);
    }
    if (unIndice) {
      // se escribe en el lugar: la letra cambia en su casilla (en ambar aunque quede igual)
      for (const p of v.escritas.filter((p) => p < largo)) {
        actual.ev.push({ c: 'copia', de: p, a: p, ch: y.a[p] });
        actual.escritas.push(p);
      }
    }
    actual.ev.push({ c: 'mueve', r: y.r, w: y.w, extras: y.extras });
    actual.fin = y;
    actual.ultimo = x.a[x.r];
  }
  let previo = recortar(estados[estados.length - 1]);
  let desdeFoto = cabezas[cabezas.length - 1];
  for (const e of despues.map(recortar)) {
    if (igual(e, previo)) continue;
    const cambiadas = e.a.map((c, p) => (c !== previo.a[p] ? p : -1)).filter((p) => p >= 0);
    const ev = cambiadas.map((p) => ({ c: 'copia', de: null, a: p, ch: e.a[p] }));
    if (e.r !== previo.r || e.w !== previo.w) ev.push({ c: 'mueve', r: e.r, w: e.w, extras: e.extras });
    // lo que se leyo desde el cambio anterior (la condicion del if que decide este cambio, por ejemplo)
    fases.push({ tipo: 'despues', ev, pre: previo, fin: e, escritas: cambiadas, leidas: lecturas(traza, desdeFoto, e.foto, id) });
    previo = e;
    desdeFoto = e.foto;
  }
  return { largo, fases };
}

// Las líneas del módulo dentro del programa (1 es la primera) y la de su primer ciclo, o null si la solución no está escrita igual.
export function tramoDeModulo(programa, solucion) {
  const i = programa.indexOf(solucion);
  if (i < 0) return null;
  const desde = programa.slice(0, i).split('\n').length;
  const lineas = solucion.split('\n');
  const k = lineas.findIndex((l) => /^\s*(while|for)\s*\(/.test(l));
  // el primer if dentro del ciclo (su condicion decide que hace cada vuelta)
  const s = k < 0 ? -1 : lineas.findIndex((l, n) => n > k && /^\s*if\s*\(/.test(l));
  return { desde, hasta: desde + lineas.length - 1, ciclo: k < 0 ? null : desde + k, si: s < 0 ? null : desde + s };
}

// Las fases de la animación de un módulo, sacadas de la ejecución real del programa con la entrada del ejemplo ("animacion.entrada").
// "modo": 'planteo' (rachas de vueltas del mismo tipo, con los textos del planteo) o 'seguimiento' (una vuelta por paso, con nombres).
export function pasosDeAnimacion(ejercicio, m, modo, { analizador, ejecutar }) {
  const a = m.animacion;
  const tramo = tramoDeModulo(ejercicio.programa, m.solucion);
  if (!tramo || !tramo.ciclo) throw new Error('el módulo no tiene un ciclo en el programa');
  const res = ejecutar(analizador, ejercicio.programa, { entrada: a.entrada, traza: true });
  if (res.error) throw new Error('el programa falla con la entrada de la animación');
  const { largo, fases } = fasesDesdeTraza(res.traza, { ...a, ...tramo, porVuelta: modo === 'seguimiento' });
  if (modo === 'planteo') {
    const textos = m.planteo.fases;
    if (textos.length !== fases.length - 1) throw new Error(`el planteo tiene ${textos.length} textos y la ejecución da ${fases.length - 1} fases`);
    return { largo, pasos: fases.map((f, i) => ({ ...(i === 0 ? m.planteo.inicio || {} : textos[i - 1]), fase: f })) };
  }
  return { largo, pasos: pasosDelSeguimiento(fases, a, largo) };
}

// El seguimiento, paso a paso: lo que dice cada paso es lo que muestra el dibujo. Cada vuelta se parte en dos momentos:
// - copiar (si la vuelta copia): el caracter viaja a donde marca la que escribe; las marcas no se mueven;
// - avanzar: se mueven las marcas y, ya en su nuevo lugar, se mira la casilla siguiente y se decide si se debe copiar.
// "Al empezar" tambien mira la primera casilla. Asi, un caracter copiado lleva dos pasos y uno salteado, uno solo.
function pasosDelSeguimiento(fases, a, largo) {
  const vueltas = fases.filter((f) => f.tipo !== 'inicio' && f.tipo !== 'despues');
  const unIndice = !a.escribe;
  // lo que se decide en cada tipo de vuelta: con dos indices, copiar o no; con uno, lo dice el JSON ("animacion.decisiones")
  const decisiones = { copia: 'se debe copiar', saltea: 'no se debe copiar', ...(a.decisiones || {}) };
  const nombrar = (t) => `${BT}${t}${BT}`;
  // que se mira al quedar en el estado "e", antes de la vuelta "v" (o null si ya no hay mas vueltas: el ciclo termina)
  const yaDicho = new Set(); // las celdas de indice extra que no existen y ya se explicaron
  // "razon": por que se decide asi cuando la condicion no mira ninguna casilla (al empezar, "animacion.razonInicio": i == 0)
  const evaluar = (e, v, razon = '') => {
    const partes = [];
    for (const x of e.extras || []) {
      const existe = x.k >= 0 && x.k < largo;
      if (!existe && !yaDicho.has(x.texto)) {
        yaDicho.add(x.texto);
        partes.push(`${nombrar(x.texto)} es ${x.k}: esa posición no existe, y el código no la usa.`);
      }
      if (existe) yaDicho.delete(x.texto);
    }
    const c = e.a[e.r];
    if (!v) {
      const fin = c === '\0' ? `${nombrar(`${a.arreglo}[${e.r}]`)} es ${verCaracter(c)}: el ciclo termina.` : 'El ciclo termina.';
      return [fin, ...partes].join(' ');
    }
    // "animacion.compara" (del JSON): el caracter con el que compara la condicion. Si esta, se dice el resultado de la comparacion:
    // la casilla que lee, con su caracter ("es 'l', no es un espacio": es lo que se copia); la otra que mira (como titular[j - 1]),
    // solo el resultado ("que no es un espacio": su valor no se usa para otra cosa).
    const comparado = a.compara !== undefined ? verCaracter(a.compara) : null;
    const resultado = (ch) => (ch === a.compara ? `es ${comparado}` : `no es ${comparado}`);
    // (solo si la condicion la compara: en capitalizar la condicion mira la anterior, no la que lee)
    const comparaLeida = comparado && (v.leidas || []).includes(e.r);
    const sobreLeida = comparaLeida && c !== a.compara ? `es ${verCaracter(c)}, ${resultado(c)}` : `es ${verCaracter(c)}`;
    // la condicion mira tambien otra casilla con una celda de indice extra (como titular[j - 1])
    const otra = (e.extras || []).find((x) => x.k >= 0 && x.k < largo && (v.leidas || []).includes(x.k) && x.k !== e.r);
    const sobreOtra = otra ? (comparado ? resultado(e.a[otra.k]) : `es ${verCaracter(e.a[otra.k])}`) : '';
    // "tambien" solo si la condicion miro ademas la casilla que lee (en capitalizar mira solo la anterior)
    const tambien = otra
      ? `; la condición ${(v.leidas || []).includes(e.r) ? 'también ' : ''}mira ${nombrar(`${a.arreglo}[${otra.k}]`)} (${nombrar(otra.texto)}), que ${sobreOtra}`
      : razon
        ? `; ${razon}`
        : '';
    const decision = decisiones[v.tipo] || '';
    return [`${nombrar(`${a.arreglo}[${e.r}]`)} ${sobreLeida}${tambien}${decision ? `: ${decision}` : ''}.`, ...partes].join(' ');
  };
  // quienes se movieron de "x" a "y": "i avanza y pasa a 1" o "i, j y j - 1 avanzan, pasan a 3, 1 y 0, respectivamente"
  const movimiento = (x, y) => {
    const movidos = [];
    if (y.r !== x.r) movidos.push([a.lee, x.r, y.r]);
    if (y.w !== x.w) movidos.push([a.escribe, x.w, y.w]);
    for (const t of y.extras || []) {
      const antes = (x.extras || []).find((u) => u.texto === t.texto);
      if (antes && antes.k !== t.k) movidos.push([t.texto, antes.k, t.k]);
    }
    if (!movidos.length) return '';
    const lista = (xs) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
    const avanzan = movidos.every(([, d, h]) => h > d);
    const verbo1 = avanzan ? 'avanza' : 'retrocede';
    if (movidos.length === 1) return `${nombrar(movidos[0][0])} ${verbo1} y pasa a ${movidos[0][2]}.`;
    return `${lista(movidos.map(([n]) => nombrar(n)))} ${avanzan ? 'avanzan' : 'se mueven'}, pasan a ${lista(movidos.map(([, , h]) => String(h)))}, respectivamente.`;
  };

  const inicio = fases[0];
  const e0 = inicio.pre;
  const pasos = [];
  const v1 = vueltas[0] || null;
  pasos.push({
    titulo: 'Al empezar',
    texto: [
      unIndice
        ? `${nombrar(a.lee)} empieza en ${e0.r}.`
        : e0.r === e0.w
          ? `${nombrar(a.lee)} y ${nombrar(a.escribe)} empiezan en ${e0.r}.`
          : `${nombrar(a.lee)} empieza en ${e0.r} y ${nombrar(a.escribe)} en ${e0.w}.`,
      evaluar(e0, v1, a.razonInicio || ''),
    ].join(' '),
    fase: { ...inicio, leidas: v1 ? v1.leidas : [], mirarAlFinal: true, verde: !!v1 && v1.tipo === 'copia' },
  });
  vueltas.forEach((v, n) => {
    const x = v.pre;
    const y = v.fin;
    const siguiente = vueltas[n + 1] || null;
    let desde = x;
    const copia = v.ev.find((ev) => ev.c === 'copia');
    if (copia) {
      // el estado con el caracter ya copiado y las marcas todavia en su lugar
      const copiado = { ...x, a: x.a.map((c, p) => (p === copia.a ? copia.ch : c)) };
      const mismo = copia.de === copia.a;
      const casilla = nombrar(`${a.arreglo}[${copia.a}]`);
      const antes = x.a[copia.a];
      // con un indice se escribe en el lugar: la letra cambia (o queda igual, como un espacio)
      const texto = unIndice
        ? antes === copia.ch
          ? `${casilla} queda igual: ${verCaracter(copia.ch)}.`
          : `${casilla} pasa de ${verCaracter(antes)} a ${verCaracter(copia.ch)}.`
        : `Se copia ${nombrar(`${a.arreglo}[${copia.de}]`)} en ${casilla}${mismo ? ': es la misma posición, queda en su lugar' : ''}.`;
      pasos.push({
        titulo: `Vuelta ${v.vuelta}: ${a.escribir || 'copiar'}`,
        texto,
        fase: { tipo: 'copia', ev: [copia], pre: x, fin: copiado, escritas: [copia.a], leidas: [], verde: false },
      });
      desde = copiado;
    }
    const mueve = v.ev.filter((ev) => ev.c === 'mueve');
    pasos.push({
      titulo: `Vuelta ${v.vuelta}: avanzar`,
      texto: [movimiento(desde, y), evaluar(y, siguiente)].filter(Boolean).join(' '),
      fase: {
        tipo: 'avance',
        ev: mueve,
        pre: desde,
        fin: y,
        escritas: [],
        leidas: siguiente ? siguiente.leidas : [],
        mirarAlFinal: true,
        verde: !!siguiente && siguiente.tipo === 'copia',
      },
    });
  });
  for (const f of fases.filter((f) => f.tipo === 'despues')) {
    pasos.push({ titulo: 'Después del ciclo', texto: textoDeSeguimiento(f, a, largo), fase: f });
  }
  return pasos;
}

// ----------------------------------------------------------------- los textos del seguimiento

const verCaracter = (c) => (c === ' ' ? 'un espacio' : c === '\0' ? `${BT}'\\0'${BT}` : `${BT}'${c}'${BT}`);

// El texto de cada paso del seguimiento, armado con los nombres del codigo.
export function textoDeSeguimiento(f, { arreglo, lee, escribe, compara }, largo = Infinity) {
  const e = f.pre;
  // con "compara" (del JSON), el resultado de la comparacion, como en los pasos del ciclo: "que no es un espacio"
  const queEs = (ch) => (compara === undefined ? `es ${verCaracter(ch)}` : ch === compara ? `es ${verCaracter(compara)}` : `no es ${verCaracter(compara)}`);
  // las celdas de indice extra (como "j - 1"): si no existen, se dice; si la condicion las miro en esta vuelta, se dice que vio
  const sobreExtras = () =>
    (e.extras || [])
      .map((x) => {
        if (x.k < 0) return ` En esta vuelta, ${BT}${x.texto}${BT} era ${x.k}: esa posición no existe, y el código no la usa.`;
        if ((f.leidas || []).includes(x.k) && x.k < largo) return ` La condición mira ${BT}${arreglo}[${x.k}]${BT} (${BT}${x.texto}${BT}), que ${queEs(e.a[x.k])}.`;
        return '';
      })
      .join('');
  if (f.tipo === 'inicio') {
    return e.r === e.w ? `${BT}${lee}${BT} y ${BT}${escribe}${BT} empiezan en ${e.r}.` : `${BT}${lee}${BT} empieza en ${e.r} y ${BT}${escribe}${BT} en ${e.w}.`;
  }
  if (f.tipo === 'saltea') {
    return `${BT}${arreglo}[${e.r}]${BT} es ${verCaracter(e.a[e.r])} y no se copia: solo avanza ${BT}${lee}${BT}, que pasa a ${f.fin.r}.` + sobreExtras();
  }
  if (f.tipo === 'copia') {
    const mismo = e.r === e.w;
    return (
      `${BT}${arreglo}[${e.r}]${BT} es ${verCaracter(e.a[e.r])} y se copia en ${BT}${arreglo}[${e.w}]${BT}` +
      (mismo ? ' (la misma posición: queda en su lugar)' : '') +
      `. Avanzan ${BT}${lee}${BT} y ${BT}${escribe}${BT}: pasan a ${f.fin.r} y ${f.fin.w}.` +
      sobreExtras()
    );
  }
  const partes = [];
  const vistas = sobreExtras().trim();
  if (vistas) partes.push(vistas);
  for (const p of f.escritas) partes.push(`Se escribe ${verCaracter(f.fin.a[p])} en ${BT}${arreglo}[${p}]${BT}.`);
  if (f.fin.w !== e.w) partes.push(`${BT}${escribe}${BT} ${f.fin.w < e.w ? 'retrocede' : 'pasa'} a ${f.fin.w}.`);
  if (f.fin.r !== e.r) partes.push(`${BT}${lee}${BT} pasa a ${f.fin.r}.`);
  return partes.join(' ');
}

// ----------------------------------------------------------------- la animacion

const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const verCelda = (c) => (c === ' ' ? '␣' : c === '\0' ? '\\0' : c);

// En los textos, "la que lee" y "la que escribe" van en el color de su marca (como en la leyenda). No toca el codigo.
function resaltarMarcas(raiz) {
  const patron = /\b(la que lee|la que escribe|la que recorre)\b/gi;
  const recorrer = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.closest('code') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodos = [];
  while (recorrer.nextNode()) nodos.push(recorrer.currentNode);
  for (const n of nodos) {
    const t = n.nodeValue;
    patron.lastIndex = 0;
    if (!patron.test(t)) continue;
    patron.lastIndex = 0;
    const partes = document.createDocumentFragment();
    let desde = 0;
    for (const m of t.matchAll(patron)) {
      if (m.index > desde) partes.append(t.slice(desde, m.index));
      const clase = /escribe$/i.test(m[0]) ? 'fases-nombre-escribe' : 'fases-nombre-lee';
      partes.append(nodo('span', clase, m[0]));
      desde = m.index + m[0].length;
    }
    if (desde < t.length) partes.append(t.slice(desde));
    n.replaceWith(partes);
  }
}

// "pasos": [{ titulo?, texto, fase }]. "nombres": { lee, escribe } para escribirlos en las celdas de indice y mostrar las posiciones (el
// seguimiento), o null (el planteo). "leyenda": si se explica que color es cada celda. "conTexto(etiqueta, clase, texto)" arma un
// parrafo con `codigo`. "rotuloPaso": como se cuenta ('Fase' o 'Paso'). "titulo": para el lector de pantalla y la pantalla completa.
// "unIndice": una sola marca, "la que recorre", que lee y escribe en el lugar (como en capitalizar).
export function crearAnimacion({ pasos, largo, nombres = null, leyenda = false, unIndice = false, rotuloPaso = 'Fase', conTexto, titulo: tituloGeneral = '' }) {
  const conPosiciones = Boolean(nombres);
  // en el seguimiento, una celda de mas a la izquierda: el lugar de un indice que no existe (como "j - 1" cuando j vale 0)
  const corrimiento = conPosiciones ? 1 : 0;
  const ARRIBA = conPosiciones ? 18 : 0; // la fila de las posiciones
  const ALTO = ARRIBA + 68;

  const raiz = nodo('div', 'fases');
  raiz.tabIndex = 0;
  raiz.setAttribute('aria-label', tituloGeneral ? `Animación: ${tituloGeneral}` : 'Animación');
  if (tituloGeneral) raiz.appendChild(nodo('p', 'fases-titulo-general', tituloGeneral));
  const marco = nodo('div', 'fases-marco');
  const zona = nodo('div', 'fases-zona');
  const ancho = (largo + corrimiento) * PASO;
  zona.style.width = `${ancho}px`;
  zona.style.height = `${ALTO}px`;
  marco.appendChild(zona);
  raiz.appendChild(marco);
  // la leyenda va junto a la explicacion (en la pantalla completa, abajo, sobre los controles)
  let ley = null;
  if (leyenda) {
    ley = nodo('div', 'fases-leyenda');
    const item = (clase, texto) => {
      const s = nodo('span');
      s.append(nodo('span', 'fases-punto ' + clase), texto);
      return s;
    };
    // el espacio no se ve: se dibuja con un simbolo
    const espacio = nodo('span');
    espacio.append(nodo('span', 'fases-simbolo-espacio', verCelda(' ')), 'un espacio');
    if (unIndice) {
      ley.append(
        item('fases-punto-lee', 'la que recorre'),
        item('fases-punto-escrito', 'escrito en esta fase'),
        item('fases-punto-final', 'llega al final del texto'),
        espacio,
      );
    } else {
      ley.append(
        item('fases-punto-lee', 'la que lee'),
        item('fases-punto-escribe', 'la que escribe'),
        item('fases-punto-escrito', 'escrito en esta fase'),
        item('fases-punto-detenida', 'donde se detiene la que lee'),
        item('fases-punto-final', 'llega al final del texto'),
        espacio,
      );
    }
  }
  const titulo = nodo('p', 'fases-titulo');
  const texto = nodo('div', 'fases-texto');
  texto.setAttribute('aria-live', 'polite');
  // juntos, para que en la pantalla completa queden sobre los controles
  const explicacion = nodo('div', 'fases-explicacion');
  if (ley) explicacion.append(ley);
  explicacion.append(titulo, texto);
  raiz.append(explicacion);

  // ---- los controles, como los del reproductor
  const boton = (simbolo, rotulo, ayuda, despues = false) => {
    const b = nodo('button', 'rep-boton');
    b.type = 'button';
    b.title = ayuda;
    b.setAttribute('aria-label', ayuda);
    rotular(b, simbolo, rotulo, despues);
    return b;
  };
  const rotular = (b, simbolo, rotulo, despues = false) => {
    const s = nodo('span', 'rep-simbolo');
    if (ICONOS[simbolo]) s.innerHTML = iconoSvg(simbolo);
    else s.textContent = simbolo;
    s.setAttribute('aria-hidden', 'true');
    const t = nodo('span', 'rep-texto-boton', rotulo);
    if (despues) b.replaceChildren(t, ' ', s);
    else b.replaceChildren(s, ' ', t);
  };
  const inicio = boton('⏮', 'Inicio', 'Volver al principio (tecla Inicio)');
  const anterior = boton('◀', 'Anterior', `${rotuloPaso} anterior (flecha izquierda)`);
  const reproducir = boton('avanzar', 'Reproducir', 'Avanzar solo');
  const siguiente = boton('▶', 'Siguiente', `${rotuloPaso} siguiente (flecha derecha)`, true);
  const final = boton('⏭', 'Final', 'Ir al final (tecla Fin)', true);
  const detener = boton('detener', 'Detener', 'Detener la animación (barra espaciadora)');
  const repetir = boton('repetir', 'Repetir', 'Repetir la animación (tecla R)');
  const ampliarBoton = boton('ampliar', 'Ampliar', 'Ver la animación en toda la pantalla');
  const barraPasos = document.createElement('input');
  barraPasos.type = 'range';
  barraPasos.className = 'fases-barra-pasos';
  barraPasos.min = '0';
  barraPasos.max = String(pasos.length - 1);
  barraPasos.value = '0';
  barraPasos.setAttribute('aria-label', rotuloPaso);
  const cuenta = nodo('span', 'fases-cuenta');
  const etiqueta = nodo('label', 'rep-velocidad fases-velocidad');
  etiqueta.appendChild(nodo('span', 'rep-velocidad-rotulo', 'Velocidad'));
  const velocidad = document.createElement('select');
  velocidad.setAttribute('aria-label', 'Velocidad de reproducción');
  VELOCIDADES.forEach((v, i) => velocidad.append(new Option(v.nombre, String(i))));
  velocidad.value = String(leerVelocidad());
  etiqueta.appendChild(velocidad);

  // una sola fila: los botones, la barra de pasos con su cuenta, la velocidad y ampliar (en una pantalla angosta, en dos renglones)
  const barra = nodo('div', 'fases-barra');
  const botones = nodo('div', 'fases-botones');
  botones.append(inicio, anterior, reproducir, siguiente, final, detener, repetir);
  const avance = nodo('div', 'fases-avance');
  avance.append(barraPasos, cuenta);
  barra.append(botones, avance, etiqueta, ampliarBoton);
  raiz.append(barra);

  // ---- el estado
  let k = 0;
  let ficha = 0; // cambia con cada paso: una animacion vieja se detiene sola
  let animando = false;
  let pausado = false;
  let automatico = false;
  let ampliado = false;
  let usoPantallaCompleta = false;
  const factor = () => VELOCIDADES[Number(velocidad.value)].ms / NORMAL;

  // Una espera que se puede detener (con "Detener") y que se corta si cambio el paso.
  async function espera(ms, tk) {
    let pasado = 0;
    while (pasado < ms) {
      if (tk !== ficha) return false;
      await dormir(25);
      if (!pausado) pasado += 25;
    }
    return tk === ficha;
  }

  const x = (pos) => (pos + corrimiento) * PASO;

  // Una celda de indice: la que lee y la que escribe, llenas; las demas (como "j - 1"), huecas en la fila de la variable que nombran.
  // Una que no existe (antes del principio o despues del final) queda latente, en el lugar de mas a la izquierda o despues del final.
  function marca(clase, pos, rotulo, extra = false) {
    const m = nodo('div', 'fases-marca ' + clase + (extra ? ' fases-extra' : ''));
    m.append(nodo('div', 'fases-punta'), nodo('div', 'fases-caja', rotulo || ''));
    ubicar(m, pos, extra);
    return m;
  }
  function ubicar(m, pos, extra) {
    const fuera = extra && (pos < 0 || pos >= largo);
    m.classList.toggle('fases-latente', fuera);
    m.dataset.lugar = String(fuera ? (pos < 0 ? -1 : largo) : pos);
  }
  // Todas las celdas de indice van en una fila, cada una debajo de su posicion. Si la que lee y la que escribe estan en la misma, van
  // lado a lado (la que lee a la derecha: es la que se adelanta, asi no pasa por encima de la otra); y si dos se enciman (como "j - 1", que es ancha), la de la derecha se corre lo justo.
  function acomodar() {
    const items = [...zona.querySelectorAll('.fases-marca')].map((m) => ({
      m,
      c: x(Number(m.dataset.lugar)) + 17,
      w: m.querySelector('.fases-caja').offsetWidth || 16,
      extra: m.classList.contains('fases-extra'),
    }));
    const [a, b] = items.filter((t) => !t.extra);
    if (a && b && a.c === b.c) {
      a.c += a.w / 2 + 1;
      b.c -= b.w / 2 + 1;
    }
    items.sort((p, q) => p.c - q.c);
    let borde = -Infinity;
    for (const t of items) {
      const izq = Math.max(t.c - t.w / 2, borde + 2);
      t.c = izq + t.w / 2;
      borde = izq + t.w;
    }
    for (const t of items) t.m.style.left = `${t.c - 17}px`;
  }
  const filaDe = (textoExtra) =>
    nombres && nombres.escribe && new RegExp(`\\b${nombres.escribe}\\b`).test(textoExtra) ? 'fases-escribe' : 'fases-lee';

  // "momento": 'pre' (antes de la fase, al empezar la animacion) o 'fin' (como queda). La celda que la condicion miro con una celda de
  // indice extra (como titular[j - 1]) queda marcada en los dos; la celda de indice, resaltada solo antes de moverse.
  function pintar(e, escritas, fase, durMov = 0, momento = 'fin') {
    zona.replaceChildren();
    const fin = e.a.indexOf('\0');
    const leidas = (fase && fase.leidas) || [];
    // lo que mira la condicion: en el seguimiento se mira al final del paso (despues de avanzar); en el planteo, antes de moverse
    const mirarAlFinal = !!(fase && fase.mirarAlFinal);
    const mira = !!fase && (mirarAlFinal ? momento === 'fin' : true);
    const miradas = conPosiciones && mira ? ((mirarAlFinal ? fase.fin : fase.pre).extras || []).filter((x) => leidas.includes(x.k)).map((x) => x.k) : [];
    const consultar = mirarAlFinal ? momento === 'fin' : momento === 'pre';
    // como queda la fase: donde se detuvo la que lee (o el '\0' al que llego) sigue marcado hasta el paso siguiente
    const quieta = momento === 'fin' && fase ? detencion(fase) : null;
    e.a.forEach((c, i) => {
      if (conPosiciones) {
        const n = nodo('div', 'fases-posicion', String(i));
        n.style.left = `${x(i)}px`;
        zona.appendChild(n);
      }
      const d = nodo('div', 'fases-celda', verCelda(c));
      if (c === '\0') d.classList.add('fases-cero');
      if (escritas.includes(i)) d.classList.add('fases-escrita');
      if (fin >= 0 && i > fin) d.classList.add('fases-vieja');
      if (miradas.includes(i)) d.classList.add('fases-mirada');
      if (quieta && quieta.i === i) d.classList.add(quieta.clase);
      d.style.left = `${x(i)}px`;
      d.style.top = `${ARRIBA}px`;
      d.dataset.i = String(i);
      zona.appendChild(d);
    });
    const marcas = [marca('fases-lee', e.r, nombres && nombres.lee)];
    if (e.w != null) marcas.push(marca('fases-escribe', e.w, nombres && nombres.escribe));
    if (conPosiciones) {
      for (const ex of e.extras || []) {
        const m = marca(filaDe(ex.texto), ex.k, ex.texto, true);
        m.dataset.extra = ex.texto;
        // la condicion la miro en esta vuelta: resaltada
        if (consultar && fase && leidas.includes(ex.k)) m.classList.add('fases-consultada');
        marcas.push(m);
      }
    }
    for (const m of marcas) {
      m.style.top = `${ARRIBA + 42}px`;
      m.style.transitionDuration = `${durMov}ms`;
      zona.appendChild(m);
    }
    acomodar();
  }

  const seCopiaDespues = (f) => {
    const i = pasos.findIndex((p) => p.fase === f);
    const sig = i >= 0 && pasos[i + 1] ? pasos[i + 1].fase : null;
    return !!sig && sig.tipo === 'copia';
  };
  // donde queda marcada la que lee al terminar la fase: en verde si se detuvo despues de saltear (lo que sigue se copia); en gris si
  // en esta fase llego al '\0'
  const detencion = (f) => {
    if (f.pre.r !== f.fin.r && f.fin.a[f.fin.r] === '\0') return { i: f.fin.r, clase: 'fases-llegada-fin' };
    // en el seguimiento lo dice cada paso ("se debe copiar"); en el planteo, una racha salteada seguida de una que copia
    const verde = f.verde !== undefined ? f.verde : f.tipo === 'saltea' && seCopiaDespues(f);
    if (verde) return { i: f.fin.r, clase: 'fases-detenida' };
    return null;
  };

  async function animar(f, tk) {
    const dur = Math.max(120, Math.min(380, 2600 / Math.max(1, f.ev.length))) * factor();
    pintar(f.pre, [], f, dur * 0.6, 'pre');
    const lee = zona.querySelector('.fases-lee:not(.fases-extra)');
    const esc = zona.querySelector('.fases-escribe:not(.fases-extra)');
    if (!(await espera(dur * 0.4, tk))) return false;
    for (const ev of f.ev) {
      if (ev.c === 'mueve') {
        const llega = lee.dataset.lugar !== String(ev.r);
        ubicar(lee, ev.r, false);
        if (esc) ubicar(esc, ev.w, false);
        for (const ex of ev.extras || []) {
          const m = zona.querySelector(`.fases-extra[data-extra="${CSS.escape(ex.texto)}"]`);
          if (m) ubicar(m, ex.k, true);
        }
        acomodar();
        if (!(await espera(dur, tk))) return false;
        // despues de una seguidilla salteada, la que lee se detiene en lo que se va a copiar: esa celda se resalta un instante
        // y si llega al final (el '\0'), el '\0' se resalta en gris pizarra: ahi termina el recorrido
        const celda = zona.querySelector(`.fases-celda[data-i="${ev.r}"]`);
        // primero un destello y despues queda marcada, mas suave, hasta el paso siguiente
        const quieta = llega && ev === f.ev[f.ev.length - 1] ? detencion(f) : null;
        const clase = celda && quieta && quieta.i === ev.r ? quieta.clase : null;
        if (clase) {
          celda.classList.add(clase, 'fases-destello');
          const sigue = await espera(Math.max(dur * 1.5, 600 * factor()), tk);
          celda.classList.remove('fases-destello');
          if (!sigue) return false;
        }
        continue;
      }
      const destino = zona.querySelector(`.fases-celda[data-i="${ev.a}"]`);
      if (ev.de != null && ev.de !== ev.a) {
        const v = nodo('div', 'fases-vuela', verCelda(ev.ch));
        v.style.left = `${x(ev.de)}px`;
        v.style.top = `${ARRIBA}px`;
        v.style.transitionDuration = `${dur * 0.8}ms`;
        zona.appendChild(v);
        await dormir(20);
        v.style.transform = `translateX(${(ev.a - ev.de) * PASO}px)`;
        const sigue = await espera(dur * 0.8, tk);
        v.remove();
        if (!sigue) return false;
      }
      if (destino) {
        destino.textContent = verCelda(ev.ch);
        destino.classList.add('fases-escrita');
        destino.classList.toggle('fases-cero', ev.ch === '\0');
        // el '\0' que cierra el texto: al escribirse, un instante con el borde mas grueso
        if (ev.ch === '\0') {
          destino.classList.add('fases-destello');
          const sigue = await espera(Math.max(dur * 1.5, 600 * factor()), tk);
          destino.classList.remove('fases-destello');
          if (!sigue) return false;
        }
      }
      if (!(await espera(dur * 0.6, tk))) return false;
    }
    if (tk === ficha) pintar(f.fin, f.escritas, f);
    return tk === ficha;
  }

  function actualizarBotones() {
    const ultimo = pasos.length - 1;
    inicio.disabled = anterior.disabled = k === 0;
    siguiente.disabled = final.disabled = k === ultimo;
    detener.hidden = !animando;
    rotular(detener, pausado ? 'seguir' : 'detener', pausado ? 'Seguir' : 'Detener');
    detener.setAttribute('aria-label', pausado ? 'Seguir la animación (barra espaciadora)' : 'Detener la animación (barra espaciadora)');
    repetir.hidden = animando || k === 0 || sinMovimiento();
    rotular(reproducir, automatico ? 'pausa' : 'avanzar', automatico ? 'Pausa' : 'Reproducir');
    reproducir.setAttribute('aria-label', automatico ? 'Detener la reproducción' : 'Avanzar solo');
    barraPasos.value = String(k);
    cuenta.textContent = k === 0 ? 'Al empezar' : `${rotuloPaso} ${k} de ${ultimo}`;
  }

  // Muestra el paso k: animado (lo que paso en esa fase) o directamente como queda. Devuelve cuando termina la animacion.
  async function mostrar(animado) {
    const p = pasos[k];
    titulo.textContent = p.titulo || '';
    titulo.hidden = !p.titulo;
    texto.replaceChildren(conTexto('p', null, p.texto || ''));
    resaltarMarcas(texto);
    const tk = ++ficha;
    pausado = false;
    // (la velocidad es una sola para todas las animaciones y el reproductor: la que se eligio en otra)
    velocidad.value = String(leerVelocidad());
    if (animado && k > 0 && !sinMovimiento()) {
      animando = true;
      actualizarBotones();
      const termino = await animar(p.fase, tk);
      if (tk === ficha) animando = false;
      actualizarBotones();
      return termino;
    }
    animando = false;
    pintar(p.fase.fin, p.fase.escritas, p.fase);
    actualizarBotones();
    return true;
  }

  const ir = (nuevo, animado = false) => {
    automatico = false;
    k = Math.max(0, Math.min(pasos.length - 1, nuevo));
    mostrar(animado);
  };

  async function reproducirSolo() {
    if (automatico) {
      automatico = false;
      actualizarBotones();
      return;
    }
    if (k === pasos.length - 1) {
      k = 0;
      await mostrar(false);
    }
    automatico = true;
    actualizarBotones();
    while (automatico && k < pasos.length - 1) {
      k++;
      const tk = ficha + 1;
      const termino = await mostrar(true);
      if (!automatico || !termino) break;
      // una pausa entre una fase y la siguiente, para leer el texto
      if (!(await espera(1600 * factor(), tk))) break;
    }
    automatico = false;
    actualizarBotones();
  }

  inicio.addEventListener('click', () => ir(0));
  anterior.addEventListener('click', () => ir(k - 1));
  siguiente.addEventListener('click', () => ir(k + 1, true));
  final.addEventListener('click', () => ir(pasos.length - 1));
  reproducir.addEventListener('click', reproducirSolo);
  detener.addEventListener('click', () => {
    pausado = !pausado;
    actualizarBotones();
  });
  repetir.addEventListener('click', () => {
    automatico = false;
    mostrar(true);
  });
  barraPasos.addEventListener('input', () => ir(Number(barraPasos.value)));
  velocidad.addEventListener('change', () => guardarVelocidad(Number(velocidad.value)));
  raiz.addEventListener('keydown', (ev) => {
    if (ev.target !== raiz && ev.target.tagName !== 'BUTTON') return;
    if (ev.key === 'ArrowRight') ir(k + 1, true);
    else if (ev.key === 'ArrowLeft') ir(k - 1);
    else if (ev.key === 'Home') ir(0);
    else if (ev.key === 'End') ir(pasos.length - 1);
    else if (ev.key === ' ' && animando) {
      pausado = !pausado;
      actualizarBotones();
    } else if ((ev.key === 'r' || ev.key === 'R') && k > 0) {
      automatico = false;
      mostrar(true);
    } else if (ev.key === 'Escape' && ampliado) ampliar(false);
    else return;
    ev.preventDefault();
  });

  // ---- toda la pantalla: una capa sobre la pagina y, donde se puede, la pantalla completa del navegador; la fila se agranda hasta
  // ocupar el ancho (sin zoom manual)
  function ajustar() {
    if (!ampliado) {
      zona.style.transform = '';
      zona.style.marginLeft = '';
      marco.style.height = '';
      return;
    }
    const disponible = marco.clientWidth;
    // por el ancho, y sin pasar del alto que dejan libre los textos y los botones (en un telefono apaisado la pantalla es baja)
    zona.style.transform = '';
    marco.style.height = `${ALTO}px`;
    // el primero y la explicacion llevan margen automatico arriba (reparten el espacio libre): ese margen no cuenta
    const medida = (e) => {
      const s = getComputedStyle(e);
      const arriba = e === raiz.firstElementChild || e === explicacion ? 0 : parseFloat(s.marginTop);
      return e.offsetHeight + arriba + parseFloat(s.marginBottom);
    };
    const estilo = getComputedStyle(raiz);
    const resto =
      [...raiz.children].filter((c) => c !== marco && c.offsetParent !== null).reduce((s, c) => s + medida(c), 0) +
      parseFloat(estilo.paddingTop) +
      parseFloat(estilo.paddingBottom);
    const altoLibre = window.innerHeight - resto - 8;
    const escala = Math.max(0.6, Math.min(3, disponible / ancho, altoLibre / ALTO));
    zona.style.transform = `scale(${escala})`;
    zona.style.marginLeft = `${Math.max(0, (disponible - ancho * escala) / 2)}px`;
    marco.style.height = `${ALTO * escala + 8}px`;
  }
  function ampliar(si) {
    ampliado = si;
    raiz.classList.toggle('fases-ampliado', si);
    document.documentElement.classList.toggle('rep-sin-scroll', si);
    rotular(ampliarBoton, si ? 'cerrar' : 'ampliar', si ? 'Cerrar' : 'Ampliar');
    ampliarBoton.setAttribute('aria-label', si ? 'Salir de la pantalla completa' : 'Ver la animación en toda la pantalla');
    if (si) {
      if (raiz.requestFullscreen) {
        raiz
          .requestFullscreen()
          .then(() => {
            usoPantallaCompleta = true;
            // Un teléfono se pone apaisado donde el navegador lo permite (Android), como en el reproductor.
            if (window.innerWidth < 900 && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
            ajustar();
          })
          .catch(() => {});
      }
      raiz.focus();
    } else {
      if (usoPantallaCompleta && document.fullscreenElement === raiz) document.exitFullscreen().catch(() => {});
      usoPantallaCompleta = false;
      try {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (e) {
        // sin control de orientacion
      }
    }
    ajustar();
  }
  ampliarBoton.addEventListener('click', () => ampliar(!ampliado));
  const alCambiarPantallaCompleta = () => {
    if (!raiz.isConnected) {
      document.removeEventListener('fullscreenchange', alCambiarPantallaCompleta);
      return;
    }
    if (ampliado && usoPantallaCompleta && !document.fullscreenElement) {
      usoPantallaCompleta = false;
      ampliar(false);
    } else ajustar();
  };
  document.addEventListener('fullscreenchange', alCambiarPantallaCompleta);
  window.addEventListener('resize', () => {
    if (raiz.isConnected) ajustar();
  });

  mostrar(false);
  return raiz;
}
