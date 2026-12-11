Las tres propiedades valen para cualquier función recursiva. Lo que cambia de una a otra es cómo está armado el caso recursivo, y eso se mira con cuatro criterios. Cada criterio separa en dos tipos:

| Criterio | Tipo | Qué lo caracteriza | Cómo se ve la línea recursiva |
|---|---|---|---|
| Quién llama | Directa | La función se llama a sí misma | `f` llama a `f` |
| Quién llama | Indirecta (o mutua) | Una función llama a otra que la llama a ella | `a` llama a `b`, y `b` llama a `a` |
| Cuántas llamadas | Lineal | Una llamada recursiva por invocación | `return f(n - 1) + 1;` |
| Cuántas llamadas | Múltiple | Dos o más llamadas por invocación | `return f(n - 1) + f(n - 2);` |
| Qué se hace después | De cola | La llamada es lo último que se hace: cuando vuelve, no queda nada pendiente | `return f(n - 1, acum * n);` |
| Qué se hace después | No de cola | Cuando vuelve la llamada, todavía queda trabajo con lo que devolvió | `return n * f(n - 1);` |
| Argumentos | Anidada | Un argumento de la llamada es otra llamada a la función | `return f(n - 1, f(n, m - 1));` |
| Argumentos | No anidada | Los argumentos se calculan sin llamar a la función | `return f(n - 1, m);` |

Una función tiene un tipo por cada criterio. Por ejemplo, una función que se llama a sí misma una sola vez y después multiplica lo que devolvió es directa, lineal, no de cola y no anidada.

Para clasificar hay que mirar el código, no el nombre ni lo que calcula:

- **Cuántas llamadas** se cuentan en el código del caso recursivo, no en la ejecución: una función lineal se llama muchas veces en total, pero cada invocación hace una sola llamada.
- **Qué se hace después** se decide mirando qué pasa cuando vuelve la llamada. Si el `return` devuelve directamente lo que ella devolvió, es de cola; si todavía hay que sumar, multiplicar o usar ese valor de cualquier otra forma, no lo es.

Ya trabajó con funciones directas, lineales y múltiples, de cola y no de cola. Las consignas que siguen presentan los dos tipos que faltan, la recursión indirecta y la anidada, y al final se clasifican todas.
