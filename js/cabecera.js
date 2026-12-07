// La cabecera compartida de las paginas de lista: el desplegable de materia y la barra con sus secciones (Series, Examenes...).
// Todo sale de materias.json: { materias: [{ id, titulo, oculta?, secciones: [{ id, titulo, enlace }] }] }.
// La pagina dice donde esta con atributos del <header>: data-materia y data-seccion (examenes.html toma la materia de ?materia=).
// Una materia "oculta" solo se ve en el modo docente o en esta PC, como las series ocultas; se abre igual por su direccion.
// Dentro de una serie o de un examen (cuando se ve el enlace #volver) la barra se esconde: ver css/estilo.css.

import { esLocal, esDocente } from './estadisticas.js';

const VE_TODO = esLocal() || esDocente();

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

async function iniciar() {
  const cabecera = document.querySelector('header');
  if (!cabecera) return;
  let materias;
  try {
    const r = await fetch('materias.json');
    if (!r.ok) throw new Error(String(r.status));
    materias = (await r.json()).materias;
  } catch {
    return; // sin la lista, la pagina sigue funcionando sin barra
  }
  const id = new URLSearchParams(location.search).get('materia') || cabecera.dataset.materia || materias[0].id;
  const actual = materias.find((m) => m.id === id);
  if (!actual) return;
  const seccion = cabecera.dataset.seccion || (actual.secciones[0] && actual.secciones[0].id);

  // Las materias que se pueden elegir; una oculta que se abrio por su direccion es la unica que se ofrece.
  const visibles = materias.filter((m) => VE_TODO || !m.oculta);
  const elegibles = visibles.some((m) => m.id === actual.id) ? visibles : [actual];

  const barra = nodo('div', 'cabecera-materia');
  if (elegibles.length > 1) {
    const selector = nodo('select');
    selector.setAttribute('aria-label', 'Materia');
    for (const m of elegibles) {
      const o = nodo('option', null, m.titulo + (m.oculta ? ' (oculta)' : ''));
      o.value = m.id;
      o.selected = m.id === actual.id;
      selector.appendChild(o);
    }
    selector.addEventListener('change', () => {
      const m = materias.find((x) => x.id === selector.value);
      if (m && m.secciones[0]) location.href = m.secciones[0].enlace;
    });
    barra.appendChild(selector);
  } else {
    barra.appendChild(nodo('strong', null, actual.titulo));
  }

  const navegacion = nodo('nav', 'cabecera-secciones');
  navegacion.setAttribute('aria-label', actual.titulo);
  for (const s of actual.secciones) {
    const enlace = nodo('a', s.id === seccion ? 'actual' : null, s.titulo);
    enlace.href = s.enlace;
    if (s.id === seccion) enlace.setAttribute('aria-current', 'page');
    navegacion.appendChild(enlace);
  }
  const contenedor = nodo('div', 'cabecera');
  contenedor.append(barra, navegacion);
  cabecera.prepend(contenedor);
}

iniciar();
