// La memoria del programa: variables y bloques, cada uno con su direccion.
//
// Todo lo que vive en memoria es un "almacen":
//   escalar:    { t, v }                v: un numero, un puntero, null (NULL) o undefined (sin valor)
//   estructura: { t, campos }           campos: Map nombre -> almacen
//   arreglo:    { t, elems }            elems: [almacen]
//
// Una "reserva" es un trozo de memoria con identidad: una variable (de la pila o
// global) o un bloque del montículo. Guarda su almacen en "raiz".
//
// Un puntero es { reserva, st, arr, i }: "st" es el almacen al que apunta; si es
// una posicion de un arreglo, "arr" es ese arreglo e "i" la posicion (que puede
// valer el largo, una posicion pasada del final, a la que no se puede llegar con *).
// NULL es null y un puntero sin valor es undefined.

import { tamano, alineacion, arreglo, puntero as tipoPuntero } from './tipos.js';

export function almacen(tipo) {
  switch (tipo.k) {
    case 'struct': {
      const campos = new Map();
      for (const c of tipo.campos || []) campos.set(c.nombre, almacen(c.tipo));
      return { t: tipo, campos };
    }
    case 'arr':
      return { t: tipo, elems: Array.from({ length: tipo.n }, () => almacen(tipo.de)) };
    default:
      return { t: tipo, v: undefined };
  }
}

// Todo en cero: lo que tienen las variables globales y lo que da calloc.
export function ceros(st) {
  if (st.campos) st.campos.forEach(ceros);
  else if (st.elems) st.elems.forEach(ceros);
  else st.v = st.t.k === 'ptr' ? null : 0;
}

// Copia los valores de "origen" en "destino" (dos almacenes del mismo tipo).
export function copiar(destino, origen) {
  if (destino.campos) {
    for (const [nombre, c] of destino.campos) copiar(c, origen.campos.get(nombre));
  } else if (destino.elems) {
    destino.elems.forEach((e, i) => copiar(e, origen.elems[i]));
  } else {
    destino.v = origen.v;
  }
}

export const punteroA = (reserva, st) => ({ reserva, st, arr: null, i: 0 });
export const punteroEnArreglo = (reserva, arr, i) => ({ reserva, st: arr.elems[i], arr, i });

export const mismoDestino = (a, b) => {
  if (a === null || b === null) return a === b;
  if (a.reserva !== b.reserva) return false;
  if (a.arr || b.arr) return a.arr === b.arr && a.i === b.i;
  return a.st === b.st;
};

// Los corrimientos (en bytes) de cada campo de una estructura.
function corrimientos(t) {
  if (t._offs) return t._offs;
  let fin = 0;
  t._offs = (t.campos || []).map((c) => {
    if (t.esUnion) return 0;
    const a = alineacion(c.tipo);
    const inicio = Math.ceil(fin / a) * a;
    fin = inicio + tamano(c.tipo);
    return inicio;
  });
  return t._offs;
}

// Donde esta "objetivo" dentro de "st", en bytes desde el comienzo; null si no esta.
export function corrimientoDe(st, objetivo, base = 0) {
  if (st === objetivo) return base;
  if (st.elems) {
    const paso = tamano(st.t.de);
    for (let i = 0; i < st.elems.length; i++) {
      const r = corrimientoDe(st.elems[i], objetivo, base + i * paso);
      if (r != null) return r;
    }
  } else if (st.campos) {
    const offs = corrimientos(st.t);
    let k = 0;
    for (const c of st.campos.values()) {
      const r = corrimientoDe(c, objetivo, base + offs[k++]);
      if (r != null) return r;
    }
  }
  return null;
}

// La direccion (numero) a la que apunta un puntero.
export function direccionDe(p) {
  if (p === null) return 0;
  if (p.arr) {
    const base = corrimientoDe(p.reserva.raiz, p.arr) ?? 0;
    return p.reserva.dir + base + p.i * tamano(p.arr.t.de);
  }
  return p.reserva.dir + (corrimientoDe(p.reserva.raiz, p.st) ?? 0);
}

const DIRECCION_GLOBALES = 200;
const DIRECCION_PILA = 1000;
const DIRECCION_MONTICULO = 5000;
// donde empieza cada region (lo usa la pagina de comparar para dibujar la memoria como una matriz)
export const DIRECCIONES = { globales: DIRECCION_GLOBALES, pila: DIRECCION_PILA, monticulo: DIRECCION_MONTICULO };
const MEMORIA_MAXIMA = 1 << 20; // bytes vivos en el montículo antes de que malloc devuelva NULL

export class Memoria {
  // "dispersa": cada malloc deja antes un hueco de tamano variable (0 a 40 bytes, siempre los mismos para el mismo programa), como si
  // el programa ya hubiera reservado y liberado otras cosas; sin ella, los bloques se asignan uno detras del otro.
  // "registrar": guarda cada reserva por su id (porId), para que el motor pueda contar accesos sin sacar fotografias (ver "contar" en interprete.js).
  // "reutiliza": un malloc puede ocupar el lugar de un bloque ya liberado, como suele hacer el de verdad (los punteros no cambian:
  // senalan al bloque, no a la direccion, y usarlo despues de liberado sigue siendo un error).
  constructor(dispersa = false, registrar = false, reutiliza = false) {
    this.dispersa = dispersa;
    this.reutiliza = reutiliza;
    this.pasarDeLargo = true; // con las dos opciones, un hueco si y otro no (ver reservar)
    this.porId = registrar ? new Map() : null;
    this.semilla = 12345;
    this.sigId = 1;
    this.globales = [];
    this.monticulo = [];
    this.sp = DIRECCION_PILA;
    this.spMaximo = DIRECCION_PILA; // hasta donde llego la pila (ver pilaMaxima)
    this.dirGlobal = DIRECCION_GLOBALES;
    this.dirMonticulo = DIRECCION_MONTICULO;
    this.vivos = 0; // bytes del montículo sin liberar
  }

  // Una variable. "region": 'pila' o 'global'.
  variable(region, nombre, tipo) {
    const tam = tamano(tipo);
    const al = alineacion(tipo);
    let dir;
    if (region === 'global') {
      dir = Math.ceil(this.dirGlobal / al) * al;
      this.dirGlobal = dir + tam;
    } else {
      dir = Math.ceil(this.sp / al) * al;
      this.sp = dir + tam;
      if (this.sp > this.spMaximo) this.spMaximo = this.sp;
    }
    const reserva = { id: this.sigId++, region, nombre, tipo, dir, tam, vivo: true, muerte: null, raiz: almacen(tipo) };
    if (region === 'global') {
      ceros(reserva.raiz);
      this.globales.push(reserva);
    }
    if (this.porId) this.porId.set(reserva.id, reserva);
    return reserva;
  }

  // Un texto escrito entre comillas: vive en una zona que no se puede cambiar.
  texto(codigos) {
    const tipo = arreglo({ k: 'int', nombre: 'char', bytes: 1, sinSigno: false, esChar: true }, codigos.length + 1);
    const dir = Math.ceil(this.dirGlobal / 1) * 1;
    this.dirGlobal = dir + tipo.n;
    const reserva = { id: this.sigId++, region: 'texto', nombre: null, tipo, dir, tam: tipo.n, vivo: true, muerte: null, raiz: almacen(tipo), soloLectura: true };
    reserva.raiz.elems.forEach((e, i) => (e.v = i < codigos.length ? codigos[i] : 0));
    this.globales.push(reserva);
    return reserva;
  }

  // Lo mas que ocuparon a la vez las variables de la pila, en bytes (los parametros y las locales de todos los marcos abiertos; sin lo
  // que agrega un compilador real, como la direccion de retorno). Para el grafico de memoria (ver comparar-grafico.js).
  pilaMaxima() {
    return this.spMaximo - DIRECCION_PILA;
  }

  marcaDePila() {
    return this.sp;
  }

  soltarPila(marca) {
    this.sp = marca;
  }

  matar(reserva, motivo) {
    reserva.vivo = false;
    reserva.muerte = motivo;
  }

  // Un bloque del montículo, todavia sin tipo (lo toma al asignarlo a un puntero).
  reservar(bytes, enCeros = false) {
    if (this.vivos + bytes > MEMORIA_MAXIMA) return null;
    if (this.dispersa) {
      this.semilla = (this.semilla * 1103515245 + 12345) & 0x7fffffff;
      this.dirMonticulo += 8 * ((this.semilla >> 16) % 6);
    }
    let hueco = this.reutiliza ? this.huecoPara(Math.max(bytes, 1)) : null;
    // Dispersa: no siempre se vuelve a usar lo liberado. La primera vez que se puede, no; la siguiente, si; y asi (siempre igual,
    // para que en pocas reservas se vean las dos cosas).
    if (hueco != null && this.dispersa) {
      if (this.pasarDeLargo) hueco = null;
      this.pasarDeLargo = !this.pasarDeLargo;
    }
    const dir = hueco ?? Math.ceil(this.dirMonticulo / 8) * 8;
    if (hueco == null) this.dirMonticulo = dir + Math.max(bytes, 1);
    this.vivos += bytes;
    const reserva = { id: this.sigId++, region: 'monticulo', nombre: null, tipo: null, dir, tam: bytes, vivo: true, muerte: null, raiz: null, enCeros };
    this.monticulo.push(reserva);
    if (this.porId) this.porId.set(reserva.id, reserva);
    return reserva;
  }

  // La direccion mas baja de un bloque liberado donde entran "bytes" sin pisar a ninguno en uso.
  huecoPara(bytes) {
    const libres = this.monticulo.filter(
      (r) => !r.vivo && r.tam >= bytes && !this.monticulo.some((x) => x.vivo && x.dir < r.dir + bytes && r.dir < x.dir + Math.max(x.tam, 1))
    );
    return libres.length ? Math.min(...libres.map((r) => r.dir)) : null;
  }

  liberar(reserva) {
    this.vivos -= reserva.tam;
    this.matar(reserva, 'liberado');
  }

  // El bloque pasa a ser un arreglo de elementos de ese tipo (los que entren).
  tiparBloque(reserva, tipoElemento) {
    if (reserva.raiz) return;
    const n = Math.floor(reserva.tam / tamano(tipoElemento));
    reserva.tipoElemento = tipoElemento;
    reserva.raiz = almacen(arreglo(tipoElemento, n));
    if (reserva.enCeros) ceros(reserva.raiz);
  }

  fugas() {
    return this.monticulo.filter((r) => r.vivo);
  }
}

export { tipoPuntero };
