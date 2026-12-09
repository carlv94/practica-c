// Armar una lista con las manos: lo que hace UNA linea sobre una lista enlazada.
// El alumno trae nodos, les dice a donde apuntan y libera los que sobran.
//
//   "enlazar": {
//     "linea": "insertarInicio(&lista, 8);",
//     "antes": [5],          // los datos de la lista antes de la linea, en orden
//     "queda": [8, 5],       // y despues
//     "disponibles": [8, 3]  // nodos que se pueden traer
//   }
//
// Con "cambia" se pide UNA asignacion y se compara cada puntero, aunque lo que quede no sea una lista sana:
//     "nuevo": 8,             // la variable nuevo y su nodo, recien creado (sig en NULL)
//     "ya": { "lista": 8 },   // lo que las lineas anteriores ya cambiaron
//     "cambia": { "8": 8 },   // lo que hace esta: "lista" o el dato de un nodo (su sig), y a donde queda
//     "explicacion": "..."    // opcional, al acertar
//
// Cada nodo se nombra por su dato (no se repiten). La respuesta es un JSON:
//   { "lista": 8, "sig": { "8": 5, "5": null }, "puestos": [5, 8], "liberados": [] }
// null es NULL; un puntero sin destino no figura.

const codigo = (v) => '`' + v + '`';

function aplicar(e, cambios = {}) {
  for (const [quien, hacia] of Object.entries(cambios)) {
    if (quien === 'lista') e.lista = hacia;
    else e.sig[quien] = hacia;
  }
  return e;
}

export function estadoInicial({ antes, nuevo, ya }) {
  const sig = {};
  antes.forEach((dato, i) => (sig[dato] = i + 1 < antes.length ? antes[i + 1] : null));
  const e = { lista: antes.length ? antes[0] : null, sig, puestos: [...antes], liberados: [] };
  if (nuevo !== undefined) {
    e.puestos.push(nuevo);
    e.sig[nuevo] = null;
  }
  return aplicar(e, ya);
}

export function respuestaEnlazar(datos) {
  if (datos.cambia) return JSON.stringify(aplicar(estadoInicial(datos), datos.cambia));
  const { antes, queda } = datos;
  const e = estadoInicial({ antes: queda });
  e.liberados = antes.filter((d) => !queda.includes(d));
  return JSON.stringify(e);
}

// Lo que se encuentra siguiendo desde "lista": los datos y como termina ('nulo', 'suelto' o 'vuelta').
function recorrer(e) {
  const datos = [];
  let actual = e.lista;
  let desde = null; // el nodo cuyo sig se siguio ultimo; null es "lista"
  while (actual !== null) {
    if (actual === undefined) return { datos, fin: 'suelto', desde };
    if (datos.includes(actual)) return { datos, fin: 'vuelta', vuelve: actual };
    datos.push(actual);
    desde = actual;
    actual = e.sig[actual];
  }
  return { datos, fin: 'nulo' };
}

const enFlechas = (datos) => [...datos, 'NULL'].join(' → ');

function problema(datos, e) {
  const { antes, queda } = datos;
  const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const camino = recorrer(e);
  if (camino.fin === 'suelto')
    return ['PUNTERO_SIN_ASIGNAR', camino.desde === null ? '`lista` no tiene destino.' : `El puntero ${codigo('sig')} del nodo con ${codigo(camino.desde)} no tiene destino.`];
  if (camino.fin === 'vuelta') return ['LISTA_SIN_FIN', 'Siguiendo desde `lista` se vuelve a un nodo ya visitado: la lista no llega a `NULL`.'];
  const deMas = e.puestos.find((d) => !queda.includes(d) && !antes.includes(d));
  if (deMas !== undefined) return ['NODO_DE_MAS', `Esta línea no agrega un nodo con ${codigo(deMas)}.`];
  const liberadoDeMas = e.liberados.find((d) => queda.includes(d));
  if (liberadoDeMas !== undefined) return ['LIBERADO_DE_MAS', `Se liberó el nodo con ${codigo(liberadoDeMas)}, y esta línea no lo elimina.`];
  const sinCambios = igual(camino.datos, antes) && !e.liberados.length && e.puestos.every((d) => antes.includes(d));
  if (sinCambios && !igual(antes, queda)) return ['SIN_CAMBIOS', 'La lista quedó como estaba antes de esta línea.'];
  if (queda.some((d) => !e.puestos.includes(d))) return ['NODO_FALTA', 'Falta traer un nodo de los disponibles.'];
  const afuera = e.puestos.find((d) => !camino.datos.includes(d));
  if (afuera !== undefined)
    return queda.includes(afuera)
      ? ['NODO_SIN_ALCANZAR', `El nodo con ${codigo(afuera)} no se alcanza desde ${codigo('lista')}.`]
      : ['NODO_SIN_LIBERAR', `El nodo con ${codigo(afuera)} ya no está en la lista, pero sigue reservado: es memoria perdida.`];
  if (!igual(camino.datos, queda)) return ['OTRO_ORDEN', `Siguiendo desde ${codigo('lista')} queda ${codigo(enFlechas(camino.datos))}. Revise qué hace la función de esta línea.`];
  return null;
}

// Una sola asignacion: puntero por puntero.
function problemaExacto(datos, e) {
  const antes = estadoInicial(datos);
  const queda = aplicar(estadoInicial(datos), datos.cambia);
  const punteros = ['lista', ...queda.puestos];
  const valor = (estado, p) => (p === 'lista' ? estado.lista : estado.sig[p]);
  const nombre = (p) => (p === 'lista' ? codigo('lista') : p === datos.nuevo ? codigo('nuevo->sig') : `el ${codigo('sig')} del nodo con ${codigo(p)}`);
  const mal = punteros.filter((p) => valor(e, p) !== valor(queda, p));
  if (!mal.length) return null;
  if (punteros.every((p) => valor(e, p) === valor(antes, p))) return ['SIN_CAMBIOS', 'Nada cambió: esta línea modifica un puntero.'];
  const deMas = mal.find((p) => valor(queda, p) === valor(antes, p));
  if (deMas !== undefined) return ['PUNTERO_DE_MAS', `Esta línea no modifica ${nombre(deMas)}.`];
  return ['OTRO_DESTINO', `Revise a dónde queda apuntando ${nombre(mal[0])}: es la dirección que guarda lo que está a la derecha del ${codigo('=')}.`];
}

export function corregirEnlazar(consigna, respuesta) {
  const datos = consigna.enlazar;
  const p = (datos.cambia ? problemaExacto : problema)(datos, JSON.parse(respuesta));
  const diagnostico = (nivel, codigo, mensaje) => ({ nivel, codigo, mensaje, linea: null });
  return {
    correcto: !p,
    mejorable: false,
    diagnosticos: p ? [diagnostico('error', ...p)] : datos.explicacion ? [diagnostico('nota', 'EXPLICACION', datos.explicacion)] : [],
    capturas: {},
  };
}

export function enlazarComoTexto(respuesta) {
  const camino = recorrer(JSON.parse(respuesta));
  const fin = camino.fin === 'vuelta' ? [...camino.datos, `vuelve a ${camino.vuelve}`].join(' → ') : enFlechas(camino.datos);
  return '// Quedó: lista → ' + fin;
}

// ---- la zona -------------------------------------------------------------------

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

function boton(clase, texto, rotulo) {
  const b = nodo('button', clase, texto);
  b.type = 'button';
  if (rotulo) b.setAttribute('aria-label', rotulo);
  return b;
}

const SVG = 'http://www.w3.org/2000/svg';

// Arma la zona dentro de "caja". "alCambiar" avisa que se toco algo (para borrar el mensaje anterior).
export function crearZonaEnlazar(caja, consigna, { alCambiar = () => {} } = {}) {
  const datos = consigna.enlazar;
  const seLibera = Boolean(datos.queda) && datos.antes.some((d) => !datos.queda.includes(d));
  const conNuevo = datos.nuevo !== undefined;
  let estado = estadoInicial(datos);
  let origen; // el puntero elegido: 'lista' o el dato de un nodo; undefined si no hay
  let liberando = false;
  let bloqueada = false;
  let arrastre = null;

  const linea = nodo('pre', 'enlazar-linea', datos.linea);
  const ayuda = nodo('p', 'enlazar-ayuda');
  ayuda.setAttribute('aria-live', 'polite');
  const lienzo = nodo('div', 'enlazar-lienzo');
  const contenido = nodo('div', 'enlazar-contenido');
  const filaLista = nodo('div', 'enlazar-fila');
  const filaNuevos = nodo('div', 'enlazar-fila enlazar-nuevos');
  const flechas = document.createElementNS(SVG, 'svg');
  flechas.setAttribute('class', 'enlazar-flechas');
  flechas.setAttribute('aria-hidden', 'true');
  contenido.append(filaLista, filaNuevos, flechas);
  lienzo.append(contenido);
  const disponibles = nodo('div', 'enlazar-disponibles');
  const acciones = nodo('div', 'enlazar-acciones');
  const deNuevo = boton('', 'Empezar de nuevo');
  const liberar = boton('', 'Liberar un nodo');
  liberar.hidden = !seLibera;
  acciones.append(liberar, deNuevo);
  caja.replaceChildren(linea, ayuda, lienzo, disponibles, acciones);

  const cambiar = (f) => {
    if (bloqueada) return;
    f();
    alCambiar();
    pintar();
  };
  const traer = (dato) => cambiar(() => {
    if (!estado.puestos.includes(dato)) estado.puestos.push(dato);
  });
  const devolver = (dato) => cambiar(() => {
    estado.puestos = estado.puestos.filter((d) => d !== dato);
    delete estado.sig[dato];
    for (const k of Object.keys(estado.sig)) if (estado.sig[k] === dato) delete estado.sig[k];
    if (estado.lista === dato) estado.lista = null;
    origen = undefined;
  });
  const enlazar = (desde, hacia) => cambiar(() => {
    if (desde === 'lista') estado.lista = hacia;
    else estado.sig[desde] = hacia;
    origen = undefined;
  });
  const liberarNodo = (dato) => cambiar(() => {
    estado.puestos = estado.puestos.filter((d) => d !== dato);
    estado.liberados.push(dato);
    delete estado.sig[dato];
    // lo que apuntaba al nodo liberado queda sin destino
    for (const k of Object.keys(estado.sig)) if (estado.sig[k] === dato) delete estado.sig[k];
    if (estado.lista === dato) delete estado.lista;
    liberando = false;
  });

  // Tocar algo que puede ser destino (un nodo o NULL); devuelve si habia un puntero elegido.
  const apuntarA = (hacia) => {
    if (origen === undefined) return false;
    enlazar(origen, hacia);
    return true;
  };
  const elegirPuntero = (quien) => cambiar(() => (origen = origen === quien ? undefined : quien));

  function puntero(quien, tiene, rotulo) {
    // Un puntero en NULL lo dice en su casilla (sin flecha); uno sin destino muestra "?".
    const b = boton('enlazar-puntero' + (tiene === null ? ' es-nulo' : ''), tiene === undefined ? '?' : tiene === null ? 'NULL' : '', rotulo);
    b.dataset.puntero = quien;
    if (origen === quien) b.classList.add('elegido');
    b.setAttribute('aria-pressed', String(origen === quien));
    b.draggable = !bloqueada;
    b.ondragstart = (ev) => {
      arrastre = { puntero: quien };
      ev.dataTransfer.setData('text/plain', 'puntero');
    };
    return b;
  }

  function comoDestino(elemento, hacia) {
    elemento.ondragover = (ev) => {
      if (arrastre?.puntero !== undefined) ev.preventDefault();
    };
    elemento.ondrop = (ev) => {
      if (arrastre?.puntero === undefined) return;
      ev.preventDefault();
      ev.stopPropagation();
      enlazar(arrastre.puntero, hacia);
    };
  }

  function cajaDeNodo(dato) {
    const n = nodo('div', 'enlazar-nodo');
    n.dataset.nodo = dato;
    const cuerpo = boton('enlazar-dato', String(dato), `Nodo con ${dato}`);
    cuerpo.onclick = () => {
      if (liberando) liberarNodo(dato);
      else apuntarA(dato);
    };
    const sig = puntero(dato, estado.sig[dato], `Puntero sig del nodo con ${dato}`);
    // Con otro puntero elegido, tocar cualquier parte del nodo es apuntarle.
    sig.onclick = () => {
      if (liberando) liberarNodo(dato);
      else if (origen !== undefined && origen !== dato) apuntarA(dato);
      else elegirPuntero(dato);
    };
    n.append(cuerpo, sig);
    if (!datos.antes.includes(dato) && dato !== datos.nuevo && !bloqueada) {
      const quitar = boton('enlazar-quitar', '×', `Devolver el nodo con ${dato} a los disponibles`);
      quitar.onclick = () => devolver(dato);
      n.append(quitar);
    }
    comoDestino(n, dato);
    return n;
  }

  function pintar() {
    const variable = nodo('div', 'enlazar-variable');
    const p = puntero('lista', estado.lista, 'Puntero lista');
    p.onclick = () => {
      if (!liberando) elegirPuntero('lista');
    };
    variable.append(nodo('span', 'enlazar-nombre', 'lista'), p);
    const enLaLista = datos.antes.filter((d) => estado.puestos.includes(d));
    filaLista.replaceChildren(variable, ...enLaLista.map(cajaDeNodo));
    const nuevos = estado.puestos.filter((d) => !datos.antes.includes(d)).map(cajaDeNodo);
    if (conNuevo) {
      // La variable "nuevo" ya viene puesta: se la puede tocar como destino (la direccion que guarda), no cambiarla.
      const v = nodo('div', 'enlazar-variable');
      const fijo = boton('enlazar-puntero enlazar-fijo', '', 'Variable nuevo');
      fijo.dataset.puntero = 'nuevo';
      fijo.onclick = () => apuntarA(datos.nuevo);
      comoDestino(fijo, datos.nuevo);
      v.append(nodo('span', 'enlazar-nombre', 'nuevo'), fijo);
      nuevos.unshift(v);
    }
    filaNuevos.classList.toggle('con-variable', conNuevo);
    filaNuevos.replaceChildren(...nuevos);

    const libres = (datos.disponibles || []).filter((d) => !estado.puestos.includes(d));
    // NULL siempre esta: es un destino posible, y no se gasta.
    const nulo = boton('enlazar-libre enlazar-nulo', 'NULL', 'Apuntar a NULL');
    nulo.dataset.nulo = '';
    nulo.disabled = bloqueada;
    nulo.onclick = () => apuntarA(null);
    comoDestino(nulo, null);
    disponibles.replaceChildren(
      nodo('span', 'enlazar-rotulo', datos.disponibles?.length ? 'Nodos disponibles:' : 'Apuntar a:'),
      nulo,
      ...libres.map((dato) => {
        const b = boton('enlazar-libre', String(dato), `Traer el nodo con ${dato}`);
        b.disabled = bloqueada;
        b.onclick = () => traer(dato);
        b.draggable = !bloqueada;
        b.ondragstart = (ev) => {
          arrastre = { nodo: dato };
          ev.dataTransfer.setData('text/plain', 'nodo');
        };
        return b;
      })
    );
    liberar.setAttribute('aria-pressed', String(liberando));
    liberar.disabled = deNuevo.disabled = bloqueada;
    ayuda.textContent = bloqueada
      ? ''
      : liberando
        ? 'Toque el nodo que hay que liberar.'
        : origen !== undefined
          ? 'Ahora toque a dónde tiene que apuntar: un nodo o NULL.'
          : 'Para enlazar, toque un puntero y después a dónde tiene que apuntar.';
    contenido.classList.toggle('liberando', liberando);
    dibujarFlechas();
  }

  // Las flechas se miden sobre las cajas ya puestas.
  function dibujarFlechas() {
    const base = contenido.getBoundingClientRect();
    if (!base.width) return;
    const medir = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, cx: r.left - base.left + r.width / 2, cy: r.top - base.top + r.height / 2 };
    };
    flechas.setAttribute('width', contenido.scrollWidth);
    flechas.setAttribute('height', contenido.scrollHeight);
    flechas.innerHTML = '<defs><marker id="enlazar-punta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" /></marker></defs>';
    const dibujar = (quien, hacia) => {
      if (hacia === undefined) return;
      const desde = contenido.querySelector(`[data-puntero="${quien}"]`);
      const meta = contenido.querySelector(`[data-nodo="${hacia}"]`);
      if (hacia === null || !desde || !meta) return;
      const a = medir(desde);
      const b = medir(meta);
      let d;
      if (quien === hacia) {
        // a si mismo: un lazo ancho que entra por el lado del dato, para que no se confunda con otra flecha
        const alto = b.y - 28;
        const x = b.x + b.w * 0.2;
        d = `M ${a.cx} ${a.cy} C ${a.cx + 14} ${alto}, ${x - 14} ${alto}, ${x} ${b.y - 1}`;
      } else if (Math.abs(a.cy - b.cy) < 12) {
        const hueco = b.x - (a.x + a.w);
        if (hueco >= 0 && hueco < 40) d = `M ${a.cx} ${a.cy} L ${b.x - 1} ${a.cy}`;
        else {
          // salta por encima de lo que haya en el medio (o vuelve atras)
          const alto = Math.min(a.y, b.y) - 22;
          d = `M ${a.cx} ${a.cy} C ${a.cx} ${alto}, ${b.cx} ${alto}, ${b.cx} ${b.y - 1}`;
        }
      } else {
        const y = b.cy > a.cy ? b.y - 1 : b.y + b.h + 1;
        d = `M ${a.cx} ${a.cy} C ${a.cx} ${(a.cy + y) / 2}, ${b.cx} ${(a.cy + y) / 2}, ${b.cx} ${y}`;
      }
      const camino = document.createElementNS(SVG, 'path');
      camino.setAttribute('d', d);
      camino.setAttribute('class', 'enlazar-flecha');
      camino.setAttribute('marker-end', 'url(#enlazar-punta)');
      flechas.append(camino);
    };
    dibujar('lista', estado.lista);
    if (conNuevo) dibujar('nuevo', datos.nuevo);
    for (const dato of estado.puestos) dibujar(dato, estado.sig[dato]);
  }

  lienzo.ondragover = (ev) => {
    if (arrastre?.nodo !== undefined) ev.preventDefault();
  };
  lienzo.ondrop = (ev) => {
    if (arrastre?.nodo === undefined) return;
    ev.preventDefault();
    traer(arrastre.nodo);
  };
  deNuevo.onclick = () => cambiar(() => {
    estado = estadoInicial(datos);
    origen = undefined;
    liberando = false;
  });
  liberar.onclick = () => cambiar(() => {
    liberando = !liberando;
    origen = undefined;
  });

  pintar();
  new ResizeObserver(() => dibujarFlechas()).observe(contenido);

  return {
    respuesta: () => JSON.stringify(estado),
    bloquear() {
      bloqueada = true;
      origen = undefined;
      liberando = false;
      pintar();
      marcarPerdidos();
    },
  };

  // Ya resuelta: los nodos a los que no se llega desde ninguna variable.
  function marcarPerdidos() {
    const alcanzados = new Set();
    for (let actual of [estado.lista, datos.nuevo]) {
      while (actual !== null && actual !== undefined && !alcanzados.has(actual)) {
        alcanzados.add(actual);
        actual = estado.sig[actual];
      }
    }
    const perdidos = estado.puestos.filter((d) => !alcanzados.has(d));
    for (const d of perdidos) contenido.querySelector(`[data-nodo="${d}"]`)?.classList.add('perdido');
    if (perdidos.length) ayuda.textContent = 'En rojo, los nodos perdidos: ninguna variable permite llegar a ellos.';
  }
}
