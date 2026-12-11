Cada elemento está en un **nodo**, que guarda su dato y la dirección del nodo siguiente.

```c
typedef struct nodo {
  int dato;
  struct nodo *sig;
} TNodo;
```

La lista es un puntero al primer nodo. El `sig` del último vale `NULL`, y una lista vacía es `lista` en `NULL`.

```c
TNodo *lista = NULL;
```

## Las funciones que la modifican

Reciben la dirección de `lista` (`&lista`), porque pueden tener que cambiar cuál es el primer nodo.

- `insertarInicio(&lista, x)` agrega un nodo con `x` antes del primero.
- `insertarFinal(&lista, x)` agrega un nodo con `x` después del último.
- `eliminarValor(&lista, x)` quita el primer nodo que tiene `x` y libera su memoria.

## Cómo se resuelve esta serie

En cada consigna hay una línea. Deje los nodos como quedan después de ejecutarla: traiga los que se agregan, libere los que se eliminan y haga que cada puntero señale a donde corresponde.
