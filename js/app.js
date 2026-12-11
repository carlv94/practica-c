// La pantalla: la lista de series y, adentro de una, sus consignas, que se
// resuelven en orden y cada una sobre lo que el alumno escribio en las
// anteriores.
//
// Que series hay lo dice consignas/indice.json. En que pantalla se esta lo
// dice la direccion (#/serie/estructuras), para que anden el boton de volver
// del navegador y un enlace directo a una serie.
//
// El avance queda en este navegador (localStorage), aparte para cada serie.
// Solo se guardan las respuestas: el contexto y las capturas se rearman
// corrigiendolas de nuevo al abrir, asi que si una consigna cambia sus reglas,
// el avance se corta donde la respuesta vieja deja de valer en vez de seguir
// con datos que no cierran.

import { cargarAnalizador } from './analizador.js';
import {
  inicio,
  codigoPrevio,
  archivosVisibles,
  enArchivo,
  esMixta,
  programaDeOpciones,
  capturasPrevias,
  escritosPrevios,
  respuestaDeReferencia,
  corregirPaso,
  despuesDe,
  pidePracticas,
  continuaLaAnterior,
  partesPrevias,
  programaConN,
} from './serie.js';
import { descargar } from './descarga.js';
import { lecturaADom } from './lectura.js';
import { bloqueComando, comandosPara } from './comando.js';
import { crearEditor, pintar } from './editor.js';
import { crearEditorConHuecos } from './editor-huecos.js';
import { enviarIntento, enviarInforme, numeroDeInforme, enviaEstadisticas, esLocal, esDocente } from './estadisticas.js';
import { bloquesDeEnunciado, partesDeEnunciado, enunciadoEnDos, fichasDe, figuraDe, encabezadoDeDibujo, sustituir, REGIONES_DE_VENN, REFERENCIA_A_CONSIGNA, REFERENCIA_A_GRUPO, lugarDeConsigna } from './enunciado.js';
import { analizar, evaluar, filasIniciales, mostrar, pilaComoTexto } from './pila.js';
import { crearZonaEnlazar, enlazarComoTexto } from './enlazar.js';
import { crearZonaClasificar, clasificarComoTexto } from './clasificar.js';

// La vista del docente: lista tambien las series y los grupos ocultos (en el
// modo docente, o abriendo la pagina en esta PC).
const VE_LAS_OCULTAS = esLocal() || esDocente();

const CARPETA = 'consignas/';
const INDICE = CARPETA + 'indice.json';
const TITULO = 'Práctica de C';
const MAX_INTENTOS = 500;

const $ = (id) => document.getElementById(id);

const editor = crearEditor($('respuesta'));
// En una consigna con "plantilla" se escribe en sus huecos; la respuesta queda igual en $('respuesta').
const conHuecos = crearEditorConHuecos($('huecos'), $('respuesta'));

function ponerRespuesta(texto, consigna) {
  if (consigna?.plantilla) {
    conHuecos.usar(consigna.plantilla, texto);
    return;
  }
  conHuecos.quitar();
  editor.poner(texto);
}

function enfocarRespuesta() {
  if (conHuecos.activo()) conHuecos.enfocar();
  else $('respuesta').focus({ preventScroll: true });
}
let analizador = null;
let series = [];
let grupos = []; // [{ id, titulo, descripcion, series }], en el orden del indice
let serie = null; // la que esta abierta, o null en la lista
let hechas = []; // [{ codigo, conAyuda }], una por consigna resuelta
let avance = inicio(); // el codigo y las capturas que dejan las resueltas
let antes = []; // el avance que habia antes de cada consigna resuelta: para repasarla
let repasando = null; // el lugar de la consigna resuelta que se esta repasando, o null
let borrador = ''; // lo que habia escrito en la consigna de la que salio para repasar
let cajasDeOpcion = new Map(); // lugar de la opcion -> { etiqueta, caja } en una consigna de opciones
let pendiente = null; // la respuesta correcta que espera el "Siguiente"
let pidioSolucion = false;
let informable = null; // lo ultimo que se comprobo: lo que se informa si el alumno dice que esta mal

// En el modo docente el avance se guarda aparte: los saltos entre consignas lo
// llenan con soluciones de referencia, y no tienen que mezclarse con el real.
const claveAvance = (s) => (VE_LAS_OCULTAS ? 'practica-c:avance-docente:' : 'practica-c:avance:') + s.id;
const CLAVE_INTENTOS = 'practica-c:intentos';
const CLAVE_SEMILLA = 'practica-c:semilla';

// El navegador puede negar el almacenamiento (modo privado): se sigue sin guardar.
function leer(clave, porDefecto) {
  try {
    return JSON.parse(localStorage.getItem(clave)) ?? porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // sin lugar o sin permiso
  }
}

// Cada intento con sus codigos de error. Hoy queda en el navegador; es lo que
// habria que mandar a un servidor para saber cuales son los errores mas comunes.
function registrarIntento(consigna, resultado) {
  const intentos = leer(CLAVE_INTENTOS, []);
  intentos.push({
    consigna: consigna.id,
    fecha: new Date().toISOString(),
    correcto: resultado.correcto,
    mejorable: resultado.mejorable,
    conAyuda: pidioSolucion,
    codigos: codigosDe(resultado),
  });
  guardar(CLAVE_INTENTOS, intentos.slice(-MAX_INTENTOS));
}

function codigosDe(resultado) {
  return resultado.diagnosticos.filter((d) => d.nivel !== 'explicacion').map((d) => d.codigo);
}

// Texto con `codigo` entre acentos graves, a nodos: nunca como HTML.
function conCodigo(texto) {
  const fragmento = document.createDocumentFragment();
  texto.split('`').forEach((parte, i) => {
    if (!parte) return;
    if (i % 2) {
      const codigo = document.createElement('code');
      codigo.textContent = parte;
      fragmento.appendChild(codigo);
    } else {
      fragmento.appendChild(conReferencias(parte));
    }
  });
  return fragmento;
}

// Texto con [[serie#consigna]] como "consigna" y un enlace a esa consigna ("23.3 «Su título»"): el
// numero y el titulo salen de la consigna como esta ahora. Una que no existe queda como se escribio.
// Si es una lectura dice "lectura". Si esta en otro grupo, el numero confundiria (la serie 2 del TP1 no es
// la serie 2 del TP2): va sin numero y con su serie y su grupo, por el nombre corto (lo de antes de los dos
// puntos): "lectura «La escalera de órdenes», de la serie «De contar a la notación O grande» del TP1".
// Con [[grupo:id]], "grupo «Su título»" y un enlace a la pantalla del grupo.
function conReferencias(texto) {
  const fragmento = document.createDocumentFragment();
  let hasta = 0;
  const marcas = [
    ...[...texto.matchAll(REFERENCIA_A_CONSIGNA)].map((m) => ({ m, aGrupo: false })),
    ...[...texto.matchAll(REFERENCIA_A_GRUPO)].map((m) => ({ m, aGrupo: true })),
  ].sort((a, b) => a.m.index - b.m.index);
  for (const { m, aGrupo } of marcas) {
    const grupo = aGrupo ? grupos.find((g) => g.id === m[1]) : null;
    const destino = aGrupo ? null : lugarDeConsigna(series, m[1], m[2]);
    if (!grupo && !destino) continue;
    if (m.index > hasta) fragmento.appendChild(document.createTextNode(texto.slice(hasta, m.index)));
    const enlace = document.createElement('a');
    enlace.className = 'referencia';
    if (grupo) {
      enlace.href = '#/grupo/' + encodeURIComponent(m[1]);
      fragmento.appendChild(document.createTextNode('grupo '));
      enlace.append('«', conCodigo(grupo.titulo), '»');
    } else {
      enlace.href = `#/serie/${encodeURIComponent(m[1])}/${encodeURIComponent(m[2])}`;
      const apuntada = destino.serie.consignas[destino.indice];
      fragmento.appendChild(document.createTextNode(apuntada.lectura ? 'lectura ' : 'consigna '));
      const otroGrupo = serie && destino.serie.grupo && serie.grupo && destino.serie.grupo.id !== serie.grupo.id;
      if (otroGrupo) enlace.append('«', conCodigo(apuntada.titulo), '»');
      else enlace.append(`${destino.serie.numero}.${destino.indice + 1} «`, conCodigo(apuntada.titulo), '»');
      if (otroGrupo) {
        fragmento.appendChild(enlace);
        const corto = destino.serie.grupo.titulo.split(':')[0].trim();
        fragmento.append(', de la serie «', conCodigo(destino.serie.titulo), `» del ${corto}`);
        hasta = m.index + m[0].length;
        continue;
      }
    }
    fragmento.appendChild(enlace);
    hasta = m.index + m[0].length;
  }
  if (hasta < texto.length) fragmento.appendChild(document.createTextNode(texto.slice(hasta)));
  return fragmento;
}

// Las referencias de una lectura, que ya viene armada en nodos: se cambian en sus textos (no en el codigo).
function enlazarReferencias(nodos) {
  for (const nodo of nodos) {
    const textos = [];
    const recorrido = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
    for (let t = recorrido.nextNode(); t; t = recorrido.nextNode()) {
      if (t.textContent.includes('[[') && !t.parentElement.closest('code, pre')) textos.push(t);
    }
    for (const t of textos) t.replaceWith(conReferencias(t.textContent));
  }
  return nodos;
}

// "bloques" es lo que va aparte del texto, como una salida de consola:
// [{ titulo, lineas }].
function mensaje(clase, texto, linea, bloques) {
  const caja = document.createElement(bloques ? 'div' : 'p');
  caja.className = 'mensaje ' + clase;
  const texto_ = bloques ? document.createElement('p') : caja;
  if (linea != null) {
    const donde = document.createElement('span');
    donde.className = 'linea';
    donde.textContent = `Línea ${linea}:`;
    texto_.appendChild(donde);
  }
  texto_.appendChild(conCodigo(texto));
  if (bloques) {
    caja.appendChild(texto_);
    for (const bloque of bloques) {
      if (bloque.titulo) caja.appendChild(elementoConCodigo('p', 'titulo-bloque', bloque.titulo));
      const salida = document.createElement('pre');
      salida.className = 'salida';
      salida.textContent = bloque.lineas.join('\n');
      caja.appendChild(salida);
    }
  }
  return caja;
}

function elementoConCodigo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  e.className = clase;
  e.appendChild(conCodigo(texto));
  return e;
}

function elemento(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// Los archivos que se pueden bajar de la consigna actual: los que trae a la
// vista mas el que escribe el alumno, tal como esta en el editor. Si algun
// archivo va oculto (el .c de una caja negra), el proyecto no se puede armar y
// no se ofrece nada.
function archivosParaBajar(consigna) {
  // "descarga": el programa completo en un solo archivo (lo dado, la respuesta del alumno y el main que trae la consigna), para
  // compilarlo en su computadora (consignas de AED con pruebas assert).
  if (consigna?.descarga && enArchivo(consigna) && !serie.dentroDeMain && !consigna.opciones) {
    const { archivo, main } = partesPrevias(serie, serie.consignas.indexOf(consigna), avanceMostrado());
    const juntar = (t) => (t.trim() ? t.replace(/\s+$/, '') + '\n\n' : '');
    let texto = juntar(archivo) + juntar(main) + $('respuesta').value.replace(/\s+$/, '') + (consigna.despues ? '\n\n' + consigna.despues : '') + '\n';
    // "descargaMain": el archivo lleva otro main (un experimento que el sitio no puede correr, como una lista de un millón de nodos).
    if (consigna.descargaMain) texto = texto.replace(/int main\(void\) \{[\s\S]*$/, consigna.descargaMain.replace(/\s+$/, '') + '\n');
    return [{ nombre: consigna.descarga, texto }];
  }
  // Un cuestionario con "descarga": el programa que se muestra, para ejecutarlo antes de contestar.
  if (consigna?.descarga && consigna.opciones) {
    const programa = programaDeOpciones(serie, serie.consignas.indexOf(consigna), avanceMostrado());
    return [{ nombre: consigna.descarga, texto: programa.replace(/\s+$/, '') + '\n' }];
  }
  if (!consigna?.escribe || consigna.opciones || consigna.pila) return null;
  if ((consigna.archivos || []).some((a) => a.oculto)) return null;
  return [
    ...[...yaEscritos, ...archivosVisibles(consigna)].map((a) => ({ nombre: a.nombre, texto: a.codigo })),
    { nombre: consigna.escribe, texto: $('respuesta').value },
  ];
}

// Los archivos que el alumno escribio antes en la cadena de la consigna que se ve.
let yaEscritos = [];

// "Ejecute en su computadora": donde hay un programa para descargar, los comandos para compilarlo y correrlo.
function dibujarEjecutar(consigna) {
  const caja = $('bloque-ejecutar');
  caja.hidden = !consigna?.descarga;
  if (caja.hidden) {
    caja.replaceChildren();
    return;
  }
  const lleva = consigna.opciones ? '' : ' (lleva lo que escribió)';
  caja.replaceChildren(
    elemento('h3', null, 'Ejecute en su computadora'),
    elementoConCodigo('p', null, `Descargue \`${consigna.descarga}\`${lleva} y, en la carpeta donde quedó, ejecute:`),
    ...comandosPara(consigna).map(bloqueComando)
  );
}

function bajarArchivos() {
  const consigna = serie?.consignas[repasando ?? hechas.length];
  const archivos = archivosParaBajar(consigna);
  if (archivos) descargar(`${serie.id}-${consigna.id}`, archivos);
}

// Los archivos ya escritos, de solo lectura. Con uno solo se muestra con su
// nombre; con varios, una pestana por archivo (se ve uno por vez: en el
// celular apilarlos empujaba el editor muy abajo). Abre primero el primero.
function dibujarArchivos(archivos) {
  const contenedor = $('archivos');
  if (archivos.length < 2) {
    contenedor.replaceChildren(
      ...archivos.map((a) => {
        const caja = elemento('div', 'archivo');
        caja.appendChild(elemento('p', 'archivo-nombre', a.nombre));
        const codigo = elemento('pre');
        pintar(codigo, a.codigo);
        caja.appendChild(codigo);
        return caja;
      })
    );
    return;
  }
  const lista = elemento('div', 'pestanas');
  lista.setAttribute('role', 'tablist');
  lista.setAttribute('aria-label', 'Archivos ya escritos');
  const codigo = elemento('pre');
  codigo.setAttribute('role', 'tabpanel');
  const botones = archivos.map((a, i) => {
    const b = elemento('button', 'pestana', a.nombre);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => abrir(i));
    b.addEventListener('keydown', (e) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      abrir((i + paso + archivos.length) % archivos.length, true);
    });
    return b;
  });
  function abrir(i, enfocar) {
    botones.forEach((b, j) => {
      b.setAttribute('aria-selected', String(i === j));
      b.tabIndex = i === j ? 0 : -1;
    });
    pintar(codigo, archivos[i].codigo);
    if (enfocar) botones[i].focus();
  }
  lista.append(...botones);
  contenedor.replaceChildren(lista, codigo);
  abrir(0);
}

// Las respuestas guardadas de una serie que siguen valiendo, con el contexto
// y las capturas que dejan.
function recorrer(s) {
  const validas = [];
  const previos = [];
  let hasta = inicio();
  for (const [i, hecha] of leer(claveAvance(s), []).entries()) {
    if (!s.consignas[i] || typeof hecha?.codigo !== 'string') break;
    // Una serie mal armada (por ejemplo, una consigna que usa lo anterior y
    // no dice "continua") no tiene que dejar sin pantalla a las demas.
    let r;
    try {
      r = corregirPaso(analizador, s, i, hasta, hecha.codigo);
    } catch (e) {
      console.error(`La serie "${s.id}" esta mal armada:`, e);
      break;
    }
    if (!r.correcto) break;
    // Los nombres con los que se le mostro la consigna: el resumen final los
    // necesita, y al final de la serie ya no son los mismos.
    const capturas = capturasPrevias(s, i, hasta);
    const antesDeEsta = hasta;
    hasta = despuesDe(s, i, hasta, hecha.codigo, r);
    // Si quedo excelente se calcula de nuevo, igual que si sigue valiendo.
    validas.push({ ...hecha, excelente: !r.mejorable, capturas });
    previos.push(antesDeEsta);
  }
  return { hechas: validas, avance: hasta, antes: previos };
}

// ---- consignas de opciones ----------------------------------------------------

// Las opciones se mezclan para que la correcta no quede siempre en el mismo
// lugar, pero con un orden fijo para cada alumno (y cada consigna): si recarga
// la pagina, las encuentra donde estaban.
function semilla() {
  let n = leer(CLAVE_SEMILLA, null);
  if (typeof n !== 'number') {
    n = Math.floor(Math.random() * 2 ** 31);
    guardar(CLAVE_SEMILLA, n);
  }
  return n;
}

function ordenDeOpciones(consigna) {
  let h = semilla();
  for (const c of consigna.id) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  const azar = () => {
    // mulberry32
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const orden = consigna.opciones.map((_, i) => i);
  for (let i = orden.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden;
}

// Lo que se muestra de una respuesta al final: el codigo escrito, o la opcion
// elegida con los nombres que tenia entonces.
function respuestaEscrita(consigna, hecha) {
  if (consigna.lectura) return '';
  if (consigna.pila) return pilaComoTexto(consigna, hecha.codigo);
  if (consigna.enlazar) return enlazarComoTexto(hecha.codigo);
  if (consigna.clasificar) return clasificarComoTexto(consigna, hecha.codigo);
  if (!consigna.opciones) return hecha.codigo;
  const opcion = consigna.opciones[Number(hecha.codigo)];
  const capturas = hecha.capturas || {};
  const dicho = sustituir(opcion.texto, capturas);
  return '// Respuesta: ' + (opcion.valor != null ? `${sustituir(opcion.valor, capturas)} — ${dicho}` : dicho);
}

function dibujarOpciones(consigna, capturas) {
  const caja = $('opciones');
  caja.replaceChildren(elemento('legend', null, 'Elija una opción'));
  cajasDeOpcion = new Map();
  for (const lugar of ordenDeOpciones(consigna)) {
    const etiqueta = elemento('label', 'opcion');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'opcion';
    radio.value = String(lugar);
    // El valor, aparte de lo que dice: "11" y "el tamaño que usted declaró".
    const opcion = consigna.opciones[lugar];
    const detalle = elemento('span', 'detalle');
    detalle.appendChild(conCodigo(sustituir(opcion.texto, capturas)));
    if (opcion.valor != null) {
      etiqueta.append(radio, elemento('code', 'valor-opcion', sustituir(opcion.valor, capturas)), detalle);
    } else {
      etiqueta.append(radio, detalle);
    }
    caja.appendChild(etiqueta);
    cajasDeOpcion.set(lugar, { etiqueta, caja: null });
  }
}

// El grafico de un cuestionario ("grafico": ver graficoDeLlamadas en comparar-grafico.js), entre el codigo y las opciones. Se arma
// despues de dibujar la consigna (mide corriendo los programas); si mientras tanto se pasa a otra, no se pone. Al acertar, cada curva
// suma su orden (graficoConOrdenes): antes de responder seria la respuesta.
// Con "alResponder": true el grafico no se ve hasta acertar (cuando mirarlo ya responde la pregunta: sirve para confirmar lo que se
// razono, no para leer la respuesta).
let graficoActual = null; // { g, conOrdenes, armar } del grafico de la consigna que se ve

function dibujarGrafico(consigna) {
  const def = consigna?.opciones && consigna.grafico;
  $('bloque-grafico').hidden = !def || Boolean(def.alResponder);
  $('grafico-consigna').replaceChildren();
  graficoActual = null;
  if (!def) return;
  $('titulo-grafico').textContent = def.titulo || 'El gráfico';
  const pedido = { g: null, conOrdenes: false, armar: null };
  graficoActual = pedido;
  pedido.armar = () => armarGrafico(consigna, def, pedido);
  if (!def.alResponder) pedido.armar();
}

function armarGrafico(consigna, def, pedido) {
  pedido.armar = null;
  $('bloque-grafico').hidden = false;
  Promise.all([import('./comparar-grafico.js'), import('./motor/interprete.js')])
    .then(([m, motor]) => {
      if (graficoActual !== pedido) return;
      pedido.g = m.graficoDeLlamadas(def, { analizador, motor });
      if (pedido.conOrdenes) pedido.g.conOrdenes();
      $('grafico-consigna').replaceChildren(pedido.g.raiz);
      return pedido.g.activar();
    })
    .catch((e) => {
      console.error(`El grafico de la consigna "${consigna.id}" no se pudo armar:`, e);
      if (graficoActual === pedido) $('grafico-consigna').replaceChildren(mensaje('error', 'No se pudo armar el gráfico. No es un error de su respuesta: avise al docente.'));
    });
}

function graficoConOrdenes() {
  if (!graficoActual) return;
  graficoActual.conOrdenes = true;
  if (graficoActual.armar) graficoActual.armar(); // (el que se ve recien al acertar)
  else if (graficoActual.g) graficoActual.g.conOrdenes();
}

// El mensaje de una opcion queda pegado a ella: asi se sabe de cual habla, no
// se pierde al probar otra y se puede volver a leer despues de acertar.
function mensajeDeOpcion(lugar, clase, texto, marca) {
  const { etiqueta, caja: anterior } = cajasDeOpcion.get(lugar);
  const caja = mensaje(clase, texto);
  if (anterior) anterior.remove();
  etiqueta.after(caja);
  if (marca) etiqueta.classList.add(marca);
  cajasDeOpcion.get(lugar).caja = caja;
  return caja;
}

// Al acertar se explican tambien las que no probo.
function explicarLasDemas(consigna, capturas, elegida) {
  for (const [lugar, { caja }] of cajasDeOpcion) {
    const texto = consigna.opciones[lugar].explicacion;
    if (lugar === elegida || caja || !texto) continue;
    mensajeDeOpcion(lugar, 'explicacion', sustituir(texto, capturas));
  }
}

// ---- consignas con una tabla de llamadas (recursion a mano) ----------------------

// Una fila por llamada. En una pantalla ancha es una tabla; en el celular cada
// llamada es una tarjeta con sus campos uno debajo del otro. Con "agregarFilas" el
// alumno escribe tambien la llamada y agrega las filas que hagan falta (ver pila.js).
function campoDePila(rotulo, fila, columna) {
  const campo = document.createElement('input');
  campo.type = 'text';
  campo.autocomplete = 'off';
  campo.autocapitalize = 'off';
  campo.spellcheck = false;
  campo.setAttribute('aria-label', rotulo);
  campo.dataset.fila = fila;
  campo.dataset.columna = columna;
  return campo;
}

function filaDePila(pila, fila, i) {
  const esDada = (columna) => Boolean(fila) && ((pila.dadas || []).includes(columna.id) || (fila.dadas || []).includes(columna.id));
  const llamadaDada = Boolean(fila) && (!pila.agregarFilas || (fila.dadas || []).includes('llamada'));
  const nombre = llamadaDada ? fila.llamada : `la fila ${i + 1}`;
  const tr = elemento('tr');
  const primera = elemento('td', 'llamada');
  primera.dataset.rotulo = 'Llamada';
  if (llamadaDada) {
    primera.classList.add('dada');
    primera.dataset.valor = fila.llamada;
    primera.appendChild(elemento('code', null, fila.llamada));
  } else primera.appendChild(campoDePila(`Llamada de ${nombre}`, i, -1));
  if (fila?.ejemplo) primera.appendChild(elemento('span', 'marca-ejemplo', 'ejemplo'));
  tr.appendChild(primera);
  pila.columnas.forEach((columna, j) => {
    const td = elemento('td');
    td.dataset.rotulo = columna.titulo;
    if (esDada(columna)) {
      td.classList.add('dada');
      td.dataset.valor = fila[columna.id];
      td.appendChild(elemento('code', null, fila[columna.id]));
    } else {
      td.appendChild(campoDePila(`${columna.titulo} de ${nombre}`, i, j));
      // El resultado de la cuenta, mientras la escribe.
      if (columna.tipo === 'cuenta') td.appendChild(elemento('span', 'vivo'));
    }
    tr.appendChild(td);
  });
  return tr;
}

function dibujarPila(consigna) {
  const pila = consigna.pila;
  const caja = $('pila');
  const tabla = elemento('table', 'pila');
  const cabeza = elemento('tr');
  for (const titulo of ['Llamada', ...pila.columnas.map((c) => c.titulo)]) cabeza.appendChild(elemento('th', null, titulo));
  tabla.appendChild(elemento('thead')).appendChild(cabeza);
  const cuerpo = elemento('tbody');
  const iniciales = filasIniciales(pila);
  for (let i = 0; i < iniciales; i++) cuerpo.appendChild(filaDePila(pila, pila.filas[i], i));
  tabla.appendChild(cuerpo);
  caja.replaceChildren(tabla);
  if (pila.agregarFilas) {
    // Las filas que agrega el alumno (las primeras no se quitan). Una fila nueva no dice nada de la tabla: todas sus celdas se escriben.
    const botones = elemento('div', 'filas-pila');
    const agregar = elemento('button', null, 'Agregar una fila');
    const quitar = elemento('button', null, 'Quitar la última');
    agregar.type = 'button';
    quitar.type = 'button';
    const actualizar = () => (quitar.disabled = cuerpo.children.length <= iniciales);
    agregar.addEventListener('click', () => {
      const tr = filaDePila(pila, null, cuerpo.children.length);
      cuerpo.appendChild(tr);
      tr.querySelector('input')?.focus();
      actualizar();
      alEscribir();
    });
    quitar.addEventListener('click', () => {
      if (cuerpo.children.length > iniciales) cuerpo.lastElementChild.remove();
      actualizar();
      alEscribir();
    });
    actualizar();
    botones.append(agregar, quitar);
    caja.appendChild(botones);
  }
  if (pila.salida) {
    const etiqueta = elemento('label', 'salida-pila');
    etiqueta.appendChild(elemento('span', null, pila.salida.titulo));
    const campo = document.createElement('input');
    campo.type = 'text';
    campo.id = 'pila-salida';
    campo.autocomplete = 'off';
    campo.spellcheck = false;
    etiqueta.appendChild(campo);
    caja.appendChild(etiqueta);
  }
}

// Lo que hay en la tabla, como lo espera el corrector: todas las celdas, las
// dadas con su texto (y, con "agregarFilas", la llamada de cada fila).
function respuestaDePila(consigna) {
  const pila = consigna.pila;
  const filas = [...$('pila').querySelectorAll('table.pila tbody tr')];
  const valor = (td) => (td.classList.contains('dada') ? td.dataset.valor : (td.querySelector('input')?.value ?? ''));
  const celdas = filas.map((tr) => [...tr.children].slice(1).map(valor));
  const llamadas = pila.agregarFilas ? filas.map((tr) => valor(tr.children[0])) : undefined;
  const salida = $('pila-salida');
  return JSON.stringify({ llamadas, celdas, salida: salida ? salida.value : undefined });
}

// Cada cuenta muestra lo que da, apenas se puede calcular. No dice si esta bien.
function alEscribirEnPila(evento) {
  const campo = evento.target;
  if (!(campo instanceof HTMLInputElement)) return;
  campo.classList.remove('mal');
  const vivo = campo.parentElement.querySelector('.vivo');
  if (vivo) {
    const arbol = analizar(campo.value);
    const r = arbol && arbol.t !== 'num' ? evaluar(arbol) : null;
    vivo.textContent = r ? '= ' + mostrar(r) : '';
  }
  alEscribir();
}

// Las celdas con error quedan marcadas; la marca se va al volver a escribir en ella.
function marcarPila(consigna, diagnosticos) {
  const tabla = $('pila');
  for (const campo of tabla.querySelectorAll('input.mal')) campo.classList.remove('mal');
  for (const d of diagnosticos) {
    if (!d.celda) continue;
    const campo = d.celda.salida
      ? $('pila-salida')
      : tabla.querySelector(`input[data-fila="${d.celda.fila}"][data-columna="${d.celda.columna}"]`);
    if (campo) campo.classList.add('mal');
  }
}

function bloquearPila() {
  for (const campo of $('pila').querySelectorAll('input')) campo.readOnly = true;
  for (const boton of $('pila').querySelectorAll('.filas-pila button')) boton.disabled = true;
}

// ---- la lista de series -------------------------------------------------------

// Un grupo con `agrupar` se ve en la lista como una sola tarjeta; sus series
// estan en su propia pantalla (#/grupo/<id>).
function mostrarLista(deGrupo) {
  serie = null;
  document.title = TITULO;
  $('titulo-serie').textContent = TITULO;
  $('volver').hidden = !deGrupo;
  if (deGrupo) {
    // Un grupo de AED vuelve a la pagina de su materia, no a la lista de Programacion.
    const deAed = grupos.find((g) => g.id === deGrupo)?.materia === 'aed';
    $('volver').textContent = deAed ? '← Algoritmos y Estructuras de Datos' : '← Todas las series';
    $('volver').href = deAed ? 'aed.html' : '#/';
  }
  $('pasos').hidden = true;
  $('vista-serie').hidden = true;
  $('lista').hidden = false;

  // Cada serie con lo que lleva resuelto; el resumen del grupo sale de lo mismo.
  const estados = new Map(
    series.map((s) => {
      const validas = recorrer(s).hechas;
      return [s, { resueltas: validas.length, excelentes: validas.filter((h) => h.excelente).length }];
    })
  );
  const tarjeta = (s) => {
    const total = s.consignas.length;
    const { resueltas, excelentes } = estados.get(s);

    const enlace = elemento('a', 'tarjeta');
    enlace.href = '#/serie/' + encodeURIComponent(s.id);
    enlace.appendChild(elemento('h3', null, `${s.numero}. ${s.titulo}`));
    if (s.descripcion) enlace.appendChild(elemento('p', null, s.descripcion));

    let estado = 'sin-empezar';
    let texto = total === 1 ? '1 consigna' : `${total} consignas`;
    if (resueltas >= total) {
      estado = 'completa';
      texto = 'Completa';
      // Donde se piden buenas practicas, completa no es lo mismo que excelente.
      if (pidePracticas(s)) {
        texto += excelentes === total ? ', todo excelente' : ` · ${excelentes} de ${total} excelentes`;
      }
    } else if (resueltas > 0) {
      estado = 'en-curso';
      texto = `En curso: ${resueltas} de ${total}`;
    }
    enlace.appendChild(elemento('span', 'estado ' + estado, texto));
    if (s.oculta) enlace.appendChild(elemento('span', 'oculta', 'Oculta para los alumnos'));
    return enlace;
  };

  const resumenDe = (g) => {
    const completas = g.series.filter((s) => estados.get(s).resueltas >= s.consignas.length).length;
    const cuantas = g.series.length;
    return `${completas} de ${cuantas} ${cuantas === 1 ? 'serie completa' : 'series completas'}`;
  };
  const cajaDe = (g) => {
    const caja = elemento('div', 'grupo');
    caja.id = 'grupo-' + g.id;
    caja.appendChild(elemento('h2', null, g.titulo));
    if (g.descripcion) caja.appendChild(elemento('p', 'grupo-descripcion', g.descripcion));
    caja.appendChild(elemento('p', 'grupo-resumen', resumenDe(g)));
    caja.append(...g.series.map(tarjeta));
    return caja;
  };
  const tarjetaDeGrupo = (g) => {
    const caja = elemento('div', 'grupo');
    caja.id = 'grupo-' + g.id;
    const enlace = elemento('a', 'tarjeta');
    enlace.href = '#/grupo/' + encodeURIComponent(g.id);
    enlace.appendChild(elemento('h3', null, g.titulo));
    if (g.descripcion) enlace.appendChild(elemento('p', null, g.descripcion));
    const completas = g.series.filter((s) => estados.get(s).resueltas >= s.consignas.length).length;
    const empezadas = g.series.some((s) => estados.get(s).resueltas > 0);
    const estado = completas === g.series.length ? 'completa' : empezadas ? 'en-curso' : 'sin-empezar';
    enlace.appendChild(elemento('span', 'estado ' + estado, resumenDe(g)));
    if (g.oculto) enlace.appendChild(elemento('span', 'oculta', 'Oculto para los alumnos'));
    caja.appendChild(enlace);
    return caja;
  };

  // Las series ocultas no se listan (salvo en la vista del docente), aunque se
  // abren por su direccion. Un grupo oculto, abierto por la suya, muestra todo.
  const aVer = (s) => VE_LAS_OCULTAS || !s.oculta;
  const conLoVisible = (g, todo) => ({ ...g, series: g.series.filter((s) => todo || aVer(s)) });
  // Cada materia lista sus grupos: esta portada es la de Programacion (los de otra materia se abren desde la suya).
  const visibles = grupos.filter((g) => g.materia === 'programacion').filter((g) => VE_LAS_OCULTAS || !g.oculto).map((g) => conLoVisible(g, false)).filter((g) => g.series.length);
  const pedido = deGrupo && grupos.find((g) => g.id === deGrupo);
  const aparte = pedido && conLoVisible(pedido, pedido.oculto);
  $('lista').replaceChildren(
    ...(aparte ? [cajaDe(aparte)] : visibles.map((g) => (g.agrupar ? tarjetaDeGrupo(g) : cajaDe(g))))
  );
  if (!series.length) {
    $('lista').replaceChildren(mensaje('aviso', 'Todavía no hay ninguna serie cargada.'));
  }
}

// ---- una serie ----------------------------------------------------------------

function abrirSerie(s) {
  serie = s;
  ({ hechas, avance, antes } = recorrer(s));
  repasando = null;
  borrador = '';
  $('lista').hidden = true;
  $('vista-serie').hidden = false;
  $('volver').hidden = false;
  $('volver').textContent = '← ' + s.grupo.titulo;
  $('volver').href = '#/grupo/' + encodeURIComponent(s.grupo.id);
  // Al terminar la serie, el boton vuelve a las series de su mismo grupo.
  $('volver-final').href = '#/grupo/' + encodeURIComponent(s.grupo.id);
  $('pasos').hidden = false;
  mostrarConsigna();
}

function mostrarConsigna() {
  // Repasando, la consigna es una ya resuelta y se ve con lo que habia antes
  // de ella; el avance guardado no cambia.
  const actual = repasando ?? hechas.length;
  const avanceVisto = avanceMostrado();
  // Lo que habia escrito antes de salir a repasar, si vuelve a esa consigna.
  const textoGuardado = repasando == null ? borrador : '';
  if (repasando == null) borrador = '';
  const consigna = serie.consignas[actual];
  pendiente = null;
  pidioSolucion = false;
  $('aviso-salto').hidden = true;
  $('aviso-repaso').hidden = repasando == null;
  if (repasando != null) {
    const donde = hechas.length >= serie.consignas.length ? 'al final de la serie' : `a la consigna ${hechas.length + 1}`;
    $('texto-repaso').textContent = `Está repasando la consigna ${actual + 1}: su avance no cambia.`;
    $('salir-repaso').textContent = `Volver ${donde}`;
  }

  const nombre = `${serie.grupo.titulo} › ${serie.numero}. ${serie.titulo}`;
  document.title = `${nombre} · ${TITULO}`;
  $('titulo-serie').textContent = nombre;
  $('pasos').replaceChildren(
    ...serie.consignas.map((c, i) => {
      const estrella = i < hechas.length && pidePracticas(serie) && hechas[i].excelente ? ' ★' : '';
      const paso = elemento('li', null, `${i + 1}. ${c.titulo}${estrella}`);
      if (estrella) paso.title = 'Excelente';
      if (i < hechas.length) paso.className = 'hecho';
      if (i === actual) paso.className = 'actual';
      // Una consigna resuelta se puede repasar. Desde el repaso, la que sigue
      // vuelve a donde estaba. En el modo docente se puede saltar a cualquiera.
      let accion = null;
      if (i === actual) accion = null;
      else if (i < hechas.length) accion = () => repasar(i);
      else if (repasando != null && i === hechas.length) accion = salirDelRepaso;
      else if (VE_LAS_OCULTAS) accion = () => irA(i);
      if (accion) {
        paso.classList.add('salto');
        paso.tabIndex = 0;
        paso.setAttribute('role', 'button');
        paso.title =
          i < hechas.length ? 'Volver a resolver esta consigna' : accion === salirDelRepaso ? 'Volver a donde estaba' : 'Ir a esta consigna';
        paso.addEventListener('click', accion);
        paso.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            accion();
          }
        });
      }
      return paso;
    })
  );

  const termino = !consigna;
  const esCuestionario = Boolean(consigna?.opciones);
  const esPila = Boolean(consigna?.pila);
  // Una lectura es solo texto: se lee y se sigue.
  const esLectura = Boolean(consigna?.lectura);
  const esEnlazar = Boolean(consigna?.enlazar);
  const esClasificar = Boolean(consigna?.clasificar);
  // Sin editor: se responde eligiendo una opcion, completando una tabla, enlazando nodos o clasificando.
  const sinEditor = esCuestionario || esPila || esEnlazar || esClasificar || esLectura;
  const capturas = termino ? {} : capturasPrevias(serie, actual, avanceVisto);
  // Lo ya resuelto mas lo que esta consigna trae escrito.
  // En una consigna de opciones el codigo es un programa completo, de una sola
  // pieza: no hay un "codigo hasta aca" aparte.
  // Lo que el alumno escribio como archivos (con nombre) se ve en pestanas, no
  // otra vez como "codigo hasta aca".
  // Tambien en un cuestionario que sigue a esos archivos: se ve lo que el alumno escribio.
  yaEscritos = termino ? [] : escritosPrevios(serie, actual, avanceVisto);
  const previo = termino || sinEditor || yaEscritos.length ? '' : codigoPrevio(serie, actual, avanceVisto);
  const programa = !termino && sinEditor ? programaDeOpciones(serie, actual, avanceVisto) : '';
  $('consigna').hidden = termino;
  $('bloque-dibujo').hidden = true;
  $('bloque-contexto').hidden = !previo;
  // Los archivos que trae la consigna, cada uno con su nombre; y cual escribe el alumno.
  // Los que escribio el alumno en las consignas anteriores van primero.
  // Un cuestionario trae sus archivos para leerlos (uno por pestana); una consigna con editor, los ya escritos.
  const archivos = termino || esPila ? [] : [...yaEscritos, ...archivosVisibles(consigna)];
  $('bloque-archivos').hidden = !archivos.length;
  $('titulo-archivos').textContent = esCuestionario && !yaEscritos.length ? 'Los archivos' : 'Los archivos ya escritos';
  dibujarArchivos(archivos);
  $('etiqueta-respuesta').textContent = consigna?.plantilla ? 'Complete el programa' : consigna?.corregir ? 'Corrija el programa' : consigna?.escribe ? `Su respuesta: ${consigna.escribe}` : 'Su respuesta';
  $('bloque-respuesta').hidden = termino;
  $('zona-codigo').hidden = sinEditor;
  $('opciones').hidden = !esCuestionario;
  $('pila').hidden = !esPila;
  $('enlazar').hidden = !esEnlazar;
  zonaEnlazar = null;
  $('clasificar').hidden = !esClasificar;
  zonaClasificar = null;
  $('atajo').hidden = sinEditor;
  $('descargar').hidden = !archivosParaBajar(consigna);
  dibujarEjecutar(consigna);
  $('bloque-codigo').hidden = !programa;
  dibujarGrafico(termino ? null : consigna);
  $('final').hidden = !termino;
  $('resultado').replaceChildren();
  ocultarInforme();

  if (termino) {
    const conAyuda = hechas.filter((h) => h.conAyuda).length;
    const deLectura = serie.consignas.filter((c) => c.lectura).length;
    $('resumen-final').textContent =
      `Resolvió las ${hechas.length - deLectura} consignas` +
      (deLectura ? ` y leyó ${deLectura === 1 ? 'una lectura' : `${deLectura} lecturas`}` : '') +
      (conAyuda ? `, ${conAyuda} de ellas mirando la solución.` : ' sin mirar ninguna solución.') +
      (pidePracticas(serie)
        ? ` ${hechas.filter((h) => h.excelente).length} de ${hechas.length} quedaron excelentes (★).`
        : '');
    // Las respuestas de cada consigna, una atras de otra: con programas
    // independientes no hay un "codigo acumulado" que mostrar.
    pintar(
      $('codigo-final'),
      serie.consignas
        .map((c, i) => (c.lectura ? null : `// ${i + 1}. ${c.titulo}\n${respuestaEscrita(c, hechas[i])}`))
        .filter(Boolean)
        .join('\n\n')
    );
    return;
  }

  $('titulo-consigna').textContent = `${actual + 1}. ${consigna.titulo}`;
  // Lo que va entre acentos graves (y lo que capturo el alumno) en estilo de
  // codigo: que "nombre" no se lea como una palabra mas del enunciado.
  const enParrafo = (texto) =>
    partesDeEnunciado(texto, capturas).map((parte) =>
      parte.nombre ? elemento('code', null, parte.nombre) : conCodigo(parte.texto)
    );
  // El texto, con las lineas que empiezan con "- " como lista.
  const enBloques = (texto) =>
    bloquesDeEnunciado(texto).map((bloque) => {
      if (bloque.comando) return bloqueComando(bloque.comando);
      if (bloque.formula) {
        // Un renglon que es todo codigo (un encabezado) va sin sangria, para que se vea lo mas posible.
        const renglon = elemento('div', /^`[^`]*`$/.test(bloque.formula) ? 'formula-enunciado solo-codigo' : 'formula-enunciado');
        renglon.append(...enParrafo(bloque.formula));
        return renglon;
      }
      if (bloque.advertencia) {
        // Un recuadro aparte, con la palabra "Atención" (el color solo no alcanza).
        const aviso = elemento('div', 'advertencia-enunciado');
        aviso.setAttribute('role', 'note');
        aviso.append(elemento('strong', 'advertencia-rotulo', 'Atención:'), ' ', ...enParrafo(bloque.advertencia));
        return aviso;
      }
      if (!bloque.items) {
        const trozo = elemento('span');
        trozo.append(...enParrafo(bloque.texto));
        return trozo;
      }
      const lista = elemento('ul', 'lista-enunciado');
      for (const item of bloque.items) lista.appendChild(elemento('li')).append(...enParrafo(item));
      return lista;
    });
  const { antes, despues } = esLectura ? { antes: '', despues: '' } : enunciadoEnDos(consigna);
  $('enunciado').replaceChildren(...(esLectura ? enlazarReferencias(lecturaADom(consigna.texto || '', pintar)) : enBloques(antes)));
  dibujarFicha(consigna.ficha);
  $('enunciado-cierre').replaceChildren(...enBloques(despues));
  $('enunciado-cierre').hidden = !despues;
  // Un ejemplo antes del enunciado: lo que se hacia hasta ahora, para compararlo.
  const ejemplo = consigna.ejemplo;
  $('bloque-ejemplo').hidden = !ejemplo;
  if (ejemplo) {
    $('ejemplo-texto').replaceChildren(conCodigo(ejemplo.texto));
    pintar($('ejemplo-codigo'), ejemplo.codigo);
  }
  const figura = figuraDe(consigna);
  dibujar(figura);
  // En una consigna de codigo, el dibujo va en su propia tarjeta, con un encabezado que dice que es (un
  // ejemplo, los datos, como tiene que quedar). En un cuestionario es parte de la pregunta: queda en ella.
  const bloqueDibujo = $('bloque-dibujo');
  if (figura && !esCuestionario) {
    $('titulo-dibujo').textContent = encabezadoDeDibujo(consigna, figura);
    bloqueDibujo.appendChild($('figura'));
    bloqueDibujo.hidden = false;
  } else {
    $('consigna').appendChild($('figura'));
    bloqueDibujo.hidden = true;
  }
  pintar($('contexto'), previo);
  // En una serie que mezcla definiciones y sentencias, se dice donde va lo que se escribe.
  const ambito = $('ambito');
  ambito.textContent =
    esMixta(serie) && !sinEditor
      ? enArchivo(consigna)
        ? consigna.despues
          ? 'Esta respuesta va arriba de todo, antes de main.'
          : 'Esta respuesta va fuera de main, antes de la función.'
        : 'Esta respuesta va dentro de main.'
      : '';
  ambito.hidden = !ambito.textContent;
  $('comprobar').hidden = false;
  $('paso-del-editor').hidden = true;
  $('paso-del-editor').replaceChildren();
  $('ver-paso-cuestionario').hidden = true;
  pasoDeCuestionario = null;
  cerrarAvisoPaso();
  $('siguiente').hidden = true;
  $('usar-anterior').hidden = true;
  if (esLectura) {
    // Sin respuesta: el "Siguiente" ya esta listo. Es una lectura de paso; no cuenta como intento.
    $('bloque-respuesta').hidden = false;
    $('comprobar').hidden = true;
    $('ver-solucion').hidden = true;
    $('ver-paso-a-paso').hidden = true;
    const ultima = (repasando ?? hechas.length) === serie.consignas.length - 1;
    pendiente = { hecha: { codigo: '', conAyuda: false, excelente: true }, resultado: { correcto: true, mejorable: false, diagnosticos: [], capturas: {} } };
    $('siguiente').hidden = false;
    $('siguiente').classList.add('principal');
    $('siguiente').textContent = repasando != null ? 'Volver' : ultima ? 'Terminar' : 'Continuar';
    $('bloque-codigo').hidden = true;
    return;
  }
  if (sinEditor) {
    pintar($('codigo-consigna'), programa);
    if (esCuestionario) dibujarOpciones(consigna, capturas);
    else if (esEnlazar) {
      zonaEnlazar = crearZonaEnlazar($('enlazar'), consigna, {
        alCambiar: () => $('resultado').replaceChildren(),
      });
    } else if (esClasificar) {
      zonaClasificar = crearZonaClasificar($('clasificar'), consigna, {
        pintar,
        conCodigo,
        alCambiar: () => $('resultado').replaceChildren(),
      });
    } else dibujarPila(consigna);
    $('ver-solucion').hidden = true;
    $('ver-paso-a-paso').hidden = true;
    cerrarAvisoPaso();
    return;
  }
  // Una consigna que amplia un archivo ya hecho lo trae escrito en el editor
  // ("comienza"); lo guardado (o el borrador) tiene prioridad.
  ponerRespuesta(textoGuardado || consigna.comienza || '', consigna);
  $('respuesta').readOnly = false;
  $('ver-solucion').hidden = false;
  pasoComprobado = null;
  if (consigna.comienza && consignaConPaso()) {
    // El programa que trae la consigna cuenta como comprobado: se ejecuta ahora para saber si se puede ver.
    let datos = null;
    try {
      datos = corregirPaso(analizador, serie, repasando ?? hechas.length, avanceMostrado(), consigna.comienza).memoria || null;
    } catch (e) {
      console.error('No se pudo armar el programa de la consigna:', e);
    }
    pasoComprobado = { indice: repasando ?? hechas.length, texto: normalizar(consigna.comienza), datos, inicial: true };
  }
  actualizarBotonPasoAPaso();
  // Repasando, se puede traer lo que se habia respondido.
  $('usar-anterior').hidden = repasando == null;
  // En un celular o tableta, enfocar abre el teclado y el navegador desplaza la
  // pagina hasta el editor: se deja que el alumno lea primero y toque cuando quiera.
  // Si el editor ya tenia el foco de la consigna anterior, tambien se lo quita:
  // si no, el teclado seguiria abierto.
  if (window.matchMedia('(pointer: coarse)').matches) document.activeElement?.blur();
  else enfocarRespuesta();
}

// La ficha de datos: una tarjeta con el nombre de cada campo y, a su lado, el
// valor de ejemplo, o una linea donde iria cuando no lo lleva (como una ficha
// en papel). Los nombres van en una columna y los valores empiezan todos
// en el mismo lugar. Puede ser una ficha o una lista (alumno y copia); cada una
// puede llevar su "leyenda" arriba y "resaltar" los campos que se cargan en
// esta consigna.
function dibujarFicha(fichas) {
  const caja = $('ficha');
  const lista = fichasDe({ ficha: fichas });
  caja.hidden = !lista.length;
  caja.replaceChildren();
  // Un arreglo de estructuras: las fichas una al lado de la otra (o apiladas si no entran).
  const enFila = lista.length > 1 && lista[0].disposicion === 'fila';
  let destino = caja;
  for (const ficha of lista) {
    if (ficha.leyenda) caja.appendChild(elemento('p', 'titulo-figura', ficha.leyenda));
    if (enFila && destino === caja) {
      destino = elemento('div', 'fichas-en-fila');
      caja.appendChild(destino);
    }
    const tarjeta = elemento('div', ficha.destacar ? 'ficha ficha-destacada' : 'ficha');
    if (ficha.titulo) tarjeta.appendChild(elemento('p', 'ficha-titulo', ficha.titulo));
    // Un campo que es otra estructura lleva su propia subficha, por dentro, y
    // sus campos se nombran con el camino (nacimiento.anio).
    const llenar = (cuerpo, campos, prefijo, deMarcada = false) => {
      for (const campo of campos) {
        const camino = prefijo + campo.nombre;
        const nombre = elemento('dt');
        nombre.appendChild(elemento('code', null, campo.nombre));
        const marcado = (lista) => lista === 'todos' || (Array.isArray(lista) && lista.includes(camino));
        const nuevo = deMarcada || marcado(ficha.resaltar) || marcado(ficha.marcar);
        if (campo.campos) {
          const sub = elemento('dl', 'ficha-cuerpo');
          // Marcada entera: la tarjeta y tambien sus valores.
          const entera = deMarcada || (Array.isArray(ficha.marcar) && ficha.marcar.includes(camino));
          llenar(sub, campo.campos, camino + '.', entera);
          const caja = elemento('dd', entera ? 'subficha subficha-destacada' : 'subficha');
          caja.appendChild(sub);
          nombre.classList.add('ficha-nombre-de-sub');
          cuerpo.append(nombre, caja);
          continue;
        }
        const sinValor = campo.ejemplo == null;
        const valor = elemento(
          'dd',
          sinValor ? 'ficha-linea' : nuevo ? 'ficha-nuevo' : null,
          sinValor ? '' : String(campo.ejemplo)
        );
        cuerpo.append(nombre, valor);
      }
    };
    const cuerpo = elemento('dl', 'ficha-cuerpo');
    llenar(cuerpo, ficha.campos, '');
    tarjeta.appendChild(cuerpo);
    destino.appendChild(tarjeta);
  }
}

// El pie de un dibujo: la explicacion de lo que se ve, debajo de el (arriba va solo el rotulo, que dice que
// momento muestra).
function dibujarPie(caja, f) {
  if (f.pie) caja.appendChild(elementoConCodigo('p', 'pie-figura', f.pie));
}

// Lo que cierra un dibujo de uno: su pie y la consola con la salida.
function cerrarFigura(caja, figura) {
  dibujarPie(caja, figura);
  dibujarSalida(caja, figura.salida);
}

// El arreglo del enunciado, como una fila de casilleros con su indice arriba.
function dibujar(figura) {
  const caja = $('figura');
  caja.hidden = !figura;
  caja.replaceChildren();
  if (!figura) return;

  if (figura.titulo) caja.appendChild(elementoConCodigo('p', 'titulo-figura', figura.titulo));
  if (figura.clase === 'salida') {
    dibujarSalida(caja, figura.salida, false);
    return;
  }
  if (figura.clase === 'union') {
    dibujarUnion(caja, figura.union);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'plano') {
    dibujarPlano(caja, figura.plano);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'escalera') {
    dibujarEscalera(caja, figura.escalones);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'memoria') {
    dibujarMemoria(caja, figura.celdas);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'motor') {
    dibujarMotor(caja, figura.motor);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'venn') {
    dibujarVenn(caja, figura.venn);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'lista') {
    dibujarLista(caja, figura.lista);
    caja.setAttribute('aria-label', descripcionDeLista(figura));
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'varias') {
    figura.figuras.forEach((f) => {
      if (f.titulo) caja.appendChild(elementoConCodigo('p', 'titulo-figura', f.titulo));
      if (f.clase === 'venn') dibujarVenn(caja, f.venn);
      else if (f.clase === 'plano') dibujarPlano(caja, f.plano);
      else if (f.clase === 'lista') dibujarLista(caja, f.lista);
      else dibujarArreglo(caja, f);
      dibujarPie(caja, f);
    });
    // Un solo texto para todos (los dibujos de a uno ya se describieron cada uno).
    caja.setAttribute(
      'aria-label',
      figura.figuras
        .map((f) =>
          f.clase === 'venn' ? descripcionDeVenn(f.venn) : f.clase === 'plano' ? descripcionDePlano(f.plano) : f.clase === 'lista' ? descripcionDeLista(f) : descripcionDe(f)
        )
        .join(' ')
    );
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'planos') {
    // Tres dimensiones: una tabla por cada plano, con su nombre.
    figura.valores.forEach((plano, p) => {
      caja.appendChild(elemento('p', 'titulo-figura', `${figura.planos || 'tabla'}[${p}]:`));
      dibujarTabla(caja, { ...figura, filas: plano, arreglo: null });
    });
    dibujarResultado(caja, figura.arreglo);
    cerrarFigura(caja, figura);
    return;
  }
  if (figura.clase === 'tabla') {
    dibujarTabla(caja, figura);
    cerrarFigura(caja, figura);
    return;
  }

  dibujarArreglo(caja, figura);
  cerrarFigura(caja, figura);
}

// Lo mismo que el dibujo, dicho en una frase, para quien no lo ve.
function descripcionDe(figura) {
  const resaltadas = Array.isArray(figura.resaltar) ? figura.resaltar : [];
  return (
    (figura.titulo ? figura.titulo.replace(/`/g, '') + ' ' : '') +
    `Arreglo de ${figura.valores.length} elementos: ${figura.valores
      .map((v, i) => (Array.isArray(figura.nombres) && figura.nombres[i] ? `${figura.nombres[i]}: ` : '') + (v == null ? 'vacío' : v))
      .join(', ')}` +
    (resaltadas.length ? `. Resaltadas las posiciones ${resaltadas.join(', ')}` : '') +
    (figura.pie ? '. ' + figura.pie.replace(/`/g, '') : '')
  );
}

// Un arreglo en una fila de casilleros, con las posiciones resaltadas y las
// vacias (null) en blanco.
function dibujarArreglo(caja, figura) {
  caja.setAttribute('aria-label', descripcionDe(figura));
  const resaltadas = Array.isArray(figura.resaltar) ? figura.resaltar : [];
  const fila = elemento('div', 'arreglo');
  figura.valores.forEach((valor, i) => {
    const casillero = elemento('div', 'casillero');
    const vacio = valor == null;
    const clase = 'valor' + (vacio ? ' vacio' : '') + (resaltadas.includes(i) ? ' resaltado' : '');
    // Con los nombres de un enumerado, cada uno va bajo su indice.
    const nombre = Array.isArray(figura.nombres) && figura.nombres[i] != null ? figura.nombres[i] : null;
    if (nombre) casillero.classList.add('con-nombre');
    casillero.append(
      elemento('span', 'indice', i),
      ...(nombre ? [elemento('span', 'nombre-de-indice', nombre)] : []),
      elemento('span', clase, vacio ? '\u00A0' : valor)
    );
    fila.appendChild(casillero);
  });
  caja.appendChild(fila);
}

// Una lista enlazada, en abstracto: la variable con una flecha al primer nodo, cada nodo con su dato y su `sig`, y
// `NULL` al final. Sin direcciones ni pila: para eso esta la figura del motor.
function descripcionDeLista(figura) {
  const { datos, resaltar, cabeza } = figura.lista;
  return (
    (figura.titulo ? figura.titulo.replace(/`/g, '') + ' ' : '') +
    (datos.length
      ? `Lista enlazada: ${cabeza} apunta al primer nodo; los datos son ${datos.join(', ')}, y el último apunta a NULL.`
      : `Lista vacía: ${cabeza} apunta a NULL.`) +
    (resaltar.length ? ` Marcados los nodos de las posiciones ${resaltar.join(', ')}.` : '') +
    (figura.pie ? ' ' + figura.pie.replace(/`/g, '') : '')
  );
}

// Las piezas van en unidades que no se cortan: la variable con su flecha y el primer nodo; despues, cada flecha
// con el nodo al que apunta; y el ultimo nodo con su flecha a NULL. Si una unidad baja a la fila siguiente, su
// flecha se oculta y en su lugar se traza la vuelta: sale del ultimo nodo de la fila, pasa por debajo y entra
// por la izquierda al primer nodo de la fila nueva.
function dibujarLista(caja, l) {
  const fila = elemento('div', 'lista-dibujo');
  const flecha = () => elemento('span', 'lista-flecha');
  const puntero = (resaltado) => {
    const celda = elemento('span', 'valor lista-puntero' + (resaltado ? ' resaltado' : ''));
    celda.appendChild(elemento('span', 'lista-punto'));
    return celda;
  };
  const cabeza = elemento('span', 'lista-cabeza');
  cabeza.append(elemento('code', 'lista-nombre', l.cabeza), puntero(false));
  const unidades = [];
  let unidad = elemento('span', 'lista-unidad');
  unidad.append(cabeza, flecha());
  l.datos.forEach((dato, i) => {
    if (i > 0) {
      unidad = elemento('span', 'lista-unidad');
      unidad.appendChild(flecha());
    }
    const marcado = l.resaltar.includes(i);
    const nodo = elemento('span', 'lista-nodo');
    nodo.append(elemento('span', 'valor lista-dato' + (marcado ? ' resaltado' : ''), String(dato)), puntero(marcado));
    unidad.appendChild(nodo);
    if (i < l.datos.length - 1) unidades.push(unidad);
  });
  // Con la lista vacia, la flecha de la variable ya es la que apunta a NULL.
  if (l.datos.length) unidad.appendChild(flecha());
  unidad.appendChild(elemento('code', 'lista-null', 'NULL'));
  unidades.push(unidad);
  fila.append(...unidades);
  caja.appendChild(fila);

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'lista-vueltas');
  svg.setAttribute('aria-hidden', 'true');
  fila.appendChild(svg);
  const trazar = () => {
    svg.replaceChildren();
    const origen = fila.getBoundingClientRect();
    if (!origen.width) return;
    svg.setAttribute('width', origen.width);
    svg.setAttribute('height', origen.height);
    // Las filas: una unidad empieza fila nueva si queda a la izquierda de la anterior.
    const filas = [];
    for (const u of unidades) {
      const r = u.getBoundingClientRect();
      if (!filas.length || r.left < filas.at(-1).at(-1).r.left) filas.push([]);
      filas.at(-1).push({ u, r });
    }
    unidades.forEach((u) => u.classList.remove('tras-corte'));
    for (let k = 1; k < filas.length; k++) {
      const anterior = filas[k - 1];
      const primera = filas[k][0].u;
      primera.classList.add('tras-corte');
      const desde = [...anterior.at(-1).u.querySelectorAll('.lista-puntero')].at(-1).getBoundingClientRect();
      const hacia = primera.querySelector('.lista-nodo').getBoundingClientRect();
      const lugar = primera.querySelector('.lista-flecha').getBoundingClientRect();
      const fondo = Math.max(...anterior.map((x) => x.r.bottom));
      const techo = Math.min(...filas[k].map((x) => x.r.top));
      const x0 = desde.left + desde.width / 2 - origen.left;
      const y0 = desde.top + desde.height / 2 - origen.top;
      const xDerecha = desde.right - origen.left + 8;
      const yMedio = (fondo + techo) / 2 - origen.top;
      const xIzquierda = lugar.left - origen.left + 2;
      const y1 = hacia.top + hacia.height / 2 - origen.top;
      const x1 = hacia.left - origen.left;
      const camino = document.createElementNS(ns, 'path');
      camino.setAttribute('d', `M${x0},${y0} H${xDerecha} V${yMedio} H${xIzquierda} V${y1} H${x1 - 6}`);
      camino.setAttribute('class', 'lista-vuelta');
      const punta = document.createElementNS(ns, 'path');
      punta.setAttribute('d', `M${x1 - 8},${y1 - 5} L${x1},${y1} L${x1 - 8},${y1 + 5} z`);
      punta.setAttribute('class', 'lista-vuelta-punta');
      svg.append(camino, punta);
    }
  };
  requestAnimationFrame(trazar);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(trazar).observe(fila);
}

// Una union: un solo lugar que comparten sus miembros. Arriba, los nombres de
// los miembros (el que tiene el valor, marcado) y abajo el lugar con el valor.
function dibujarUnion(caja, u) {
  const vacio = u.valor == null;
  caja.setAttribute(
    'aria-label',
    `Unión ${u.nombre}: un solo lugar compartido por ${u.miembros.join(', ')}. ` +
      (vacio ? 'Todavía sin valor.' : `Tiene el valor ${u.valor}, guardado en ${u.vigente}.`)
  );
  const bloque = elemento('div', 'union');
  const nombres = elemento('div', 'union-miembros');
  for (const m of u.miembros) {
    nombres.appendChild(elemento('span', 'miembro' + (m === u.vigente && !vacio ? ' vigente' : ''), m));
  }
  bloque.append(
    elemento('span', 'union-nombre', u.nombre),
    nombres,
    elemento('span', 'valor' + (vacio ? ' vacio' : ' resaltado'), vacio ? ' ' : u.valor)
  );
  caja.appendChild(bloque);
}

// El plano: ejes con cuadricula, una circunferencia, segmentos y puntos con su rotulo.
// El dibujo es de 360 de ancho y se escala con la pantalla (los estilos estan en
// la hoja: colores, rayas y el borde claro de los rotulos).
function dibujarPlano(caja, plano) {
  const ns = 'http://www.w3.org/2000/svg';
  const nodo = (etiqueta, atributos, texto) => {
    const n = document.createElementNS(ns, etiqueta);
    for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
    if (texto !== undefined) n.textContent = texto;
    return n;
  };
  const dec = (v) => Math.round(v * 100) / 100;
  const ANCHO = 360;
  const [izq, der, arriba, abajo] = [28, 16, 12, 26];
  const unidad = Math.min((ANCHO - izq - der) / (plano.xmax - plano.xmin), 52);
  const alto = arriba + unidad * (plano.ymax - plano.ymin) + abajo;
  const px = (x) => dec(izq + (x - plano.xmin) * unidad);
  const py = (y) => dec(arriba + (plano.ymax - y) * unidad);

  caja.setAttribute('aria-label', descripcionDePlano(plano));
  const svg = nodo('svg', { class: 'plano', viewBox: `0 0 ${ANCHO} ${dec(alto)}`, 'aria-hidden': 'true' });

  // La cuadricula, con un numero cada "paso" unidades; los ejes son las lineas del cero.
  const primero = (desde) => Math.ceil(desde / plano.paso) * plano.paso;
  for (let x = primero(plano.xmin); x <= plano.xmax; x += plano.paso) {
    svg.appendChild(nodo('line', { class: x === 0 ? 'eje' : 'grilla', x1: px(x), y1: py(plano.ymax), x2: px(x), y2: py(plano.ymin) }));
    svg.appendChild(nodo('text', { class: 'marca-plano', x: px(x), y: py(plano.ymin) + 15, 'text-anchor': 'middle' }, x));
  }
  for (let y = primero(plano.ymin); y <= plano.ymax; y += plano.paso) {
    svg.appendChild(nodo('line', { class: y === 0 ? 'eje' : 'grilla', x1: px(plano.xmin), y1: py(y), x2: px(plano.xmax), y2: py(y) }));
    svg.appendChild(nodo('text', { class: 'marca-plano', x: px(plano.xmin) - 5, y: py(y) + 4, 'text-anchor': 'end' }, y));
  }
  svg.appendChild(nodo('text', { class: 'nombre-eje', x: px(plano.xmax) - 3, y: py(0) - 6, 'text-anchor': 'end' }, 'x'));
  svg.appendChild(nodo('text', { class: 'nombre-eje', x: px(0) + 6, y: py(plano.ymax) + 11 }, 'y'));

  if (plano.circulo) {
    const c = plano.circulo;
    svg.appendChild(nodo('circle', { class: 'circulo-plano', cx: px(c.centro.x), cy: py(c.centro.y), r: dec(c.radio * unidad) }));
  }

  for (const s of plano.segmentos) {
    const [x1, y1, x2, y2] = [px(s.desde.x), py(s.desde.y), px(s.hasta.x), py(s.hasta.y)];
    svg.appendChild(nodo('line', { class: `segmento-plano ${s.estilo}`, x1, y1, x2, y2 }));
    if (!s.rotulo) continue;
    // El rotulo va al costado del segmento, del lado de arriba (o a la derecha si es vertical).
    const largo = Math.hypot(x2 - x1, y2 - y1) || 1;
    let [nx, ny] = [-(y2 - y1) / largo, (x2 - x1) / largo];
    if (ny > 1e-6 || (Math.abs(ny) <= 1e-6 && nx < 0)) [nx, ny] = [-nx, -ny];
    nx *= s.lado;
    ny *= s.lado;
    // Si el segmento es empinado el rotulo empieza (o termina) junto a el, para no pisarlo.
    const lateral = Math.abs(nx) > 0.5;
    const separacion = lateral ? 8 : 11;
    svg.appendChild(
      nodo(
        'text',
        {
          class: 'rotulo-plano',
          x: dec((x1 + x2) / 2 + nx * separacion),
          y: dec((y1 + y2) / 2 + ny * separacion + 4),
          'text-anchor': lateral ? (nx > 0 ? 'start' : 'end') : 'middle',
        },
        s.rotulo
      )
    );
  }

  for (const q of plano.puntos) {
    const [x, y] = [px(q.x), py(q.y)];
    if (q.estilo === 'resaltado') svg.appendChild(nodo('circle', { class: 'anillo-plano', cx: x, cy: y, r: 9 }));
    svg.appendChild(nodo('circle', { class: `punto-plano ${q.estilo}`, cx: x, cy: y, r: 4.5 }));
    if (!q.rotulo) continue;
    // Por defecto a la derecha y arriba del punto (si no entra, a la izquierda o
    // abajo); "lado" lo manda a la izquierda o debajo.
    const ancho = q.rotulo.length * 6.6;
    const aLaIzquierda = q.lado === 'izquierda' || (q.lado === 'derecha' && x + 8 + ancho > ANCHO - 4);
    const debajo = q.lado === 'abajo' || y - 9 < arriba + 6;
    svg.appendChild(
      nodo(
        'text',
        {
          class: 'rotulo-plano',
          x: q.lado === 'abajo' ? x : aLaIzquierda ? x - 8 : x + 8,
          y: debajo ? y + 18 : y - 8,
          'text-anchor': q.lado === 'abajo' ? 'middle' : aLaIzquierda ? 'end' : 'start',
        },
        q.rotulo
      )
    );
  }
  caja.appendChild(svg);
}

// Un diagrama de Venn: dos circulos que se cruzan, con los numeros de cada region y la
// region que es el resultado de la operacion resaltada. Las partes de un circulo que
// no son resultado se dejan sin color: se recortan con una mascara.
let vennsDibujados = 0;
function dibujarVenn(caja, v) {
  const ns = 'http://www.w3.org/2000/svg';
  const nodo = (etiqueta, atributos, texto) => {
    const n = document.createElementNS(ns, etiqueta);
    for (const [k, val] of Object.entries(atributos)) n.setAttribute(k, val);
    if (texto !== undefined) n.textContent = texto;
    return n;
  };
  const id = `venn-${++vennsDibujados}`;
  const [ra, rb] = [{ x: 135, y: 108, r: 82 }, { x: 225, y: 108, r: 82 }];
  const svg = nodo('svg', { class: 'venn', viewBox: '0 0 360 210', 'aria-hidden': 'true' });
  caja.setAttribute('aria-label', descripcionDeVenn(v));

  // Los recortes: el circulo a, el circulo b y "a sin b" (una mascara con b en negro).
  const defs = nodo('defs', {});
  const clipA = nodo('clipPath', { id: `${id}-a` });
  clipA.appendChild(nodo('circle', { cx: ra.x, cy: ra.y, r: ra.r }));
  const clipB = nodo('clipPath', { id: `${id}-b` });
  clipB.appendChild(nodo('circle', { cx: rb.x, cy: rb.y, r: rb.r }));
  const mascara = nodo('mask', { id: `${id}-sin` });
  mascara.append(nodo('rect', { x: 0, y: 0, width: 360, height: 210, fill: 'white' }), nodo('circle', { cx: rb.x, cy: rb.y, r: rb.r, fill: 'black' }));
  const mascaraInversa = nodo('mask', { id: `${id}-sin-a` });
  mascaraInversa.append(nodo('rect', { x: 0, y: 0, width: 360, height: 210, fill: 'white' }), nodo('circle', { cx: ra.x, cy: ra.y, r: ra.r, fill: 'black' }));
  defs.append(clipA, clipB, mascara, mascaraInversa);
  svg.appendChild(defs);

  // La region resaltada.
  const relleno = (cx, cy, r, extra) => nodo('circle', { class: 'region-venn', cx, cy, r, ...extra });
  if (v.resaltar === 'union') {
    // Los dos circulos van en un grupo y la transparencia es del grupo: asi donde se cruzan
    // no se suman las dos capas y la zona de los dos se ve del mismo color que el resto.
    const grupo = nodo('g', { class: 'union-venn' });
    grupo.append(nodo('circle', { class: 'relleno-venn', cx: ra.x, cy: ra.y, r: ra.r }), nodo('circle', { class: 'relleno-venn', cx: rb.x, cy: rb.y, r: rb.r }));
    svg.appendChild(grupo);
  }
  if (v.resaltar === 'interseccion') svg.appendChild(relleno(rb.x, rb.y, rb.r, { 'clip-path': `url(#${id}-a)` }));
  if (v.resaltar === 'diferencia') svg.appendChild(relleno(ra.x, ra.y, ra.r, { mask: `url(#${id}-sin)` }));
  if (v.resaltar === 'diferenciaInversa') svg.appendChild(relleno(rb.x, rb.y, rb.r, { mask: `url(#${id}-sin-a)` }));

  // Los contornos y los nombres de los conjuntos.
  svg.append(
    nodo('circle', { class: 'contorno-venn', cx: ra.x, cy: ra.y, r: ra.r }),
    nodo('circle', { class: 'contorno-venn', cx: rb.x, cy: rb.y, r: rb.r }),
    nodo('text', { class: 'nombre-venn', x: ra.x - ra.r + 6, y: 16, 'text-anchor': 'start' }, v.nombres[0]),
    nodo('text', { class: 'nombre-venn', x: rb.x + rb.r - 6, y: 16, 'text-anchor': 'end' }, v.nombres[1])
  );

  // Los numeros de cada region, en una columna centrada en ella; los del resultado, en negrita.
  const enResultado = new Set(v.resultado);
  const columna = (numeros, x) => {
    const paso = 22;
    const arriba = ra.y - ((numeros.length - 1) * paso) / 2;
    numeros.forEach((n, k) => {
      svg.appendChild(
        nodo('text', { class: 'numero-venn' + (enResultado.has(n) ? ' resultado' : ''), x, y: arriba + k * paso + 5, 'text-anchor': 'middle' }, n)
      );
    });
  };
  columna(v.soloA, (ra.x - ra.r + (rb.x - rb.r)) / 2);
  columna(v.ambos, (ra.x + rb.x) / 2);
  columna(v.soloB, (ra.x + ra.r + (rb.x + rb.r)) / 2);
  caja.appendChild(svg);
}

// El diagrama dicho en palabras, para quien no lo ve.
function descripcionDeVenn(v) {
  const cuales = (c) => (c.length ? c.join(', ') : 'ninguno');
  const region = REGIONES_DE_VENN[v.resaltar].replaceAll('{a}', v.nombres[0]).replaceAll('{b}', v.nombres[1]);
  return (
    `Diagrama de Venn de los conjuntos ${v.nombres[0]} y ${v.nombres[1]}. ` +
    `${v.nombres[0]} tiene ${cuales(v.a)}; ${v.nombres[1]} tiene ${cuales(v.b)}. ` +
    `Solo en ${v.nombres[0]}: ${cuales(v.soloA)}. En los dos: ${cuales(v.ambos)}. Solo en ${v.nombres[1]}: ${cuales(v.soloB)}. ` +
    `Resaltado, ${region}: ${cuales(v.resultado)}.`
  );
}

// El plano dicho en palabras, para quien no lo ve.
function descripcionDePlano(plano) {
  const en = (c) => `(${c.x}, ${c.y})`;
  const partes = ['Plano con ejes x e y.'];
  if (plano.puntos.length) {
    partes.push(
      'Puntos: ' +
        plano.puntos
          .map((q) => en(q) + (q.estilo === 'dentro' ? ' (dentro)' : q.estilo === 'fuera' ? ' (fuera)' : q.estilo === 'resaltado' ? ' (resaltado)' : ''))
          .join(', ') +
        '.'
    );
  }
  if (plano.segmentos.length) {
    partes.push(
      'Segmentos: ' +
        plano.segmentos.map((s) => `de ${en(s.desde)} a ${en(s.hasta)}${s.rotulo ? ', ' + s.rotulo : ''}`).join('; ') +
        '.'
    );
  }
  if (plano.circulo) partes.push(`Circunferencia de radio ${plano.circulo.radio} con centro en ${en(plano.circulo.centro)}.`);
  return partes.join(' ');
}

// La escalera de acceso: cada escalon da mas acceso que el anterior.
function dibujarEscalera(caja, escalones) {
  caja.setAttribute(
    'aria-label',
    'Escalera de acceso, de menos a más: ' + escalones.map((e) => `${e.nombre} (${e.detalle.replace(/\`/g, '')})`).join('; ')
  );
  const escalera = elemento('div', 'escalera');
  escalones.forEach((e, i) => {
    const escalon = elemento('div', `escalon escalon-${i + 1}`);
    escalon.append(elemento('span', 'escalon-nombre', e.nombre), elementoConCodigo('span', 'escalon-detalle', e.detalle));
    escalera.appendChild(escalon);
  });
  caja.appendChild(escalera);
}

// La memoria de un programa en un momento (la pila y el monticulo), con el motor de memoria:
// el programa se ejecuta y se muestra la figura justo antes de ejecutar la linea "linea".
async function dibujarMotor(caja, motor) {
  // El lugar se reserva ya (despues del titulo y antes de la salida); el dibujo llega cuando carga el motor.
  const lugar = elemento('div', 'rep-figura');
  caja.appendChild(lugar);
  try {
    const [{ ejecutar }, { Figura }] = await Promise.all([import('./motor/interprete.js'), import('./motor/figura.js')]);
    const r = ejecutar(analizador, motor.codigo, { entrada: motor.entrada || '', traza: true });
    const foto = r.traza.find((f) => f.linea === motor.linea) || r.traza[r.traza.length - 1];
    if (!foto) return;
    // ("vista": "abstracta" la fija en esa vista; si no, la de memoria)
    const figura = new Figura(lugar, { cabezas: motor.cabezas || null, vista: motor.vista || null });
    figura.mostrar(foto, null);
    // Con el panel ya en la pagina se mide, y si cambia el ancho se vuelve a ajustar.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => figura.fijarEscala({})).observe(lugar);
    figura.fijarEscala({});
  } catch (error) {
    console.error('No se pudo dibujar la memoria de la consigna:', error);
  }
}

// El reproductor de un programa: lo ejecuta con el motor de memoria y arma el reproductor.
// "datos" es { fuente, entrada, cabezas } y, si hay varios casos para probar, "banco" ([{ etiqueta, llamada, fuente }]) y "actual":
// con un selector encima, que arma de nuevo el reproductor con el caso elegido. Con "propios" (ver propiosDeLaFuncion en el corrector) hay
// ademas un boton "Otros valores..." que abre una tarjeta para escribir los argumentos de la llamada.
async function reproductorDe(datos, consigna) {
  const primero = await reproductorDeUnCaso(datos, consigna);
  const hayBanco = Boolean(datos.banco && datos.banco.length >= 2);
  const propios = datos.propios || null;
  if (!hayBanco && !propios) return primero;
  const caja = elemento('div', 'rep-con-banco');
  const fila = elemento('div', 'rep-banco');
  const lugar = elemento('div', 'rep-banco-reproductor');
  lugar.append(primero);
  const estado = elemento('span', 'rep-banco-propio');
  estado.hidden = true;
  let lista = null;
  // los argumentos del caso elegido (para precargar la tarjeta) y los que el alumno escribio la ultima vez
  let base = argumentosDeLaLlamada(hayBanco ? datos.banco[datos.actual || 0].llamada : propios ? propios.inicial : null);
  let aceptados = propios ? valoresPropiosRecordados.get(claveDePropios(consigna, propios)) || null : null;
  let casoCambiado = false;
  if (hayBanco) {
    const etiqueta = elemento('label', 'rep-banco-etiqueta', 'Probar con:');
    lista = elemento('select', 'rep-banco-lista');
    lista.id = 'rep-banco-' + (++contadorDeBancos);
    etiqueta.htmlFor = lista.id;
    datos.banco.forEach((c, i) => {
      const opcion = elemento('option', '', c.etiqueta ? c.etiqueta + ' — ' + c.llamada : c.llamada);
      opcion.value = String(i);
      lista.append(opcion);
    });
    lista.value = String(datos.actual || 0);
    lista.addEventListener('change', async () => {
      const caso = datos.banco[Number(lista.value)];
      base = argumentosDeLaLlamada(caso.llamada);
      casoCambiado = true;
      estado.hidden = true;
      try {
        lugar.replaceChildren(await reproductorDeUnCaso({ ...datos, fuente: caso.fuente, entrada: '' }, consigna));
      } catch (error) {
        console.error('No se pudo armar el paso a paso de este caso:', error);
        lugar.replaceChildren(mensaje('aviso', 'No se pudo seguir este caso paso a paso.'));
      }
    });
    fila.append(etiqueta, lista);
  }
  if (propios) {
    const abrir = elemento('button', 'rep-banco-otros', 'Otros valores…');
    abrir.type = 'button';
    abrir.setAttribute('aria-haspopup', 'dialog');
    abrir.setAttribute('aria-expanded', 'false');
    const tarjeta = tarjetaDeValoresPropios(propios, {
      valoresIniciales: () => (aceptados && !casoCambiado ? aceptados : base),
      alAceptar: async (valores) => {
        aceptados = valores;
        casoCambiado = false;
        valoresPropiosRecordados.set(claveDePropios(consigna, propios), valores);
        const llamada = propios.funcion + '(' + valores.join(', ') + ')';
        try {
          lugar.replaceChildren(await reproductorDeUnCaso({ ...datos, fuente: fuenteConValoresPropios(propios, valores), entrada: '', propio: true }, consigna));
          estado.textContent = 'Probando con ' + llamada;
          estado.hidden = false;
          if (lista) lista.selectedIndex = -1;
        } catch (error) {
          console.error('No se pudo armar el paso a paso con estos valores:', error);
          lugar.replaceChildren(mensaje('aviso', 'No se pudo seguir esta llamada paso a paso.'));
        }
      },
      alCerrar: () => {
        abrir.setAttribute('aria-expanded', 'false');
        abrir.focus();
      },
    });
    abrir.addEventListener('click', () => {
      if (tarjeta.hidden) {
        abrir.setAttribute('aria-expanded', 'true');
        tarjeta.abrir(abrir);
      } else tarjeta.cerrar();
    });
    fila.append(abrir, estado, tarjeta);
  }
  caja.append(fila, lugar);
  return caja;
}
let contadorDeBancos = 0;
const valoresPropiosRecordados = new Map(); // los ultimos valores escritos, por consigna y funcion (mientras dura la sesion)
const claveDePropios = (consigna, propios) => (consigna && consigna.id ? consigna.id : '') + ':' + propios.funcion + '/' + propios.parametros.length;

// Los argumentos de una llamada escrita ("quitar(2132, 1)"): ["2132", "1"], o null.
function argumentosDeLaLlamada(llamada) {
  if (!llamada) return null;
  const a = llamada.indexOf('(');
  const b = llamada.lastIndexOf(')');
  if (a < 0 || b < a) return null;
  const argumentos = [];
  let profundidad = 0;
  let actual = '';
  for (const c of llamada.slice(a + 1, b)) {
    if (c === ',' && profundidad === 0) {
      argumentos.push(actual.trim());
      actual = '';
      continue;
    }
    if ('([{'.includes(c)) profundidad++;
    if (')]}'.includes(c)) profundidad--;
    actual += c;
  }
  if (actual.trim() || argumentos.length) argumentos.push(actual.trim());
  return argumentos;
}

// Un valor escrito por el alumno para un parametro numerico: { valor } (como se escribe en C) o { error }. Un entero se normaliza (007 en C
// es un octal) y tiene que entrar en un int.
function validarValorPropio(texto, tipo) {
  const t = texto.trim();
  if (!t) return { error: 'Escribe un valor.' };
  if (tipo === 'entero') {
    if (!/^[+-]?\d+$/.test(t)) return { error: 'Tiene que ser un número entero, sin decimales ni letras.' };
    const n = Number(t);
    if (!Number.isSafeInteger(n) || n > 2147483647 || n < -2147483648) return { error: 'No entra en un int (de -2147483648 a 2147483647).' };
    return { valor: String(n) };
  }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return { error: 'Tiene que ser un número; los decimales van con punto (2.5).' };
  const n = Number(t);
  if (!Number.isFinite(n)) return { error: 'Es demasiado grande.' };
  return { valor: String(n) };
}

// El programa con un main que llama a la funcion con esos valores.
function fuenteConValoresPropios(propios, valores) {
  const llamada = propios.funcion + '(' + valores.join(', ') + ')';
  return propios.cabeza + '  ' + (propios.formato ? 'printf("' + propios.formato + '\\n", ' + llamada + ');' : llamada + ';') + '\n  return 0;\n}\n';
}

// La tarjeta para escribir los valores de la llamada: no modal (el enunciado y el codigo siguen a la vista), con un campo por parametro,
// la llamada que se va a ejecutar a la vista y la validacion al aceptar (si algo esta mal, no se cierra). Enter acepta y Esc cierra.
function tarjetaDeValoresPropios(propios, { valoresIniciales, alAceptar, alCerrar }) {
  const tarjeta = elemento('form', 'rep-propios');
  tarjeta.hidden = true;
  // El fondo se atenua mientras la tarjeta esta abierta: se ve donde empieza y donde termina.
  const velo = elemento('div', 'rep-propios-velo');
  velo.hidden = true;
  tarjeta.setAttribute('role', 'dialog');
  tarjeta.setAttribute('aria-label', 'Probar con otros valores');
  tarjeta.noValidate = true;
  const titulo = elemento('p', 'rep-propios-titulo', 'Probar con otros valores');
  const vista = elemento('code', 'rep-propios-llamada');
  vista.setAttribute('aria-live', 'polite');
  const campos = propios.parametros.map((p, i) => {
    const grupo = elemento('div', 'rep-propios-campo');
    const id = 'rep-propios-' + (++contadorDeBancos);
    const etiqueta = elemento('label', 'rep-propios-etiqueta', (p.nombre || 'valor ' + (i + 1)) + ' (' + (p.tipo === 'real' ? 'número con decimales' : 'entero') + ')');
    etiqueta.htmlFor = id;
    const entrada = elemento('input', 'rep-propios-entrada');
    entrada.id = id;
    entrada.type = 'text';
    entrada.autocomplete = 'off';
    entrada.spellcheck = false;
    entrada.inputMode = p.tipo === 'real' ? 'decimal' : 'numeric';
    const error = elemento('span', 'rep-propios-error');
    error.id = id + '-error';
    error.hidden = true;
    entrada.setAttribute('aria-describedby', error.id);
    grupo.append(etiqueta, entrada, error);
    return { grupo, entrada, error, p };
  });
  const dibujarVista = () => {
    vista.textContent = propios.funcion + '(' + campos.map((c, i) => c.entrada.value.trim() || (c.p.nombre || 'valor ' + (i + 1))).join(', ') + ')';
  };
  const aceptar = elemento('button', 'rep-propios-aceptar', 'Probar');
  aceptar.type = 'submit';
  const cancelar = elemento('button', 'rep-propios-cancelar', 'Cancelar');
  cancelar.type = 'button';
  const botones = elemento('div', 'rep-propios-botones');
  botones.append(aceptar, cancelar);
  tarjeta.append(titulo, vista, ...campos.map((c) => c.grupo), botones);
  for (const c of campos) {
    c.entrada.addEventListener('input', () => {
      c.error.hidden = true;
      c.entrada.removeAttribute('aria-invalid');
      dibujarVista();
    });
  }
  const fuera = (e) => {
    if (!tarjeta.contains(e.target) && !(tarjeta.disparador && tarjeta.disparador.contains(e.target))) tarjeta.cerrar(false);
  };
  tarjeta.abrir = (disparador) => {
    tarjeta.disparador = disparador;
    const iniciales = valoresIniciales();
    campos.forEach((c, i) => {
      c.entrada.value = iniciales && iniciales[i] !== undefined ? iniciales[i] : '';
      c.error.hidden = true;
      c.entrada.removeAttribute('aria-invalid');
    });
    dibujarVista();
    if (!velo.isConnected) tarjeta.before(velo);
    velo.hidden = false;
    tarjeta.hidden = false;
    document.addEventListener('pointerdown', fuera, true);
    campos[0].entrada.focus();
    campos[0].entrada.select();
  };
  // "devolverFoco": al cerrar con Esc o con los botones el foco vuelve al boton; al tocar afuera, no (el alumno ya eligio donde ir).
  tarjeta.cerrar = (devolverFoco = true) => {
    tarjeta.hidden = true;
    velo.hidden = true;
    document.removeEventListener('pointerdown', fuera, true);
    if (devolverFoco) alCerrar();
    else if (tarjeta.disparador) tarjeta.disparador.setAttribute('aria-expanded', 'false');
  };
  cancelar.addEventListener('click', () => tarjeta.cerrar());
  tarjeta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      tarjeta.cerrar();
    }
  });
  tarjeta.addEventListener('submit', (e) => {
    e.preventDefault();
    const valores = [];
    let primeroMalo = null;
    for (const c of campos) {
      const r = validarValorPropio(c.entrada.value, c.p.tipo);
      if (r.error) {
        c.error.textContent = r.error;
        c.error.hidden = false;
        c.entrada.setAttribute('aria-invalid', 'true');
        primeroMalo = primeroMalo || c.entrada;
      } else valores.push(r.valor);
    }
    if (primeroMalo) {
      primeroMalo.focus();
      return;
    }
    tarjeta.cerrar();
    alAceptar(valores);
  });
  return tarjeta;
}

async function reproductorDeUnCaso(datos, consigna) {
  const [{ ejecutar }, { crearReproductor }, { mensajeDeError }] = await Promise.all([
    import('./motor/interprete.js'),
    import('./motor/reproductor.js'),
    import('./motor/mensajes.js'),
  ]);
  // "celdas": la consigna muestra tambien la memoria como una matriz, y malloc vuelve a usar lo liberado (asi se ve la diferencia).
  const conCeldas = Boolean(consigna?.celdas);
  const modulo = conCeldas ? await import('./motor/celdas.js') : null;
  const correr = (dispersa) => ejecutar(analizador, datos.fuente, { entrada: datos.entrada || '', traza: true, preguntas: true, reutiliza: conCeldas, dispersa });
  const dispersa = Boolean(modulo?.quiereDispersa());
  const res = correr(dispersa);
  if (!res.traza.length) throw new Error('el programa no tiene nada que seguir');
  const celdas = modulo ? modulo.crearCeldas(res.traza, { ejecutarCon: (d) => correr(d).traza, dispersa }) : null;
  const error = res.error ? { ...res.error, ...mensajeDeError(res.error) } : null;
  // Con valores propios, pasar del limite de llamadas seguidas no quiere decir que la recursion no termine: puede ser un valor grande.
  if (error && datos.propio && error.codigo === 'RECURSION_SIN_FIN') {
    error.mensaje = 'Con estos valores la función se llamó a sí misma más de 200 veces seguidas y el paso a paso se corta ahí. Si el programa está bien, prueba con un valor más chico; si no, puede faltar el caso base o que el argumento no se acerque a él en cada llamada.';
  }
  return crearReproductor({
    codigo: datos.fuente,
    traza: res.traza,
    error,
    titulo: consigna.titulo,
    funciones: res.funciones,
    cabezas: datos.cabezas,
    entrada: res.entrada,
    llamadas: res.llamadas,
    puntos: puntosDeParadaDe(consigna, datos.fuente),
    celdas,
    // "pasoAPaso.figura": la pila de la figura en vez de la tabla de las llamadas (para contar los marcos).
    conTrazado: !datos.figura,
    // "pasoAPaso.arbol" (o "arbol" en una consigna de codigo): el arbol de llamadas en vez de la tabla (una recursion con mas de una
    // llamada por invocacion)
    arbol: Boolean(datos.arbol || consigna?.arbol),
  });
}

// Los puntos de parada de una consigna se conservan al cambiar de caso o de valores (mientras dura la sesion); si el codigo de la
// respuesta cambia (lo de antes del main), las lineas ya no son las mismas y se empieza de cero.
const puntosDeParadaGuardados = new Map();
function puntosDeParadaDe(consigna, fuente) {
  const id = consigna && consigna.id ? consigna.id : '';
  const i = fuente.lastIndexOf('int main');
  const previo = i >= 0 ? fuente.slice(0, i) : fuente;
  const guardado = puntosDeParadaGuardados.get(id);
  if (guardado && guardado.previo === previo) return guardado.puntos;
  const puntos = new Set();
  puntosDeParadaGuardados.set(id, { previo, puntos });
  return puntos;
}

// Un programa para cada valor de n (ver "probarN" en serie.js): el selector "Probar con:" del paso a paso.
function casosDeN(plantilla, probarN) {
  const banco = [];
  for (let n = probarN.desde; n <= probarN.hasta; n++) banco.push({ llamada: 'n = ' + n, fuente: programaConN(plantilla, probarN, n) });
  const actual = probarN.inicial - probarN.desde;
  return { banco, actual, fuente: banco[actual].fuente };
}

// El paso a paso de un cuestionario: junto a "Siguiente", solo despues de acertar (no adelanta la
// respuesta). Ejecuta el programa de "pasoAPaso.codigo" o, si no lo trae, el del dibujo del motor.
let pasoDeCuestionario = null; // { consigna, datos }

function ofrecerPasoAPaso(r, consigna) {
  const boton = $('ver-paso-cuestionario');
  boton.hidden = true;
  pasoDeCuestionario = null;
  if (!(r.correcto && consigna.opciones && consigna.pasoAPaso)) return;
  const p = consigna.pasoAPaso;
  const base = p.codigo != null ? p : consigna.dibujo?.motor;
  if (!base) return;
  pasoDeCuestionario = {
    consigna,
    datos: { fuente: base.codigo, entrada: p.entrada || base.entrada || '', cabezas: p.cabezas || base.cabezas || null, guia: p.guia, ...(p.figura ? { figura: true } : {}), ...(p.arbol ? { arbol: true } : {}) },
  };
  if (p.probarN) Object.assign(pasoDeCuestionario.datos, casosDeN(base.codigo, p.probarN));
  boton.hidden = false;
  boton.classList.remove('destello');
  void boton.offsetWidth;
  boton.classList.add('destello');
}

async function verPasoDeCuestionario() {
  if (!pasoDeCuestionario) return;
  const { consigna, datos } = pasoDeCuestionario;
  const lugar = $('paso-del-editor');
  try {
    // La guia, encima del reproductor: se lee justo cuando se va a usar la figura.
    const guia = datos.guia ? elementoConCodigo('p', 'paso-a-paso-guia', datos.guia) : null;
    const reproductor = await reproductorDe(datos, consigna);
    lugar.replaceChildren(...(guia ? [guia, reproductor] : [reproductor]));
  } catch (error) {
    console.error('No se pudo armar el paso a paso:', error);
    lugar.replaceChildren(mensaje('aviso', 'No se pudo seguir este programa paso a paso.'));
  }
  lugar.hidden = false;
  const sinAnimar = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lugar.scrollIntoView({ behavior: sinAnimar ? 'auto' : 'smooth', block: 'nearest' });
}

// El boton "Paso a paso" del editor ejecuta solo lo que ya se comprobo: asi lo que se ve coincide con
// el veredicto de los mensajes, y el programa se puede ejecutar. Se guarda el texto comprobado (sin
// los espacios del final) y su ejecucion; si el editor cambia, el boton queda apagado y, al tocarlo,
// un aviso explica por que. Una consigna que trae un programa cargado ("comienza") arranca con ese
// texto como comprobado (si se ejecuta).
let pasoComprobado = null; // { indice, texto, datos, inicial }
let pasoListo = false;

const normalizar = (texto) =>
  texto
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((linea) => linea.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\s+$/, '');

const AVISOS_DEL_PASO = {
  sin: 'Pulse «Comprobar» para ver el paso a paso.',
  cambio: 'Cambió el código: pulse «Comprobar» para ver el paso a paso.',
  noejecuta: 'El programa todavía no se puede ejecutar: corrija lo que se señala y pulse «Comprobar».',
};

// La consigna actual, si es de codigo y se corrige ejecutando el programa.
function consignaConPaso() {
  const consigna = serie?.consignas[repasando ?? hechas.length];
  return consigna && !consigna.opciones && !consigna.pila && consigna.requiere?.some((regla) => regla.memoria || regla.apoyo || (regla.funcion && regla.funcion.recursiva)) ? consigna : null;
}

// 'listo' (se puede ver), 'sin' (nunca se comprobo), 'cambio' (se edito despues) o 'noejecuta'
// (se comprobo pero el programa no llego a ejecutarse).
function estadoDelPaso() {
  const e = pasoComprobado;
  if (!e || e.indice !== (repasando ?? hechas.length)) return 'sin';
  if (normalizar($('respuesta').value) !== e.texto) return 'cambio';
  return e.datos ? 'listo' : e.inicial ? 'sin' : 'noejecuta';
}

function cerrarAvisoPaso() {
  $('aviso-paso').hidden = true;
  $('aviso-paso').replaceChildren();
}

function mostrarAvisoPaso(texto) {
  const caja = mensaje('aviso', texto);
  const cerrar = elemento('button', 'cerrar-aviso', '×');
  cerrar.type = 'button';
  cerrar.setAttribute('aria-label', 'Cerrar el aviso');
  cerrar.addEventListener('click', cerrarAvisoPaso);
  caja.append(cerrar);
  $('aviso-paso').replaceChildren(caja);
  $('aviso-paso').hidden = false;
}

// "destello": que el boton llame la atencion si acaba de poder usarse.
function actualizarBotonPasoAPaso(destello = false) {
  const boton = $('ver-paso-a-paso');
  boton.hidden = !consignaConPaso();
  if (boton.hidden) {
    cerrarAvisoPaso();
    pasoListo = false;
    return;
  }
  const listo = estadoDelPaso() === 'listo';
  boton.setAttribute('aria-disabled', String(!listo));
  boton.classList.toggle('apagado', !listo);
  if (listo) {
    cerrarAvisoPaso();
    if (destello && !pasoListo) {
      boton.classList.remove('destello');
      void boton.offsetWidth;
      boton.classList.add('destello');
    }
  }
  pasoListo = listo;
}

// Despues de comprobar una consigna de codigo: queda lista la ejecucion de ese texto, si la hubo.
function registrarPasoComprobado(indice, respuesta, r) {
  if (!consignaConPaso()) return;
  pasoComprobado = { indice, texto: normalizar(respuesta), datos: r.memoria || null, inicial: false };
  $('paso-del-editor').hidden = true;
  $('paso-del-editor').replaceChildren();
  actualizarBotonPasoAPaso(true);
}

async function verPasoAPasoDelEditor() {
  const consigna = consignaConPaso();
  if (!consigna) return;
  const estado = estadoDelPaso();
  if (estado !== 'listo') {
    mostrarAvisoPaso(AVISOS_DEL_PASO[estado]);
    return;
  }
  const lugar = $('paso-del-editor');
  try {
    lugar.replaceChildren(await reproductorDe(pasoComprobado.datos, consigna));
  } catch (error) {
    console.error('No se pudo armar el paso a paso:', error);
    lugar.replaceChildren(mensaje('aviso', 'No se pudo seguir este programa paso a paso.'));
  }
  lugar.hidden = false;
  const sinAnimar = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lugar.scrollIntoView({ behavior: sinAnimar ? 'auto' : 'smooth', block: 'nearest' });
}

// La memoria: un casillero por variable, con su direccion arriba y su nombre
// abajo. De cada puntero sale una flecha, por debajo, hasta la variable a la
// que apunta.
function dibujarMemoria(caja, celdas) {
  const texto = (v) => (v == null ? '?' : v);
  caja.setAttribute(
    'aria-label',
    'La memoria. ' +
      celdas
        .map((c) => {
          const decl = c.elemento ? c.nombre : `${c.tipo}${c.puntero ? ' *' : ' '}${c.nombre}`;
          return `${decl} en la dirección ${c.direccion}, ` +
            (c.apunta ? `guarda ${c.valor} y apunta a ${c.destino}` : c.valor == null ? 'sin valor' : `vale ${c.valor}`);
        })
        .join('. ')
  );
  const bloque = elemento('div', 'memoria');
  const fila = elemento('div', 'memoria-fila');
  const casilleros = new Map();
  for (const c of celdas) {
    const celda = elemento('div', 'celda');
    celda.append(
      elemento('span', 'direccion', c.direccion),
      elemento('span', 'valor' + (c.valor == null ? ' vacio' : '') + (c.apunta ? ' puntero' : ''), texto(c.valor)),
      elemento('span', 'nombre-de-celda', c.elemento ? c.nombre : `${c.tipo}${c.puntero ? ' *' : ' '}${c.nombre}`)
    );
    casilleros.set(c.nombre, celda);
    fila.appendChild(celda);
  }
  bloque.appendChild(fila);
  caja.appendChild(bloque);

  // Las flechas: una curva por debajo de los casilleros, de cada puntero a su destino.
  const flechas = celdas.filter((c) => c.apunta);
  if (!flechas.length) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'memoria-flechas');
  svg.setAttribute('aria-hidden', 'true');
  bloque.appendChild(svg);
  const trazar = () => {
    svg.replaceChildren();
    const origen = bloque.getBoundingClientRect();
    const alto = 14 + 10 * flechas.length;
    svg.setAttribute('width', origen.width);
    svg.setAttribute('height', alto);
    const punta = document.createElementNS(ns, 'defs');
    punta.innerHTML =
      '<marker id="punta-memoria" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker>';
    svg.appendChild(punta);
    flechas.forEach((c, k) => {
      const desde = casilleros.get(c.nombre).querySelector('.valor').getBoundingClientRect();
      const hasta = casilleros.get(c.destino).querySelector('.valor').getBoundingClientRect();
      const x1 = desde.left + desde.width / 2 - origen.left;
      const x2 = hasta.left + hasta.width / 2 - origen.left;
      const profundidad = 10 + 10 * k + (Math.abs(x1 - x2) > 0 ? 6 : 0);
      const camino = document.createElementNS(ns, 'path');
      camino.setAttribute('d', `M${x1},0 C${x1},${profundidad + 12} ${x2},${profundidad + 12} ${x2},2`);
      camino.setAttribute('class', 'flecha');
      camino.setAttribute('marker-end', 'url(#punta-memoria)');
      svg.appendChild(camino);
    });
  };
  requestAnimationFrame(trazar);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(trazar).observe(fila);
}

// Lo que tiene que mostrar el programa, en un recuadro de consola.
// Sola, va en la tarjeta "Lo que muestra el programa": el encabezado ya dice que es, sin rotulo.
function dibujarSalida(caja, salida, conRotulo = true) {
  if (!salida) return;
  if (conRotulo) caja.appendChild(elemento('p', 'titulo-figura', 'Así tiene que verse la salida:'));
  caja.appendChild(elemento('pre', 'salida', salida));
}

// La tabla: los indices de las columnas arriba y los de las filas a la izquierda.
// Puede llevar el nombre de las filas (en vertical, a la izquierda) y el de las
// columnas (arriba), la diagonal resaltada y, aparte, el arreglo del resultado.
function dibujarTabla(caja, figura) {
  const filas = figura.filas;
  const columnas = filas[0].length;
  const conRotuloFilas = Boolean(figura.rotuloFilas);
  const conRotuloColumnas = Boolean(figura.rotuloColumnas);
  // Los nombres de un enumerado: uno junto al indice de cada fila y de cada columna.
  const conNombresFilas = Array.isArray(figura.nombresFilas);
  const conNombresColumnas = Array.isArray(figura.nombresColumnas);
  const resultado = figura.arreglo;
  const alLado = Boolean(resultado && resultado.vertical);
  caja.setAttribute(
    'aria-label',
    `Tabla de ${filas.length} filas y ${columnas} columnas` +
      (conRotuloFilas ? `: las filas son ${figura.rotuloFilas}` : '') +
      (conRotuloColumnas ? `, las columnas son ${figura.rotuloColumnas}` : '') +
      (conNombresFilas ? `. Filas: ${figura.nombresFilas.join(', ')}` : '') +
      (conNombresColumnas ? `. Columnas: ${figura.nombresColumnas.join(', ')}` : '') +
      (figura.resaltar === 'diagonal' ? ', con la diagonal principal resaltada' : '') +
      '. ' +
      filas.map((fila, i) => `Fila ${i}: ${fila.join(', ')}`).join('. ') +
      (resultado ? `. Arreglo ${resultado.nombre}: ${resultado.valores.join(', ')}` : '')
  );
  const tabla = elemento('div', 'tabla');
  // Lineas de la grilla (desde 1): [rotulo de filas] indice, valores y, si el
  // resultado va al lado, un espacio, sus indices y sus valores.
  const desfase = (conRotuloFilas ? 1 : 0) + (conNombresFilas ? 1 : 0);
  const colIndice = desfase + 1;
  const colEspacio = colIndice + columnas + 1;
  const colIndiceResultado = colEspacio + 1;
  const colResultado = colEspacio + 2;
  const ancho = Array(desfase).fill('auto').concat(['auto'], Array(columnas).fill('auto'));
  if (alLado) ancho.push('28px', 'auto', 'auto');
  tabla.style.gridTemplateColumns = ancho.join(' ');
  const poner = (e, fila, columna, largo = 1, alto = 1) => {
    e.style.gridRow = `${fila} / span ${alto}`;
    e.style.gridColumn = `${columna} / span ${largo}`;
    tabla.appendChild(e);
  };

  let r = 1;
  if (conRotuloColumnas) {
    poner(elemento('span', 'rotulo rotulo-columnas', figura.rotuloColumnas), r, colIndice + 1, columnas);
    if (alLado) poner(elemento('span', 'rotulo rotulo-columnas', resultado.nombre), r, colIndiceResultado, 2);
    r++;
  } else if (alLado) {
    poner(elemento('span', 'rotulo rotulo-columnas', resultado.nombre), r, colIndiceResultado, 2);
    r++;
  }
  // Los nombres de las columnas, y debajo sus indices.
  if (conNombresColumnas) {
    figura.nombresColumnas.forEach((nombre, j) =>
      poner(elemento('span', 'nombre-de-indice', nombre), r, colIndice + 1 + j)
    );
    r++;
  }
  for (let j = 0; j < columnas; j++) poner(elemento('span', 'indice', j), r, colIndice + 1 + j);
  const primeraFila = r + 1;
  if (conRotuloFilas) {
    poner(elemento('span', 'rotulo rotulo-filas', figura.rotuloFilas), primeraFila, 1, 1, filas.length);
  }
  filas.forEach((fila, i) => {
    if (conNombresFilas) {
      poner(elemento('span', 'nombre-de-indice de-fila', figura.nombresFilas[i]), primeraFila + i, colIndice - 1);
    }
    poner(elemento('span', 'indice de-fila', i), primeraFila + i, colIndice);
    fila.forEach((valor, j) => {
      const resaltado = figura.resaltar === 'diagonal' && i === j ? ' resaltado' : '';
      poner(elemento('span', 'valor' + resaltado, valor), primeraFila + i, colIndice + 1 + j);
    });
    if (alLado) {
      poner(elemento('span', 'indice de-fila', i), primeraFila + i, colIndiceResultado);
      poner(elemento('span', 'valor', resultado.valores[i]), primeraFila + i, colResultado);
    }
  });
  caja.appendChild(tabla);
  if (resultado && !alLado) dibujarResultado(caja, resultado);
}

// El arreglo con el resultado que tiene que quedar, aparte de la tabla, como
// cualquier arreglo: sus indices arriba y los bordes enteros.
function dibujarResultado(caja, resultado) {
  if (!resultado || resultado.vertical) return;
  caja.appendChild(elementoConCodigo('p', 'titulo-figura separado', `Así tiene que quedar \`${resultado.nombre}\`:`));
  const fila = elemento('div', 'arreglo');
  resultado.valores.forEach((valor, i) => {
    const casillero = elemento('div', 'casillero');
    casillero.append(elemento('span', 'indice', i), elemento('span', 'valor', valor));
    fila.appendChild(casillero);
  });
  caja.appendChild(fila);
}

let zonaEnlazar = null; // la zona de la consigna actual, si se responde enlazando nodos
let zonaClasificar = null; // la zona de la consigna actual, si se responde clasificando (ver clasificar.js)

function comprobar() {
  const indice = repasando ?? hechas.length;
  const consigna = serie?.consignas[indice];
  const esCuestionario = Boolean(consigna?.opciones);
  const esPila = Boolean(consigna?.pila);
  const esEnlazar = Boolean(consigna?.enlazar);
  const esClasificar = Boolean(consigna?.clasificar);
  if (!consigna || (!esCuestionario && !esPila && !esEnlazar && !esClasificar && $('respuesta').readOnly)) return;
  pendiente = null;
  // En una de opciones la respuesta es el lugar de la opcion elegida.
  const elegida = esCuestionario ? document.querySelector('#opciones input:checked') : null;
  if (esCuestionario && !elegida) {
    mostrarResultado([mensaje('aviso', 'Elija una de las opciones para comprobar.')]);
    return;
  }
  const respuesta = esCuestionario
    ? elegida.value
    : esPila
      ? respuestaDePila(consigna)
      : esEnlazar
        ? zonaEnlazar.respuesta()
        : esClasificar
          ? zonaClasificar.respuesta()
          : $('respuesta').value;
  let r;
  try {
    r = corregirPaso(analizador, serie, indice, avanceMostrado(), respuesta);
  } catch (e) {
    // Es un error de como esta armada la consigna, no de la respuesta: no hay
    // nada que el alumno pueda corregir, pero tiene que enterarse de que no es
    // culpa suya.
    console.error(`La consigna "${consigna.id}" esta mal armada:`, e);
    mostrarResultado([
      mensaje('error', 'Esta consigna tiene un problema y no se puede corregir. No es un error de su respuesta: avise al docente.'),
    ]);
    return;
  }
  // Un repaso no cuenta como intento: la serie ya estaba resuelta.
  if (repasando == null) {
    registrarIntento(consigna, r);
    enviarIntento({
      serie: serie.id,
      consigna: consigna.id,
      resultado: r.correcto ? (r.mejorable ? 'mejorable' : 'correcto') : 'incorrecto',
      conAyuda: pidioSolucion,
      codigos: codigosDe(r),
    });
  }
  ofrecerInforme(consigna, esCuestionario, respuesta, r);
  if (esPila) marcarPila(consigna, r.diagnosticos);
  else if (esClasificar) zonaClasificar.marcar(r.diagnosticos);
  else if (!esCuestionario && !esEnlazar) (conHuecos.activo() ? conHuecos : editor).marcar(r.diagnosticos);

  // En un cuestionario el mensaje de la opcion va debajo de ella.
  let cajas = r.diagnosticos.map((d) => mensaje(d.nivel, d.mensaje, d.linea, d.bloques));
  let delaOpcion = null;
  if (esCuestionario) {
    const lugar = Number(respuesta);
    const d = r.diagnosticos[0];
    cajas = [];
    if (d) delaOpcion = mensajeDeOpcion(lugar, r.correcto ? 'bien' : 'error', d.mensaje, r.correcto ? 'correcta' : 'incorrecta');
    else cajasDeOpcion.get(lugar).etiqueta.classList.add('correcta');
    if (r.correcto) explicarLasDemas(consigna, capturasPrevias(serie, indice, avanceMostrado()), lugar);
    if (r.correcto) graficoConOrdenes();
  }
  $('siguiente').hidden = !r.correcto;
  if (r.correcto) {
    pendiente = {
      hecha: { codigo: respuesta.trim(), conAyuda: pidioSolucion, excelente: !r.mejorable },
      resultado: r,
    };
    const ultima = repasando == null && hechas.length + 1 >= serie.consignas.length;
    // Con algo para mejorar, el boton que se destaca sigue siendo "Comprobar".
    $('siguiente').classList.toggle('principal', !r.mejorable);
    if (r.mejorable) {
      // Vale, pero hay una forma mejor: puede arreglarla y comprobar de
      // nuevo, o seguir con lo que tiene. Por eso el editor no se bloquea.
      // Sin nada que mejorar pero con algo que no se pudo comprobar: no es
      // "excelente", y no se dice que haya algo para mejorar.
      const hayMejoras = r.diagnosticos.some((d) => d.nivel === 'mejora');
      cajas.unshift(
        mensaje(
          'bien',
          r.sinVerificar && !hayMejoras
            ? 'Correcto, pero no pude comprobar todo. Puede revisarlo y comprobar de nuevo, o seguir así.'
            : 'Correcto, y se puede mejorar. Puede cambiarlo y comprobar de nuevo, o seguir así.'
        )
      );
      $('siguiente').textContent = repasando != null ? 'Volver así' : ultima ? 'Terminar así' : 'Seguir así';
    } else {
      cajas.unshift(mensaje('bien', pidePracticas(serie) ? 'Excelente.' : 'Correcto.'));
      $('respuesta').readOnly = true;
      for (const radio of document.querySelectorAll('#opciones input')) radio.disabled = true;
      if (esPila) bloquearPila();
      if (esEnlazar) zonaEnlazar.bloquear();
      if (esClasificar) zonaClasificar.bloquear();
      $('comprobar').hidden = true;
      // "Ver una solucion" queda: con la respuesta bien, es otra forma de resolver lo mismo.
      $('siguiente').textContent = repasando != null ? 'Volver' : ultima ? 'Terminar' : 'Siguiente';
      $('siguiente').focus({ preventScroll: true });
    }
  }
  mostrarResultado(cajas, delaOpcion);
  ofrecerPasoAPaso(r, consigna);
  if (!esCuestionario && !esPila && !esEnlazar && !esClasificar) registrarPasoComprobado(indice, respuesta, r);
}

// Los mensajes quedan debajo del editor, y con el codigo previo arriba suelen
// caer fuera de la pantalla: sin esto, comprobar parece no hacer nada. Se
// desplaza lo justo para que entren, sin llevarse el editor si no hace falta.
// "destino" es el mensaje de una opcion, si lo que hay que ver esta ahi.
function mostrarResultado(cajas, destino) {
  const resultado = $('resultado');
  resultado.replaceChildren(...cajas);
  const sinAnimar = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  (cajas.length ? resultado : destino || resultado).scrollIntoView({ behavior: sinAnimar ? 'auto' : 'smooth', block: 'nearest' });
}

// Lo comprobado vale para el texto que se comprobo: si despues lo cambia, hay
// que comprobar de nuevo antes de seguir.
function alEscribir() {
  if (!pendiente) return;
  pendiente = null;
  $('siguiente').hidden = true;
  $('resultado').replaceChildren();
  ocultarInforme();
}

// ---- informar un problema -------------------------------------------------------

const MAX_RESPUESTA = 5000;
const MAX_PREVIO = 15000;
const MAX_MENSAJES = 4000;

function recortar(texto, largo) {
  return texto.length > largo ? texto.slice(0, largo) + '\n// ...(recortado)' : texto;
}

// Los mensajes tal como se le mostraron, con su codigo: el texto puede haber
// cambiado cuando se lea el informe, y el codigo dice de que regla venian.
function mensajesComoTexto(r) {
  return r.diagnosticos
    .map((d) => {
      const donde = d.linea != null ? ` linea ${d.linea}` : '';
      const bloques = (d.bloques || []).map((b) => (b.titulo ? b.titulo + '\n' : '') + b.lineas.join('\n'));
      return [`[${d.nivel}${d.codigo ? ' ' + d.codigo : ''}${donde}] ${d.mensaje}`, ...bloques].join('\n');
    })
    .join('\n');
}

// Se ofrece despues de cada comprobacion, tambien cuando dijo "Correcto": a veces
// el alumno cree justamente que no lo es.
function ofrecerInforme(consigna, esCuestionario, respuesta, r) {
  if (!enviaEstadisticas()) return;
  const indice = repasando ?? hechas.length;
  const avanceVisto = avanceMostrado();
  const capturas = capturasPrevias(serie, indice, avanceVisto);
  informable = {
    serie: serie.id,
    consigna: consigna.id,
    resultado: r.correcto ? (r.mejorable ? 'mejorable' : 'correcto') : 'incorrecto',
    mensajes: recortar(mensajesComoTexto(r), MAX_MENSAJES),
    respuesta: recortar(
      consigna.opciones ? sustituir(consigna.opciones[Number(respuesta)].texto, capturas) : respuesta,
      MAX_RESPUESTA
    ),
    previo: recortar(
      esCuestionario || consigna.pila || consigna.enlazar || consigna.clasificar ? programaDeOpciones(serie, indice, avanceVisto) : codigoPrevio(serie, indice, avanceVisto),
      MAX_PREVIO
    ),
  };
  $('informar').hidden = false;
  $('abrir-informe').hidden = false;
  $('informe').hidden = true;
  $('informe-enviado').hidden = true;
}

function ocultarInforme() {
  informable = null;
  $('informar').hidden = true;
  $('informe').hidden = true;
  $('informe-enviado').hidden = true;
}

function abrirInforme(abierto) {
  $('informe').hidden = !abierto;
  $('abrir-informe').hidden = abierto;
  if (abierto) $('informe-texto').focus();
}

function alInformar(evento) {
  evento.preventDefault();
  if (!informable) return;
  const conCodigo = $('informe-codigo').checked;
  const numero = numeroDeInforme();
  enviarInforme({
    numero,
    motivo: $('informe-tipo').value,
    comentario: $('informe-texto').value.trim().slice(0, 1000),
    serie: informable.serie,
    consigna: informable.consigna,
    resultado: informable.resultado,
    mensajes: informable.mensajes,
    respuesta: conCodigo ? informable.respuesta : null,
    previo: conCodigo ? informable.previo : null,
  });
  $('informe').reset();
  $('informe').hidden = true;
  $('informe-enviado').textContent =
    `Gracias, el informe se envió. Su número es ${numero}: si quiere, puede mencionárselo al docente en clase.`;
  $('informe-enviado').hidden = false;
}

// Modo docente: va a la consigna "destino" completando las anteriores con sus
// soluciones de referencia, como si se hubieran resuelto, para que el codigo
// que ve sea el que corresponde. Se guarda en el avance del modo docente.
function irA(destino) {
  const nuevas = [];
  let hasta = inicio();
  for (let i = 0; i < destino; i++) {
    const consigna = serie.consignas[i];
    const codigo = respuestaDeReferencia(consigna, capturasPrevias(serie, i, hasta));
    let r;
    try {
      r = corregirPaso(analizador, serie, i, hasta, codigo);
    } catch (e) {
      console.error(`La serie "${serie.id}" esta mal armada:`, e);
      break;
    }
    // Si la referencia no pasa, el salto se queda ahi: asi se ve que algo anda mal.
    if (!r.correcto) break;
    hasta = despuesDe(serie, i, hasta, codigo, r);
    nuevas.push({ codigo: codigo.trim(), conAyuda: false, excelente: !r.mejorable });
  }
  guardar(claveAvance(serie), nuevas);
  abrirSerie(serie);
  window.scrollTo(0, 0);
  const encadenada = continuaLaAnterior(serie, nuevas.length) || serie.consignas[nuevas.length]?.sigueDe || serie.consignas[nuevas.length]?.parteDe;
  const aviso = $('aviso-salto');
  if (nuevas.length < destino) {
    aviso.textContent = `La solución de referencia de la consigna ${nuevas.length + 1} no pasa: el salto se detuvo ahí.`;
  } else if (destino > 0 && encadenada) {
    aviso.textContent = 'Esta consigna sigue de las anteriores: se completaron con sus soluciones de referencia.';
  } else {
    aviso.textContent = '';
  }
  aviso.hidden = !aviso.textContent;
}

// El avance que corresponde a la consigna que se ve: el de ahora, o el que
// habia antes de la que se repasa.
function avanceMostrado() {
  return repasando != null ? antes[repasando] : avance;
}

// Volver a resolver una consigna ya resuelta. No toca lo guardado: la respuesta
// y la estrella quedan como estaban y se vuelve a donde se estaba.
function repasar(lugar) {
  if (lugar >= hechas.length) return;
  if (repasando == null && !$('respuesta').readOnly) borrador = $('respuesta').value;
  repasando = lugar;
  mostrarConsigna();
  window.scrollTo(0, 0);
}

function salirDelRepaso() {
  repasando = null;
  // La direccion deja de nombrar la consigna repasada: asi el mismo enlace vuelve a llevar a ella.
  if (/^#\/serie\/[^/]+\/./.test(location.hash)) history.replaceState(null, '', '#/serie/' + encodeURIComponent(serie.id));
  mostrarConsigna();
  window.scrollTo(0, 0);
}

function siguiente() {
  if (!pendiente) return;
  if (repasando != null) {
    salirDelRepaso();
    return;
  }
  const { hecha, resultado } = pendiente;
  hecha.capturas = capturasPrevias(serie, hechas.length, avance);
  antes[hechas.length] = avance;
  avance = despuesDe(serie, hechas.length, avance, hecha.codigo, resultado);
  hechas.push(hecha);
  guardar(claveAvance(serie), hechas);
  mostrarConsigna();
  // La consigna nueva se lee desde el principio, no desde donde quedo el editor.
  window.scrollTo(0, 0);
}

function verSolucion() {
  const indice = repasando ?? hechas.length;
  const consigna = serie?.consignas[indice];
  if (!consigna || consigna.opciones || consigna.pila || consigna.enlazar || consigna.clasificar || consigna.lectura) return;
  // La referencia nombra las cosas a su manera ("struct Puesto"): solo sirve
  // tal cual si el alumno viene siguiendo las referencias. Si no, se le
  // muestra como ejemplo y la adapta a sus nombres.
  pidioSolucion = true;
  // Con los nombres que el alumno uso antes, cuando la referencia los nombra.
  const referencia = respuestaDeReferencia(consigna, capturasPrevias(serie, indice, avanceMostrado()));
  const r = corregirPaso(analizador, serie, indice, avanceMostrado(), referencia);
  // Con la respuesta ya bien, la solucion es otra forma de resolver lo mismo y
  // se muestra debajo del resultado, que se queda.
  const yaResuelta = Boolean(pendiente);
  const nota = yaResuelta
    ? 'Esta es una solución posible: otra forma de resolver lo mismo, para que la compare con la suya.'
    : r.correcto
      ? 'Esta es una solución posible. Puede escribirla o copiarla, y comprobar.'
      : 'Esta es una solución posible, escrita con otros nombres: hay que adaptarla a los que usó usted.';
  const ejemplo = document.createElement('pre');
  pintar(ejemplo, referencia);
  if (!yaResuelta) enfocarRespuesta();
  const anteriores = yaResuelta ? [...$('resultado').children].filter((c) => !c.dataset.solucion) : [];
  const caja = mensaje('aviso', nota);
  caja.dataset.solucion = '1';
  ejemplo.dataset.solucion = '1';
  mostrarResultado([...anteriores, caja, ejemplo]);
}

function reiniciar() {
  guardar(claveAvance(serie), []);
  abrirSerie(serie);
}

// Las teclas de escribir codigo (Tab, la sangria) las maneja el editor.
function teclaEnRespuesta(evento) {
  if (evento.key === 'Enter' && (evento.ctrlKey || evento.metaKey)) {
    evento.preventDefault();
    // Con la tecla mantenida el navegador repite el evento: es un solo intento.
    if (evento.repeat) return;
    comprobar();
  }
}

// ---- arranque -----------------------------------------------------------------

// Va a una consigna de la serie abierta (un enlace como #/serie/id/consigna). Si ya
// se resolvio, se repasa; si es la que toca, queda abierta; si todavia no se llego,
// se avisa que consignas faltan (el modo docente salta, como con los pasos).
function irAConsigna(idConsigna) {
  const destino = serie.consignas.findIndex((c) => c.id === idConsigna);
  if (destino < 0) return;
  if (destino < hechas.length) repasar(destino);
  else if (destino === hechas.length && repasando != null) salirDelRepaso();
  else if (destino > hechas.length && VE_LAS_OCULTAS) irA(destino);
  else if (destino > hechas.length) {
    const faltan = [];
    for (let k = hechas.length; k < destino; k++) faltan.push(`la ${serie.numero}.${k + 1}`);
    const aviso = $('aviso-salto');
    aviso.textContent = `Para llegar a la consigna ${serie.numero}.${destino + 1} tiene que resolver antes ${
      faltan.length === 1 ? faltan[0] : faltan.slice(0, -1).join(', ') + ' y ' + faltan[faltan.length - 1]
    }.`;
    aviso.hidden = false;
    window.scrollTo(0, 0);
  }
}

// Muestra lo que diga la direccion: una serie (y, si la nombra, una consigna) o,
// si no nombra ninguna que exista, la lista.
function navegar() {
  const pedida = /^#\/serie\/([^/]+)(?:\/([^/]+))?$/.exec(location.hash);
  const s = pedida && series.find((x) => x.id === decodeURIComponent(pedida[1]));
  let caja = null;
  if (s) {
    // Un enlace a otra consigna de la serie abierta no la vuelve a abrir: se
    // perderia lo que estaba escribiendo.
    if (!(pedida[2] && s === serie && !$('vista-serie').hidden)) abrirSerie(s);
    if (pedida[2]) irAConsigna(decodeURIComponent(pedida[2]));
  } else {
    const pedido = /^#\/grupo\/(.+)$/.exec(location.hash);
    const idGrupo = pedido && decodeURIComponent(pedido[1]);
    const agrupado = idGrupo && grupos.some((g) => g.id === idGrupo && g.agrupar);
    mostrarLista(agrupado ? idGrupo : null);
    caja = idGrupo && !agrupado && document.getElementById('grupo-' + idGrupo);
  }
  if (caja) caja.scrollIntoView();
  else window.scrollTo(0, 0);
}

async function leerJson(direccion) {
  const r = await fetch(direccion);
  if (!r.ok) throw new Error('No se pudo leer ' + direccion);
  return r.json();
}

// Las lecturas de una serie (consignas con "lectura": "lecturas/x.md"): el texto se trae de su archivo y queda en "texto".
// Una que no se puede leer no deja sin serie: se avisa en su lugar y se sigue.
async function cargarLecturas(s) {
  await Promise.all(
    s.consignas
      .filter((c) => c.lectura)
      .map(async (c) => {
        try {
          const r = await fetch(c.lectura);
          if (!r.ok) throw new Error(String(r.status));
          c.texto = await r.text();
        } catch (e) {
          console.error(`No se pudo cargar la lectura ${c.lectura}:`, e);
          c.texto = 'No se pudo cargar esta lectura. Revise la conexión y vuelva a abrir la página.';
        }
      })
  );
  return s;
}

// Una serie que no se puede leer no deja sin practica a las demas. Cada una
// lleva su grupo y su numero: la posicion que ocupa en el grupo, entre las que
// se pudieron leer.
async function cargarSeries() {
  const indice = await leerJson(INDICE);
  const leidas = await Promise.all(
    indice.grupos.map((g) =>
      Promise.allSettled(g.series.map((archivo) => leerJson(CARPETA + archivo).then(cargarLecturas)))
    )
  );
  const buenas = [];
  const delIndice = [];
  indice.grupos.forEach((g, k) => {
    const grupo = {
      id: g.id,
      titulo: g.titulo,
      descripcion: g.descripcion,
      agrupar: !!g.agrupar,
      oculto: !!g.oculto,
      materia: g.materia || 'programacion',
      series: [],
    };
    leidas[k].forEach((leida, i) => {
      if (leida.status === 'rejected') {
        console.error(`No se pudo cargar la serie ${g.series[i]}:`, leida.reason);
      } else if (buenas.some((s) => s.id === leida.value.id)) {
        console.error(`La serie ${g.series[i]} repite el id "${leida.value.id}" y no se muestra.`);
      } else {
        const s = leida.value;
        // "oculto" en el grupo, u "ocultas" con los archivos de las series: no se
        // listan para los alumnos, pero se abren por su direccion.
        s.oculta = grupo.oculto || (g.ocultas || []).includes(g.series[i]);
        // El numero cuenta lo que se ve en la lista; en la vista del docente, todo.
        const antes = grupo.series.filter((x) => VE_LAS_OCULTAS || !x.oculta).length;
        grupo.series.push(s);
        s.numero = VE_LAS_OCULTAS || !s.oculta ? antes + 1 : grupo.series.length;
        s.grupo = { id: grupo.id, titulo: grupo.titulo };
        buenas.push(s);
      }
    });
    if (grupo.series.length) delIndice.push(grupo);
  });
  return { series: buenas, grupos: delIndice };
}
async function iniciar() {
  $('aviso-estadisticas').hidden = !enviaEstadisticas();
  // Se nota que es el modo docente: no se envia nada y se ven las series ocultas.
  $('modo-docente').hidden = !VE_LAS_OCULTAS;
  $('salir-docente').hidden = !esDocente();
  try {
    let cargadas;
    [analizador, cargadas] = await Promise.all([cargarAnalizador(), cargarSeries()]);
    series = cargadas.series;
    grupos = cargadas.grupos;
  } catch (e) {
    $('lista').replaceChildren(
      mensaje('error', 'No se pudo cargar la práctica. Revise la conexión y vuelva a abrir la página.')
    );
    console.error(e);
    return;
  }

  $('comprobar').disabled = false;
  $('comprobar').addEventListener('click', comprobar);
  $('respuesta').addEventListener('input', () => actualizarBotonPasoAPaso(true));
  $('ver-paso-a-paso').addEventListener('click', verPasoAPasoDelEditor);
  $('ver-paso-cuestionario').addEventListener('click', verPasoDeCuestionario);
  $('siguiente').addEventListener('click', siguiente);
  $('salir-repaso').addEventListener('click', salirDelRepaso);
  $('usar-anterior').addEventListener('click', () => {
    if (repasando == null || !hechas[repasando]) return;
    ponerRespuesta(hechas[repasando].codigo, serie.consignas[repasando]);
    $('respuesta').dispatchEvent(new Event('input'));
    enfocarRespuesta();
  });
  $('ver-solucion').addEventListener('click', verSolucion);
  $('ver-solucion').addEventListener('click', () => setTimeout(() => actualizarBotonPasoAPaso(true), 0));
  $('descargar').addEventListener('click', bajarArchivos);
  $('reiniciar').addEventListener('click', reiniciar);
  $('respuesta').addEventListener('keydown', teclaEnRespuesta);
  $('huecos').addEventListener('keydown', teclaEnRespuesta);
  $('respuesta').addEventListener('input', alEscribir);
  $('pila').addEventListener('input', alEscribirEnPila);
  // Cambiar la opcion elegida deja sin efecto lo que se habia dicho de la anterior.
  $('opciones').addEventListener('change', () => {
    pendiente = null;
    $('siguiente').hidden = true;
    $('resultado').replaceChildren();
    ocultarInforme();
  });
  $('abrir-informe').addEventListener('click', () => abrirInforme(true));
  $('cancelar-informe').addEventListener('click', () => abrirInforme(false));
  $('informe').addEventListener('submit', alInformar);
  window.addEventListener('hashchange', navegar);
  navegar();
}

iniciar();
