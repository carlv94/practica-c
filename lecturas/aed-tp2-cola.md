Una llamada recursiva es **de cola** si es lo último que hace la función: lo que devuelve la llamada se devuelve tal cual, sin hacer nada más.

```
/* No de cola: la multiplicación queda pendiente */
int fact(int n) {
  if (n == 0) {
    return 1;
  }
  return n * fact(n - 1);
}
```

En `fact`, cada llamada tiene que esperar a que vuelva la que hizo para multiplicar: el producto se calcula **en la vuelta**. En `primeraCifra`, que devuelve la primera cifra de un número, la llamada es lo último y no queda nada pendiente:

```
/* De cola: lo que devuelve la llamada se devuelve tal cual */
int primeraCifra(int n) {
  if (n < 10) {
    return n;
  }
  return primeraCifra(n / 10);
}
```

## El acumulador

Una función no de cola se puede pasar a una de cola con un **acumulador**: un parámetro más que lleva el resultado parcial. Cada llamada hace su parte de la cuenta **en la ida** y se la pasa a la siguiente; el caso base devuelve lo acumulado.

```
/* De cola: la primera llamada es factCola(n, 1) */
int factCola(int n, int acum)
```

Es el parámetro de apoyo que usó en Programación, por ejemplo en la [[recursion-apoyo#apoyo-q-base]]. Lo nuevo es la pregunta: ¿qué cambia en la pila cuando no queda nada pendiente?
