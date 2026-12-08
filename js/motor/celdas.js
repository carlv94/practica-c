// La pestana "Memoria en celdas" del paso a paso: la matriz de matriz.js en el
// paso que se esta viendo y, arriba, cuantos bytes del montículo siguen
// reservados y cuantos de ellos ya no tienen quien los senale.

import { dibujarMemoria, reservasDe, tocadas } from './matriz.js';

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// Los bloques a los que se llega desde las variables, siguiendo punteros.
function alcanzables(reservas) {
  const porId = new Map(reservas.map((x) => [x.id, x]));
  const vistos = new Set();
  const seguir = (x) => {
    for (const h of x.celdas) {
      if (h.v.k !== 'ptr') continue;
      const destino = porId.get(h.v.a);
      if (!destino || destino.region !== 'monticulo' || vistos.has(destino.id)) continue;
      vistos.add(destino.id);
      seguir(destino);
    }
  };
  reservas.filter((x) => x.region !== 'monticulo').forEach(seguir);
  return vistos;
}

// Un bloque esta perdido cuando, desde ese paso y hasta el final, no se llega a
// el (asi no se marca el que devuelve una funcion antes de que se lo guarde).
function perdidosPorPaso(fotos) {
  const despues = new Set();
  const salida = new Array(fotos.length);
  for (let i = fotos.length - 1; i >= 0; i--) {
    for (const id of alcanzables(fotos[i])) despues.add(id);
    salida[i] = new Set(fotos[i].filter((x) => x.region === 'monticulo' && x.vivo && !despues.has(x.id)).map((x) => x.id));
  }
  return salida;
}

// De los bloques liberados, los que todavia no se volvieron a ocupar.
function sinPisar(reservas) {
  const bloques = reservas.filter((x) => x.region === 'monticulo');
  const pisa = (a, b) => a.dir < b.dir + b.tam && b.dir < a.dir + a.tam;
  return reservas.filter((x) => x.vivo || x.region !== 'monticulo' || !bloques.some((y) => y !== x && (y.vivo || y.id > x.id) && pisa(x, y)));
}

// La eleccion de "asignacion dispersa" se recuerda; por defecto, apagada.
const GUARDADO = 'celdas-dispersa';
export const quiereDispersa = () => {
  try {
    return localStorage.getItem(GUARDADO) === 'si';
  } catch {
    return false;
  }
};

// "ejecutarCon(dispersa)" devuelve la traza del mismo programa con esa forma de
// reservar. Reemplaza el contenido de "traza" (la que tiene el reproductor): los
// pasos son los mismos, cambian las direcciones. Despues llama a "repintar".
export function crearCeldas(traza, { ejecutarCon = null, dispersa = false } = {}) {
  let fotos;
  let perdidos;
  let fines;
  const calcular = () => {
    fotos = traza.map(reservasDe);
    perdidos = perdidosPorPaso(fotos);
    fines = {};
    for (const reservas of fotos) for (const x of reservas) fines[x.region] = Math.max(fines[x.region] || 0, x.dir + x.tam);
  };
  calcular();

  const raiz = nodo('div', 'mem-vista');
  const contador = nodo('div', 'mem-contador');
  const matrices = nodo('div', 'mem-matrices');
  const vista = { raiz, mostrar, repintar: null };
  raiz.append(contador, matrices);

  if (ejecutarCon) {
    const opcion = nodo('label', 'mem-opcion');
    const caja = nodo('input');
    caja.type = 'checkbox';
    caja.checked = dispersa;
    caja.addEventListener('change', () => {
      try {
        localStorage.setItem(GUARDADO, caja.checked ? 'si' : 'no');
      } catch {
        // sin lugar donde guardar: vale mientras este abierto
      }
      const nueva = ejecutarCon(caja.checked);
      traza.splice(0, traza.length, ...nueva);
      calcular();
      vista.repintar?.();
    });
    opcion.append(caja, ' Asignación dispersa de memoria');
    const nota = nodo('p', 'mem-aclaracion');
    nota.append('Dónde queda cada bloque lo decide ', nodo('code', null, 'malloc'), ': el programa no puede contar con ninguna ubicación.');
    raiz.append(opcion, nota);
  }

  function mostrar(paso) {
    const t = tocadas(traza[paso], true);
    t.res = sinPisar(t.res);
    t.perdidos = perdidos[paso];
    t.siempre = true;
    dibujarMemoria(matrices, t, fines);
    const vivos = fotos[paso].filter((x) => x.region === 'monticulo' && x.vivo);
    const suma = (lista) => lista.reduce((n, x) => n + x.tam, 0);
    const dato = (bytes, que, clase) => {
      const d = nodo('div', clase);
      d.append(nodo('strong', null, String(bytes)), nodo('span', null, ' ' + que));
      return d;
    };
    contador.replaceChildren(
      dato(suma(vivos), 'bytes reservados sin liberar'),
      dato(suma(vivos.filter((x) => perdidos[paso].has(x.id))), 'bytes perdidos', 'mem-perdidos')
    );
  }
  return vista;
}
