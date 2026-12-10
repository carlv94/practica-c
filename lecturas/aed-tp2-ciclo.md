En una recursión de cola, cuando vuelve una llamada ya no queda nada por hacer: los marcos de la pila solo esperan para devolver el resultado. Por eso **toda recursión de cola se puede escribir como un ciclo**, con una regla fija:

1. Los **parámetros** pasan a ser variables que se actualizan en cada vuelta del ciclo, con los valores que recibiría la llamada siguiente.
2. El **caso base** pasa a ser la condición de salida: el ciclo sigue mientras no se cumpla.
3. Lo que devolvía el caso base se devuelve después del ciclo.

Con `primeraCifra`: mientras `n` no sea menor que `10`, `n` toma el valor de `n / 10`; al salir, se devuelve `n`.

! Con dos parámetros, cuidado con el orden de las asignaciones. En `factCola(n - 1, n * acum)` los dos argumentos se calculan con el `n` de esta llamada: en el ciclo, si `n` cambia antes de calcular `n * acum`, se multiplica por el valor que no era.

## ¿Y si el compilador lo hace solo?

Con optimización (`gcc -O2`), muchos compiladores reemplazan una llamada de cola por un salto y no apilan un marco nuevo. Pero el estándar de C no los obliga, y sin optimizar (`-O0`) la pila crece igual. Para recorrer un millón de nodos conviene escribir el ciclo, no confiar en el compilador.
