// La animacion de un ordenamiento por burbujeo de un arreglo de estructuras (como la tabla de una liga): el arreglo se dibuja como una
// tabla, una fila por elemento, con solo los campos que importan. Usa los controles de la animacion por fases (crearAnimacion, en
// js/fases.js) con su propio dibujo.
//
// Como en las demas animaciones, todo sale de la ejecucion real (la traza del motor):
// - cada vez que se evalua la condicion del if, una comparacion de dos vecinos (j y j + 1), y si se ejecuta el cuerpo, un intercambio;
// - el estado del arreglo antes y despues de cada intercambio.
//
// Dos niveles:
// - el planteo: una fase por pasada (sus textos los escribe el docente); se ven los dos que se comparan, los que se cruzan y, al
//   terminar la pasada, el que queda en su lugar;
// - el seguimiento: un paso por comparacion (la condicion evaluada con los valores), uno por intercambio (por "aux", en tres
//   movimientos, como el codigo) y uno al terminar cada pasada; los textos se arman solos.
//
// "animacion" del modulo: { tipo: 'ordenar', arreglo, cantidad, campos: [{ campo, rotulo }], criterios: [{ campo, nombre }],
// externo, interno, aux, entrada }. El primer campo es el que identifica cada fila (el nombre). Los criterios son los de la condicion,
// en orden: se intercambian si el de arriba tiene menos en el primero o, si empatan, menos en el siguiente (de mayor a menor).

const BT = '`';
const n = (t) => `${BT}${t}${BT}`;

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// ----------------------------------------------------------------- de la traza a los pasos

function valorDe(v) {
  if (!v) return null;
  if (v.k === 'num') return v.v;
  if (v.k === 'arr') {
    if (v.texto != null) return v.texto;
    const fin = v.elems.findIndex((c) => !c || c.k !== 'num' || c.v === 0);
    return v.elems
      .slice(0, fin < 0 ? undefined : fin)
      .map((c) => String.fromCharCode(c.v))
      .join('');
  }
  return null;
}

function variablesDe(foto) {
  return (foto.marcos && foto.marcos[0] && foto.marcos[0].variables) || [];
}

function numeroDe(foto, nombre) {
  const x = variablesDe(foto).find((v) => v.nombre === nombre);
  return x && x.valor && x.valor.k === 'num' ? x.valor.v : null;
}

// las primeras "cantidad" filas del arreglo, cada una con sus campos: { nombre: 'Los Pumas', puntos: 16, ... }
function filasDe(foto, a) {
  const arr = variablesDe(foto).find((v) => v.nombre === a.arreglo);
  const cant = numeroDe(foto, a.cantidad);
  if (!arr || !arr.valor || !arr.valor.elems || cant == null) return [];
  return arr.valor.elems.slice(0, cant).map((e) => Object.fromEntries((e.campos || []).map((c) => [c.n, valorDe(c.v)])));
}

// Los pasos del planteo (una fase por pasada) o del seguimiento (un paso por comparacion, intercambio y fin de pasada).
// "tramo": las lineas del modulo { desde, hasta, ciclo, si } (de tramoDeModulo, en js/fases.js); "fuente": de donde salen los textos del
// planteo ({ inicio, fases }).
export function pasosDeOrdenamiento(traza, a, solucion, tramo, modo, fuente) {
  const lineas = solucion.split('\n');
  const fors = lineas.map((l, k) => (/^\s*for\s*\(/.test(l) ? tramo.desde + k : -1)).filter((k) => k >= 0);
  if (fors.length < 2 || tramo.si == null) throw new Error('el ordenamiento necesita dos for y un if');
  const si = tramo.si;
  // las condiciones de los dos for, como estan en el codigo ("i < n - 1", "j < n - 1 - i")
  const condicionDe = (linea) => {
    const m = /for\s*\(([^;]*);([^;]*);/.exec(lineas[linea - tramo.desde]);
    return m ? m[2].trim() : '';
  };
  const [condExterna, condInterna] = [condicionDe(fors[0]), condicionDe(fors[1])];
  const clave = a.campos[0].campo;
  const dentro = (k) => traza[k].linea >= tramo.desde && traza[k].linea <= tramo.hasta;

  // cada evaluacion de la condicion: los dos vecinos, si se intercambian y como queda el arreglo
  const comparaciones = [];
  let primera = -1;
  traza.forEach((f, k) => {
    if (!dentro(k)) return;
    if (primera < 0) primera = k;
    if (f.linea !== si) return;
    const i = numeroDe(f, a.externo);
    const j = numeroDe(f, a.interno);
    const antes = filasDe(f, a);
    const cambia = !!traza[k + 1] && traza[k + 1].linea === si + 1;
    let despues = antes;
    if (cambia) {
      // el estado despues de la tercera asignacion (aux = ...; ... = ...; ... = aux)
      let m = k + 1;
      while (m < traza.length && !(traza[m - 1].linea === si + 3)) m++;
      despues = filasDe(traza[m] || traza[traza.length - 1], a);
    }
    comparaciones.push({ i, j, cambia, antes, despues });
  });
  if (primera < 0) throw new Error('la traza no pasa por el ordenamiento');
  const inicial = filasDe(traza[primera], a);
  const cant = inicial.length;
  if (!comparaciones.length) throw new Error('el ordenamiento no compara nada');

  // la decision de cada comparacion, segun los criterios: tiene que ser la del programa (si no, los textos dirian otra cosa)
  for (const c of comparaciones) {
    if (decidir(c, a.criterios).cambia !== c.cambia) throw new Error(`la comparación de ${a.arreglo}[${c.j}] y ${a.arreglo}[${c.j + 1}] no sigue los criterios de la animación`);
  }

  const pasadas = [];
  for (const c of comparaciones) {
    if (!pasadas.length || pasadas[pasadas.length - 1].i !== c.i) pasadas.push({ i: c.i, comparaciones: [] });
    pasadas[pasadas.length - 1].comparaciones.push(c);
  }
  // cuantas filas de abajo ya estan en su lugar despues de la pasada p (al terminar la ultima, todas)
  const fijasDespues = (p) => (p === pasadas.length - 1 ? cant : p + 1);
  const ultimas = (p) => {
    const cs = pasadas[p].comparaciones;
    return cs[cs.length - 1].despues;
  };
  // (en el seguimiento, lo que guarda aux: despues del primer intercambio, la copia del ultimo que bajo)
  let enAux = null;
  const estado = (filas, fijas, par = null, flechas = false) => ({ filas, fijas, par, aux: enAux, flechas });
  const ini = estado(inicial, 0);

  if (modo === 'planteo') {
    const fases = [{ tipo: 'inicio', ev: [], pre: ini, fin: ini }];
    pasadas.forEach((p, k) => {
      const pre = estado(k === 0 ? inicial : ultimas(k - 1), k === 0 ? 0 : fijasDespues(k - 1));
      const ev = p.comparaciones.map((c) => ({ c: 'compara', j: c.j, cambia: c.cambia, despues: c.despues, campos: camposMirados(c, a.criterios) }));
      ev.push({ c: 'fija', fijas: fijasDespues(k) });
      fases.push({ tipo: 'pasada', ev, pre, fin: estado(ultimas(k), fijasDespues(k)) });
    });
    const textos = fuente.fases;
    if (textos.length !== fases.length - 1) throw new Error(`el planteo tiene ${textos.length} textos y la ejecución da ${fases.length - 1} pasadas`);
    return fases.map((f, k) => ({ ...(k === 0 ? fuente.inicio || {} : textos[k - 1]), fase: f }));
  }

  // el seguimiento
  const A = a.arreglo;
  const nombreDe = (filas, k) => filas[k][clave];
  const pasos = [
    {
      titulo: 'Al empezar',
      texto:
        `${n(a.cantidad)} vale ${cant}: hay que ordenar de ${n(`${A}[0]`)} a ${n(`${A}[${cant - 1}]`)}. ` +
        `${n(`${a.externo} = 0`)}: empieza la primera pasada, y ${n(a.interno)} va a recorrer los pares de vecinos.`,
      fase: { tipo: 'inicio', ev: [], pre: ini, fin: ini },
    },
  ];
  // cada paso empieza como termino el anterior (las marcas se mueven desde el par anterior)
  let previo = ini;
  pasadas.forEach((p, k) => {
    const fijas = k === 0 ? 0 : fijasDespues(k - 1);
    const hasta = cant - 1 - p.i; // j llega hasta aca (sin incluirlo)
    for (const c of p.comparaciones) {
      const par = [c.j, c.j + 1];
      const mirando = estado(c.antes, fijas, par, c.cambia); // (si la condicion es verdadera, el paso termina con las flechas del intercambio)
      const primero = c.j === 0 ? `${n(`${a.interno} = 0`)}. ` : `${n(`${a.interno}++`)}: ${n(a.interno)} pasa a ${c.j}. `;
      pasos.push({
        titulo: `Pasada ${p.i + 1}: comparar ${A}[${c.j}] y ${A}[${c.j + 1}]`,
        texto: `${primero}${decidir(c, a.criterios, A).texto}`,
        fase: { tipo: 'compara', ev: [{ c: 'mira', par, cambia: c.cambia, campos: camposMirados(c, a.criterios) }], pre: estado(c.antes, fijas, previo.par), fin: mirando },
      });
      previo = mirando;
      if (c.cambia) {
        enAux = c.antes[c.j];
        const fin = estado(c.despues, fijas, par);
        pasos.push({
          titulo: `Pasada ${p.i + 1}: intercambiar ${A}[${c.j}] y ${A}[${c.j + 1}]`,
          texto:
            `${n(`${a.aux} = ${A}[${a.interno}]`)}, ${n(`${A}[${a.interno}] = ${A}[${a.interno} + 1]`)} y ${n(`${A}[${a.interno} + 1] = ${a.aux}`)}: ` +
            `${nombreDe(c.antes, c.j + 1)} sube un lugar y ${nombreDe(c.antes, c.j)} baja uno. ` +
            `Por un momento, después de la segunda asignación, ${nombreDe(c.antes, c.j + 1)} está en las dos filas: ${nombreDe(c.antes, c.j)} solo queda en ${n(a.aux)}, y la tercera asignación lo devuelve a la tabla. ` +
            `Se copian las estructuras completas, con todos sus campos.`,
          fase: { tipo: 'intercambia', ev: [{ c: 'intercambia', j: c.j, conAux: true, despues: c.despues }], pre: mirando, fin },
        });
        previo = fin;
      }
    }
    const filas = ultimas(k);
    const ultima = k === pasadas.length - 1;
    const queda = filas[hasta][clave];
    const texto =
      `${n(`${a.interno}++`)}: ${n(a.interno)} pasa a ${hasta}, y ${n(condInterna)} (${n(`${hasta} < ${hasta}`)}) es falso: termina la pasada. ` +
      `${queda} ya está en su lugar (${n(`${A}[${hasta}]`)}). ` +
      (ultima
        ? `${n(`${a.externo}++`)}: ${n(a.externo)} pasa a ${p.i + 1}, y ${n(condExterna)} (${n(`${p.i + 1} < ${cant - 1}`)}) es falso: el ordenamiento termina. Si todos los demás están en su lugar, ${filas[0][clave]} también.`
        : `${n(`${a.externo}++`)}: ${n(a.externo)} pasa a ${p.i + 1}. La próxima pasada llega hasta ${n(`${A}[${hasta - 1}]`)}: lo que sigue ya está ordenado.`);
    pasos.push({
      titulo: `Pasada ${p.i + 1}: termina`,
      texto,
      fase: { tipo: 'fija', ev: [{ c: 'fija', fijas: fijasDespues(k) }], pre: estado(filas, fijas, previo.par), fin: estado(filas, fijasDespues(k)) },
    });
    previo = estado(filas, fijasDespues(k));
  });
  return pasos;
}

// La condicion evaluada para la comparacion "c": se intercambian si el de arriba tiene menos en el primer criterio o, si empatan, en el
// siguiente. Devuelve { cambia, texto } ("A": el nombre del arreglo, para el texto del seguimiento).
function decidir(c, criterios, A = '') {
  const x = c.antes[c.j];
  const y = c.antes[c.j + 1];
  const partes = [];
  for (let k = 0; k < criterios.length; k++) {
    const { campo, nombre } = criterios[k];
    const px = n(`${A}[${c.j}].${campo}`);
    const py = n(`${A}[${c.j + 1}].${campo}`);
    if (x[campo] < y[campo]) {
      partes.push(`${px} (${x[campo]}) es menor que ${py} (${y[campo]}): la condición es verdadera y se intercambian.`);
      return { cambia: true, texto: partes.join(' ') };
    }
    if (x[campo] > y[campo]) {
      partes.push(`${px} (${x[campo]}) es mayor que ${py} (${y[campo]}): la condición es falsa y quedan como están.`);
      return { cambia: false, texto: partes.join(' ') };
    }
    const sigue = criterios[k + 1];
    partes.push(
      sigue
        ? `${px} y ${py} son iguales (${x[campo]}): se mira ${sigue.nombre}.`
        : `${px} y ${py} también son iguales (${x[campo]}): la condición es falsa y quedan como están.`
    );
  }
  return { cambia: false, texto: partes.join(' ') };
}

// Los campos que se miran en la comparacion "c", por criterio: el primero siempre; el siguiente, solo si empatan en el anterior.
function camposMirados(c, criterios) {
  const x = c.antes[c.j];
  const y = c.antes[c.j + 1];
  const campos = [];
  for (const { campo } of criterios) {
    campos.push(campo);
    if (x[campo] !== y[campo]) break;
  }
  return campos;
}

// ----------------------------------------------------------------- el dibujo

const FILA = 34; // alto de una fila
const ARRIBA = 24; // los rotulos de las columnas

// "conNombres": el seguimiento (los indices a la izquierda, las marcas con los nombres del codigo y la caja de "aux").
export function dibujoDeTabla(a, pasos, conNombres) {
  const cant = pasos[0].fase.pre.filas.length;
  const clave = a.campos[0].campo;
  const MARCAS = conNombres ? 62 : 34; // el lugar de las marcas, a la izquierda
  const INDICE = conNombres ? 26 : 0;
  const columnas = a.campos.map((c, k) => ({ ...c, ancho: k === 0 ? 150 : 52 }));
  const anchoTabla = INDICE + columnas.reduce((s, c) => s + c.ancho, 0);
  const FLECHAS = 34; // a la derecha: las flechas que anuncian un intercambio
  const ancho = MARCAS + anchoTabla + FLECHAS + 4;
  const AUX = conNombres ? ARRIBA + cant * FILA + 22 : null; // la fila de "aux", debajo de la tabla
  const alto = ARRIBA + cant * FILA + (conNombres ? 22 + FILA : 0) + 6;
  const arriba = (k) => ARRIBA + k * FILA;
  const rotulos = conNombres ? [a.interno, `${a.interno} + 1`] : ['', ''];

  function fila(datos, clase) {
    const f = nodo('div', 'tabla-fila' + (clase ? ' ' + clase : ''));
    f.style.left = `${MARCAS + INDICE}px`;
    let x = 0;
    for (const c of columnas) {
      const celda = nodo('div', 'tabla-celda' + (c.campo === clave ? ' tabla-clave' : ''), String(datos[c.campo]));
      celda.dataset.campo = c.campo;
      celda.style.left = `${x}px`;
      celda.style.width = `${c.ancho}px`;
      f.appendChild(celda);
      x += c.ancho;
    }
    f.style.width = `${x}px`;
    return f;
  }

  function marcar(zona, par, dur) {
    zona.querySelectorAll('.tabla-marca').forEach((m, k) => {
      m.style.transitionDuration = `${dur}ms`;
      m.hidden = !par;
      if (par) m.style.top = `${arriba(par[k]) + (FILA - 22) / 2}px`;
    });
    zona.querySelectorAll('.tabla-fila[data-k]').forEach((f) => f.classList.toggle('tabla-par', !!par && par.includes(Number(f.dataset.k))));
  }

  // los valores que se comparan brillan, de a un criterio por vez (los de las filas j y j + 1), como los valores de una condicion
  // en el reproductor: el texto crece un instante con un halo del color de acento (sin movimiento reducido, solo la pausa)
  const sinMovimiento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  async function destellar(zona, j, campos, ms, espera) {
    for (const campo of campos || []) {
      const celdas = [j, j + 1].map((k) => zona.querySelector(`.tabla-fila[data-k="${k}"] .tabla-celda[data-campo="${campo}"]`)).filter(Boolean);
      if (!sinMovimiento()) {
        const halo = getComputedStyle(zona).getPropertyValue('--acento').trim() || '#3b82f6';
        const sin = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent)' };
        const con = { transform: 'scale(1.3)', filter: `drop-shadow(0 0 5px ${halo})` };
        for (const c of celdas) {
          if (!c.animate) continue;
          c.classList.add('tabla-brilla');
          c.style.transformOrigin = c.classList.contains('tabla-clave') ? 'left center' : 'center';
          c.animate([{ ...sin }, { ...con, offset: 0.3 }, { ...con, offset: 0.6 }, { ...sin }], { duration: ms, easing: 'ease-in-out' });
        }
      }
      const sigue = await espera(ms);
      celdas.forEach((c) => c.classList.remove('tabla-brilla'));
      if (!sigue) return false;
    }
    return true;
  }

  // (la condicion es verdadera) dos flechas a la derecha de las filas j y j + 1: una baja (el de arriba va a bajar) y otra sube
  function mostrarFlechas(zona, j, dur) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'tabla-flechas');
    svg.setAttribute('width', '30');
    svg.setAttribute('height', String(2 * FILA));
    svg.setAttribute('aria-hidden', 'true');
    svg.style.left = `${MARCAS + anchoTabla + 4}px`;
    svg.style.top = `${arriba(j)}px`;
    // cortas: centradas en el borde entre las dos filas
    const y1 = FILA - 10;
    const y2 = FILA + 10;
    const P = 8; // alto de la punta (un triangulo)
    const camino = (d, clase) => {
      const e = document.createElementNS(ns, 'path');
      e.setAttribute('d', d);
      if (clase) e.setAttribute('class', clase);
      svg.appendChild(e);
    };
    camino(`M8 ${y1} V${y2 - P}`); // baja
    camino(`M1 ${y2 - P} L15 ${y2 - P} L8 ${y2} Z`, 'tabla-punta');
    camino(`M22 ${y2} V${y1 + P}`); // sube
    camino(`M15 ${y1 + P} L29 ${y1 + P} L22 ${y1} Z`, 'tabla-punta');
    svg.style.transitionDuration = `${dur}ms`;
    zona.appendChild(svg);
    if (!dur) svg.classList.add('tabla-flechas-visibles');
    else requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('tabla-flechas-visibles')));
  }

  function quitarFlechas(zona) {
    zona.querySelectorAll('.tabla-flechas').forEach((f) => f.remove());
  }

  function fijar(zona, fijas) {
    zona.querySelectorAll('.tabla-fila[data-k]').forEach((f) => f.classList.toggle('tabla-fija', Number(f.dataset.k) >= cant - fijas));
  }

  function pintar(zona, fase, momento) {
    const e = momento === 'pre' ? fase.pre : fase.fin;
    zona.replaceChildren();
    // los rotulos de las columnas: en el seguimiento, los nombres de los campos
    let x = MARCAS + INDICE;
    for (const c of columnas) {
      const r = nodo('div', 'tabla-rotulo' + (c.campo === clave ? ' tabla-clave' : ''), conNombres ? c.campo : c.rotulo);
      r.style.left = `${x}px`;
      r.style.width = `${c.ancho}px`;
      zona.appendChild(r);
      x += c.ancho;
    }
    for (let k = 0; k < cant; k++) {
      if (conNombres) {
        const ix = nodo('div', 'tabla-indice', String(k));
        ix.style.left = `${MARCAS}px`;
        ix.style.top = `${arriba(k)}px`;
        zona.appendChild(ix);
      }
      const f = fila(e.filas[k]);
      f.dataset.k = String(k);
      f.dataset.clave = String(e.filas[k][clave]);
      f.style.top = `${arriba(k)}px`;
      zona.appendChild(f);
    }
    // las dos marcas de los que se comparan (en el planteo, sin nombre)
    for (const r of rotulos) {
      const m = nodo('div', 'tabla-marca', r || '▸');
      m.hidden = true;
      zona.appendChild(m);
    }
    if (conNombres) {
      const rotulo = nodo('div', 'tabla-indice tabla-rotulo-aux', a.aux);
      rotulo.style.left = `${MARCAS - 8}px`;
      rotulo.style.width = `${INDICE + 8}px`;
      rotulo.style.top = `${AUX}px`;
      zona.appendChild(rotulo);
      const hueco = nodo('div', 'tabla-fila tabla-aux');
      hueco.style.left = `${MARCAS + INDICE}px`;
      hueco.style.top = `${AUX}px`;
      hueco.style.width = `${anchoTabla - INDICE}px`;
      zona.appendChild(hueco);
      if (e.aux) {
        const guardada = fila(e.aux, 'tabla-en-aux');
        guardada.style.top = `${AUX}px`;
        zona.appendChild(guardada);
      }
    }
    marcar(zona, e.par, 0);
    if (e.flechas && e.par) mostrarFlechas(zona, e.par[0], 0);
    fijar(zona, e.fijas);
  }

  // dos filas cambian de lugar: directamente (el planteo) o por "aux" (el seguimiento: aux = arriba; arriba = abajo; abajo = aux)
  async function intercambiar(zona, j, conAux, dur, espera) {
    const arribaF = zona.querySelector(`.tabla-fila[data-k="${j}"]`);
    const abajoF = zona.querySelector(`.tabla-fila[data-k="${j + 1}"]`);
    if (!arribaF || !abajoF) return true;
    if (!conAux) {
      for (const f of [arribaF, abajoF]) {
        f.style.transitionDuration = `${dur}ms`;
        f.classList.add('tabla-cruza');
      }
      arribaF.style.top = `${arriba(j + 1)}px`;
      abajoF.style.top = `${arriba(j)}px`;
      if (!(await espera(dur * 1.2))) return false;
      arribaF.dataset.k = String(j + 1);
      abajoF.dataset.k = String(j);
      return true;
    }
    // 1) aux = el de arriba: una copia baja a la caja de aux
    const copia = arribaF.cloneNode(true);
    copia.classList.add('tabla-cruza', 'tabla-vuela');
    copia.removeAttribute('data-k');
    copia.style.transitionDuration = `${dur}ms`;
    zona.appendChild(copia);
    await new Promise((r) => setTimeout(r, 20));
    copia.style.top = `${AUX}px`;
    if (!(await espera(dur * 1.1))) return false;
    // lo que aux guardaba de antes queda pisado
    zona.querySelectorAll('.tabla-en-aux').forEach((f) => f !== copia && f.remove());
    // 2) el de arriba = el de abajo: una copia del de abajo sube y pisa al de arriba;
    //    el de abajo no se mueve (por un momento, el mismo equipo esta en las dos filas)
    const deAbajo = abajoF.cloneNode(true);
    deAbajo.classList.add('tabla-cruza', 'tabla-vuela');
    deAbajo.removeAttribute('data-k');
    deAbajo.style.transitionDuration = `${dur}ms`;
    zona.appendChild(deAbajo);
    await new Promise((r) => setTimeout(r, 20));
    deAbajo.style.top = `${arriba(j)}px`;
    if (!(await espera(dur * 1.1))) return false;
    arribaF.remove();
    deAbajo.classList.remove('tabla-vuela');
    deAbajo.dataset.k = String(j);
    // 3) el de abajo = aux: la copia de aux baja y pisa al de abajo (aux sigue guardandola)
    const deAux = copia.cloneNode(true);
    deAux.style.transitionDuration = `${dur}ms`;
    zona.appendChild(deAux);
    await new Promise((r) => setTimeout(r, 20));
    deAux.style.top = `${arriba(j + 1)}px`;
    if (!(await espera(dur * 1.1))) return false;
    abajoF.remove();
    deAux.classList.remove('tabla-vuela');
    deAux.dataset.k = String(j + 1);
    copia.classList.add('tabla-en-aux');
    return true;
  }

  async function animar(zona, fase, { espera, factor }) {
    pintar(zona, fase, 'pre');
    const dur = Math.max(260, Math.min(700, 3600 / Math.max(1, fase.ev.length))) * factor();
    if (!(await espera(dur * 0.4))) return false;
    for (const ev of fase.ev) {
      if (ev.c === 'mira') {
        marcar(zona, ev.par, dur * 0.6);
        if (!(await espera(dur * 0.7))) return false;
        if (!(await destellar(zona, ev.par[0], ev.campos, Math.max(dur, 700 * factor()), espera))) return false;
        if (ev.cambia) {
          mostrarFlechas(zona, ev.par[0], dur * 0.5);
          if (!(await espera(dur * 0.6))) return false;
        }
      } else if (ev.c === 'compara') {
        marcar(zona, [ev.j, ev.j + 1], dur * 0.5);
        if (!(await espera(dur * 0.6))) return false;
        if (!(await destellar(zona, ev.j, ev.campos, Math.max(dur * 0.8, 450 * factor()), espera))) return false;
        if (ev.cambia) {
          mostrarFlechas(zona, ev.j, dur * 0.4);
          if (!(await espera(dur * 0.7))) return false;
          quitarFlechas(zona);
          if (!(await intercambiar(zona, ev.j, false, dur, espera))) return false;
        }
        if (!(await espera(dur * 0.3))) return false;
      } else if (ev.c === 'intercambia') {
        if (!(await espera(dur * 0.3))) return false;
        quitarFlechas(zona);
        if (!(await intercambiar(zona, ev.j, ev.conAux, dur, espera))) return false;
      } else if (ev.c === 'fija') {
        marcar(zona, null, 0);
        fijar(zona, ev.fijas);
        zona.querySelectorAll('.tabla-fija').forEach((f) => f.classList.add('tabla-destello'));
        if (!(await espera(Math.max(dur, 500 * factor())))) return false;
      }
    }
    return true;
  }

  const leyenda = conNombres
    ? null
    : [
        ['tabla-punto-par', 'los dos que se comparan'],
        ['tabla-punto-cruza', 'se intercambian'],
        ['tabla-punto-fija', 'ya en su lugar'],
      ];
  return { ancho, alto, leyenda, pintar, animar };
}
