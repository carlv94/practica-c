// "plantilla": un programa completo en el que el alumno solo escribe en los
// huecos. Un hueco es un renglon con su aviso entre comillas angulares, con la
// sangria que le corresponde:
//
//   "#include <stdio.h>\n«/* el #include que falta */»\n\nint main(void) {\n  «/* sus pruebas */»\n}"
//
// La respuesta de la consigna es el programa entero: asi se corrige, se guarda
// y se descarga como cualquier otro. De el se recupera lo que va en cada hueco.

const HUECO = /^([ \t]*)«([^»]*)»$/;

// [{ fijo: [renglones] } | { hueco: aviso, sangria }], en orden.
export function partesDePlantilla(plantilla) {
  const partes = [];
  for (const linea of plantilla.split('\n')) {
    const m = HUECO.exec(linea);
    if (m) partes.push({ hueco: m[2], sangria: m[1] });
    else if (partes.length && partes[partes.length - 1].fijo) partes[partes.length - 1].fijo.push(linea);
    else partes.push({ fijo: [linea] });
  }
  return partes;
}

// Lo escrito en un hueco, con la sangria del lugar.
const sangrar = (texto, sangria) =>
  texto
    .split('\n')
    .map((l) => (l ? sangria + l : l))
    .join('\n');

// El programa entero. Un hueco sin completar es un renglon vacio, para que los
// numeros de linea sean los mismos que se ven.
export function armarPrograma(plantilla, valores = []) {
  let hueco = 0;
  return partesDePlantilla(plantilla)
    .map((p) => (p.fijo ? p.fijo.join('\n') : sangrar(valores[hueco++] || '', p.sangria)))
    .join('\n');
}

// Lo que hay en cada hueco de un programa armado con la plantilla, o null si el
// texto no salio de ella (una respuesta guardada de otra version).
export function valoresDeHuecos(plantilla, programa) {
  const partes = partesDePlantilla(plantilla);
  const lineas = programa.split('\n');
  const coincide = (bloque, desde) =>
    desde >= 0 && bloque.every((l, k) => lineas[desde + k] != null && lineas[desde + k].trimEnd() === l.trimEnd());
  const valores = [];
  let i = 0;
  for (let p = 0; p < partes.length; p++) {
    const parte = partes[p];
    if (parte.fijo) {
      if (!coincide(parte.fijo, i)) return null;
      i += parte.fijo.length;
      continue;
    }
    // El hueco llega hasta el bloque fijo que le sigue; el ultimo, hasta el final.
    const sigue = partes[p + 1]?.fijo;
    let hasta = lineas.length;
    if (sigue && p + 1 === partes.length - 1) hasta = lineas.length - sigue.length;
    else if (sigue) {
      hasta = i + 1;
      while (hasta < lineas.length && !coincide(sigue, hasta)) hasta++;
    }
    if (hasta <= i || (sigue && !coincide(sigue, hasta))) return null;
    valores.push(
      lineas
        .slice(i, hasta)
        .map((l) => (l.startsWith(parte.sangria) ? l.slice(parte.sangria.length) : l))
        .join('\n')
    );
    i = hasta;
  }
  return valores;
}

// El programa con los renglones fijos en blanco: lo que escribio el alumno, cada
// cosa en su numero de linea. Para buscar errores solo donde los puede haber.
export function soloLoEscrito(plantilla, programa) {
  const valores = valoresDeHuecos(plantilla, programa);
  if (!valores) return programa;
  let hueco = 0;
  return partesDePlantilla(plantilla)
    .map((p) => (p.fijo ? p.fijo.map(() => '').join('\n') : valores[hueco++]))
    .join('\n');
}
