// Una lectura: una pagina de solo texto dentro de una serie (teoria, una justificacion, una guia). El texto vive en un
// archivo .md aparte (lecturas/), y la consigna lo nombra con "lectura": "lecturas/archivo.md".
//
// Se entiende un subconjunto chico de markdown, a nodos (nunca como HTML):
//   # Titulo, ## Subtitulo     encabezados (la consigna ya tiene su titulo: # es el mas grande de la lectura)
//   un parrafo                 lineas seguidas, hasta una linea en blanco
//   - item / 1. item           listas (sin anidar)
//   | a | b |  (y |---|---|)   tabla: la primera fila es el encabezado
//   ```c ... ```               bloque de codigo
//   > texto                    recuadro de nota
//   ! texto                    recuadro de atencion
//   $ comando                  un comando de consola, con boton para copiarlo
//   {{grafico-ordenes}}        la grafica de la escalera de ordenes
//   `codigo`, **negrita**, *enfasis*   dentro del texto

import { bloqueComando } from './comando.js';
import { graficoDeOrdenes } from './grafico-ordenes.js';

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// Texto con `codigo`, **negrita** y *enfasis*, a nodos.
export function enLinea(texto) {
  const fragmento = document.createDocumentFragment();
  const marcas = /`([^`]+)`|\*\*((?:[^*`]|`[^`]*`)+)\*\*|\*([^*\s][^*]*)\*/g;
  let hasta = 0;
  for (const m of texto.matchAll(marcas)) {
    if (m.index > hasta) fragmento.appendChild(document.createTextNode(texto.slice(hasta, m.index)));
    if (m[1] != null) fragmento.appendChild(nodo('code', null, m[1]));
    else {
      // Lo de adentro de la negrita o del enfasis tambien puede llevar `codigo`.
      const envoltorio = nodo(m[2] != null ? 'strong' : 'em');
      envoltorio.appendChild(enLinea(m[2] ?? m[3]));
      fragmento.appendChild(envoltorio);
    }
    hasta = m.index + m[0].length;
  }
  if (hasta < texto.length) fragmento.appendChild(document.createTextNode(texto.slice(hasta)));
  return fragmento;
}

const esFilaDeTabla = (l) => /^\s*\|.*\|\s*$/.test(l);
const celdasDe = (l) =>
  l
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());
const esSeparadorDeTabla = (l) => esFilaDeTabla(l) && celdasDe(l).every((c) => /^:?-{2,}:?$/.test(c));

// El texto markdown a una lista de nodos. "pintar(pre, codigo)" colorea un bloque de codigo (si no se da, va sin color).
export function lecturaADom(md, pintar = null) {
  const lineas = md.replace(/\r\n?/g, '\n').split('\n');
  const salida = [];
  let i = 0;
  while (i < lineas.length) {
    const linea = lineas[i];
    if (!linea.trim()) {
      i++;
      continue;
    }
    // Un bloque de codigo, hasta el cierre.
    if (/^```/.test(linea)) {
      const cuerpo = [];
      i++;
      while (i < lineas.length && !/^```/.test(lineas[i])) cuerpo.push(lineas[i++]);
      i++;
      const pre = document.createElement('pre');
      pre.className = 'codigo-lectura';
      if (pintar) pintar(pre, cuerpo.join('\n'));
      else pre.textContent = cuerpo.join('\n');
      salida.push(pre);
      continue;
    }
    const titulo = /^(#{1,3})\s+(.*)$/.exec(linea);
    if (titulo) {
      const encabezado = nodo('h' + (2 + titulo[1].length), 'titulo-lectura');
      encabezado.appendChild(enLinea(titulo[2]));
      salida.push(encabezado);
      i++;
      continue;
    }
    if (esFilaDeTabla(linea)) {
      const filas = [];
      while (i < lineas.length && esFilaDeTabla(lineas[i])) filas.push(lineas[i++]);
      const conEncabezado = filas.length > 1 && esSeparadorDeTabla(filas[1]);
      const tabla = nodo('table', 'tabla-lectura');
      const cuerpo = filas.filter((_, k) => !(conEncabezado && k === 1));
      cuerpo.forEach((fila, k) => {
        const tr = nodo('tr');
        for (const c of celdasDe(fila)) {
          const celda = nodo(conEncabezado && k === 0 ? 'th' : 'td');
          celda.appendChild(enLinea(c));
          tr.appendChild(celda);
        }
        tabla.appendChild(tr);
      });
      const caja = nodo('div', 'tabla-lectura-caja');
      caja.appendChild(tabla);
      salida.push(caja);
      continue;
    }
    const enLista = /^(-|\d+\.)\s+/;
    if (enLista.test(linea)) {
      const ordenada = /^\d/.test(linea);
      const lista = nodo(ordenada ? 'ol' : 'ul', 'lista-enunciado');
      while (i < lineas.length && enLista.test(lineas[i])) {
        const item = nodo('li');
        item.appendChild(enLinea(lineas[i].replace(enLista, '')));
        lista.appendChild(item);
        i++;
      }
      salida.push(lista);
      continue;
    }
    if (linea.trim() === '{{grafico-ordenes}}') {
      salida.push(graficoDeOrdenes());
      i++;
      continue;
    }
    if (linea.startsWith('$ ')) {
      salida.push(bloqueComando(linea.slice(2)));
      i++;
      continue;
    }
    if (/^[>!] /.test(linea)) {
      const marca = linea[0];
      const partes = [];
      while (i < lineas.length && lineas[i].startsWith(marca + ' ')) partes.push(lineas[i++].slice(2));
      const caja = nodo('div', marca === '!' ? 'advertencia-enunciado' : 'nota-lectura');
      caja.setAttribute('role', 'note');
      if (marca === '!') {
        caja.append(nodo('strong', 'advertencia-rotulo', 'Atención:'), ' ');
      }
      caja.appendChild(enLinea(partes.join(' ')));
      salida.push(caja);
      continue;
    }
    // Un parrafo: las lineas seguidas que no son de otra cosa.
    const partes = [];
    while (
      i < lineas.length &&
      lineas[i].trim() &&
      !/^(```|#{1,3}\s|[>!$] |-\s|\d+\.\s)/.test(lineas[i]) &&
      !esFilaDeTabla(lineas[i])
    ) {
      partes.push(lineas[i++].trim());
    }
    const p = nodo('p', 'parrafo-lectura');
    p.appendChild(enLinea(partes.join(' ')));
    salida.push(p);
  }
  return salida;
}
