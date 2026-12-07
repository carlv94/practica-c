// La pagina de entrada de Algoritmos y Estructuras de Datos (aed.html): una tarjeta por cada comparacion de comparaciones/indice.json.
// Cada tarjeta abre comparar.html#id. Cuando haya series o ejercicios propios de AED, se suman aca como otros grupos de tarjetas.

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
  contenido.replaceChildren(grupo);
}

cargar();
