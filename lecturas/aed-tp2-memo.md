En el árbol de `fib`, la misma llamada aparece varias veces, y cada vez se calcula desde cero. La **memoización** lo evita: la primera vez que se calcula un término, se guarda; las siguientes, se lo consulta.

Para guardar los términos alcanza con un arreglo `memo`, con un lugar para cada valor de `n`:

- Antes de empezar, cada posición se marca como "todavía no calculado" con un valor que `fib` nunca devuelve: `-1`.
- Al entrar, si `memo[n]` ya no vale `-1`, se devuelve lo guardado, sin hacer ninguna llamada.
- Si no, se calcula como siempre, se guarda en `memo[n]` y se devuelve.

El arreglo se pasa como parámetro: `int fibMemo(int n, int memo[])`. Un arreglo se pasa por su dirección, así que todas las llamadas trabajan sobre el mismo arreglo, y lo que guarda una lo ven las demás.

```
int main(void) {
  int memo[21];

  for (int i = 0; i <= 20; i++) {
    memo[i] = -1;
  }
  printf("%d\n", fibMemo(20, memo));
  return 0;
}
```
