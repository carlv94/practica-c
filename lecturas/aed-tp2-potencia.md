Calcular `bᵉ` multiplicando `b` por sí mismo `e` veces lleva `e` multiplicaciones. En esta serie se compara esa forma con otra que hace muchas menos, y se mide la diferencia contando llamadas.

## El problema del tamaño

`2¹⁰²⁴` tiene 309 cifras: no entra en un `int` ni en un `long`. El resultado se desborda mucho antes de terminar, y la cuenta da cualquier cosa.

Muchas veces no hace falta el número entero sino **el resto de dividirlo** por otro número `m`. Con `m = 1000`, por ejemplo, el resto son las últimas tres cifras. Es lo que se usa en criptografía y, más adelante en la materia, en las tablas hash.

## La potencia modular

El resto se puede ir tomando en cada paso, sin esperar al final, porque vale que:

> (a · b) mod m = ((a mod m) · (b mod m)) mod m

En C, `mod` es `%`. Si cada resultado parcial se reduce con `% m`, ninguno pasa de `m`, y el producto de dos de ellos tampoco se desborda. Así queda la versión **lineal**, que usa que `bᵉ = b · bᵉ⁻¹`:

```
int potencia(int b, int e, int m) {
  if (e == 0) {
    return 1;
  }
  return b * potencia(b, e - 1, m) % m;
}
```

`potencia(2, 10, 1000)` devuelve `24`: las últimas tres cifras de `2¹⁰ = 1024`.

## La potencia rápida

La versión **rápida** usa que, con división entera:

> bᵉ = (b^(e/2))²  si e es par
> bᵉ = b · (b^(e/2))²  si e es impar

Por ejemplo, `2¹⁰ = (2⁵)²` y `2⁵ = 2 · (2²)²`. En lugar de bajar `e` de a uno, lo divide por dos.

! Para que sea rápida, `b^(e/2)` se calcula **una sola vez** y se guarda en una variable. Si se escribe dos veces la llamada para elevar al cuadrado, la función hace dos llamadas por invocación y pierde toda la ventaja.
