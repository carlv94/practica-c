// La pagina de entrada de Algoritmos y Estructuras de Datos (aed.html): los grupos de series de la materia y una tarjeta por cada comparacion de comparaciones/indice.json.
// Cada tarjeta de comparacion abre comparar.html#id. Lo "archivado" no se lista (ni en el modo docente), pero se abre por su direccion.

import { esLocal, esDocente } from './estadisticas.js';

const $ = (id) => document.getElementById(id);

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

async function cargar() {
  const contenido = $('contenido');
  let comparaciones;
  try {
    const r = await fetch('comparaciones/indice.json');
    if (!r.ok) throw new Error(String(r.status));
    comparaciones = (await r.json()).comparaciones;
  } catch {
    contenido.replaceChildren(nodo('p', 'mensaje mal', 'No se pudo cargar la lista de comparaciones.'));
    return;
  }

  // Las series de AED: los grupos de consignas/indice.json de esta materia (se abren en la pagina de series).
  const secciones = [];
  try {
    const r = await fetch('consignas/indice.json');
    if (r.ok) {
      const ver = esLocal() || esDocente();
      for (const g of (await r.json()).grupos) {
        // "archivado": no se lista ni en el modo docente (se abre por su direccion)
        if (g.materia !== 'aed' || g.archivado || (g.oculto && !ver)) continue;
        const caja = nodo('div', 'grupo');
        const enlace = nodo('a', 'tarjeta');
        enlace.href = 'index.html#/grupo/' + encodeURIComponent(g.id);
        enlace.appendChild(nodo('h3', null, g.titulo));
        if (g.descripcion) enlace.appendChild(nodo('p', null, g.descripcion));
        if (g.oculto) enlace.appendChild(nodo('span', 'oculta', 'Oculto para los alumnos'));
        caja.appendChild(enlace);
        secciones.push(caja);
      }
    }
  } catch {
    // sin las series, la pagina muestra solo las comparaciones
  }

  // "archivada": la comparacion no se lista (se abre por su direccion); sin ninguna, no va la seccion
  comparaciones = comparaciones.filter((c) => !c.archivada);
  if (!comparaciones.length) {
    contenido.replaceChildren(...secciones);
    return;
  }
  const grupo = nodo('div', 'grupo');
  grupo.appendChild(nodo('h2', null, 'Comparar estructuras'));
  grupo.appendChild(
    nodo(
      'p',
      'grupo-descripcion',
      'Dos programas que hacen lo mismo con estructuras distintas, lado a lado, con su memoria dibujada. Avance paso a paso, cuente los accesos y vea cómo crece el trabajo al aumentar la cantidad de elementos.'
    )
  );
  for (const c of comparaciones) {
    const enlace = nodo('a', 'tarjeta');
    enlace.href = 'comparar.html#' + encodeURIComponent(c.id);
    enlace.appendChild(nodo('h3', null, c.titulo));
    grupo.appendChild(enlace);
  }
  contenido.replaceChildren(...secciones, grupo);
}

cargar();
