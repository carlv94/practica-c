// Clasificar: una tarjeta por elemento (una funcion con su codigo, o una situacion descripta con palabras) y, en cada una, un selector
// por criterio. Se corrige casilla por casilla.
//
//   "clasificar": {
//     "criterios": [
//       { "id": "quien", "titulo": "Quién llama", "opciones": ["Directa", "Indirecta"],
//         "pista": "¿La función se llama a sí misma, o llama a otra que la llama a ella?" },
//       ...
//     ],
//     "elementos": [
//       { "id": "sumaDigitos", "titulo": "sumaDigitos", "codigo": "int sumaDigitos(int n) { ... }",
//         "respuestas": { "quien": "Directa", ... } },
//       { "id": "clientes", "texto": "Recorrer una lista de un millón de clientes.", "respuestas": { ... } }
//     ],
//     "explicacion": "..."   // opcional, al acertar
//   }
//
// Un elemento puede traer "pistas": { criterio: "..." }, que reemplaza a la del criterio para esa casilla. La pista de una casilla
// equivocada no dice la respuesta: pregunta lo que hay que mirar.
// La respuesta es un JSON: { elemento: { criterio: opcion } } (una casilla sin elegir no figura).

const diagnostico = (nivel, codigo, mensaje, extra = {}) => ({ nivel, codigo, mensaje, linea: null, ...extra });

export function respuestaClasificar(datos) {
  return JSON.stringify(Object.fromEntries(datos.elementos.map((e) => [e.id, { ...e.respuestas }])));
}

// Las casillas que faltan y las equivocadas: [{ elemento, criterio, falta }].
export function casillasMal(datos, respuesta) {
  const r = JSON.parse(respuesta || '{}');
  const mal = [];
  for (const e of datos.elementos) {
    for (const c of datos.criterios) {
      if (!(c.id in e.respuestas)) continue;
      const elegida = r[e.id] && r[e.id][c.id];
      if (!elegida) mal.push({ elemento: e.id, criterio: c.id, falta: true });
      else if (elegida !== e.respuestas[c.id]) mal.push({ elemento: e.id, criterio: c.id, falta: false });
    }
  }
  return mal;
}

export function corregirClasificar(consigna, respuesta) {
  const datos = consigna.clasificar;
  const mal = casillasMal(datos, respuesta);
  const faltan = mal.filter((m) => m.falta);
  const equivocadas = mal.filter((m) => !m.falta);
  const diagnosticos = [];
  if (faltan.length) {
    diagnosticos.push(
      diagnostico('error', 'CASILLA_SIN_ELEGIR', faltan.length === 1 ? 'Falta elegir una casilla: está marcada.' : `Faltan elegir ${faltan.length} casillas: están marcadas.`, { casillas: faltan }),
    );
  }
  if (equivocadas.length) {
    diagnosticos.push(
      diagnostico(
        'error',
        'CLASIFICACION_DISTINTA',
        equivocadas.length === 1 ? 'Hay una casilla para revisar: está marcada, con una pregunta que lo ayuda.' : `Hay ${equivocadas.length} casillas para revisar: están marcadas, cada una con una pregunta que lo ayuda.`,
        { casillas: equivocadas },
      ),
    );
  }
  if (!mal.length && datos.explicacion) diagnosticos.push(diagnostico('nota', 'EXPLICACION', datos.explicacion));
  return { correcto: !mal.length, mejorable: false, diagnosticos, capturas: {} };
}

export function clasificarComoTexto(consigna, respuesta) {
  const datos = consigna.clasificar;
  const r = JSON.parse(respuesta || '{}');
  return datos.elementos
    .map((e) => `// ${e.titulo || e.texto}: ${datos.criterios.filter((c) => c.id in e.respuestas).map((c) => (r[e.id] && r[e.id][c.id]) || '?').join(', ')}`)
    .join('\n');
}

// ---- la zona -------------------------------------------------------------------

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// "pintar(pre, codigo)" colorea el codigo; "conCodigo(texto)" arma un texto con `codigo` (los dos, de la pagina).
export function crearZonaClasificar(caja, consigna, { pintar, conCodigo, alCambiar = () => {} } = {}) {
  const datos = consigna.clasificar;
  const selectores = new Map(); // "elemento|criterio" -> { select, pista }
  caja.replaceChildren();
  const lista = nodo('div', 'clasificar-lista');
  for (const e of datos.elementos) {
    const tarjeta = nodo('section', 'clasificar-tarjeta');
    if (e.titulo) tarjeta.appendChild(nodo('h4', 'clasificar-titulo', e.titulo));
    if (e.texto) {
      const p = nodo('p', 'clasificar-texto');
      p.appendChild(conCodigo ? conCodigo(e.texto) : document.createTextNode(e.texto));
      tarjeta.appendChild(p);
    }
    if (e.codigo) {
      const pre = nodo('pre', 'clasificar-codigo');
      if (pintar) pintar(pre, e.codigo);
      else pre.textContent = e.codigo;
      tarjeta.appendChild(pre);
    }
    const criterios = nodo('div', 'clasificar-criterios');
    for (const c of datos.criterios) {
      if (!(c.id in e.respuestas)) continue;
      const fila = nodo('label', 'clasificar-criterio');
      const select = nodo('select', 'desplegable');
      select.appendChild(Object.assign(nodo('option', null, 'Elija…'), { value: '' }));
      for (const o of c.opciones) select.appendChild(Object.assign(nodo('option', null, o), { value: o }));
      select.setAttribute('aria-label', `${e.titulo || e.texto}: ${c.titulo}`);
      const pista = nodo('span', 'clasificar-pista');
      pista.hidden = true;
      select.addEventListener('change', () => {
        fila.classList.remove('clasificar-mal', 'clasificar-falta');
        pista.hidden = true;
        alCambiar();
      });
      fila.append(nodo('span', 'clasificar-nombre', c.titulo), select, pista);
      criterios.appendChild(fila);
      selectores.set(`${e.id}|${c.id}`, { select, pista, fila });
    }
    tarjeta.appendChild(criterios);
    lista.appendChild(tarjeta);
  }
  caja.appendChild(lista);

  return {
    respuesta() {
      const r = {};
      for (const [clave, { select }] of selectores) {
        if (!select.value) continue;
        const [e, c] = clave.split('|');
        (r[e] ||= {})[c] = select.value;
      }
      return JSON.stringify(r);
    },
    // Marca las casillas que faltan y las equivocadas (con la pista del criterio); las demas quedan limpias.
    marcar(diagnosticos) {
      for (const { fila, pista } of selectores.values()) {
        fila.classList.remove('clasificar-mal', 'clasificar-falta', 'clasificar-bien');
        pista.hidden = true;
      }
      const casillas = diagnosticos.flatMap((d) => d.casillas || []);
      for (const m of casillas) {
        const s = selectores.get(`${m.elemento}|${m.criterio}`);
        if (!s) continue;
        s.fila.classList.add(m.falta ? 'clasificar-falta' : 'clasificar-mal');
        if (!m.falta) {
          const e = datos.elementos.find((x) => x.id === m.elemento);
          const c = datos.criterios.find((x) => x.id === m.criterio);
          const texto = (e.pistas && e.pistas[m.criterio]) || c.pista;
          if (texto) {
            s.pista.replaceChildren(conCodigo ? conCodigo(texto) : document.createTextNode(texto));
            s.pista.hidden = false;
          }
        }
      }
      if (!casillas.length) for (const { fila } of selectores.values()) fila.classList.add('clasificar-bien');
    },
    bloquear() {
      for (const { select } of selectores.values()) select.disabled = true;
    },
  };
}
