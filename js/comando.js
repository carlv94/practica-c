// Un comando de consola (compilar, ejecutar, Valgrind): en un solo renglon, con desplazamiento horizontal si no entra, y un
// boton para copiarlo. En un enunciado o en una lectura se escribe en un renglon que empieza con "$ ". El signo "$" se ve
// (para distinguirlo del codigo C) pero no se copia.

// Copiar un texto al portapapeles (con el camino viejo si el navegador no deja usar el nuevo).
export async function copiarTexto(texto) {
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

export function bloqueComando(comando) {
  const caja = document.createElement('div');
  caja.className = 'comando';

  const marca = document.createElement('span');
  marca.className = 'comando-marca';
  marca.setAttribute('aria-hidden', 'true');
  marca.textContent = '$';

  const texto = document.createElement('code');
  texto.className = 'comando-texto';
  // Se puede enfocar para desplazarlo con el teclado.
  texto.tabIndex = 0;
  texto.textContent = comando;

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'comando-copiar';
  boton.textContent = 'Copiar';
  boton.setAttribute('aria-label', 'Copiar el comando ' + comando);
  let volver = null;
  boton.addEventListener('click', async () => {
    const copiado = await copiarTexto(comando);
    boton.textContent = copiado ? 'Copiado' : 'No se pudo';
    clearTimeout(volver);
    volver = setTimeout(() => (boton.textContent = 'Copiar'), 1500);
  });

  caja.append(marca, texto, boton);
  return caja;
}

// Los comandos para compilar y ejecutar lo que descarga una consigna ("descarga": "x.c", y "valgrind": true si se pide). Una consigna
// que necesita otros (compilar con distintas opciones, por ejemplo) los trae en "comandos"; ahi "{archivo}" es el nombre descargado.
export function comandosPara({ descarga, valgrind, comandos }) {
  if (comandos) return comandos.map((c) => c.replaceAll('{archivo}', descarga));
  return [
    `gcc -g -Wall -std=c99 ${descarga} -o programa`,
    './programa',
    ...(valgrind ? ['valgrind --leak-check=full ./programa'] : []),
  ];
}
