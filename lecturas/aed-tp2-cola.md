Una llamada recursiva es **de cola** si es lo último que hace la función: lo que devuelve la llamada se devuelve tal cual, sin hacer nada más.

```
/* De cola: lo que devuelve la llamada se devuelve tal cual */
int resto(int a, int b) {
  if (a < b) {
    return a;
  }
  return resto(a - b, b);
}
```

`resto` calcula el resto de dividir `a` por `b` (los dos positivos) restando `b` mientras se pueda. La llamada es lo último que hace y no queda nada pendiente. En cambio, en `fact` cada llamada tiene que esperar a que vuelva la llamada que hizo para poder multiplicar.

```
/* No de cola: la multiplicación queda pendiente */
int fact(int n) {
  if (n == 0) {
    return 1;
  }
  return n * fact(n - 1);
}
```

## El acumulador

Una función no de cola se puede pasar a una de cola con un **acumulador**: un parámetro más que lleva el resultado parcial. Cada llamada hace su parte de la cuenta antes de llamar y se la pasa a la siguiente; el caso base devuelve lo acumulado.

```
/* De cola: la primera llamada es factCola(n, 1) */
int factCola(int n, int acum)
```

Es el parámetro de apoyo que usó en Programación, por ejemplo en la [[recursion-apoyo#apoyo-q-base]]. Lo nuevo es la pregunta: ¿qué cambia en la pila cuando no queda nada pendiente? Las consignas que siguen le van a mostrar la respuesta.
