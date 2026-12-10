// Seguir una recursion a mano: una tabla con una fila por llamada, donde el
// alumno escribe lo que pasa en la ida (la llamada que queda esperando) y en la
// vuelta (la cuenta con lo que devolvio la llamada de abajo).
//
// Una consigna con "pila" no lleva codigo para escribir:
//   "pila": {
//     "columnas": [ { "id": "ida", "titulo": "Ida", "tipo": "llamada" },
//                   { "id": "vuelta", "titulo": "Vuelta", "tipo": "cuenta" } ],
//     "filas": [ { "llamada": "main", "ida": "factorial(3)", "vuelta": "6" }, ... ],
//     "dadas": ["ida"],                 // columnas que vienen escritas en todas las filas
//     "pistas": { "ida": "...", "vuelta": "..." },
//     "salida": { "titulo": "...", "esperada": "3 2 1", "pista": "..." }   // opcional
//   }
// Una fila puede traer "dadas": ["ida"] para las celdas que vienen escritas solo en ella, y
// "ejemplo": true para marcarla como un modelo resuelto (se ve una etiqueta "ejemplo").
//
// Con "agregarFilas": true el alumno escribe tambien la llamada de cada fila y agrega las
// filas que hagan falta: la tabla empieza solo con las primeras filas que traen la llamada
// en sus "dadas" (["llamada", "ida"] en main, ["llamada"] en la primera llamada, como pista).
// Asi la tabla no dice cuantas llamadas hay. La respuesta lleva entonces "llamadas": [...],
// una por fila, ademas de las celdas.
//
// Los tipos de columna: "llamada" y "cuenta" se escriben como expresiones, que se
// comparan por su estructura (no por el resultado): los operandos van en el orden del
// codigo; "texto" es lo que muestra el programa y se compara sin los espacios.
// La respuesta es un JSON: { "celdas": [[ida, vuelta], ...], "salida": "..." }, con
// todas las celdas (las dadas, con su texto).

const num = (v, f = false) => ({ t: 'num', v, f });
const bin = (op, a, b) => ({ t: 'bin', op, a, b });

// "4 x 6" y "4 × 6" se leen como "4 * 6": en el celular la x se escribe sin cambiar de teclado.
const X_POR_VECES = /(?<=[\d)])\s*[x×·]\s*(?=[\d(A-Za-z_])/g;

function fichas(texto) {
  const t = texto.replace(X_POR_VECES, ' * ');
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|([-+*/%(),]))/y;
  const lista = [];
  let pos = 0;
  while (pos < t.length) {
    if (/^\s*$/.test(t.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(t);
    if (!m) return null;
    lista.push(m[1] !== undefined ? { n: m[1] } : m[2] !== undefined ? { id: m[2] } : { s: m[3] });
    pos = re.lastIndex;
  }
  return lista;
}

// El arbol de una expresion (numeros, + - * / %, parentesis y llamadas), o null si
// no se puede leer. "4 * 6 = 24" cuenta solo hasta el igual. Los parentesis no
// dejan marca en el arbol: (n - 1) y n - 1 son lo mismo.
export function analizar(texto) {
  const igual = texto.indexOf('=');
  const lista = fichas(igual >= 0 ? texto.slice(0, igual) : texto);
  if (!lista || !lista.length) return null;
  let i = 0;
  const es = (s) => lista[i] && lista[i].s === s;
  function suma() {
    let a = producto();
    while (a && (es('+') || es('-'))) {
      const op = lista[i++].s;
      const b = producto();
      a = b && bin(op, a, b);
    }
    return a;
  }
  function producto() {
    let a = unario();
    while (a && (es('*') || es('/') || es('%'))) {
      const op = lista[i++].s;
      const b = unario();
      a = b && bin(op, a, b);
    }
    return a;
  }
  function unario() {
    if (es('-')) {
      i++;
      const a = unario();
      if (!a) return null;
      return a.t === 'num' ? num(-a.v, a.f) : { t: 'neg', a };
    }
    return primario();
  }
  function primario() {
    const f = lista[i];
    if (!f) return null;
    if (f.n !== undefined) {
      i++;
      return num(Number(f.n), f.n.includes('.'));
    }
    if (f.id !== undefined) {
      i++;
      if (!es('(')) return { t: 'var', nombre: f.id };
      i++;
      const args = [];
      if (es(')')) {
        i++;
        return { t: 'call', nombre: f.id, args };
      }
      for (;;) {
        const a = suma();
        if (!a) return null;
        args.push(a);
        if (es(',')) {
          i++;
          continue;
        }
        if (!es(')')) return null;
        i++;
        return { t: 'call', nombre: f.id, args };
      }
    }
    if (f.s === '(') {
      i++;
      const a = suma();
      if (!a || !es(')')) return null;
      i++;
      return a;
    }
    return null;
  }
  const arbol = suma();
  return arbol && i === lista.length ? arbol : null;
}

// Lo que vale una cuenta con solo numeros: { v, f } (f: es decimal), o null si tiene
// llamadas o variables, o divide por cero. La division entre enteros trunca, como en C.
export function evaluar(n) {
  switch (n.t) {
    case 'num':
      return { v: n.v, f: n.f };
    case 'neg': {
      const a = evaluar(n.a);
      return a && { v: -a.v, f: a.f };
    }
    case 'bin': {
      const a = evaluar(n.a);
      const b = evaluar(n.b);
      if (!a || !b) return null;
      const f = a.f || b.f;
      switch (n.op) {
        case '+':
          return { v: a.v + b.v, f };
        case '-':
          return { v: a.v - b.v, f };
        case '*':
          return { v: a.v * b.v, f };
        case '/':
          return b.v === 0 ? null : { v: f ? a.v / b.v : Math.trunc(a.v / b.v), f };
        default:
          return b.v === 0 || f ? null : { v: a.v % b.v, f: false };
      }
    }
    default:
      return null;
  }
}

export const mostrar = (r) => (r.f ? String(Number(r.v.toFixed(6))) : String(r.v));

const clave = (n) => JSON.stringify(n);
const iguales = (a, b) => clave(a) === clave(b);

// El mismo arbol con los operandos de + y * en un orden fijo: sirve para saber si
// dos expresiones son lo mismo salvo el orden.
function canonica(n) {
  switch (n.t) {
    case 'bin': {
      const a = canonica(n.a);
      const b = canonica(n.b);
      return (n.op === '+' || n.op === '*') && clave(a) > clave(b) ? bin(n.op, b, a) : bin(n.op, a, b);
    }
    case 'neg':
      return { t: 'neg', a: canonica(n.a) };
    case 'call':
      return { ...n, args: n.args.map(canonica) };
    default:
      return n;
  }
}

// Los argumentos de las llamadas ya calculados: factorial(4 - 1) pasa a factorial(3).
function conArgumentosCalculados(n) {
  switch (n.t) {
    case 'bin':
      return bin(n.op, conArgumentosCalculados(n.a), conArgumentosCalculados(n.b));
    case 'neg':
      return { t: 'neg', a: conArgumentosCalculados(n.a) };
    case 'call':
      return {
        ...n,
        args: n.args.map((a) => {
          const c = conArgumentosCalculados(a);
          const r = evaluar(c);
          return r ? num(r.v, r.f) : c;
        }),
      };
    default:
      return n;
  }
}

const sinEspacios = (t) => String(t ?? '').replace(/\s+/g, '');
const esDada = (pila, fila, columna) => (pila.dadas || []).includes(columna.id) || (fila.dadas || []).includes(columna.id);

// Las filas con que empieza una tabla con "agregarFilas": las primeras que traen su llamada escrita.
export function filasIniciales(pila) {
  if (!pila.agregarFilas) return pila.filas.length;
  let n = 0;
  while (n < pila.filas.length && (pila.filas[n].dadas || []).includes('llamada')) n++;
  return Math.max(n, 1);
}

const llamadaDada = (pila, fila) => !pila.agregarFilas || (fila.dadas || []).includes('llamada');

// Corrige la tabla y avisa SOLO el primer problema, en el orden en que se ejecuta: bajando por las filas, la llamada y la ida de
// cada una (con "agregarFilas", despues si faltan o sobran filas); despues las vueltas, subiendo desde la ultima fila hasta main;
// al final, lo que muestra el programa. (Con todos los errores a la vez, uno en la primera llamada arrastra al resto y no se sabe
// por donde empezar.) Una celda vacia es un problema mas, en su lugar. El error lleva la celda ({ fila, columna }) para marcarla;
// la columna de la llamada es la -1.
export function corregirPila(consigna, respuesta) {
  const pila = consigna.pila;
  let dada = null;
  try {
    dada = JSON.parse(respuesta);
  } catch {
    dada = null;
  }
  const celdas = Array.isArray(dada?.celdas) ? dada.celdas : [];
  const llamadas = Array.isArray(dada?.llamadas) ? dada.llamadas : [];
  const con = (pista) => (pista ? ` ${pista}` : '');
  // Con "agregarFilas" se revisan las filas que escribio que tienen una de la tabla; las de mas se avisan aparte.
  const escritas = pila.agregarFilas ? Math.max(celdas.length, filasIniciales(pila)) : pila.filas.length;
  const filas = pila.filas.slice(0, escritas);
  // (la vuelta: las cuentas y lo que muestra cada llamada hasta terminar; se completan de abajo hacia arriba)
  const deVuelta = (columna) => columna.tipo === 'cuenta' || Boolean(columna.total);
  const problema = (codigo, mensaje, celda = null) => ({ codigo, mensaje, celda });
  const vacia = (que, celda) => ({ vacia: true, codigo: 'PILA_CELDA_VACIA', que, celda });

  // La llamada de una fila, si la escribe el alumno: se compara como la ida (los argumentos ya calculados).
  const llamadaDeFila = (i) => {
    const fila = filas[i];
    if (llamadaDada(pila, fila)) return null;
    const escrito = String(llamadas[i] ?? '').trim();
    const donde = { fila: i, columna: -1 };
    if (!escrito) return vacia(`la llamada de la fila ${i + 1}`, donde);
    const suyo = analizar(escrito);
    const buscado = analizar(fila.llamada);
    if (!suyo) return problema('PILA_EXPRESION_ILEGIBLE', `No pude leer la llamada de la fila ${i + 1}: revise que esté completa.`, donde);
    if (iguales(suyo, buscado)) return null;
    if (iguales(conArgumentosCalculados(suyo), buscado)) {
      return problema('PILA_ARGUMENTO_SIN_CALCULAR', `En la llamada de la fila ${i + 1} los argumentos van ya calculados, con su valor.`, donde);
    }
    return problema('PILA_LLAMADA_INCORRECTA', `La llamada de la fila ${i + 1} no es esa: es la que quedó esperando en la ida de la fila de arriba.`, donde);
  };
  // Como se nombra una fila en los mensajes: por su llamada, si la escribio bien (o venia escrita); si no, por su numero.
  const nombres = filas.map((fila, i) => (llamadaDeFila(i) ? `la fila ${i + 1}` : `\`${fila.llamada}\``));

  const celda = (i, j) => {
    const fila = filas[i];
    const columna = pila.columnas[j];
    if (esDada(pila, fila, columna)) return null;
    const escrito = String(celdas[i]?.[j] ?? '').trim();
    const donde = { fila: i, columna: j };
    const llamada = nombres[i];
    const cuenta = columna.tipo === 'cuenta';
    const nombre = cuenta ? 'la vuelta' : columna.tipo === 'texto' ? `«${columna.titulo}»` : 'la ida';
    if (!escrito) return vacia(`${nombre} de ${llamada}`, donde);
    const pista = con(pila.pistas?.[columna.id]);
    const esperado = fila[columna.id];
    if (columna.tipo === 'texto') {
      if (sinEspacios(escrito) === sinEspacios(esperado)) return null;
      // En la columna "total" lo habitual es dejar afuera lo que muestran las llamadas de abajo.
      const incompleto = columna.total && sinEspacios(esperado).includes(sinEspacios(escrito));
      return problema(
        incompleto ? 'PILA_TOTAL_INCOMPLETO' : 'PILA_TEXTO_INCORRECTO',
        incompleto
          ? `Lo que escribió para ${llamada} en «${columna.titulo}» está incompleto: ahí va todo lo que muestra esa llamada hasta terminar, contando lo que muestran las llamadas de abajo.${pista}`
          : `Lo que escribió para ${llamada} en «${columna.titulo}» no es lo que muestra el programa.${pista}`,
        donde
      );
    }
    const suyo = analizar(escrito);
    if (!suyo) return problema('PILA_EXPRESION_ILEGIBLE', `No pude leer lo que escribió en ${nombre} de ${llamada}: revise que la expresión esté completa.`, donde);
    const buscado = analizar(esperado);
    if (iguales(suyo, buscado)) return null;
    if (cuenta && suyo.t === 'num' && buscado.t !== 'num') {
      return problema('PILA_VUELTA_SIN_CUENTA', `La vuelta de ${llamada} es una cuenta con lo que devolvió la llamada de abajo: escribir solo el resultado no alcanza.${pista}`, donde);
    }
    if (!cuenta && iguales(conArgumentosCalculados(suyo), buscado)) {
      return problema('PILA_ARGUMENTO_SIN_CALCULAR', `En la ida de ${llamada} el argumento de la llamada hay que escribirlo ya calculado, con su valor.${pista}`, donde);
    }
    if (iguales(canonica(suyo), canonica(buscado))) {
      return problema('PILA_ORDEN_DISTINTO', `En ${nombre} de ${llamada} los operandos van en el mismo orden que en el código, y acá están en otro.${pista}`, donde);
    }
    return problema(cuenta ? 'PILA_VUELTA_INCORRECTA' : 'PILA_IDA_INCORRECTA', `${cuenta ? 'La vuelta' : 'La ida'} de ${llamada} no es esa.${pista}`, donde);
  };

  const cantidadDeFilas = () => {
    if (!pila.agregarFilas) return null;
    const n = celdas.length;
    const m = pila.filas.length;
    if (n < m) return problema('PILA_FALTAN_FILAS', 'Faltan filas: la llamada de la última fila todavía llama a otra. Agregue una fila por cada llamada que queda esperando.');
    if (n > m) {
      return problema(
        'PILA_SOBRAN_FILAS',
        n - m === 1 ? `Sobra la fila ${m + 1}: la llamada de la fila ${m} ya no llama a otra.` : `Sobran las filas desde la ${m + 1}: la llamada de la fila ${m} ya no llama a otra.`,
        { fila: m, columna: -1 }
      );
    }
    return null;
  };

  const salida = () => {
    if (!pila.salida) return null;
    const escrito = String(dada?.salida ?? '').trim();
    if (!escrito) return vacia('lo que muestra el programa en total', { salida: true });
    if (sinEspacios(escrito) === sinEspacios(pila.salida.esperada)) return null;
    return problema('PILA_SALIDA_INCORRECTA', `Lo que muestra el programa en total no es eso.${con(pila.salida.pista)}`, { salida: true });
  };

  // El orden de la ejecucion.
  const revisiones = [];
  filas.forEach((_, i) => {
    revisiones.push(() => llamadaDeFila(i));
    pila.columnas.forEach((columna, j) => {
      if (!deVuelta(columna)) revisiones.push(() => celda(i, j));
    });
  });
  revisiones.push(cantidadDeFilas);
  for (let i = filas.length - 1; i >= 0; i--) {
    pila.columnas.forEach((columna, j) => {
      if (deVuelta(columna)) revisiones.push(() => celda(i, j));
    });
  }
  revisiones.push(salida);

  const hallados = revisiones.map((r) => r()).filter(Boolean);
  if (!hallados.length) {
    return {
      correcto: true,
      mejorable: false,
      diagnosticos: consigna.explicacion ? [{ nivel: 'explicacion', codigo: 'PILA_CORRECTA', mensaje: consigna.explicacion, linea: null }] : [],
      capturas: {},
    };
  }
  const primero = hallados[0];
  const vacias = hallados.filter((h) => h.vacia).length;
  let mensaje;
  if (primero.vacia) {
    mensaje = `Falta completar ${primero.que}.` + (vacias > 1 ? ` En total faltan ${vacias} celdas.` : '');
  } else {
    mensaje = primero.mensaje;
  }
  // Lo que sigue puede depender de este error: se le pide que lo revise despues de corregirlo. (Siempre, para no adelantar si hay
  // otros errores o no.)
  if (!primero.vacia) {
    mensaje += ' Después de corregirlo, revise también el resto de la tabla: lo que sigue puede depender de esta celda.';
  }
  return {
    correcto: false,
    mejorable: false,
    diagnosticos: [{ nivel: 'error', codigo: primero.codigo, mensaje, linea: null, celda: primero.celda }],
    capturas: {},
  };
}

// La respuesta correcta, en el formato de la respuesta del alumno.
export function respuestaModelo(pila) {
  return JSON.stringify({
    ...(pila.agregarFilas ? { llamadas: pila.filas.map((fila) => fila.llamada) } : {}),
    celdas: pila.filas.map((fila) => pila.columnas.map((columna) => fila[columna.id])),
    salida: pila.salida ? pila.salida.esperada : undefined,
  });
}

// La tabla como texto, para la pantalla final.
export function pilaComoTexto(consigna, respuesta) {
  let dada = null;
  try {
    dada = JSON.parse(respuesta);
  } catch {
    dada = null;
  }
  const pila = consigna.pila;
  const filas = pila.agregarFilas && Array.isArray(dada?.celdas) ? dada.celdas.map((_, i) => pila.filas[i] || {}) : pila.filas;
  const lineas = filas.map((fila, i) =>
    [dada?.llamadas?.[i] ?? fila.llamada ?? '', ...pila.columnas.map((_, j) => dada?.celdas?.[i]?.[j] ?? '')].join(' | ')
  );
  if (pila.salida) lineas.push(`${pila.salida.titulo} ${dada?.salida ?? ''}`.trim());
  return ['// Respuesta: ' + ['llamada', ...pila.columnas.map((c) => c.titulo.toLowerCase())].join(' | '), ...lineas.map((l) => '// ' + l)].join('\n');
}
