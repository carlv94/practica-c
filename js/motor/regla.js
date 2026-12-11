// La regla "memoria": corrige un programa completo ejecutandolo con el motor de
// memoria (interprete.js).
//
//   { "memoria": {
//       "casos": [ { "entrada": "3\n1 2 3", "salida": "6", "contexto": "..." } ],
//       "sinFugas": true,
//       "usa": ["malloc", "free"],
//       "comparaConNulo": true,
//       "cabezas": ["lista"] } }
//
//   casos     cada uno ejecuta el programa entero con ese texto de entrada y compara
//             lo que muestra (sin los espacios ni saltos del final). Sin casos, se
//             ejecuta una vez sin entrada. "contexto" reemplaza el "Con la entrada ...".
//   sinFugas  el programa tiene que liberar todo lo que reserva (FUGA_DE_MEMORIA).
//   usa       funciones de la biblioteca que la respuesta tiene que llamar (por ejemplo
//             malloc): MALLOC_FALTA, FREE_FALTA...
//   comparaConNulo  el programa tiene que preguntar si un puntero es NULL (== NULL, != NULL, !p o
//             if (p)): NULL_SIN_COMPROBAR. Evita "comprobar" con un numero escrito a mano.
//   cadena    siguiendo los enlaces desde una variable de main, los datos de los nodos tienen que ser esos:
//             { "desde": "a", "datos": [5, 8, 2], "campo": "sig", "dato": "dato" } (los dos ultimos, si se llaman asi, se omiten):
//             CADENA_DISTINTA.
//   mutantes  versiones con un error puesto a proposito: [{ "cambia": ["texto", "reemplazo"], "falta": "lo que la prueba tiene que detectar" }].
//             El programa (con las pruebas assert del alumno) se corre con cada una y tiene que fallar: con ASERCION_FALLIDA o
//             con cualquier error de ejecucion (una desreferencia de NULL, una recursion sin fin, leer fuera de una cadena), que
//             en la computadora tambien detendria las pruebas. Si termina bien, sus pruebas no detectan ese error
//             (PRUEBA_INSUFICIENTE). Un mutante que el motor no sabe ejecutar (SIN_VERIFICAR, INTERNO) no se cuenta. Se evaluan
//             despues de los casos.
//   llamadas  cuantas llamadas hace una invocacion de una funcion recursiva (la del main, con esos argumentos):
//             { "funcion": "potenciaRapida", "llamada": "potenciaRapida(2, 30)", "maximo": 8 }. Si hace una sola no es
//             recursiva (NO_RECURSIVA); si hace mas que "maximo", LLAMADAS_DE_MAS. Se mira despues de lo que muestra, asi las
//             pruebas del resultado se corrigen primero. Lo cuenta el sitio: el programa no necesita un contador.
//             Con "maximo": 1 la consigna pide una funcion SIN recursion (un ciclo): si se llama a si misma, ES_RECURSIVA.
//             "siSobran": el mensaje de LLAMADAS_DE_MAS para esa consigna ({n}, las llamadas que hizo), en vez del general.
//   cabezas   nombres de las variables que guardan el comienzo de la estructura (para el
//             paso a paso: ver figura.js)
//
// No depende del corrector: recibe el programa y devuelve diagnosticos
// { nivel, codigo, mensaje, fila, bloques }, la ejecucion de cada caso (con la traza, si
// se pide) y "ejecucion": { entrada, cabezas } del caso que corrio por ultimo (el que
// fallo, si alguno fallo; si no, el primero), para mostrarlo en el reproductor.

import { ejecutar } from './interprete.js';

// Errores que no dicen nada del programa sino del motor: con ellos no se sabe si las pruebas detectan al mutante.
const NO_SE_SABE = new Set(['SIN_VERIFICAR', 'INTERNO']);
import { mensajeDeError, mensajeDeFugas, mensajeDeFuncionFalta, mensajeDeNuloSinComprobar, mensajeDeCadenaDistinta, mensajeDeCadenaVariableFalta, mensajeDePruebaInsuficiente, mensajeDeNoRecursiva, mensajeDeLlamadasDeMas, mensajeDeEsRecursiva, contextoDeEntrada } from './mensajes.js';

// Preguntar si un puntero es NULL: p == NULL, p != NULL, p == 0, !p, if (p); tambien con un
// puntero que se recibio por su direccion: *p == NULL, !*p, if (*p).
const PREGUNTA_POR_NULO = /(?:==|!=)\s*(?:NULL|0)\b|\(\s*!\s*\*?\s*[A-Za-z_]\w*\s*\)|\bif\s*\(\s*\*?\s*[A-Za-z_]\w*\s*\)/;

// El codigo sin comentarios ni textos entre comillas.
const sinTextos = (codigo) =>
  codigo
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, '""');

const sinEspaciosFinales = (texto) =>
  texto
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\s+$/, '');

const plano = (t) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[ \t]+/g, ' ')
    .trim();

// "fuente" es el programa entero; "respuesta", lo que escribio el alumno (para
// ver que llama). "traza" pide la traza de cada ejecucion.
const sinEspacios = (texto) => texto.replace(/\s+/g, '');

export function corregirMemoria(analizador, fuente, respuesta, regla, { traza = false, escrito = null } = {}) {
  const diagnosticos = [];
  const ejecuciones = [];
  // "fallo": que caso mostrar paso a paso: el que fallo (el ultimo que corrio) o, si todo esta bien,
  // el primero (el del ejemplo de la consigna).
  const resultado = (fallo) => {
    const ultima = fallo ? ejecuciones[ejecuciones.length - 1] : ejecuciones[0];
    return { diagnosticos, ejecuciones, ejecucion: ultima ? { entrada: ultima.caso.entrada ?? '', cabezas: regla.cabezas || null } : null };
  };
  const diag = (nivel, codigo, mensaje, fila = null, bloques = null) =>
    diagnosticos.push({ nivel, codigo, mensaje, fila, ...(bloques ? { bloques } : {}) });

  const codigo = sinTextos(respuesta);
  for (const nombre of regla.usa || []) {
    // "malloc|calloc": vale cualquiera de las dos, y si faltan se nombra la primera.
    if (!new RegExp(`\\b(?:${nombre})\\s*\\(`).test(codigo)) {
      const [primera] = nombre.split('|');
      diag('error', `${primera.toUpperCase()}_FALTA`, mensajeDeFuncionFalta(primera));
      return resultado(true);
    }
  }

  if (regla.comparaConNulo && !PREGUNTA_POR_NULO.test(codigo)) {
    diag('error', 'NULL_SIN_COMPROBAR', mensajeDeNuloSinComprobar());
    return resultado(true);
  }

  for (const caso of regla.casos || [{}]) {
    const entrada = caso.entrada ?? '';
    const con = caso.contexto != null ? (caso.contexto ? `${caso.contexto}, ` : '') : contextoDeEntrada(entrada);
    const r = ejecutar(analizador, fuente, { entrada, traza, ...(regla.llamadas ? { contarLlamadas: regla.llamadas.funcion } : {}) });
    ejecuciones.push({ caso, resultado: r });
    if (r.error) {
      // Una prueba que ya venia escrita no se revisa: lo que hay que mirar es el codigo del alumno.
      const dada = r.error.codigo === 'ASERCION_FALLIDA' && Boolean(regla.siFalla || !sinEspacios(escrito ?? respuesta).includes(sinEspacios(r.error.datos?.condicion ?? '')));
      const m = mensajeDeError(dada ? { ...r.error, datos: { ...r.error.datos, dada: regla.siFalla || true } } : r.error, con);
      diag(m.nivel, m.codigo, m.mensaje, r.error.fila);
      return resultado(true);
    }
    if (caso.salida != null) {
      const sale = sinEspaciosFinales(r.salida);
      const debe = String(caso.salida).trim();
      if (sale !== debe) {
        const casiIgual = sale && debe && plano(sale) === plano(debe);
        const sujeto = con ? `${con}el programa` : 'El programa';
        diag(
          'error',
          casiIgual ? 'MUESTRA_CASI_IGUAL' : sale ? 'MUESTRA_DISTINTA' : 'MUESTRA_FALTA',
          !sale
            ? `${sujeto} no muestra nada: la consigna pide mostrar el texto con \`printf\`.`
            : casiIgual
              ? `${sujeto} muestra casi lo pedido, pero el texto tiene que ser exactamente el de la consigna, con las mismas mayúsculas, tildes y espacios:`
              : `${sujeto} muestra otro texto:`,
          null,
          !sale
            ? [{ titulo: 'Tiene que mostrar:', lineas: [debe] }]
            : [{ lineas: sale.split('\n') }, { titulo: 'Tiene que mostrar:', lineas: debe.split('\n') }]
        );
        return resultado(true);
      }
    }
    if (regla.cadena) {
      const c = regla.cadena;
      const inicio = r.finales.get(c.desde);
      if (!inicio) {
        diag('error', 'CADENA_VARIABLE_FALTA', mensajeDeCadenaVariableFalta(c.desde));
        return resultado(true);
      }
      // Los datos que se encuentran siguiendo el campo de enlace, hasta un NULL (o un tope por si hay un ciclo).
      const tiene = [];
      let nodo = inicio.raiz;
      while (nodo && nodo.campos && tiene.length < 100) {
        const dato = nodo.campos.get(c.dato || 'dato');
        tiene.push(dato ? dato.v : undefined);
        const enlace = nodo.campos.get(c.campo || 'sig');
        const p = enlace ? enlace.v : null;
        nodo = p ? p.st : null;
      }
      if (JSON.stringify(tiene) !== JSON.stringify(c.datos)) {
        diag('error', 'CADENA_DISTINTA', mensajeDeCadenaDistinta(con, c.desde, tiene.map((x) => (x === undefined ? '?' : x)), c.datos));
        return resultado(true);
      }
    }
    if (regla.llamadas) {
      const l = regla.llamadas;
      const inv = (r.invocaciones || []).find((x) => sinEspacios(x.llamada) === sinEspacios(l.llamada));
      if (l.maximo === 1) {
        if (inv && inv.llamadas > 1) {
          diag('error', 'ES_RECURSIVA', mensajeDeEsRecursiva(l.funcion));
          return resultado(true);
        }
      } else {
        if (inv && inv.llamadas <= 1) {
          diag('error', 'NO_RECURSIVA', mensajeDeNoRecursiva(l.llamada));
          return resultado(true);
        }
        if (inv && inv.llamadas > l.maximo) {
          diag('error', 'LLAMADAS_DE_MAS', l.siSobran ? l.siSobran.replaceAll('{n}', String(inv.llamadas)) : mensajeDeLlamadasDeMas(l.llamada, inv.llamadas));
          return resultado(true);
        }
      }
    }
    if (regla.sinFugas && r.fugas.length) {
      diag('error', 'FUGA_DE_MEMORIA', mensajeDeFugas(con, r.fugas.length));
      return resultado(true);
    }
  }
  // Las pruebas del alumno tienen que detectar cada version con un error.
  for (const m of regla.mutantes || []) {
    const [de, a] = m.cambia;
    if (!fuente.includes(de)) continue;
    const r = ejecutar(analizador, fuente.replace(de, a), {});
    if (r.error && NO_SE_SABE.has(r.error.codigo)) continue;
    if (!r.error) {
      diag('error', 'PRUEBA_INSUFICIENTE', mensajeDePruebaInsuficiente(m.falta));
      return resultado(true);
    }
  }
  return resultado(false);
}
