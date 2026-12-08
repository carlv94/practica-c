Probar un programa mirando lo que muestra en pantalla sirve poco: hay que leer el resultado cada vez y recordar cuál era el correcto. Con `assert` es el programa el que lo comprueba.

## Qué hace

`assert(condición);` afirma que la condición es verdadera en ese punto.

- Si es **verdadera**, el programa sigue y no muestra nada.
- Si es **falsa**, el programa se detiene ahí e indica en qué línea.

Para usarlo hay que incluir su biblioteca:

```c
#include <assert.h>
```

## Cómo se prueba una función

Se la llama con datos cuyo resultado ya se conoce, y se afirma ese resultado.

```c
#include <stdio.h>
#include <assert.h>

int doble(int x) {
  return x * 2;
}

int main(void) {
  assert(doble(4) == 8);
  assert(doble(0) == 0);
  printf("Todas las pruebas pasaron\n");
  return 0;
}
```

Si las dos afirmaciones son verdaderas, se ve solo el último mensaje. Si la función tuviera un error, el programa se detendría antes de llegar a él.

## Cómo se ve una prueba que falla

Si en el ejemplo se escribiera `assert(doble(4) == 9);`, al ejecutarlo en la terminal aparecería algo como esto:

```
programa: doble.c:9: main: Assertion `doble(4) == 9' failed.
```

El mensaje dice el archivo, el número de línea y la condición que no se cumplió.

! Que todas las pruebas pasen no demuestra que la función no tenga errores: solo que no los tiene en los casos probados. Por eso importa elegir bien los casos.
