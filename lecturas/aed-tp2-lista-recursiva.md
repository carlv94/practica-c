Una lista enlazada es una **estructura recursiva**: una lista es vacía (`NULL`) o es un nodo seguido de otra lista, más corta.

```
typedef struct nodo {
  int dato;
  struct nodo *sig;
} TNodo;
```

Por eso muchas operaciones sobre listas se escriben naturalmente con recursión, y las tres propiedades salen solas:

- **Caso base:** la lista vacía, `lista == NULL`.
- **Caso recursivo:** se resuelve el primer nodo y el resto se le pide a la misma función, con `lista->sig`.
- **Convergencia:** `lista->sig` es una lista con un nodo menos, así que, siguiendo `sig` tras `sig`, se llega a `NULL`.

Por ejemplo, la cantidad de nodos es `0` si la lista está vacía, y si no, `1` más la cantidad de nodos del resto.

En estas consignas el `main` arma la lista `4 → 8 → 15 → 16` con `insertarInicio` y trae las pruebas. Las funciones que escriba solo leen la lista: reciben `TNodo *lista`, no su dirección.
