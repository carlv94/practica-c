La memoria que un programa pide con `malloc` queda reservada hasta que el programa la libera con `free`.

```c
int *p = malloc(10 * sizeof(int));

p[0] = 5;
free(p);
```

## Qué es una pérdida de memoria

Si un programa se queda sin la dirección de un bloque que no liberó, ya no tiene forma de liberarlo. Ese bloque está **perdido**.

```c
void probar(void) {
  int *p = malloc(10 * sizeof(int));

  p[0] = 5;
}
```

Cuando `probar` termina, la variable `p` desaparece, pero el bloque que reservó sigue ahí.

! Un programa puede mostrar los resultados correctos y aun así perder memoria. Si se ejecuta mucho tiempo, o repite eso muchas veces, la memoria se va acabando.

## Cómo se ve con Valgrind

Al final del informe de Valgrind, estas son las líneas que importan:

- `definitely lost: 40 bytes in 1 blocks`: cuántos bytes quedaron perdidos, y en cuántos bloques.
- `All heap blocks were freed -- no leaks are possible`: se liberó todo lo reservado.

> El *heap* es la zona de memoria de donde `malloc` toma los bloques.
