// El grafico de cuanto cuesta cada uno de dos programas segun un tamaño (n, o el exponente e): dos curvas con su nombre, lo medido con
// puntos, una proyeccion punteada, escala lineal o logaritmica, rango y un deslizador para elegir el tamaño.
//
// Lo usan dos paginas, con el mismo dibujo (curvas):
// - comparar.html, pestaña "Gráfico" (grafico): cuantos accesos a la memoria hace cada programa segun n, la cantidad de elementos. Antes de
//   verlo pregunta que espera, y al mostrarlo dice que forma tiene cada curva.
// - una consigna con "grafico" (graficoDeLlamadas): cuantas llamadas hace cada version de una funcion recursiva segun un parametro. La
//   pregunta la hace la consigna; despues de responder, cada curva suma su orden al nombre (rotular).
//
// Hasta "maxReal" los numeros son reales: se corre cada programa en el motor (sin traza) con ese tamaño. Mas alla es una proyeccion: se
// ajusta a lo medido el modelo mas simple que lo explica (constante, logaritmico, lineal, n log n, cuadratico o exponencial) y se lo extiende.
//
// El archivo de una comparacion trae "grafico": { intro, medirDesde, preguntas: { a, b }, programas: { a, b } }, con los programas armados
// por n: en su codigo, {n} es la cantidad de elementos y {k} la posicion que se busca (n - 1, la ultima). (cada programa puede traer su
// propio medirDesde, si no empiezan en la misma linea.) El grafico cuenta accesos a la memoria, no segundos: el efecto de la memoria cache
// depende de la computadora y no se simula.

import { iconoSvg } from './motor/iconos.js';

const MAX_REAL = 1000;
const MAX_PROYECCION = 1000000;
// los n que se miden para dibujar la curva (con los mil se tardaria varios segundos; entre punto y punto la linea es recta)
export const PUNTOS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000];

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}
function svg(etiqueta, atributos = {}, texto) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto != null) e.textContent = texto;
  return e;
}
const miles = (v) => Math.round(v).toLocaleString('es-AR');

// ----------------------------------------------------------------- el ajuste

// y = a + b * t(x): el modelo mas simple (en este orden) que se aparta de lo medido menos del 2% del valor mas alto; si ninguno, el mejor
const MODELOS = [
  { id: 'constante', nombre: 'constante', t: () => 0, frase: 'no cambia con n' },
  { id: 'log', nombre: 'logarítmico', t: (x) => Math.log2(x), frase: 'crece muy despacio: al doble de n, apenas un poco más' },
  { id: 'lineal', nombre: 'lineal', t: (x) => x, frase: 'crece parejo con n' },
  { id: 'nlogn', nombre: 'n log n', t: (x) => x * Math.log2(x), frase: 'crece un poco más rápido que n' },
  { id: 'cuadratico', nombre: 'cuadrática', t: (x) => x * x, frase: 'crece mucho más rápido que n' },
  // la base sale de lo medido (la pendiente de ln y contra x): las llamadas de fib crecen como 1,618 elevado a n
  { id: 'exponencial', nombre: 'exponencial', base: true, frase: 'se multiplica cada vez que n aumenta en uno' },
];

// La recta y = a + b * t(x) que mejor pasa por los puntos (cuadrados minimos).
function recta(puntos, t) {
  const ts = puntos.map((p) => t(p[0]));
  const ys = puntos.map((p) => p[1]);
  const mt = ts.reduce((s, v) => s + v, 0) / ts.length;
  const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  let sxx = 0;
  let sxy = 0;
  ts.forEach((v, i) => {
    sxx += (v - mt) ** 2;
    sxy += (v - mt) * (ys[i] - my);
  });
  const b = sxx ? sxy / sxx : 0;
  const a = my - b * mt;
  return { a, b, desvio: ys.reduce((s, y, i) => s + (y - (a + b * ts[i])) ** 2, 0) };
}

// La base r de y = a + b * r^x: la que deja la recta con el menor desvio (busqueda por seccion aurea entre 1,01 y 4). (La pendiente de ln y
// contra x la sesga: con fib, el "- 1" de los n chicos la lleva a 1,65 y la proyeccion a 30 se pasa un 20%.)
function baseExponencial(puntos) {
  if (puntos.length < 3) return 2;
  const desvio = (r) => recta(puntos, (x) => r ** x).desvio;
  const oro = (Math.sqrt(5) - 1) / 2;
  let lo = 1.01;
  let hi = 4;
  for (let i = 0; i < 60; i++) {
    const c = hi - oro * (hi - lo);
    const d = lo + oro * (hi - lo);
    if (desvio(c) < desvio(d)) hi = d;
    else lo = c;
  }
  return (lo + hi) / 2;
}

export function ajustar(puntos) {
  const ys = puntos.map((p) => p[1]);
  const tope = Math.max(1, ...ys.map(Math.abs));
  const media = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const candidatos = MODELOS.map((modelo) => {
    const r = modelo.base ? baseExponencial(puntos) : null;
    const m = modelo.base ? { ...modelo, r, t: (x) => r ** x } : modelo;
    const ts = puntos.map((p) => m.t(p[0]));
    const mt = media(ts);
    const my = media(ys);
    let sxx = 0;
    let sxy = 0;
    ts.forEach((t, i) => {
      sxx += (t - mt) ** 2;
      sxy += (t - mt) * (ys[i] - my);
    });
    const b = sxx ? sxy / sxx : 0;
    const a = my - b * mt;
    const error = Math.max(...puntos.map((p, i) => Math.abs(ys[i] - (a + b * ts[i])))) / tope;
    return { ...m, a, b, error, pred: (x) => a + b * m.t(x) };
  });
  return candidatos.find((c) => c.error <= 0.02) || candidatos.reduce((mejor, c) => (c.error < mejor.error ? c : mejor));
}

// ----------------------------------------------------------------- el dibujo

const ANCHO = 680;
const ALTO = 340;
const M = { izq: 66, der: 112, arriba: 14, abajo: 46 };
const ANCHO_LETRA_ROTULO = 7; // (lo que ocupa una letra del nombre de una curva, a 12px y en negrita: para saber si entra)

const nice = (v) => {
  const e = 10 ** Math.floor(Math.log10(v));
  const m = v / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e;
};

// Las dos curvas, con sus mandos. "op":
//   series      { a: { titulo, medir(n), maxReal }, b: { ... } }: medir devuelve lo que cuesta el programa con ese tamaño; maxReal, si
//               esa curva se mide hasta otro tamaño que las demas
//   puntos      los tamaños que se miden para dibujar (los de hasta maxReal)
//   maxReal     hasta donde se mide; mas alla, proyeccion
//   rangos      [[tope, texto]] del selector de rango (el primero es el elegido)
//   variable    el nombre del tamaño ("n", "e"), para la lectura del deslizador
//   ejeX, ejeY  los rotulos de los ejes; aria, la descripcion del dibujo
//   unidad      [singular, plural] de lo que se cuenta ("acceso", "accesos")
//   inicial     el tamaño en que empieza el deslizador (si no, el del medio)
//   explicacion lo que se dice arriba del dibujo una vez medido
//   medidas     (opcional) varias cosas que medir de los mismos programas, con un selector "Medida": [{ id, titulo (la opcion del
//               selector), ejeY, unidad, explicacion, aria }]; lo que trae cada una reemplaza al de op, y medir recibe su id
//               (medir(n, id)). Se mide cada una la primera vez que se elige; el tamaño elegido con el deslizador se conserva.
// Devuelve { cuerpo, activar, ajuste, rotular }: activar mide y dibuja (una sola vez); rotular({ a, b }) agrega un texto al nombre de cada curva
// (con medidas: rotular({ id: { a, b } }), uno por medida).
export function curvas(op) {
  // (ordenados y sin repetir: la curva une los puntos en este orden)
  op = { ...op, puntos: [...new Set(op.puntos)].sort((a, b) => a - b) };
  const maxReal = op.maxReal ?? MAX_REAL;
  const maxProyeccion = Math.max(...op.rangos.map((r) => Number(r[0])));
  const claves = Object.keys(op.series);
  // la medida elegida (con "medidas") y lo que trae: ejeY, unidad, explicacion, aria
  const medidas = op.medidas || null;
  let medida = medidas ? medidas[0] : null;
  const de = (campo) => (medida && medida[campo] != null ? medida[campo] : op[campo]);
  const memo = new Map();
  const medirEn = (clave, n) => {
    const llave = `${medida ? medida.id : ''}|${clave}|${n}`;
    if (!memo.has(llave)) memo.set(llave, op.series[clave].medir(n, medida ? medida.id : undefined));
    return memo.get(llave);
  };

  const cuerpo = nodo('div', 'grafico-cuerpo');
  const estado = nodo('p', 'comparar-nota');
  const resultado = nodo('div', 'grafico-resultado');
  const mando = nodo('div', 'comparar-mando');
  const selRango = nodo('select', 'desplegable');
  for (const [v, t] of op.rangos) selRango.appendChild(Object.assign(nodo('option', null, t), { value: String(v) }));
  const selEscala = nodo('select', 'desplegable');
  for (const [v, t] of [['lineal', 'Escala lineal'], ['log', 'Escala logarítmica (los dos ejes)']]) selEscala.appendChild(Object.assign(nodo('option', null, t), { value: v }));
  const selMedida = nodo('select', 'desplegable');
  for (const m of medidas || []) selMedida.appendChild(Object.assign(nodo('option', null, m.titulo), { value: m.id }));
  for (const [t, s] of [...(medidas ? [['Medida ', selMedida]] : []), ['Rango ', selRango], ['Escala ', selEscala]]) {
    const et = nodo('label', 'grafico-selector');
    et.append(t, s);
    mando.appendChild(et);
  }
  const ampliarBoton = nodo('button', 'grafico-ampliar');
  ampliarBoton.type = 'button';
  mando.appendChild(ampliarBoton);
  const dibujo = nodo('div', 'grafico-dibujo');
  const barra = nodo('div', 'grafico-barra');
  const deslizador = nodo('input');
  deslizador.type = 'range';
  deslizador.min = '0';
  deslizador.max = '1000';
  deslizador.value = op.inicial ? String(Math.round((1000 * Math.log10(op.inicial)) / Math.log10(maxProyeccion))) : '500';
  deslizador.setAttribute('aria-label', op.ejeX);
  const lectura = nodo('p', 'grafico-lectura');
  barra.append(nodo('label', null, `Elija ${op.variable}: `), deslizador);
  const nota = nodo('p', 'comparar-nota', op.nota || '');
  cuerpo.append(estado, resultado, mando, dibujo, barra, lectura, nota);

  let medidos = null; // { a: [[n, y]], b: [[n, y]] } (de la medida elegida)
  let ajuste = null; // { a, b }
  const porMedida = new Map(); // id de la medida -> { medidos, ajuste }, ya medidos
  let extras = {}; // lo que se agrega al nombre de cada curva (ver rotular)
  const extrasPorMedida = {};
  const nDe = (s) => Math.max(1, Math.round(10 ** ((Number(s) / 1000) * Math.log10(maxProyeccion))));

  const maxRealDe = (c) => op.series[c].maxReal ?? maxReal;
  // lo que cuesta cada curva con ese tamaño, y si es medido (v.medido[c])
  const valorEn = (n) => {
    const v = { medido: {} };
    for (const c of claves) {
      v.medido[c] = n <= maxRealDe(c);
      v[c] = v.medido[c] ? medirEn(c, n) : Math.max(0, ajuste[c].pred(n));
    }
    return v;
  };

  function dibujar() {
    const xmax = Number(selRango.value);
    const log = selEscala.value === 'log';
    const n = nDe(deslizador.value);
    const aqui = valorEn(n);
    const ptsMedidos = (c) => medidos[c].filter((p) => p[0] <= xmax);
    const proy = (c) => {
      const desde = maxRealDe(c);
      if (xmax <= desde) return [];
      const salida = [];
      for (let i = 0; i <= 80; i++) {
        const x = desde * (xmax / desde) ** (i / 80);
        salida.push([x, Math.max(0, ajuste[c].pred(x))]);
      }
      return salida;
    };
    const todos = claves.flatMap((c) => [...ptsMedidos(c), ...proy(c)]).map((p) => p[1]);
    const ymaxDatos = Math.max(1, ...todos);
    // (lineal: el tope es el multiplo de un paso "redondo" que deja un poco de aire arriba; logaritmica: la potencia de 10 que sigue)
    const paso = nice(Math.max(5, ymaxDatos * 1.02) / 5);
    const yTope = log ? 10 ** Math.ceil(Math.log10(ymaxDatos)) : Math.ceil((ymaxDatos * 1.02) / paso) * paso;
    const { ancho: anchoTotal, alto } = medidaDelDibujo();
    const w = anchoTotal - M.izq - M.der;
    const h = alto - M.arriba - M.abajo;
    const px = (x) => M.izq + (log ? Math.log10(Math.max(1, x)) / Math.log10(xmax) : x / xmax) * w;
    const py = (y) => M.arriba + h - (log ? Math.log10(Math.max(1, y)) / Math.log10(yTope) : y / yTope) * h;
    const s = svg('svg', { viewBox: `0 0 ${anchoTotal} ${alto}`, class: 'grafico-svg', role: 'img', 'aria-label': de('aria') });
    // ejes y marcas (en el eje horizontal lineal, un paso "redondo" que entre unas cinco veces)
    const pasoX = nice(xmax / 5);
    const xs = log ? Array.from({ length: Math.floor(Math.log10(xmax)) + 1 }, (_, i) => 10 ** i) : Array.from({ length: Math.floor(xmax / pasoX + 1e-9) + 1 }, (_, i) => pasoX * i);
    const ys = log ? Array.from({ length: Math.round(Math.log10(yTope)) + 1 }, (_, i) => 10 ** i) : Array.from({ length: Math.round(yTope / paso) + 1 }, (_, i) => paso * i);
    for (const y of ys) {
      s.appendChild(svg('line', { x1: M.izq, x2: M.izq + w, y1: py(y), y2: py(y), class: 'grafico-guia' }));
      s.appendChild(svg('text', { x: M.izq - 6, y: py(y) + 4, class: 'grafico-marca', 'text-anchor': 'end' }, miles(y)));
    }
    for (const x of xs) {
      s.appendChild(svg('line', { x1: px(x), x2: px(x), y1: M.arriba, y2: M.arriba + h, class: 'grafico-guia' }));
      s.appendChild(svg('text', { x: px(x), y: M.arriba + h + 16, class: 'grafico-marca', 'text-anchor': 'middle' }, miles(x)));
    }
    s.appendChild(svg('rect', { x: M.izq, y: M.arriba, width: w, height: h, class: 'grafico-marco' }));
    s.appendChild(svg('text', { x: M.izq + w / 2, y: alto - 6, class: 'grafico-eje', 'text-anchor': 'middle' }, op.ejeX));
    s.appendChild(svg('text', { x: 14, y: M.arriba + h / 2, class: 'grafico-eje', 'text-anchor': 'middle', transform: `rotate(-90 14 ${M.arriba + h / 2})` }, de('ejeY')));
    // las curvas
    const rotulos = [];
    for (const c of claves) {
      const medidosC = ptsMedidos(c);
      s.appendChild(svg('polyline', { points: medidosC.map((p) => `${px(p[0])},${py(p[1])}`).join(' '), class: `grafico-curva grafico-serie-${c}` }));
      const pr = proy(c);
      if (pr.length) s.appendChild(svg('polyline', { points: pr.map((p) => `${px(p[0])},${py(p[1])}`).join(' '), class: `grafico-curva grafico-proy grafico-serie-${c}` }));
      for (const p of medidosC) s.appendChild(svg('circle', { cx: px(p[0]), cy: py(p[1]), r: 3, class: `grafico-punto grafico-serie-${c}` }));
      const fin = pr.length ? pr[pr.length - 1] : medidosC[medidosC.length - 1];
      // el nombre y, despues de responder, el orden: en una linea si entra a la derecha del dibujo; si no, el orden abajo
      const x = px(fin[0]) + 6;
      const enUna = op.series[c].titulo + (extras[c] ? ` · ${extras[c]}` : '');
      const lineas = extras[c] && enUna.length * ANCHO_LETRA_ROTULO > anchoTotal - x - 2 ? [op.series[c].titulo, extras[c]] : [enUna];
      // (en dos lineas, las dos arriba del final de la curva: la de abajo no tapa su punto)
      rotulos.push({ c, x, y: Math.max(M.arriba + 11, py(fin[1]) - 9 - 14 * (lineas.length - 1)), lineas });
    }
    // los nombres de las curvas que terminan cerca, separados (de abajo hacia arriba, sin que se pisen sus lineas)
    const deAbajo = [...rotulos].sort((a, b) => b.y - a.y);
    for (let i = 1; i < deAbajo.length; i++) {
      const alto = deAbajo[i].lineas.length * 14;
      if (Math.abs(deAbajo[i].x - deAbajo[i - 1].x) < 80 && deAbajo[i - 1].y - deAbajo[i].y < alto) deAbajo[i].y = deAbajo[i - 1].y - alto;
    }
    for (const r of rotulos) {
      const t = svg('text', { x: r.x, y: r.y, class: `grafico-rotulo grafico-serie-${r.c}` });
      r.lineas.forEach((l, i) => t.appendChild(svg('tspan', { x: r.x, dy: i ? 14 : 0 }, l)));
      s.appendChild(t);
    }
    // la marca del tamaño elegido
    if (n <= xmax) {
      s.appendChild(svg('line', { x1: px(n), x2: px(n), y1: M.arriba, y2: M.arriba + h, class: 'grafico-n' }));
      for (const c of claves) s.appendChild(svg('circle', { cx: px(n), cy: py(aqui[c]), r: 5, class: `grafico-marca-n grafico-serie-${c}` }));
    }
    dibujo.replaceChildren(s);
    const unidad = de('unidad');
    const cuenta = (v) => `${miles(v)} ${Math.round(v) === 1 ? unidad[0] : unidad[1]}`;
    lectura.replaceChildren();
    const l1 = nodo('strong', null, `${op.variable} = ${miles(n)}: `);
    const partes = claves.map((c) => `${op.series[c].titulo} ${aqui.medido[c] ? '' : '≈ '}${cuenta(aqui[c])}`);
    const medidas = claves.filter((c) => aqui.medido[c]).length;
    const origen =
      medidas === claves.length ? '(medido corriendo los programas)' : medidas ? '(≈: proyección, ya no se corre; lo demás, medido)' : '(proyección: ya no se corre, se extiende la curva)';
    lectura.append(l1, `${partes.join(' · ')} `, nodo('span', 'grafico-origen', origen));
    if (n > xmax) lectura.append(nodo('span', 'grafico-origen', ' — fuera del rango que se ve: cambie el rango para verlo.'));
  }

  let listo = false;
  // mide la medida elegida (la primera vez que se la elige) y dibuja
  async function medirYDibujar() {
    const id = medida ? medida.id : '';
    if (!porMedida.has(id)) {
      estado.textContent = `Corriendo los programas con distintos ${op.variable}…`;
      selMedida.disabled = true;
      const nuevos = Object.fromEntries(claves.map((c) => [c, []]));
      for (const n of op.puntos) {
        for (const c of claves) if (n <= maxRealDe(c)) nuevos[c].push([n, medirEn(c, n)]);
        await new Promise((r) => setTimeout(r, 0));
      }
      porMedida.set(id, { medidos: nuevos, ajuste: Object.fromEntries(claves.map((c) => [c, ajustar(nuevos[c])])) });
      selMedida.disabled = false;
    }
    ({ medidos, ajuste } = porMedida.get(id));
    extras = medidas ? extrasPorMedida[id] || {} : extras;
    estado.textContent = de('explicacion');
    dibujar();
  }
  async function activar() {
    if (listo) return;
    listo = true;
    await medirYDibujar();
  }
  const redibujar = () => listo && medidos && ajuste && dibujar();
  selMedida.addEventListener('change', () => {
    medida = medidas.find((m) => m.id === selMedida.value);
    if (listo) medirYDibujar();
  });

  // ---- toda la pantalla, como el reproductor: la del navegador donde se puede y, si no (el iPhone), una capa sobre la pagina. Entran los
  // selectores, el dibujo, el deslizador y lo que se lee en el; las notas quedan afuera, para dejarle el lugar al dibujo, que ocupa el alto
  // libre sin deformarse (el svg conserva sus proporciones). En un telefono, apaisado donde el navegador lo permite.
  let ampliado = false;
  let usoPantallaCompleta = false;
  // Ampliado, el dibujo toma la proporcion del lugar libre: asi lo llena y las letras crecen con el ancho. El ancho del dibujo (en sus
  // unidades) es el de siempre, salvo en una pantalla angosta (un telefono vertical), donde baja hasta 420 para que las letras no se
  // achiquen tanto. En la pagina, la medida de siempre.
  function medidaDelDibujo() {
    if (!ampliado) return { ancho: ANCHO, alto: ALTO };
    const estilo = getComputedStyle(dibujo);
    const libreX = dibujo.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    const libreY = dibujo.clientHeight - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom);
    if (libreX <= 0 || libreY <= 0) return { ancho: ANCHO, alto: ALTO };
    const ancho = Math.round(Math.min(ANCHO, Math.max(420, libreX)));
    return { ancho, alto: Math.max(220, Math.round((ancho * libreY) / libreX)) };
  }
  // despues de que el navegador acomoda la capa (o la pantalla completa), con su tamaño nuevo
  const redibujarAlAcomodar = () => requestAnimationFrame(() => requestAnimationFrame(redibujar));
  const rotularAmpliar = () => {
    const icono = nodo('span', 'grafico-ampliar-icono');
    icono.innerHTML = iconoSvg(ampliado ? 'cerrar' : 'ampliar');
    icono.setAttribute('aria-hidden', 'true');
    ampliarBoton.replaceChildren(icono, ampliado ? 'Cerrar' : 'Ampliar');
    const ayuda = ampliado ? 'Salir de la pantalla completa (Esc)' : 'Ver el gráfico en toda la pantalla';
    ampliarBoton.title = ayuda;
    ampliarBoton.setAttribute('aria-label', ayuda);
  };
  rotularAmpliar();
  function ampliar(si) {
    if (si === ampliado) return;
    ampliado = si;
    cuerpo.classList.toggle('grafico-ampliado', si);
    document.documentElement.classList.toggle('grafico-sin-scroll', si);
    rotularAmpliar();
    redibujarAlAcomodar();
    if (si) {
      if (cuerpo.requestFullscreen) {
        cuerpo
          .requestFullscreen()
          .then(() => {
            usoPantallaCompleta = true;
            if (window.innerWidth < 900 && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
          })
          .catch(() => {});
      }
    } else {
      if (usoPantallaCompleta && document.fullscreenElement === cuerpo) document.exitFullscreen().catch(() => {});
      usoPantallaCompleta = false;
      try {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (e) {
        // sin control de orientacion
      }
    }
    ampliarBoton.focus();
  }
  ampliarBoton.addEventListener('click', () => ampliar(!ampliado));
  // Esc: el navegador sale de su pantalla completa solo (y avisa con fullscreenchange); la capa se cierra aca
  cuerpo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && ampliado) ampliar(false);
  });
  const alCambiarPantallaCompleta = () => {
    if (!cuerpo.isConnected) {
      document.removeEventListener('fullscreenchange', alCambiarPantallaCompleta);
      return;
    }
    if (ampliado && usoPantallaCompleta && !document.fullscreenElement) {
      usoPantallaCompleta = false;
      ampliar(false);
    } else if (ampliado) redibujarAlAcomodar();
  };
  document.addEventListener('fullscreenchange', alCambiarPantallaCompleta);
  window.addEventListener('resize', () => {
    if (ampliado && cuerpo.isConnected) redibujarAlAcomodar();
  });

  selRango.addEventListener('change', redibujar);
  selEscala.addEventListener('change', redibujar);
  let espera = null;
  deslizador.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(redibujar, 40);
  });
  return {
    cuerpo,
    resultado,
    ampliar,
    activar,
    ajuste: () => ajuste,
    rotular(textos) {
      if (medidas) {
        for (const [id, t] of Object.entries(textos)) extrasPorMedida[id] = { ...(extrasPorMedida[id] || {}), ...t };
        extras = extrasPorMedida[medida.id] || {};
      } else Object.assign(extras, textos);
      redibujar();
    },
  };
}

// ----------------------------------------------------------------- comparar.html

function medir(def, motor, analizador, programa, n) {
  const codigo = `${programa.codigo.join('\n').replaceAll('{n}', n).replaceAll('{k}', n - 1)}\n`;
  const linea = codigo.split('\n').findIndex((l) => l.includes(programa.medirDesde || def.grafico.medirDesde)) + 1;
  const r = motor.ejecutar(analizador, codigo, { contar: { desde: linea } });
  if (r.error) throw new Error(`"${programa.titulo}" con n = ${n}: ${r.error.mensaje || r.error.codigo}`);
  return r.conteo.accesos;
}

export function grafico(def, { analizador, motor }) {
  const g = def.grafico;
  const raiz = nodo('div', 'grafico');
  raiz.appendChild(nodo('p', 'comparar-intro', g.intro));

  // ---- la prediccion, antes de ver
  const OPCIONES = [
    ['constante', 'No cambia con n: siempre hace más o menos lo mismo'],
    ['lineal', 'Crece parejo con n: al doble de elementos, el doble de accesos'],
    ['mas', 'Crece más rápido que n'],
  ];
  const respuestas = {};
  const prediccion = nodo('div', 'grafico-prediccion');
  prediccion.appendChild(nodo('h3', null, 'Antes de verlo: ¿qué espera?'));
  for (const clave of ['a', 'b']) {
    const caja = nodo('fieldset', 'grafico-pregunta');
    caja.appendChild(nodo('legend', null, g.preguntas[clave]));
    for (const [valor, texto] of OPCIONES) {
      const et = nodo('label');
      const radio = nodo('input');
      radio.type = 'radio';
      radio.name = `prediccion-${clave}`;
      radio.addEventListener('change', () => (respuestas[clave] = valor));
      et.append(radio, ` ${texto}`);
      caja.appendChild(et);
    }
    prediccion.appendChild(caja);
  }
  const ver = nodo('button', null, 'Ver el gráfico');
  ver.type = 'button';
  prediccion.append(ver, nodo('p', 'comparar-nota', 'Puede dejar las preguntas sin responder: el gráfico se ve igual.'));

  // ---- el grafico
  const dibujo = curvas({
    series: {
      a: { titulo: def.a.titulo, medir: (n) => medir(def, motor, analizador, g.programas.a, n) },
      b: { titulo: def.b.titulo, medir: (n) => medir(def, motor, analizador, g.programas.b, n) },
    },
    puntos: PUNTOS,
    maxReal: MAX_REAL,
    rangos: [
      [MAX_REAL, 'Hasta n = 1000 (medido)'],
      [MAX_PROYECCION, 'Hasta n = 1.000.000 (con proyección)'],
    ],
    variable: 'n',
    ejeX: 'n (cantidad de elementos)',
    ejeY: 'accesos contados (no segundos)',
    aria: 'Gráfico de accesos contra n, para el arreglo y para la lista',
    unidad: ['acceso', 'accesos'],
    nota: g.nota,
    explicacion:
      'Líneas llenas y puntos: medido corriendo los programas. Línea punteada: proyección, extendiendo lo medido. Cuenta accesos a la memoria de los datos, no segundos: en una computadora real también influye la memoria caché, que aquí no se simula.',
  });
  const cuerpo = dibujo.cuerpo;
  cuerpo.hidden = true;
  raiz.append(prediccion, cuerpo);

  function resumen() {
    const ajuste = dibujo.ajuste();
    dibujo.resultado.replaceChildren();
    for (const c of ['a', 'b']) {
      const titulo = c === 'a' ? def.a.titulo : def.b.titulo;
      const m = ajuste[c];
      const real = m.id === 'constante' ? 'constante' : m.id === 'lineal' ? 'lineal' : m.id === 'log' ? null : 'mas';
      let texto = `${titulo}: el costo ${m.frase} (modelo ${m.nombre}).`;
      if (respuestas[c]) texto += respuestas[c] === real ? ' Su predicción acertó.' : ` Usted esperaba otra cosa: ${OPCIONES.find((o) => o[0] === respuestas[c])[1].toLowerCase()}.`;
      dibujo.resultado.appendChild(nodo('p', null, texto));
    }
  }

  async function activar() {
    cuerpo.hidden = false;
    await dibujo.activar();
    resumen();
  }
  ver.addEventListener('click', () => {
    ver.disabled = true;
    activar().catch((e) => {
      cuerpo.querySelector('.comparar-nota').textContent = `No se pudo armar el gráfico: ${e.message}`;
      console.error(e);
    });
  });
  return { raiz, activar };
}

// ----------------------------------------------------------------- una consigna

// El "grafico" de una consigna: cuantas llamadas hace cada version de una funcion recursiva segun uno de sus parametros.
//   { "intro": "...", "variable": "e", "maxReal": 150, "inicial": 16,
//     "rangos": [[150, "Hasta e = 150 (medido)"], [1024, "Hasta e = 1024 (con proyección)"]],
//     "series": { "a": { "titulo": "lineal", "funcion": "potencia", "programa": "...main que llama con {e}...", "orden": "O(e)" }, "b": ... } }
// Cada programa se corre en el motor con la opcion contarLlamadas: lo que se mide es cuantas llamadas hizo la primera invocacion. El limite de
// la pila del motor (200 llamadas anidadas) es el que pone maxReal: mas alla, proyeccion. Una serie con pocas llamadas anidadas (la que divide
// por dos) puede traer su propio maxReal, mas alto; "puntos" agrega tamaños a medir (1024). "orden" es lo que rotular suma despues de responder.
// Que se mide: "medida" (una) o "medidas" (varias, con un selector; la primera es la que se ve al empezar):
//   llamadas  (la de siempre) cuantas llamadas hizo la primera invocacion de la funcion (la opcion contarLlamadas del motor)
//   pasos     los pasos que ejecuto el programa entero (cada sentencia, una): una medida del tiempo que sirve tambien para un ciclo,
//             que hace una sola llamada
//   memoria   lo mas que ocupo la pila a la vez, en bytes (la opcion medirMemoria del motor): las variables de todos los marcos abiertos,
//             las de main incluidas (un arreglo de main cuenta: que su tamaño dependa de la variable, "int memo[{n} + 1]")
// Con varias medidas, el "orden" de cada serie trae uno por medida: { "pasos": "exponencial", "memoria": "O(n)" }.
const MEDIDAS = {
  llamadas: {
    titulo: 'Llamadas',
    ejeY: 'llamadas contadas',
    unidad: ['llamada', 'llamadas'],
    nombre: 'llamadas',
    explicacion: 'Líneas llenas y puntos: medido corriendo los programas. Línea punteada: proyección, extendiendo lo medido (el motor no sigue más de 200 llamadas anidadas).',
  },
  pasos: {
    titulo: 'Tiempo (pasos ejecutados)',
    ejeY: 'pasos ejecutados',
    unidad: ['paso', 'pasos'],
    nombre: 'los pasos ejecutados',
    explicacion: 'Líneas llenas y puntos: medido corriendo los programas (cada sentencia que se ejecuta cuenta un paso: mide cómo crece el tiempo, no el tiempo real). Línea punteada: proyección, extendiendo lo medido.',
  },
  memoria: {
    titulo: 'Memoria (bytes en la pila)',
    ejeY: 'bytes en la pila (lo más a la vez)',
    unidad: ['byte', 'bytes'],
    nombre: 'la memoria de la pila',
    explicacion: 'Líneas llenas y puntos: medido corriendo los programas (los bytes de las variables de todas las llamadas abiertas a la vez, las de main incluidas). Línea punteada: proyección, extendiendo lo medido.',
  },
};

export function graficoDeLlamadas(def, { analizador, motor }) {
  const raiz = nodo('div', 'grafico');
  if (def.intro) raiz.appendChild(nodo('p', 'comparar-intro', def.intro));
  const ids = def.medidas || [def.medida || 'llamadas'];
  const medir = (serie, n, id) => {
    const codigo = serie.programa.replaceAll(`{${def.variable}}`, String(n));
    const opciones = id === 'memoria' ? { medirMemoria: true } : id === 'pasos' ? {} : { contarLlamadas: serie.funcion };
    const r = motor.ejecutar(analizador, codigo, opciones);
    if (r.error) throw new Error(`"${serie.titulo}" con ${def.variable} = ${n}: ${r.error.mensaje || r.error.codigo}`);
    return id === 'memoria' ? r.memoriaMaxima : id === 'pasos' ? r.pasos : (r.invocaciones[0]?.llamadas ?? 0);
  };
  const titulos = Object.values(def.series).map((s) => s.titulo).join(' y ');
  const medidas = ids.map((id) => ({ id, ...MEDIDAS[id], aria: `Gráfico de ${MEDIDAS[id].nombre} contra ${def.variable}, para ${titulos}` }));
  const dibujo = curvas({
    series: Object.fromEntries(Object.entries(def.series).map(([c, s]) => [c, { titulo: s.titulo, maxReal: s.maxReal, medir: (n, id) => medir(s, n, id || ids[0]) }])),
    puntos: [...PUNTOS, ...(def.puntos || [])],
    maxReal: def.maxReal,
    rangos: def.rangos,
    variable: def.variable,
    inicial: def.inicial,
    ejeX: def.ejeX || def.variable,
    ...(medidas.length > 1 ? { medidas } : { ejeY: medidas[0].ejeY, unidad: medidas[0].unidad, explicacion: medidas[0].explicacion, aria: medidas[0].aria }),
  });
  raiz.appendChild(dibujo.cuerpo);
  const ordenDe = (s, id) => (s.orden && typeof s.orden === 'object' ? s.orden[id] : s.orden);
  return {
    raiz,
    activar: dibujo.activar,
    // despues de responder: cada curva con su orden
    conOrdenes: () =>
      dibujo.rotular(
        medidas.length > 1
          ? Object.fromEntries(ids.map((id) => [id, Object.fromEntries(Object.entries(def.series).map(([c, s]) => [c, ordenDe(s, id)]))]))
          : Object.fromEntries(Object.entries(def.series).map(([c, s]) => [c, ordenDe(s, ids[0])])),
      ),
  };
}
