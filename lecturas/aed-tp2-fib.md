Hasta ahora, cada invocación hacía una sola llamada recursiva: `sumaDigitos`, `potencia`, `longitud`. Con una sola llamada, las llamadas forman una fila: cada una espera a la que hizo.

La sucesión de Fibonacci empieza con `0` y `1`, y cada término es la suma de los dos anteriores: `0, 1, 1, 2, 3, 5, 8, 13, ...`. Escrita tal cual en C:

```
int fib(int n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}
```

Cada invocación que no es un caso base hace **dos** llamadas. Entonces las llamadas ya no forman una fila: forman un **árbol de llamadas**. Cada nodo es una llamada, y de él cuelgan las llamadas que hace. La primera llamada es la raíz del árbol; las que llegan al caso base no hacen ninguna otra.

Las tres propiedades valen como siempre: los casos base son `n` en `0` y en `1`, el caso recursivo suma dos términos más chicos, y la convergencia está asegurada porque `n - 1` y `n - 2` se acercan a los casos base.

En las consignas que siguen, el paso a paso dibuja el árbol de llamadas mientras avanza.
