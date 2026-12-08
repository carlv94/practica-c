En la serie anterior contó cuántas veces se ejecuta una línea. Con `n = 10`, el programa de la [[aed-tp1-contar#aed1-contar-c]] hace 45 comparaciones. ¿Alcanza ese número para decir si un algoritmo es bueno? No, por tres razones.

- **Depende de cómo se cuente.** Una persona cuenta solo las comparaciones; otra, también las sumas y los incrementos del ciclo. Cada criterio da un número distinto y ninguno está mal.
- **Depende de la máquina.** Las mismas operaciones tardan distinto en cada computadora, con cada compilador y hasta en cada momento. Medir segundos tiene el mismo problema.
- **Depende de `n`.** El 45 vale solo para `n = 10`. Lo que importa es qué pasa cuando los datos crecen: con 100, con mil o con un millón de elementos.

## Lo que no cambia

Hay algo que sí es igual en cualquier máquina y con cualquier criterio de conteo: **cómo crece el trabajo cuando crece `n`**. Si el programa tiene un ciclo, al duplicar `n` el trabajo se duplica. Si tiene dos ciclos anidados, al duplicar `n` el trabajo se multiplica por cuatro.

Un ejemplo. El algoritmo A hace `100n` operaciones y el algoritmo B hace `n²`.

| n | A: 100n | B: n² |
|---|---|---|
| 10 | 1.000 | 100 |
| 100 | 10.000 | 10.000 |
| 1.000 | 100.000 | 1.000.000 |
| 1.000.000 | 100.000.000 | 1.000.000.000.000 |

Con pocos datos B parece mejor. Pero apenas `n` crece, A gana por mucho, y la diferencia se agranda con cada multiplicación de `n`. El `100` que multiplica a A deja de importar.

> La notación O grande no dice cuánto tarda un programa: dice **cómo crece** lo que tarda cuando crece `n`.

## Lo que sigue

En esta serie va a pasar de la cuenta exacta (`n(n - 1) / 2`) a su orden (`O(n²)`). Primero verá qué se descarta de la cuenta y por qué; después, la escalera de órdenes más usados; y por último, cómo se lee el orden de un programa.
