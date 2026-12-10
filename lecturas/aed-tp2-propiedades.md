La recursividad ya la vio en Programación. En esta materia no se trata de escribir funciones recursivas sino de **verificarlas**, entender **qué pasa en la memoria** y decidir **cuándo conviene** usarlas.

## Las tres propiedades

Una función recursiva está bien construida si cumple las tres:

1. **Caso base:** al menos un caso que se resuelve sin que la función se llame a sí misma.
2. **Caso recursivo:** el problema se expresa en términos de sí mismo, pero más chico.
3. **Convergencia:** cada llamada se acerca al caso base, y lo alcanza para toda entrada válida.

Si falta el caso base, o si las llamadas no se acercan a él, la función no termina: las llamadas se acumulan en la pila hasta agotarla (*stack overflow*).

> La convergencia depende de la entrada. Una función puede terminar con algunos valores y no con otros: por eso se dice "para toda entrada válida", y conviene escribir cuáles son las válidas.
