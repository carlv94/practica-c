La versión **lineal**, `potencia`, hace `e + 1` llamadas: con `e = 1024`, más de mil. ¿Se puede calcular `bᵉ` con menos?

## La potencia rápida

La versión **rápida** usa la mitad del exponente, `m = e / 2`, con división entera:

- si `e` es par, `bᵉ = (bᵐ)²`
- si `e` es impar, `bᵉ = b · (bᵐ)²`

Por ejemplo, `2¹⁰ = (2⁵)²` y `2⁵ = 2 · (2²)²`.

! Para que sea rápida, `bᵐ` se calcula **una sola vez** y se guarda en una variable. Si se escribe dos veces la llamada para elevar al cuadrado, la función hace dos llamadas por invocación y pierde toda la ventaja.

## Un límite del int

Una potencia crece muy rápido: `2³¹` ya no entra en un `int`, y `2¹⁰²⁴`, con 309 cifras, no entra en ningún entero de C. En esta serie, cuando haya que calcular el valor, utilizaremos exponentes chicos; con exponentes grandes solo se cuentan las llamadas.

> Muchas veces no hace falta el número entero sino el resto de dividirlo por otro número. Cómo calcular ese resto sin calcular la potencia entera (la potencia modular) se ve en el trabajo práctico de teoría de números.
