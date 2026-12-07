// La página de exámenes resueltos, en tres niveles como las series: la lista de exámenes (una tarjeta cada uno), la página de un examen con
// una tarjeta por ejercicio y la página de un ejercicio, con su enunciado general y, en solapas, la solución de cada módulo con una
// explicación breve y, debajo, el paso a paso del reproductor (con la figura y todas las ayudas) del programa completo.
//
// Qué exámenes hay lo dice examenes/indice.json; cada uno es un archivo (examenes/2026-c2-parcial-2.json) con esta forma:
//   { id, titulo, detalle, fecha, visibleDesde,
//     ejercicios: [{ id, titulo, puntos, resumen?, enunciado, codigoDado?, continua?, ejemplo? (el "Por ejemplo" del examen), dibujos?: [{ titulo, valores }],
//                    modulos: [{ id, titulo, puntos, enunciado, solucion, explicacion, tituloDibujos?, introDibujos?, dibujos?: [{ titulo, valores | digitos | fichas | tabla | expresiones, indices?, marca?, salida?, texto? }] }],
//                    programa, entrada, salida?, nota? }] }
// "programa" es el programa completo que se ejecuta paso a paso, y cada "solucion" tiene que estar escrita igual adentro (lo comprueba
// pruebas/index.html). "visibleDesde" (AAAA-MM-DD) esconde el examen de la lista hasta esa fecha, salvo en el modo docente o en esta PC.
//
// En la dirección: #/ es la lista, #/2026-c2-parcial-2 es un examen, #/2026-c2-parcial-2/ej2 es un ejercicio y #/2026-c2-parcial-2/ej2/b abre su
// solapa b. Cambiar de solapa no suma una entrada al historial; cambiar de página, sí.

import { cargarAnalizador } from './analizador.js';
import { pintar } from './editor.js';
import { bloquesDeEnunciado } from './enunciado.js';
import { esLocal, esDocente } from './estadisticas.js';
import { descargar } from './descarga.js';
import { archivoDeModulo, archivosDePrograma, completarEjercicio, esMultiple, nombreDeModulo } from './examenes-archivos.js';

const CARPETA = 'examenes/';
const VE_TODO = esLocal() || esDocente();

const $ = (id) => document.getElementById(id);

function nodo(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}

// Una mención a una consigna ("a)", "b)"...): una letra sola seguida de un paréntesis de cierre, sin letras ni números pegados.
const CONSIGNA = /(?<![\p{L}\p{N}_])[a-h]\)(?![\p{L}\p{N}])/gu;

// Texto suelto a nodos, con las menciones a consignas diferenciadas del resto.
function conConsignas(fragmento, texto) {
  let desde = 0;
  for (const m of texto.matchAll(CONSIGNA)) {
    if (m.index > desde) fragmento.appendChild(document.createTextNode(texto.slice(desde, m.index)));
    fragmento.appendChild(nodo('span', 'ref-consigna', m[0]));
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) fragmento.appendChild(document.createTextNode(texto.slice(desde)));
}

// Texto con `codigo` entre acentos graves, a nodos: nunca como HTML.
function conCodigo(texto) {
  const fragmento = document.createDocumentFragment();
  texto.split('`').forEach((parte, i) => {
    if (!parte) return;
    if (i % 2) fragmento.appendChild(nodo('code', null, parte));
    else conConsignas(fragmento, parte);
  });
  return fragmento;
}

function conTexto(etiqueta, clase, texto) {
  const e = nodo(etiqueta, clase);
  e.appendChild(conCodigo(texto));
  return e;
}

// Un enunciado a nodos: párrafos (los renglones en blanco los separan), listas con "- " y advertencias con "! ".
function enunciadoA(contenedor, texto) {
  for (const b of bloquesDeEnunciado(texto)) {
    if (b.texto != null) {
      for (const parrafo of b.texto.split(/\n\s*\n/)) if (parrafo.trim()) contenedor.appendChild(conTexto('p', null, parrafo.trim()));
    } else if (b.items) {
      // Una lista de campos (todos los puntos son "`nombre`: descripción"): el nombre en color y la descripción debajo; el texto es el mismo.
      const campos = b.items.map((item) => /^`([^`]+)`:\s*([\s\S]+)$/.exec(item));
      const lista = nodo('ul', campos.every(Boolean) ? 'lista-campos' : null);
      b.items.forEach((item, i) => {
        if (!campos[i] || !campos.every(Boolean)) return lista.appendChild(conTexto('li', null, item));
        const li = nodo('li');
        li.append(nodo('code', 'campo-nombre', campos[i][1]), conTexto('span', 'campo-descripcion', campos[i][2]));
        lista.appendChild(li);
      });
      contenedor.appendChild(lista);
    } else if (b.formula != null) {
      contenedor.appendChild(nodo('pre', null, b.formula));
    } else if (b.advertencia != null) {
      contenedor.appendChild(conTexto('p', 'mensaje aviso', b.advertencia));
    }
  }
}

// Copiar un texto al portapapeles (con el camino viejo si el navegador no deja usar el nuevo).
async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (e) {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e2) {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

// Los botones de un código: copiarlo y bajarlo como archivo (con su cabecera) o, si son varios, como un .zip. "copia" es lo que se copia (sin él, no
// hay botón de copiar); "archivos", [{ nombre, texto }]; "nombreBase", el del .zip.
function accionesA({ copia, archivos, nombreBase, textoDescarga }) {
  const fila = nodo('div', 'acciones-codigo');
  if (copia != null) {
    const copiar = nodo('button', 'accion-codigo', 'Copiar');
    copiar.type = 'button';
    copiar.onclick = async () => {
      const ok = await copiarTexto(copia);
      copiar.textContent = ok ? 'Copiado ✓' : 'No se pudo copiar';
      setTimeout(() => (copiar.textContent = 'Copiar'), 1600);
    };
    fila.append(copiar);
  }
  const bajar = nodo('button', 'accion-codigo', textoDescarga || 'Descargar .c');
  bajar.type = 'button';
  bajar.onclick = () => descargar(nombreBase || archivos[0].nombre.replace(/\.c$/, ''), archivos);
  fila.append(bajar);
  return fila;
}

function codigoA(contenedor, texto) {
  const pre = nodo('pre');
  pintar(pre, texto);
  contenedor.appendChild(pre);
}

// Un arreglo como una fila de casilleros con su índice arriba (los mismos estilos que el de las consignas).
// Una sección de un módulo: un título en forma de barra y su cuerpo. Fija, o plegable (un <details>: la barra se toca para abrirla o cerrarla).
// "puntos" se agrega al título (solo el enunciado).
function seccionA(titulo, { plegable = false, abierta = true, puntos = null } = {}) {
  const caja = nodo(plegable ? 'details' : 'div', 'seccion');
  const barra = nodo(plegable ? 'summary' : 'h4', 'seccion-titulo', titulo);
  if (puntos != null) barra.appendChild(nodo('span', 'rotulo-puntos', ` · ${puntos} puntos`));
  const cuerpo = nodo('div', 'seccion-cuerpo');
  caja.append(barra, cuerpo);
  if (plegable) caja.open = abierta;
  return { caja, cuerpo };
}

// Una ficha de datos (una estructura): su título y, por cada campo, el nombre y el valor de ejemplo (o una línea, donde iría). "resaltar" son
// los campos que se marcan. Usa las mismas clases que las fichas de las consignas.
function fichaA(ficha) {
  const tarjeta = nodo('div', 'ficha');
  if (ficha.titulo) tarjeta.appendChild(nodo('p', 'ficha-titulo', ficha.titulo));
  const cuerpo = nodo('dl', 'ficha-cuerpo');
  for (const campo of ficha.campos) {
    const nombre = nodo('dt');
    nombre.appendChild(nodo('code', null, campo.nombre));
    const sinValor = campo.ejemplo == null;
    const marcado = (ficha.resaltar || []).includes(campo.nombre);
    cuerpo.append(nombre, nodo('dd', sinValor ? 'ficha-linea' : marcado ? 'ficha-nuevo' : null, sinValor ? '' : String(campo.ejemplo)));
  }
  tarjeta.appendChild(cuerpo);
  return tarjeta;
}

// Un dibujo del seguimiento de un módulo: el título, el dibujo y, si hay, el texto que lo explica. El dibujo es un arreglo ("valores", con
// "indices" opcional que reemplaza a 0, 1, 2...; un valor "?" es una posición sin valor y "…" las posiciones que no se dibujan) o los dígitos
// o fichas de datos ("fichas": [{ titulo, campos: [{ nombre, ejemplo? }], resaltar? }], una al lado de la otra si caben) o los dígitos
// de un número ("digitos": '4732', sin casillas, con "aportes" opcional: lo que suma cada dígito, debajo de él). "marca" (un número o una lista)
// son las casillas o los dígitos que se están tocando.
// Una tabla de valores ("tabla": { columnas, filas, aparte? }): una fila por elemento; una celda "✓" o "✗" es lo que dio una condicion
// (verde o gris, como en el reproductor). "aparte": filas que no son del ejemplo (un caso borde), debajo de una linea punteada.
// "salida" (opcional): lo que muestra la consola.
function tablaA(caja, dibujo) {
  const { columnas, filas, aparte = [] } = dibujo.tabla;
  const envoltura = nodo('div', 'tabla-valores-envoltura');
  const tabla = nodo('table', 'tabla-valores');
  const cabeza = nodo('tr');
  for (const c of columnas) cabeza.appendChild(conTexto('th', null, c));
  tabla.appendChild(nodo('thead')).appendChild(cabeza);
  const cuerpo = tabla.appendChild(nodo('tbody'));
  const filaA = (valores, clase) => {
    const tr = nodo('tr', clase);
    valores.forEach((v, k) => {
      const td = nodo('td', k === 0 ? 'tabla-valores-nombre' : v === '✓' ? 'tabla-valores-si' : v === '✗' ? 'tabla-valores-no' : null, v);
      if (v === '✓' || v === '✗') td.setAttribute('aria-label', v === '✓' ? 'verdadero' : 'falso');
      tr.appendChild(td);
    });
    cuerpo.appendChild(tr);
  };
  filas.forEach((f) => filaA(f));
  aparte.forEach((f, k) => filaA(f, k === 0 ? 'tabla-valores-aparte' : null));
  envoltura.appendChild(tabla);
  caja.appendChild(envoltura);
  if (dibujo.salida != null) {
    const consola = nodo('pre', 'dibujo-salida', dibujo.salida);
    consola.setAttribute('aria-label', 'Lo que muestra la consola');
    caja.appendChild(consola);
  }
}

// Expresiones que se resuelven paso a paso ("expresiones": [{ rotulo, pasos, bien }]), una al lado de la otra: cada paso, debajo del
// anterior; "bien" (true o false) marca la que es correcta y las que no.
function expresionesA(caja, dibujo) {
  const fila = nodo('div', 'dibujo-expresiones');
  for (const x of dibujo.expresiones) {
    const columna = nodo('div', 'dibujo-expresion' + (x.bien === true ? ' dibujo-expresion-bien' : x.bien === false ? ' dibujo-expresion-mal' : ''));
    const rotulo = conTexto('p', 'dibujo-expresion-rotulo', x.rotulo);
    if (x.bien != null) {
      const icono = nodo('span', 'dibujo-expresion-icono', x.bien ? '✓' : '✗');
      icono.setAttribute('role', 'img');
      icono.setAttribute('aria-label', x.bien ? 'correcto' : 'incorrecto');
      rotulo.prepend(icono, ' ');
    }
    columna.appendChild(rotulo);
    x.pasos.forEach((p, k) => {
      const linea = nodo('div', 'dibujo-expresion-paso');
      if (k > 0) linea.appendChild(nodo('span', 'dibujo-expresion-flecha', '→'));
      linea.appendChild(nodo('code', null, p));
      columna.appendChild(linea);
    });
    fila.appendChild(columna);
  }
  caja.appendChild(fila);
}

function arregloA(contenedor, dibujo) {
  const caja = nodo('div', 'dibujo-arreglo');
  if (dibujo.titulo) caja.appendChild(conTexto('p', 'titulo-figura', dibujo.titulo));
  if (dibujo.tabla || dibujo.expresiones) {
    if (dibujo.tabla) tablaA(caja, dibujo);
    else expresionesA(caja, dibujo);
    // (el texto puede tener varios parrafos, separados por un renglon en blanco)
    for (const parrafo of (dibujo.texto || '').split(/\n\s*\n/)) if (parrafo.trim()) caja.appendChild(conTexto('p', 'texto-figura', parrafo.trim()));
    contenedor.appendChild(caja);
    return caja;
  }
  const marcadas = [].concat(dibujo.marca ?? []);
  const fila = nodo('div', dibujo.fichas ? (dibujo.fichas.length > 1 ? 'fichas-en-fila' : 'fichas-solas') : dibujo.digitos != null ? 'digitos' : 'arreglo');
  const sinTildes = (dibujo.titulo || (dibujo.fichas ? 'Fichas' : dibujo.digitos != null ? 'Dígitos' : 'Arreglo')).replace(/`/g, '');
  if (dibujo.fichas) {
    for (const f of dibujo.fichas) fila.appendChild(fichaA(f));
    fila.setAttribute('aria-label', `${sinTildes} ${dibujo.fichas.map((f) => `${f.titulo}: ${f.campos.map((c) => c.nombre + (c.ejemplo != null ? ' ' + c.ejemplo : '')).join(', ')}`).join('; ')}`);
  } else if (dibujo.digitos != null) {
    const digitos = [...String(dibujo.digitos)];
    digitos.forEach((digito, i) => {
      const celda = nodo('span', marcadas.includes(i) ? 'digito digito-marcado' : 'digito', digito);
      if (!dibujo.aportes) return fila.appendChild(celda);
      // "aportes" (opcional): lo que suma cada dígito, debajo de él
      const columna = nodo('span', marcadas.includes(i) ? 'digito-columna digito-columna-marcada' : 'digito-columna');
      columna.append(celda, nodo('span', 'aporte', '+' + dibujo.aportes[i]));
      fila.appendChild(columna);
    });
    fila.setAttribute(
      'aria-label',
      `${sinTildes} ${digitos.join(' ')}${marcadas.length ? '; evaluados: ' + marcadas.map((i) => digitos[i]).join(', ') : ''}${dibujo.aportes ? '; aportes: ' + dibujo.aportes.join(', ') : ''}`
    );
  } else {
    dibujo.valores.forEach((valor, i) => {
      const salto = valor === '…';
      const casillero = nodo('div', salto ? 'casillero casillero-salto' : 'casillero');
      const clases = ['valor', marcadas.includes(i) ? 'resaltado' : '', valor === '?' ? 'sin-valor' : ''].filter(Boolean).join(' ');
      casillero.append(nodo('span', 'indice', dibujo.indices ? dibujo.indices[i] : i), nodo('span', clases, valor));
      fila.appendChild(casillero);
    });
    fila.setAttribute('aria-label', `${sinTildes} ${dibujo.valores.join(', ')}`);
  }
  fila.setAttribute('role', 'img');
  caja.appendChild(fila);
  if (dibujo.texto) caja.appendChild(conTexto('p', 'texto-figura', dibujo.texto));
  contenedor.appendChild(caja);
  return caja;
}

// Los dibujos de un seguimiento, de a uno en las pantallas angostas (con ◀ ▶, "3 de 6", deslizar el dedo y las flechas del teclado) y un enlace
// para verlos todos juntos; en las anchas se ven todos, uno debajo de otro. Todos ocupan la misma celda y solo se ve el de la página, así el
// contenedor mide lo que el más alto y no se mueve nada al pasar de página.
function paginarA(cuerpo, paginas) {
  const angosta = typeof matchMedia === 'function' ? matchMedia('(max-width: 699px)') : { matches: false };
  const contenedor = nodo('div', 'paginas');
  paginas.forEach((p) => contenedor.appendChild(p));
  let actual = 0;
  let deAUno = true;
  const barra = nodo('div', 'pager');
  const boton = (texto, titulo) => {
    const b = nodo('button', 'pager-boton', texto);
    b.type = 'button';
    b.setAttribute('aria-label', titulo);
    return b;
  };
  const anterior = boton('◀', 'Dibujo anterior');
  const siguiente = boton('▶', 'Dibujo siguiente');
  const cuenta = nodo('span', 'pager-cuenta');
  cuenta.setAttribute('aria-live', 'polite');
  const todos = nodo('button', 'pager-todos');
  todos.type = 'button';
  barra.append(anterior, cuenta, siguiente, todos);
  const aplicar = () => {
    const solo = angosta.matches && deAUno;
    contenedor.classList.toggle('paginado', deAUno);
    paginas.forEach((p, i) => {
      p.classList.toggle('pagina-activa', i === actual);
      // los que no se ven no se leen ni se enfocan
      p.toggleAttribute('inert', solo && i !== actual);
      if (solo && i !== actual) p.setAttribute('aria-hidden', 'true');
      else p.removeAttribute('aria-hidden');
    });
    // en la lista de todos no hay páginas: se esconden los botones y la cuenta (queda el botón para volver a verlos de a uno)
    for (const x of [anterior, cuenta, siguiente]) x.hidden = !deAUno;
    cuenta.textContent = `${actual + 1} de ${paginas.length}`;
    anterior.disabled = actual === 0;
    siguiente.disabled = actual === paginas.length - 1;
    todos.textContent = deAUno ? 'Ver todos' : 'Ver de a uno';
  };
  const ir = (k) => {
    actual = Math.max(0, Math.min(paginas.length - 1, k));
    aplicar();
  };
  anterior.onclick = () => ir(actual - 1);
  siguiente.onclick = () => ir(actual + 1);
  todos.onclick = () => {
    deAUno = !deAUno;
    aplicar();
  };
  barra.addEventListener('keydown', (ev) => {
    if (!deAUno) return;
    if (ev.key === 'ArrowLeft') ir(actual - 1);
    else if (ev.key === 'ArrowRight') ir(actual + 1);
  });
  // Deslizar el dedo: la página sigue al dedo y deja ver la vecina; pasado un cuarto del ancho (o con un golpe rápido) pasa a ella, y si
  // no, vuelve a su lugar. Si el toque empieza sobre algo que se desplaza de costado (un dibujo más ancho que la pantalla), el gesto lo
  // desplaza; solo arrastra la página si ese dibujo ya estaba en el borde y el dedo sigue empujando hacia afuera. Un gesto más vertical
  // que horizontal es para bajar por la página y no hace nada.
  const quieto = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const SEPARACION = 16;
  const desplazableDe = (el) => {
    for (; el && el !== contenedor; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return el;
    }
    return null;
  };
  let gesto = null;
  let animando = false;
  const mover = (el, x, transicion) => {
    el.style.transition = transicion ? 'transform 220ms ease-out' : 'none';
    el.style.transform = `translateX(${x}px)`;
  };
  const soltarEstilos = (...els) => {
    for (const el of els) {
      if (!el) continue;
      el.style.transition = '';
      el.style.transform = '';
      el.style.visibility = '';
    }
    contenedor.classList.remove('arrastrando');
  };
  contenedor.addEventListener(
    'touchstart',
    (ev) => {
      gesto = null;
      if (animando || ev.touches.length !== 1 || !(angosta.matches && deAUno)) return;
      const d = desplazableDe(ev.target);
      gesto = {
        x: ev.touches[0].clientX,
        y: ev.touches[0].clientY,
        t: Date.now(),
        estado: 'indeciso',
        // dónde estaba el dibujo ancho al empezar: solo el borde al que se llegó deja arrastrar la página
        alPrincipio: !d || d.scrollLeft <= 1,
        alFinal: !d || d.scrollLeft >= d.scrollWidth - d.clientWidth - 1,
      };
    },
    { passive: true }
  );
  contenedor.addEventListener(
    'touchmove',
    (ev) => {
      if (!gesto || gesto.estado === 'no') return;
      const dx = ev.touches[0].clientX - gesto.x;
      const dy = ev.touches[0].clientY - gesto.y;
      if (gesto.estado === 'indeciso') {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
        // vertical, o hacia un lado en que el dibujo ancho todavía se puede desplazar: no es para pasar de página
        if (Math.abs(dx) <= Math.abs(dy) || (dx < 0 && !gesto.alFinal) || (dx > 0 && !gesto.alPrincipio)) {
          gesto.estado = 'no';
          return;
        }
        gesto.estado = 'arrastra';
        gesto.k = actual + (dx < 0 ? 1 : -1);
        gesto.ancho = contenedor.clientWidth + SEPARACION;
        gesto.esta = paginas[actual];
        gesto.vecina = paginas[gesto.k] || null;
        contenedor.classList.add('arrastrando');
        if (gesto.vecina) gesto.vecina.style.visibility = 'visible';
      }
      gesto.dx = dx;
      if (!gesto.vecina) {
        // no hay página de ese lado: se resiste
        mover(gesto.esta, dx / 4);
        return;
      }
      mover(gesto.esta, dx);
      mover(gesto.vecina, dx + (gesto.k > actual ? gesto.ancho : -gesto.ancho));
    },
    { passive: true }
  );
  const terminar = () => {
    const g = gesto;
    gesto = null;
    if (!g || g.estado !== 'arrastra') return;
    const dx = g.dx || 0;
    const rapido = Math.abs(dx) > 50 && Date.now() - g.t < 300;
    const pasa = g.vecina && (Math.abs(dx) > g.ancho / 4 || rapido);
    const fin = () => {
      if (pasa) ir(g.k);
      soltarEstilos(g.esta, g.vecina);
      animando = false;
    };
    if (quieto.matches) return fin();
    animando = true;
    const lado = g.k > actual ? g.ancho : -g.ancho;
    if (pasa) {
      mover(g.esta, -lado, true);
      mover(g.vecina, 0, true);
    } else {
      mover(g.esta, 0, true);
      if (g.vecina) mover(g.vecina, lado, true);
    }
    setTimeout(fin, 240);
  };
  contenedor.addEventListener('touchend', terminar);
  contenedor.addEventListener('touchcancel', terminar);
  if (angosta.addEventListener) angosta.addEventListener('change', aplicar);
  cuerpo.append(barra, contenedor);
  aplicar();
}

const puntosDe = (e) => e.ejercicios.reduce((s, x) => s + x.puntos, 0);

function formatoFecha(fecha) {
  const [a, m, d] = fecha.split('-');
  return `${d}/${m}/${a}`;
}

// ¿Ya se puede mostrar a los alumnos? Sin fecha, sí.
function paraAlumnos(examen, hoy = new Date()) {
  if (!examen.visibleDesde) return true;
  return hoy >= new Date(examen.visibleDesde + 'T00:00:00');
}

// En el modo docente (o en esta PC) también se ven los que todavía no están publicados.
const publicado = (examen) => VE_TODO || paraAlumnos(examen);

async function leerJson(ruta) {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error(`No se pudo leer ${ruta}`);
  return r.json();
}

// ------------------------------------------------------------------ solapas

// Desplaza la tira (solo la tira, nunca la página) hasta dejar el botón elegido entero a la vista, en el centro si se puede: en el
// celular la tira se desliza hacia el costado y la solapa elegida podía quedar cortada.
function centrar(boton, lista, animar, repetida = false) {
  const centro = boton.offsetLeft - (lista.clientWidth - boton.offsetWidth) / 2;
  const izquierda = Math.max(0, Math.min(centro, lista.scrollWidth - lista.clientWidth));
  const quieto = !animar || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  lista.scrollTo({ left: izquierda, behavior: quieto ? 'auto' : 'smooth' });
  // Al abrir la página (enlace directo) los estilos y las tipografías pueden no haber llegado todavía y las medidas cambian: se
  // vuelve a centrar cuando todo cargó, si la solapa sigue siendo la elegida.
  if (!animar) {
    const otraVez = () => {
      if (boton.getAttribute('aria-selected') === 'true') centrar(boton, lista, false, true);
    };
    if (!repetida) requestAnimationFrame(otraVez);
    if (!repetida && document.readyState !== 'complete') window.addEventListener('load', otraVez, { once: true });
  }
}

// Una tira de solapas con sus paneles (de a uno por vez): items = [{ id, etiqueta (nodos), panel }]. Se maneja con el teclado
// (izquierda, derecha, inicio y fin). "alElegir(id)" se llama cada vez que se elige una (también por el teclado o el clic). Al elegir a
// mano la tira se desliza con suavidad hasta mostrar entera la solapa; al abrir un enlace directo, de una vez.
function solapas(descripcion, items, clase, alElegir) {
  const lista = nodo('div', 'solapas ' + clase);
  lista.setAttribute('role', 'tablist');
  lista.setAttribute('aria-label', descripcion);
  const botones = items.map((it, i) => {
    const b = nodo('button', 'solapa');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.id = it.panel.id + '-solapa';
    b.setAttribute('aria-controls', it.panel.id);
    b.append(...it.etiqueta);
    b.addEventListener('click', () => elegir(it.id, false, true));
    b.addEventListener('keydown', (e) => {
      const destino = { ArrowRight: (i + 1) % items.length, ArrowLeft: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
      if (destino == null) return;
      e.preventDefault();
      elegir(items[destino].id, true, true);
    });
    it.panel.setAttribute('role', 'tabpanel');
    it.panel.setAttribute('aria-labelledby', b.id);
    return b;
  });
  lista.append(...botones);
  const elegir = (id, enfocar = false, animar = false) => {
    items.forEach((it, i) => {
      const si = it.id === id;
      botones[i].setAttribute('aria-selected', String(si));
      botones[i].tabIndex = si ? 0 : -1;
      it.panel.hidden = !si;
      if (si) {
        if (enfocar) botones[i].focus({ preventScroll: true });
        centrar(botones[i], lista, animar);
      }
    });
    if (alElegir) alElegir(id);
  };
  return { lista, elegir, ids: items.map((it) => it.id) };
}

// ----------------------------------------------------------------- un ejercicio

// El paso a paso del programa completo, en su sección (fuera de las solapas): el reproductor con la figura y todas las ayudas.
async function armarPaso(examen, ejercicio, lugar) {
  lugar.replaceChildren(nodo('p', 'mensaje aviso', 'Preparando el paso a paso...'));
  try {
    const [analizador, { ejecutar }, { crearReproductor }, { mensajeDeError }] = await Promise.all([
      cargarAnalizador(),
      import('./motor/interprete.js'),
      import('./motor/reproductor.js'),
      import('./motor/mensajes.js'),
    ]);
    const res = ejecutar(analizador, ejercicio.programa, { entrada: ejercicio.entrada || '', traza: true, preguntas: true });
    const error = res.error ? { ...res.error, ...mensajeDeError(res.error) } : null;
    lugar.replaceChildren(
      crearReproductor({
        codigo: ejercicio.programa,
        traza: res.traza,
        error,
        titulo: ejercicio.titulo,
        funciones: res.funciones,
        entrada: res.entrada,
        llamadas: res.llamadas,
        archivos: ejercicio.tramos || null, // (un ejercicio de varios archivos: una pestaña por archivo)
      })
    );
  } catch (e) {
    lugar.replaceChildren(nodo('p', 'mensaje error', 'No se pudo preparar el paso a paso de este ejercicio.'));
  }
}

async function animacionA(lugar, ejercicio, m, modo, caso = null) {
  lugar.replaceChildren(nodo('p', 'mensaje aviso', 'Preparando la animación...'));
  try {
    const [analizador, { ejecutar }, fases] = await Promise.all([cargarAnalizador(), import('./motor/interprete.js'), import('./fases.js')]);
    const { largo, pasos, dibujante } = fases.pasosDeAnimacion(ejercicio, m, modo, { analizador, ejecutar }, caso);
    const a = m.animacion;
    lugar.replaceChildren(
      fases.crearAnimacion({
        pasos,
        largo,
        nombres: modo === 'seguimiento' ? { lee: a.lee, escribe: a.escribe } : null,
        leyenda: modo === 'planteo',
        unIndice: !a.escribe && !a.ciclos,
        rotuloPaso: modo === 'planteo' ? 'Fase' : 'Paso',
        titulo: `${m.titulo}: ${modo === 'planteo' ? 'planteo' : 'seguimiento'}`,
        conTexto,
        dibujante,
      })
    );
  } catch (e) {
    console.error(e);
    lugar.replaceChildren(nodo('p', 'mensaje error', 'No se pudo preparar la animación.'));
  }
}

// Los casos del planteo: el ejemplo ("planteo.caso", su nombre) y los de "planteo.casos" ({ nombre, detalle?, entrada, logro, inicio?, fases,
// seguimiento? }). Elegir uno cambia la animación de "lugar" (del planteo o del seguimiento, según "modo") y la línea que dice qué entra y qué sale.
const comillas = (t) => '"' + t.replace(/ /g, '␣') + '"';
function casosA(lugar, ejercicio, m, modo = 'planteo') {
  const caja = nodo('div', 'planteo-casos');
  const fila = nodo('label', 'planteo-casos-fila');
  fila.appendChild(nodo('span', 'planteo-casos-rotulo', 'Probar con:'));
  const lista = nodo('select', 'planteo-casos-lista');
  fila.appendChild(lista);
  const detalle = nodo('div', 'planteo-casos-detalle');
  detalle.setAttribute('aria-live', 'polite');
  const casos = [{ nombre: m.planteo.caso || 'El ejemplo', detalle: m.planteo.detalleCaso, logro: m.planteo.logro, ejemplo: true }, ...m.planteo.casos];
  casos.forEach((c, i) => {
    const o = nodo('option', null, c.nombre);
    o.value = String(i);
    lista.appendChild(o);
  });
  lista.addEventListener('change', () => elegir(Number(lista.value)));
  function elegir(i) {
    const c = casos[i];
    detalle.replaceChildren();
    if (c.detalle) detalle.appendChild(conTexto('p', null, c.detalle));
    if (c.logro) detalle.appendChild(conTexto('p', 'planteo-logro', `\`${comillas(c.logro[0])}\` → \`${comillas(c.logro[1])}\``));
    if (lugar.isConnected) animacionA(lugar, ejercicio, m, modo, c.ejemplo ? null : c);
  }
  caja.append(fila, detalle);
  elegir(0);
  return caja;
}

// El contenido de la página de un ejercicio: el título, el enunciado general, las solapas de los módulos (enunciado, resolución y
// explicación de cada uno) y, debajo, el paso a paso del programa completo. "alCambiar(solapa)" se llama cada vez que se elige una solapa.
function ejercicioA(examen, ejercicio, alCambiar) {
  const pagina = nodo('section', 'ejercicio');

  const titulo = nodo('h2');
  titulo.append(`${ejercicio.titulo} `, nodo('span', 'puntos', `(${ejercicio.puntos} puntos)`));
  pagina.appendChild(titulo);

  // El enunciado general: lo que hace falta para entender cualquier módulo (los tipos, el ejemplo).
  const enunciado = nodo('div', 'enunciado-general');
  enunciadoA(enunciado, ejercicio.enunciado);
  if (ejercicio.codigoDado) codigoA(enunciado, ejercicio.codigoDado);
  for (const d of ejercicio.dibujos || []) arregloA(enunciado, d);
  if (ejercicio.continua) enunciadoA(enunciado, ejercicio.continua);
  // (el ejemplo del enunciado, tal como esta en el examen: varias lineas con sus espacios)
  if (ejercicio.ejemplo) {
    enunciado.appendChild(conTexto('p', null, 'Por ejemplo:'));
    enunciado.appendChild(nodo('pre', 'ejemplo-enunciado', ejercicio.ejemplo));
  }
  pagina.appendChild(enunciado);

  const items = ejercicio.modulos.map((m) => {
    const p = nodo('div', 'solapa-panel');
    p.id = `panel-${ejercicio.id}-${m.id}`;
    p.hidden = true;
    // Las secciones del módulo, con el mismo título de barra: el enunciado (fijo) y, plegables, la resolución, la explicación y el seguimiento.
    const enunciadoM = seccionA('Enunciado', { puntos: m.puntos });
    enunciadoM.cuerpo.appendChild(conTexto('p', 'modulo-enunciado', m.enunciado));
    p.appendChild(enunciadoM.caja);
    // El planteo (si el módulo lo tiene): cómo se pensó el algoritmo, sin código ni nombres de variables, con su animación por fases.
    // Con planteo, la resolución empieza plegada: invita a intentar el código antes de verlo.
    if (m.planteo) {
      const planteo = seccionA('Planteo', { plegable: true, abierta: true });
      planteo.caja.classList.add('planteo');
      if (m.planteo.logro) {
        const [antes, despues] = m.planteo.logro.map((t) => '"' + t.replace(/ /g, '␣') + '"');
        planteo.cuerpo.appendChild(conTexto('p', 'planteo-logro', `Qué hay que lograr: \`${antes}\` → \`${despues}\``));
      }
      enunciadoA(planteo.cuerpo, m.planteo.texto);
      if (m.animacion && m.planteo.fases) {
        const lugar = nodo('div', 'planteo-animacion');
        // Con "planteo.casos", se puede probar la misma idea con otros casos (los bordes): un botón por caso, con lo que entra y sale.
        if (m.planteo.casos && m.planteo.casos.length) planteo.cuerpo.appendChild(casosA(lugar, ejercicio, m));
        planteo.cuerpo.appendChild(lugar);
        animacionA(lugar, ejercicio, m, 'planteo');
      }
      planteo.cuerpo.appendChild(conTexto('p', 'planteo-invitacion', '¿Puede escribir el código con este planteo? Inténtelo antes de abrir la resolución.'));
      p.appendChild(planteo.caja);
    }
    const resolucion = seccionA('Resolución', { plegable: true, abierta: !m.planteo });
    const archivoM = { nombre: nombreDeModulo(examen, ejercicio, m), texto: archivoDeModulo(examen, ejercicio, m) };
    // (en un ejercicio de varios archivos, el módulo es un pedazo de uno de ellos: se dice cuál y se baja entero)
    if (esMultiple(ejercicio)) resolucion.cuerpo.appendChild(conTexto('p', 'modulo-archivo', `Va en \`${archivoM.nombre}\`.`));
    resolucion.cuerpo.appendChild(
      accionesA({ copia: m.solucion, archivos: [archivoM], textoDescarga: esMultiple(ejercicio) ? `Descargar ${archivoM.nombre}` : null })
    );
    codigoA(resolucion.cuerpo, m.solucion);
    p.appendChild(resolucion.caja);
    if (m.explicacion) {
      const explicacion = seccionA('Explicación', { plegable: true, abierta: true });
      explicacion.cuerpo.appendChild(conTexto('p', 'modulo-explicacion', m.explicacion));
      p.appendChild(explicacion.caja);
    }
    // El seguimiento animado: la misma animación del planteo, con los nombres del código y una vuelta por paso.
    if (m.animacion && m.seguimiento) {
      const seguimiento = seccionA('Seguimiento', { plegable: true, abierta: typeof matchMedia === 'function' && matchMedia('(min-width: 700px)').matches });
      seguimiento.caja.classList.add('seguimiento');
      if (m.seguimiento.intro) seguimiento.cuerpo.appendChild(conTexto('p', 'seguimiento-intro', m.seguimiento.intro));
      const lugar = nodo('div', 'planteo-animacion');
      // los mismos casos del planteo, ahora con los nombres del código
      if (m.planteo && m.planteo.casos && m.planteo.casos.length) seguimiento.cuerpo.appendChild(casosA(lugar, ejercicio, m, 'seguimiento'));
      seguimiento.cuerpo.appendChild(lugar);
      animacionA(lugar, ejercicio, m, 'seguimiento');
      p.appendChild(seguimiento.caja);
    }
    // El seguimiento del módulo (cómo cambia el vector, los dígitos...): abierto en pantallas anchas y cerrado en el teléfono.
    if (m.dibujos && m.dibujos.length) {
      const seguimiento = seccionA(`${m.tituloDibujos || 'Seguimiento'} (${m.dibujos.length})`, {
        plegable: true,
        abierta: typeof matchMedia === 'function' && matchMedia('(min-width: 700px)').matches,
      });
      seguimiento.caja.classList.add('seguimiento');
      if (m.introDibujos) seguimiento.cuerpo.appendChild(conTexto('p', 'seguimiento-intro', m.introDibujos));
      const cajas = m.dibujos.map((d) => arregloA(seguimiento.cuerpo, d));
      if (cajas.length > 1) paginarA(seguimiento.cuerpo, cajas);
      p.appendChild(seguimiento.caja);
    }
    // (una parte que no es un inciso del examen, como las declaraciones de un programa sin funciones, va sin letra)
    const conLetra = /^[a-z]$/.test(m.id);
    return { id: m.id, etiqueta: [conLetra ? `${m.id}) ` : '', nodo('span', 'solapa-nombre', m.titulo)], panel: p };
  });
  const interior = solapas('Módulos del ejercicio', items, 'solapas-partes', alCambiar);
  pagina.appendChild(interior.lista);
  for (const it of items) pagina.appendChild(it.panel);

  // El programa completo, paso a paso, fuera de las solapas (lo arma ahora, sin trabar la página).
  const paso = nodo('div', 'ejercicio-paso');
  paso.appendChild(nodo('h3', null, 'Ejecución paso a paso del programa completo'));
  if (ejercicio.nota) paso.appendChild(conTexto('p', 'ejercicio-nota', ejercicio.nota));
  paso.appendChild(
    accionesA({
      copia: esMultiple(ejercicio) ? null : ejercicio.programa,
      archivos: archivosDePrograma(examen, ejercicio),
      nombreBase: `${examen.id}-${ejercicio.id}`,
      textoDescarga: esMultiple(ejercicio) ? `Descargar los ${ejercicio.archivos.length} archivos (.zip)` : 'Descargar programa (.c)',
    })
  );
  const lugar = nodo('div', 'ejercicio-pasoapaso');
  paso.appendChild(lugar);
  pagina.appendChild(paso);
  armarPaso(examen, ejercicio, lugar);

  const primera = ejercicio.modulos[0].id;
  return { pagina, ir: (solapa) => interior.elegir(interior.ids.includes(solapa) ? solapa : primera) };
}

// ------------------------------------------------------------------ las páginas

const hashDe = (...partes) => '#/' + partes.map(encodeURIComponent).join('/');

// El enlace de arriba (el de volver a la página de un nivel más arriba), o escondido en la lista.
function volverA(texto, hash) {
  const volver = $('volver');
  volver.hidden = !texto;
  if (texto) {
    volver.textContent = texto;
    volver.href = hash;
  }
}

function ponerTitulo(texto) {
  $('titulo').textContent = texto;
  document.title = texto === 'Exámenes resueltos' ? texto : texto + ' · Exámenes resueltos';
}

// Una tarjeta es un enlace entero (los mismos estilos que las tarjetas de las series).
function tarjeta(hash, titulo, descripcion, estado, oculta) {
  const enlace = nodo('a', 'tarjeta');
  enlace.href = hash;
  enlace.appendChild(nodo('h3', null, titulo));
  if (descripcion) enlace.appendChild(nodo('p', null, descripcion));
  enlace.appendChild(nodo('span', 'estado sin-empezar', estado));
  if (oculta) enlace.appendChild(nodo('span', 'oculta', 'Oculto para los alumnos'));
  return enlace;
}

const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function listaA(contenedor, examenes) {
  ponerTitulo('Exámenes resueltos');
  volverA(null);
  contenedor.replaceChildren(
    conTexto('p', null, 'Los ejercicios de los exámenes con su solución, para ver cómo se resolvían. Cada programa se puede ver paso a paso, con la figura de la memoria y todas las ayudas.')
  );
  if (!examenes.length) contenedor.appendChild(nodo('p', 'mensaje aviso', 'Todavía no hay exámenes publicados.'));
  for (const e of examenes) {
    contenedor.appendChild(
      tarjeta(
        hashDe(e.id),
        e.titulo,
        e.detalle,
        `${formatoFecha(e.fecha)} · ${cuantos(e.ejercicios.length, 'ejercicio', 'ejercicios')} · ${puntosDe(e)} puntos`,
        !paraAlumnos(e)
      )
    );
  }
}

function examenA(contenedor, examen) {
  ponerTitulo(examen.titulo);
  volverA('← Exámenes', '#/');
  const grupo = nodo('div', 'grupo');
  if (examen.detalle) grupo.appendChild(nodo('p', 'grupo-descripcion', examen.detalle));
  grupo.appendChild(nodo('p', 'grupo-resumen', `${formatoFecha(examen.fecha)} · ${cuantos(examen.ejercicios.length, 'ejercicio', 'ejercicios')} · ${puntosDe(examen)} puntos`));
  examen.ejercicios.forEach((x, i) => {
    const modulos = cuantos(x.modulos.length, 'ítem', 'ítems');
    grupo.appendChild(tarjeta(hashDe(examen.id, x.id), `${i + 1}. ${x.titulo}`, x.resumen || x.modulos.map((m) => m.titulo).join(', '), `${x.puntos} puntos · ${modulos}`));
  });
  contenedor.replaceChildren(grupo);
}

let abierto = null; // { examen, ejercicio, ir } la página de ejercicio que se ve

function paginaDeEjercicio(contenedor, examen, ejercicio, solapa) {
  const numero = examen.ejercicios.indexOf(ejercicio) + 1;
  ponerTitulo(`Ejercicio ${numero}`);
  volverA('← ' + examen.titulo, hashDe(examen.id));
  const alCambiar = (id) => {
    // La dirección sigue a lo que se ve (sin sumar una entrada al historial por cada solapa).
    const hash = hashDe(examen.id, ejercicio.id, id);
    if (location.hash !== hash) history.replaceState(null, '', hash);
  };
  const { pagina, ir } = ejercicioA(examen, ejercicio, alCambiar);
  contenedor.replaceChildren(pagina);
  ir(solapa);
  abierto = { examen: examen.id, ejercicio: ejercicio.id, ir };
}

function rutaDeLaDireccion() {
  const m = location.hash.match(/^#\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?/);
  const d = (x) => (x ? decodeURIComponent(x) : null);
  return { examen: m ? d(m[1]) : null, ejercicio: m ? d(m[2]) : null, solapa: m ? d(m[3]) : null };
}

function mostrar(examenes) {
  const contenedor = $('contenido');
  const ruta = rutaDeLaDireccion();
  const examen = ruta.examen && examenes.find((e) => e.id === ruta.examen);
  const ejercicio = examen && ruta.ejercicio && examen.ejercicios.find((x) => x.id === ruta.ejercicio);
  if (ruta.examen && !examen) {
    abierto = null;
    ponerTitulo('Exámenes resueltos');
    volverA('← Exámenes', '#/');
    contenedor.replaceChildren(nodo('p', 'mensaje aviso', 'Ese examen no existe (o todavía no está publicado).'));
    return;
  }
  if (ruta.ejercicio && !ejercicio) {
    abierto = null;
    ponerTitulo(examen.titulo);
    volverA('← ' + examen.titulo, hashDe(examen.id));
    contenedor.replaceChildren(nodo('p', 'mensaje aviso', 'Ese ejercicio no existe.'));
    return;
  }
  // El mismo ejercicio con otra solapa (la dirección cambió a mano o con atrás y adelante): se va a ella sin armar la página de nuevo.
  if (ejercicio && abierto && abierto.examen === examen.id && abierto.ejercicio === ejercicio.id) {
    abierto.ir(ruta.solapa);
    return;
  }
  abierto = null;
  if (ejercicio) paginaDeEjercicio(contenedor, examen, ejercicio, ruta.solapa);
  else if (examen) examenA(contenedor, examen);
  else listaA(contenedor, examenes);
  window.scrollTo(0, 0);
}

async function iniciar() {
  $('modo-docente').hidden = !esDocente();
  try {
    const indice = await leerJson(CARPETA + 'indice.json');
    const todos = await Promise.all(indice.examenes.map((archivo) => leerJson(CARPETA + archivo)));
    for (const e of todos) e.ejercicios.forEach(completarEjercicio); // (el texto unido de los ejercicios de varios archivos)
    // Cada examen es de una materia (por defecto Programacion); la direccion pide una con ?materia=aed.
    const materia = new URLSearchParams(location.search).get('materia') || 'programacion';
    const visibles = todos.filter((e) => (e.materia || 'programacion') === materia && publicado(e)).sort((a, b) => b.fecha.localeCompare(a.fecha));
    window.addEventListener('hashchange', () => mostrar(visibles));
    mostrar(visibles);
  } catch (e) {
    $('contenido').replaceChildren(nodo('p', 'mensaje error', 'No se pudieron cargar los exámenes.'));
  }
}

iniciar();
