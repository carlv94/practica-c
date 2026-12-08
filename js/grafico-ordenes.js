// La grafica de "la escalera de ordenes": una curva por orden, con n en el eje horizontal y las operaciones en el vertical.
// Los ejes son lineales y el rango es chico a proposito: asi las tres de abajo se distinguen y las otras se van por arriba.
// En una lectura se pide con un renglon {{grafico-ordenes}}.

const SVG = 'http://www.w3.org/2000/svg';
const N_MAXIMO = 20;
const TOPE = 50; // operaciones
const IZQUIERDA = 34;
const DERECHA = 305;
const ARRIBA = 28;
const ABAJO = 262;

const x = (n) => IZQUIERDA + (n / N_MAXIMO) * (DERECHA - IZQUIERDA);
const y = (v) => ABAJO - (v / TOPE) * (ABAJO - ARRIBA);

// "rotulo": de que lado del final de la curva va el nombre (a la derecha, o arriba si la curva se sale por el tope).
export const ORDENES = [
  { nombre: 'O(1)', clase: 'constante', f: () => 1, rotulo: 'derecha' },
  { nombre: 'O(log n)', clase: 'logaritmico', f: (n) => Math.log2(n), rotulo: 'derecha' },
  { nombre: 'O(n)', clase: 'lineal', f: (n) => n, rotulo: 'derecha' },
  { nombre: 'O(n log n)', clase: 'nlogn', f: (n) => n * Math.log2(n), rotulo: 'arriba-medio' },
  { nombre: 'O(n²)', clase: 'cuadratico', f: (n) => n * n, rotulo: 'arriba-despues' },
  { nombre: 'O(2ⁿ)', clase: 'exponencial', f: (n) => 2 ** n, rotulo: 'arriba-antes' },
];

function pieza(etiqueta, atributos, texto) {
  const e = document.createElementNS(SVG, etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) e.setAttribute(nombre, String(valor));
  if (texto != null) e.textContent = texto;
  return e;
}

// Los puntos de una curva desde n = 1 hasta N_MAXIMO, o hasta donde llega al tope.
function puntosDe(f) {
  const puntos = [];
  for (let n = 1; n <= N_MAXIMO; n += 0.25) {
    if (f(n) <= TOPE) {
      puntos.push([n, f(n)]);
      continue;
    }
    // el punto justo donde cruza el tope
    let [desde, hasta] = [n - 0.25, n];
    for (let k = 0; k < 20; k++) {
      const medio = (desde + hasta) / 2;
      if (f(medio) > TOPE) hasta = medio;
      else desde = medio;
    }
    puntos.push([desde, TOPE]);
    break;
  }
  return puntos;
}

export function graficoDeOrdenes() {
  const svg = pieza('svg', {
    viewBox: '0 0 370 296',
    role: 'img',
    'aria-label': 'Gráfica de cómo crecen O(1), O(log n), O(n), O(n log n), O(n²) y O(2ⁿ) al aumentar n.',
  });

  for (let v = 0; v <= TOPE; v += 10) {
    svg.append(pieza('line', { class: 'ordenes-guia', x1: IZQUIERDA, y1: y(v), x2: DERECHA, y2: y(v) }));
    svg.append(pieza('text', { class: 'ordenes-marca', x: IZQUIERDA - 5, y: y(v) + 4, 'text-anchor': 'end' }, v));
  }
  for (let n = 0; n <= N_MAXIMO; n += 5) {
    svg.append(pieza('text', { class: 'ordenes-marca', x: x(n), y: ABAJO + 15, 'text-anchor': 'middle' }, n));
  }
  svg.append(pieza('line', { class: 'ordenes-eje', x1: IZQUIERDA, y1: ARRIBA, x2: IZQUIERDA, y2: ABAJO }));
  svg.append(pieza('line', { class: 'ordenes-eje', x1: IZQUIERDA, y1: ABAJO, x2: DERECHA, y2: ABAJO }));
  svg.append(pieza('text', { class: 'ordenes-marca', x: (IZQUIERDA + DERECHA) / 2, y: ABAJO + 30, 'text-anchor': 'middle' }, 'n (cantidad de datos)'));
  svg.append(pieza('text', { class: 'ordenes-marca', x: 2, y: 11 }, 'operaciones'));

  for (const orden of ORDENES) {
    const puntos = puntosDe(orden.f);
    const trazo = puntos.map(([n, v], k) => `${k ? 'L' : 'M'}${x(n).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
    svg.append(pieza('path', { class: `ordenes-curva ordenes-${orden.clase}`, d: trazo }));
    const [n, v] = puntos[puntos.length - 1];
    const lugar =
      orden.rotulo === 'derecha'
        ? { x: x(n) + 5, y: y(v) + 4, 'text-anchor': 'start' }
        : orden.rotulo === 'arriba-antes'
          ? { x: x(n) + 3, y: ARRIBA - 6, 'text-anchor': 'end' }
          : { x: x(n) - 3, y: ARRIBA - 6, 'text-anchor': orden.rotulo === 'arriba-medio' ? 'middle' : 'start' };
    svg.append(pieza('text', { class: `ordenes-nombre ordenes-${orden.clase}`, ...lugar }, orden.nombre));
  }

  const caja = document.createElement('figure');
  caja.className = 'grafico-ordenes';
  caja.appendChild(svg);
  return caja;
}
