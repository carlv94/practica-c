// El editor de una consigna con "plantilla": el programa completo, con los
// bloques fijos pintados como codigo y un editor chico en cada hueco. La
// numeracion sigue de corrido.
//
// El programa entero se va dejando en "caja" (la del editor de siempre, que
// queda escondida): de ahi lo toma el resto de la pagina, que no necesita saber
// si la respuesta se escribio de corrido o por huecos.

import { crearEditor, pintar } from './editor.js';
import { armarPrograma, partesDePlantilla, valoresDeHuecos } from './plantilla.js';

export function crearEditorConHuecos(contenedor, caja) {
  let plantilla = null;
  let bloques = []; // { numeros, lineas } los fijos; { editor, area, desde, lineas } los huecos

  const huecos = () => bloques.filter((b) => b.area);

  // Despues de un cambio: los numeros de cada bloque y el programa entero.
  function alCambiar() {
    let linea = 1;
    for (const b of bloques) {
      b.desde = linea;
      if (b.area) {
        b.editor.numerarDesde(linea);
        b.lineas = b.area.value.split('\n').length;
      } else {
        [...b.numeros.children].forEach((n, i) => {
          n.textContent = linea + i;
          n.className = '';
          n.removeAttribute('title');
        });
      }
      linea += b.lineas;
    }
    caja.value = armarPrograma(plantilla, huecos().map((b) => b.area.value));
  }

  function bloqueFijo(renglones) {
    const marco = document.createElement('div');
    marco.className = 'editor fijo';
    const numeros = document.createElement('div');
    numeros.className = 'numeros';
    numeros.setAttribute('aria-hidden', 'true');
    numeros.append(...renglones.map(() => document.createElement('div')));
    const codigo = document.createElement('pre');
    codigo.className = 'pintado';
    pintar(codigo, renglones.join('\n') + '\n');
    marco.append(numeros, codigo);
    return { marco, bloque: { numeros, lineas: renglones.length } };
  }

  // Los huecos siguen a la caja: si se la bloquea (la respuesta ya esta bien), tambien.
  const seguirBloqueo = () => {
    for (const b of huecos()) b.area.readOnly = caja.readOnly;
  };
  new MutationObserver(seguirBloqueo).observe(caja, { attributes: true, attributeFilter: ['readonly'] });

  function usar(nueva, programa = '') {
    plantilla = nueva;
    bloques = [];
    const valores = (programa && valoresDeHuecos(plantilla, programa)) || [];
    const marcos = [];
    const areas = [];
    for (const parte of partesDePlantilla(plantilla)) {
      if (parte.fijo) {
        const { marco, bloque } = bloqueFijo(parte.fijo);
        marcos.push(marco);
        bloques.push(bloque);
        continue;
      }
      const lugar = document.createElement('div');
      lugar.className = 'hueco';
      lugar.style.setProperty('--sangria', `${parte.sangria.length}ch`);
      const area = document.createElement('textarea');
      area.spellcheck = false;
      area.autocomplete = 'off';
      area.setAttribute('autocapitalize', 'off');
      area.placeholder = parte.hueco;
      area.setAttribute('aria-label', `Hueco ${areas.length + 1}: ${parte.hueco.replace(/\/\*|\*\//g, '').trim()}`);
      area.value = valores[areas.length] || '';
      areas.push(area);
      lugar.append(area);
      marcos.push(lugar);
      bloques.push({ area, lineas: 1 });
    }
    contenedor.replaceChildren(...marcos);
    // Despues de ponerlos en la pagina: el editor reemplaza a la caja donde esta.
    for (const b of huecos()) b.editor = crearEditor(b.area, { minimas: 1, sobran: 0 });
    for (const b of huecos()) {
      b.area.addEventListener('input', () => {
        alCambiar();
        caja.dispatchEvent(new Event('input'));
      });
    }
    alCambiar();
    seguirBloqueo();
    contenedor.hidden = false;
    caja.closest('.editor').hidden = true;
  }

  function quitar() {
    plantilla = null;
    bloques = [];
    contenedor.replaceChildren();
    contenedor.hidden = true;
    caja.closest('.editor').hidden = false;
  }

  // Las lineas de los diagnosticos son las del programa entero.
  function marcar(diagnosticos) {
    for (const b of bloques) {
      const propios = diagnosticos
        .filter((d) => d.linea != null && d.linea >= b.desde && d.linea < b.desde + b.lineas)
        .map((d) => ({ ...d, linea: d.linea - b.desde + 1 }));
      if (b.area) {
        b.editor.marcar(propios);
        continue;
      }
      for (const d of propios) {
        const numero = b.numeros.children[d.linea - 1];
        if (numero.className !== 'error') numero.className = d.nivel;
        numero.title = d.mensaje.replaceAll('`', '');
      }
    }
  }

  return {
    usar,
    quitar,
    marcar,
    activo: () => plantilla != null,
    // El primer hueco sin completar, o el primero.
    enfocar() {
      const lista = huecos();
      (lista.find((b) => !b.area.value.trim()) || lista[0])?.area.focus({ preventScroll: true });
    },
  };
}
