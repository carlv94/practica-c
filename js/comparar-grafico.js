// El grafico de una comparacion (pestana "Gráfico" de comparar.html): cuantos accesos hace cada programa segun n (la cantidad de elementos).
//
// Hasta n = 1000 los numeros son reales: se corre cada programa en el motor (opcion "contar", sin traza) con ese n. Mas alla es una
// proyeccion: se ajusta a lo medido el modelo mas simple que lo explica (constante, lineal, n log n o cuadratico) y se lo extiende. El grafico
// cuenta accesos a la memoria, no segundos: el efecto de la memoria cache depende de la computadora y no se simula.
//
// (cada programa puede traer su propio medirDesde, si no empiezan en la misma linea.) El archivo de la comparacion trae "grafico": { intro, medirDesde, preguntas: { a, b }, programas: { a, b } }, con los programas
// armados por n: en su codigo, {n} es la cantidad de elementos y {k} la posicion que se busca (n - 1, la ultima).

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
  { id: 'lineal', nombre: 'lineal', t: (x) => x, frase: 'crece parejo con n' },
  { id: 'nlogn', nombre: 'n log n', t: (x) => x * Math.log2(x), frase: 'crece un poco más rápido que n' },
  { id: 'cuadratico', nombre: 'cuadrática', t: (x) => x * x, frase: 'crece mucho más rápido que n' },
];

export function ajustar(puntos) {
  const ys = puntos.map((p) => p[1]);
  const tope = Math.max(1, ...ys.map(Math.abs));
  const media = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const candidatos = MODELOS.map((m) => {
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

// ----------------------------------------------------------------- medir

function medir(def, motor, analizador, programa, n) {
  const codigo = `${programa.codigo.join('\n').replaceAll('{n}', n).replaceAll('{k}', n - 1)}\n`;
  const linea = codigo.split('\n').findIndex((l) => l.includes(programa.medirDesde || def.grafico.medirDesde)) + 1;
  const r = motor.ejecutar(analizador, codigo, { contar: { desde: linea } });
  if (r.error) throw new Error(`"${programa.titulo}" con n = ${n}: ${r.error.mensaje || r.error.codigo}`);
  return r.conteo.accesos;
}

// ----------------------------------------------------------------- el grafico

const ANCHO = 680;
const ALTO = 340;
const M = { izq: 66, der: 112, arriba: 14, abajo: 46 };

const nice = (v) => {
  const e = 10 ** Math.floor(Math.log10(v));
  const m = v / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e;
};

export function grafico(def, { analizador, motor }) {
  const g = def.grafico;
  const raiz = nodo('div', 'grafico');
  raiz.appendChild(nodo('p', 'comparar-intro', g.intro));
  const memo = new Map();
  const medirEn = (clave, n) => {
    const llave = `${clave}|${n}`;
    if (!memo.has(llave)) memo.set(llave, medir(def, motor, analizador, g.programas[clave], n));
    return memo.get(llave);
  };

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
  const cuerpo = nodo('div', 'grafico-cuerpo');
  cuerpo.hidden = true;
  const estado = nodo('p', 'comparar-nota');
  const resultado = nodo('div', 'grafico-resultado');
  const mando = nodo('div', 'comparar-mando');
  const selRango = nodo('select');
  for (const [v, t] of [['1000', 'Hasta n = 1000 (medido)'], [String(MAX_PROYECCION), 'Hasta n = 1.000.000 (con proyección)']]) selRango.appendChild(Object.assign(nodo('option', null, t), { value: v }));
  const selEscala = nodo('select');
  for (const [v, t] of [['lineal', 'Escala lineal'], ['log', 'Escala logarítmica (los dos ejes)']]) selEscala.appendChild(Object.assign(nodo('option', null, t), { value: v }));
  for (const [t, s] of [['Rango ', selRango], ['Escala ', selEscala]]) {
    const et = nodo('label', 'grafico-selector');
    et.append(t, s);
    mando.appendChild(et);
  }
  const dibujo = nodo('div', 'grafico-dibujo');
  const barra = nodo('div', 'grafico-barra');
  const deslizador = nodo('input');
  deslizador.type = 'range';
  deslizador.min = '0';
  deslizador.max = '1000';
  deslizador.value = '500';
  deslizador.setAttribute('aria-label', 'n, la cantidad de elementos');
  const lectura = nodo('p', 'grafico-lectura');
  barra.append(nodo('label', null, 'Elija n: '), deslizador);
  const nota = nodo('p', 'comparar-nota', g.nota || '');
  cuerpo.append(estado, resultado, mando, dibujo, barra, lectura, nota);
  raiz.append(prediccion, cuerpo);

  let medidos = null; // { a: [[n, y]], b: [[n, y]] }
  let ajuste = null; // { a, b }
  const nDe = (s) => Math.max(1, Math.round(10 ** ((Number(s) / 1000) * Math.log10(MAX_PROYECCION))));

  const valorEn = (n) => {
    if (n <= MAX_REAL) return { a: medirEn('a', n), b: medirEn('b', n), medido: true };
    return { a: Math.max(0, ajuste.a.pred(n)), b: Math.max(0, ajuste.b.pred(n)), medido: false };
  };

  function dibujar() {
    const xmax = Number(selRango.value);
    const log = selEscala.value === 'log';
    const n = nDe(deslizador.value);
    const aqui = valorEn(n);
    const ptsMedidos = (c) => medidos[c].filter((p) => p[0] <= xmax);
    const proy = (c) => {
      if (xmax <= MAX_REAL) return [];
      const salida = [];
      for (let i = 0; i <= 80; i++) {
        const x = MAX_REAL * (xmax / MAX_REAL) ** (i / 80);
        salida.push([x, Math.max(0, ajuste[c].pred(x))]);
      }
      return salida;
    };
    const todos = ['a', 'b'].flatMap((c) => [...ptsMedidos(c), ...proy(c)]).map((p) => p[1]);
    const ymaxDatos = Math.max(1, ...todos);
    // (lineal: el tope es el multiplo de un paso "redondo" que deja un poco de aire arriba; logaritmica: la potencia de 10 que sigue)
    const paso = nice(Math.max(5, ymaxDatos * 1.02) / 5);
    const yTope = log ? 10 ** Math.ceil(Math.log10(ymaxDatos)) : Math.ceil((ymaxDatos * 1.02) / paso) * paso;
    const w = ANCHO - M.izq - M.der;
    const h = ALTO - M.arriba - M.abajo;
    const px = (x) => M.izq + (log ? Math.log10(Math.max(1, x)) / Math.log10(xmax) : x / xmax) * w;
    const py = (y) => M.arriba + h - (log ? Math.log10(Math.max(1, y)) / Math.log10(yTope) : y / yTope) * h;
    const s = svg('svg', { viewBox: `0 0 ${ANCHO} ${ALTO}`, class: 'grafico-svg', role: 'img', 'aria-label': 'Gráfico de accesos contra n, para el arreglo y para la lista' });
    // ejes y marcas
    const xs = log ? Array.from({ length: Math.round(Math.log10(xmax)) + 1 }, (_, i) => 10 ** i) : Array.from({ length: 6 }, (_, i) => (xmax / 5) * i);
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
    s.appendChild(svg('text', { x: M.izq + w / 2, y: ALTO - 6, class: 'grafico-eje', 'text-anchor': 'middle' }, 'n (cantidad de elementos)'));
    s.appendChild(svg('text', { x: 14, y: M.arriba + h / 2, class: 'grafico-eje', 'text-anchor': 'middle', transform: `rotate(-90 14 ${M.arriba + h / 2})` }, 'accesos contados (no segundos)'));
    // las curvas
    for (const c of ['a', 'b']) {
      const medidosC = ptsMedidos(c);
      s.appendChild(svg('polyline', { points: medidosC.map((p) => `${px(p[0])},${py(p[1])}`).join(' '), class: `grafico-curva grafico-serie-${c}` }));
      const pr = proy(c);
      if (pr.length) s.appendChild(svg('polyline', { points: pr.map((p) => `${px(p[0])},${py(p[1])}`).join(' '), class: `grafico-curva grafico-proy grafico-serie-${c}` }));
      for (const p of medidosC) s.appendChild(svg('circle', { cx: px(p[0]), cy: py(p[1]), r: 3, class: `grafico-punto grafico-serie-${c}` }));
      const fin = pr.length ? pr[pr.length - 1] : medidosC[medidosC.length - 1];
      s.appendChild(svg('text', { x: px(fin[0]) + 6, y: Math.max(M.arriba + 11, py(fin[1]) - 9), class: `grafico-rotulo grafico-serie-${c}` }, c === 'a' ? def.a.titulo : def.b.titulo));
    }
    // la marca de n
    if (n <= xmax) {
      s.appendChild(svg('line', { x1: px(n), x2: px(n), y1: M.arriba, y2: M.arriba + h, class: 'grafico-n' }));
      for (const c of ['a', 'b']) s.appendChild(svg('circle', { cx: px(n), cy: py(aqui[c]), r: 5, class: `grafico-marca-n grafico-serie-${c}` }));
    }
    dibujo.replaceChildren(s);
    const cuenta = (v) => `${miles(v)} ${Math.round(v) === 1 ? 'acceso' : 'accesos'}`;
    lectura.replaceChildren();
    const l1 = nodo('strong', null, `n = ${miles(n)}: `);
    lectura.append(l1, `${def.a.titulo} ${aqui.medido ? '' : '≈ '}${cuenta(aqui.a)} · ${def.b.titulo} ${aqui.medido ? '' : '≈ '}${cuenta(aqui.b)} `, nodo('span', 'grafico-origen', aqui.medido ? '(medido corriendo los programas)' : '(proyección: ya no se corre, se extiende la curva)'));
    if (n > xmax) lectura.append(nodo('span', 'grafico-origen', ' — fuera del rango que se ve: cambie el rango para verlo.'));
  }

  function resumen() {
    resultado.replaceChildren();
    const lineas = [];
    for (const c of ['a', 'b']) {
      const titulo = c === 'a' ? def.a.titulo : def.b.titulo;
      const m = ajuste[c];
      const real = m.id === 'constante' ? 'constante' : m.id === 'lineal' ? 'lineal' : 'mas';
      let texto = `${titulo}: el costo ${m.frase} (modelo ${m.nombre}).`;
      if (respuestas[c]) texto += respuestas[c] === real ? ' Su predicción acertó.' : ` Usted esperaba otra cosa: ${OPCIONES.find((o) => o[0] === respuestas[c])[1].toLowerCase()}.`;
      lineas.push(texto);
    }
    for (const t of lineas) resultado.appendChild(nodo('p', null, t));
  }

  let listo = false;
  async function activar() {
    if (listo) return;
    listo = true;
    cuerpo.hidden = false;
    estado.textContent = 'Corriendo los programas con distintos n…';
    medidos = { a: [], b: [] };
    for (const n of PUNTOS) {
      for (const c of ['a', 'b']) medidos[c].push([n, medirEn(c, n)]);
      await new Promise((r) => setTimeout(r, 0));
    }
    ajuste = { a: ajustar(medidos.a), b: ajustar(medidos.b) };
    estado.textContent = 'Líneas llenas y puntos: medido corriendo los programas. Línea punteada: proyección, extendiendo lo medido. Cuenta accesos a la memoria de los datos, no segundos: en una computadora real también influye la memoria caché, que aquí no se simula.';
    resumen();
    dibujar();
  }
  ver.addEventListener('click', () => {
    ver.disabled = true;
    activar().catch((e) => {
      estado.textContent = `No se pudo armar el gráfico: ${e.message}`;
      console.error(e);
    });
  });
  const redibujar = () => listo && medidos && ajuste && dibujar();
  selRango.addEventListener('change', redibujar);
  selEscala.addEventListener('change', redibujar);
  let espera = null;
  deslizador.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(redibujar, 40);
  });
  return { raiz, activar };
}
