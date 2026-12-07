Para pasar de una cuenta exacta a su orden se hacen dos cosas.

1. **Quedarse con el término que más crece**, el que domina cuando `n` es grande.
2. **Descartar la constante** que lo multiplica.

| Cuenta exacta | Qué queda | Orden |
|---|---|---|
| `3n + 5` | `n` | `O(n)` |
| `n(n - 1) / 2 = n²/2 - n/2` | `n²` | `O(n²)` |
| `4n² + 100n + 7` | `n²` | `O(n²)` |
| `500` | una constante | `O(1)` |

## Por qué se puede descartar

Tome `4n² + 100n + 7` con `n = 1.000`. El término `4n²` vale 4.000.000; el término `100n` vale 100.000, menos del 2,5 % del total; y el `7` ni se nota. Con `n = 1.000.000` la diferencia es todavía mayor. Cuanto más grande es `n`, menos pesan los términos menores.

Lo mismo pasa con la constante que multiplica: `4n²` y `n²` crecen igual de rápido (al duplicar `n`, ambos se multiplican por cuatro). Lo que cambia es cuánto tarda cada operación, y eso depende de la máquina, no del algoritmo.

> Que dos programas sean `O(n)` no significa que tarden lo mismo: uno puede hacer `2n` operaciones y el otro `100n`. Significa que **crecen de la misma manera**. Para distinguirlos se mide; para compararlos en general, se usa el orden.

## Cómo se escribe

`O(n²)` se lee "orden n al cuadrado". Se escribe con la letra `O` y entre paréntesis lo que quedó después de descartar. No hace falta indicar la base de un logaritmo ni la constante: `O(2n)` se escribe `O(n)`.
