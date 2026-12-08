Estos son los órdenes que más se van a encontrar, de menor a mayor crecimiento. Se llama "escalera" porque cada uno crece más que el anterior.

| Orden | n = 10 | n = 100 | n = 1.000 |
|---|---|---|---|
| `O(1)` | 1 | 1 | 1 |
| `O(log n)` | 3 | 7 | 10 |
| `O(n)` | 10 | 100 | 1.000 |
| `O(n log n)` | 33 | 664 | casi 10.000 |
| `O(n²)` | 100 | 10.000 | 1.000.000 |
| `O(2ⁿ)` | 1.024 | un número de 31 cifras | un número de 302 cifras |

(`log n` es el logaritmo en base 2: la cantidad de veces que se puede dividir `n` a la mitad hasta llegar a 1.)

{{grafico-ordenes}}

## Cómo reconocerlos en el código

- **`O(1)`, constante.** El trabajo no depende de `n`: una cuenta, un acceso a `v[i]`.
- **`O(log n)`, logarítmico.** Un ciclo en el que algo se divide por 2 en cada vuelta, como `i = i / 2`. Crece tan despacio que con mil millones de datos hacen falta unos 30 pasos.
- **`O(n)`, lineal.** Un ciclo que recorre los datos una vez.
- **`O(n log n)`.** Un trabajo de `n` pasos que se repite `log n` veces. Se ve en los algoritmos de ordenamiento eficientes.
- **`O(n²)`, cuadrático.** Dos ciclos anidados, y cada uno da vueltas en función de `n`.
- **`O(2ⁿ)`, exponencial.** El trabajo se duplica cada vez que `n` aumenta en uno, como en una recursión que se llama dos veces a sí misma. Ya con `n = 100` es inabordable.

## Cómo leer un programa

1. Busque los ciclos (o las llamadas recursivas) y pregúntese de qué depende cuántas vueltas dan.
2. Si uno está **dentro** de otro, las vueltas se **multiplican**. Si van **uno después del otro**, se **suman** (y queda el mayor).
3. Si algo se **divide por 2** en cada vuelta, aparece un `log n`.
4. Con la cuenta exacta hecha, aplique la regla de oro: quédese con el término que más crece y descarte la constante.

> Un algoritmo de un orden más bajo no es mejor para cualquier `n`: con pocos datos, uno `O(n²)` simple puede ganarle a uno `O(n log n)` complicado. El orden dice quién gana cuando los datos crecen.
