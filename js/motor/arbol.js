// El arbol de las llamadas de una recursion que hace mas de una llamada por invocacion (fib): cada llamada es un nodo, colgado de la
// llamada que la hizo. Lo usa el reproductor en lugar de la tabla del trazado cuando la consigna lo pide ("pasoAPaso": { "arbol": true }).
//
// Sale del registro de llamadas del motor (r.llamadas): cada registro trae id, padre (el id de la llamada que la hizo, o null si la hizo
// una funcion que no es recursiva, como main), llamada (el texto, "fib(3)"), desde y hasta (las fotografias en que se abre y en que
// vuelve) y valor (lo que devolvio).
//
// En la fotografia k: una llamada se ve desde que se abre; mientras esta abierta va resaltada (la de mas adentro, mas fuerte: es la que se
// esta ejecutando), y al volver muestra lo que devolvio. Las llamadas que se repiten (el mismo texto: "fib(2)" otra vez) llevan el mismo
// color desde que aparece la segunda: asi se ve lo que se calcula de nuevo. La posicion de cada nodo sale del arbol completo, asi nada
// se mueve cuando aparecen los demas: las hojas, de izquierda a derecha en el orden en que se llaman; cada llamada, en el medio de las
// que hizo.

const SVG = 'http://www.w3.org/2000/svg';
const ANCHO_LETRA = 7.6; // (la letra del codigo, a 12px)
const ALTO_NODO = 36;
const SEPARACION_VERTICAL = 24;
const MARGEN = 8;
const COLORES = 6; // (rep-arbol-color-0 a 5, en reproductor.css)

function svg(etiqueta, atributos = {}, texto) {
  const e = document.createElementNS(SVG, etiqueta);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto != null) e.textContent = texto;
  return e;
}

// Las posiciones de todos los nodos: { porId, hijos, ancho, alto, anchoNodo }.
export function armarArbol(registros) {
  const porId = new Map(registros.map((r) => [r.id, r]));
  const hijos = new Map();
  const raices = [];
  for (const r of registros) {
    if (r.padre == null || !porId.has(r.padre)) raices.push(r);
    else {
      if (!hijos.has(r.padre)) hijos.set(r.padre, []);
      hijos.get(r.padre).push(r);
    }
  }
  const largo = Math.max(4, ...registros.map((r) => r.llamada.length), ...registros.map((r) => `= ${r.valor ?? ''}`.length));
  const anchoNodo = Math.ceil(largo * ANCHO_LETRA + 16);
  const columna = anchoNodo + 10;
  const pos = new Map();
  let hojas = 0;
  let profundidad = 0;
  const ubicar = (r, nivel) => {
    profundidad = Math.max(profundidad, nivel);
    const hs = hijos.get(r.id) || [];
    let x;
    if (!hs.length) x = hojas++;
    else {
      const xs = hs.map((h) => ubicar(h, nivel + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    pos.set(r.id, { x: MARGEN + x * columna, y: MARGEN + nivel * (ALTO_NODO + SEPARACION_VERTICAL) });
    return x;
  };
  for (const r of raices) ubicar(r, 0);
  // el color de cada llamada repetida, por la primera vez que se repite (asi no cambia de un paso al otro)
  const vistas = new Map();
  const ordenDeRepetidas = [];
  for (const r of [...registros].sort((a, b) => a.desde - b.desde)) {
    vistas.set(r.llamada, (vistas.get(r.llamada) || 0) + 1);
    if (vistas.get(r.llamada) === 2) ordenDeRepetidas.push(r.llamada);
  }
  return {
    porId,
    ordenDeRepetidas,
    hijos,
    pos,
    anchoNodo,
    ancho: MARGEN * 2 + Math.max(1, hojas) * columna - 10,
    alto: MARGEN * 2 + (profundidad + 1) * ALTO_NODO + profundidad * SEPARACION_VERTICAL,
  };
}

// El estado del arbol en la fotografia k: { visibles, abiertas, actual, colorDe } (colorDe: el color de cada llamada repetida).
export function estadoDelArbol(arbol, k) {
  const visibles = [...arbol.porId.values()].filter((r) => r.desde <= k);
  const abiertas = visibles.filter((r) => r.hasta == null || k < r.hasta);
  const actual = abiertas.length ? abiertas.reduce((a, b) => (b.desde > a.desde ? b : a)) : null;
  // las llamadas que ya aparecieron mas de una vez, cada una con su color (en el orden en que se repiten)
  const cuantas = new Map();
  for (const r of visibles) cuantas.set(r.llamada, (cuantas.get(r.llamada) || 0) + 1);
  const repetidas = [...new Set(visibles.filter((r) => cuantas.get(r.llamada) > 1).map((r) => r.llamada))];
  const colorDe = new Map(repetidas.map((t) => [t, arbol.ordenDeRepetidas.indexOf(t) % COLORES]));
  return { visibles, abiertas, actual, colorDe };
}

// Un arbol por cada llamada que no hizo otra llamada recursiva (las que hace main): con main que calcula fibMemo(6, ...) y despues
// fibMemo(20, ...) son dos arboles, y en cada paso se ve el de la llamada en curso (o la ultima que se hizo).
export function arbolesPorRaiz(registros) {
  const porId = new Map(registros.map((r) => [r.id, r]));
  const raizDe = (r) => {
    let x = r;
    while (x.padre != null && porId.has(x.padre)) x = porId.get(x.padre);
    return x.id;
  };
  const grupos = new Map();
  for (const r of registros) {
    const raiz = raizDe(r);
    if (!grupos.has(raiz)) grupos.set(raiz, []);
    grupos.get(raiz).push(r);
  }
  return [...grupos.values()].map((rs) => ({ ...armarArbol(rs), desde: Math.min(...rs.map((r) => r.desde)) })).sort((a, b) => a.desde - b.desde);
}

export function arbolDelPaso(arboles, k) {
  let elegido = arboles[0] || null;
  for (const a of arboles) if (a.desde <= k) elegido = a;
  return elegido;
}

// Lo mas que se achica el arbol para entrar en su lugar (por debajo, la letra ya no se lee: se desplaza).
const ESCALA_MINIMA = 0.7;

// El dibujo del arbol en la fotografia k: la caja (.rep-arbol) con el lienzo (que se desplaza si el arbol no entra) y la nota. Despues
// de ponerlo en la pagina, escalarArbol(caja) lo achica para que entre en el lienzo.
export function dibujarArbol(arbol, k) {
  const { visibles, abiertas, actual, colorDe } = estadoDelArbol(arbol, k);
  const caja = document.createElement('div');
  caja.className = 'rep-arbol';
  const lienzo = document.createElement('div');
  lienzo.className = 'rep-arbol-lienzo';
  const dibujo = svg('svg', {
    viewBox: `0 0 ${arbol.ancho} ${arbol.alto}`,
    width: arbol.ancho,
    height: arbol.alto,
    role: 'img',
    'aria-label': `Árbol de llamadas: ${visibles.length} ${visibles.length === 1 ? 'llamada' : 'llamadas'} hasta este paso`,
  });
  const medio = arbol.anchoNodo / 2;
  // las lineas, debajo de los nodos
  for (const r of visibles) {
    const padre = arbol.porId.get(r.padre);
    if (!padre) continue;
    const a = arbol.pos.get(padre.id);
    const b = arbol.pos.get(r.id);
    dibujo.append(svg('line', { class: 'rep-arbol-rama', x1: a.x + medio, y1: a.y + ALTO_NODO, x2: b.x + medio, y2: b.y }));
  }
  const abiertasIds = new Set(abiertas.map((r) => r.id));
  for (const r of visibles) {
    const p = arbol.pos.get(r.id);
    const clases = ['rep-arbol-nodo'];
    if (abiertasIds.has(r.id)) clases.push('rep-arbol-abierta');
    if (actual && r.id === actual.id) clases.push('rep-arbol-actual');
    if (colorDe.has(r.llamada)) clases.push(`rep-arbol-color-${colorDe.get(r.llamada)}`);
    const g = svg('g', { class: clases.join(' '), transform: `translate(${p.x} ${p.y})` });
    g.append(svg('rect', { width: arbol.anchoNodo, height: ALTO_NODO, rx: 6 }));
    const vuelta = r.hasta != null && r.hasta <= k;
    g.append(svg('text', { x: medio, y: vuelta ? 15 : ALTO_NODO / 2 + 4, 'text-anchor': 'middle', class: 'rep-arbol-llamada' }, r.llamada));
    if (vuelta) g.append(svg('text', { x: medio, y: 30, 'text-anchor': 'middle', class: 'rep-arbol-valor' }, `= ${r.valor}`));
    g.append(svg('title', {}, vuelta ? `${r.llamada} devolvió ${r.valor}` : `${r.llamada}: todavía no volvió`));
    dibujo.append(g);
  }
  lienzo.append(dibujo);
  caja.append(lienzo);
  const repetida = colorDe.size > 0;
  const nota = document.createElement('p');
  nota.className = 'rep-arbol-nota';
  nota.textContent = repetida
    ? `${visibles.length} ${visibles.length === 1 ? 'llamada' : 'llamadas'}. Del mismo color: la misma llamada, hecha más de una vez.`
    : `${visibles.length} ${visibles.length === 1 ? 'llamada' : 'llamadas'}.`;
  caja.append(nota);
  caja.medidas = { ancho: arbol.ancho, alto: arbol.alto };
  // (para mostrar la que se esta ejecutando, en las medidas del arbol sin achicar)
  caja.actual = actual ? { x: arbol.pos.get(actual.id).x + medio, y: arbol.pos.get(actual.id).y, ancho: arbol.anchoNodo, alto: ALTO_NODO } : null;
  return caja;
}

// Achica el arbol para que entre en su lienzo (nunca lo agranda, ni lo achica menos de ESCALA_MINIMA) y, si aun asi no entra, desplaza
// el lienzo para que se vea la llamada que se esta ejecutando. Devuelve la escala.
export function escalarArbol(caja, { desplazar = true } = {}) {
  const lienzo = caja.querySelector('.rep-arbol-lienzo');
  const dibujo = lienzo && lienzo.querySelector('svg');
  if (!dibujo || !caja.medidas) return 1;
  const { ancho, alto } = caja.medidas;
  const libreAncho = lienzo.clientWidth;
  const libreAlto = lienzo.clientHeight;
  const escala = libreAncho && libreAlto ? Math.max(ESCALA_MINIMA, Math.min(1, libreAncho / ancho, libreAlto / alto)) : 1;
  dibujo.setAttribute('width', String(Math.floor(ancho * escala)));
  dibujo.setAttribute('height', String(Math.floor(alto * escala)));
  const a = caja.actual;
  if (a && desplazar) {
    const margen = 24;
    const x0 = (a.x - a.ancho / 2) * escala - margen;
    const x1 = (a.x + a.ancho / 2) * escala + margen;
    const y0 = a.y * escala - margen;
    const y1 = (a.y + a.alto) * escala + margen;
    let { scrollLeft: izq, scrollTop: arriba } = lienzo;
    if (x0 < izq) izq = x0;
    else if (x1 > izq + libreAncho) izq = x1 - libreAncho;
    if (y0 < arriba) arriba = y0;
    else if (y1 > arriba + libreAlto) arriba = y1 - libreAlto;
    lienzo.scrollTo({ left: Math.max(0, izq), top: Math.max(0, arriba) });
  }
  return escala;
}
