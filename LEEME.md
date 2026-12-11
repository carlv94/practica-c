# Práctica de C

Consignas de sintaxis de C para los ingresantes: se responden escribiendo
código, y se corrigen **sin ejecutarlo**, mirando lo que el código declara.
Las consignas van en series, y cada una se resuelve sobre lo que el alumno
escribió en las anteriores.

## Probarlo

```
node servidor.js
```

y abrir <http://localhost:8080> (con `HOST=0.0.0.0 node servidor.js` se ve
también desde otros equipos de la red). Las pruebas del corrector están en
<http://localhost:8080/pruebas/>: una línea OK o FALLA por caso.

Hace falta el servidor porque el navegador no carga módulos ni el analizador
abriendo `index.html` con doble clic. Para publicarlo alcanza con cualquier
hosting de archivos estáticos: no hay nada que corra del lado del servidor.

## Qué hay

| Archivo | Para qué |
|---|---|
| `consignas/indice.json` | Qué series se muestran y en qué orden. |
| `consignas/*.json` | Las series: enunciado, reglas y una solución de referencia. |
| `js/analizador.js` | Carga el analizador de C (tree-sitter en WebAssembly). |
| `js/modelo.js` | Del árbol del analizador a "qué estructuras, alias, variables y llamadas hay". |
| `js/corrector.js` | Aplica las reglas de una consigna y arma los mensajes. |
| `js/serie.js` | Qué código tiene delante cada consigna de una serie, y cómo queda al resolverla. |
| `js/enunciado.js` | Pone en el enunciado los nombres que eligió el alumno (`{S}`). |
| `js/editor.js` | El editor de la respuesta: colores, números de línea y sangría. |
| `js/app.js` | La pantalla y el avance del alumno. |
| `pruebas/casos.js`, `pruebas/casos-cadenas.js` | Respuestas de ejemplo con el resultado que tienen que dar. |
| `vendor/tree-sitter/` | El analizador, copiado de terceros. No se edita: ver su `LEEME.md`. |

`modelo.js` y `corrector.js` no saben nada de la pantalla: si un día la
interfaz se rehace con otra herramienta, esos dos quedan como están.

## Agregar una serie

Una serie es un archivo en `consignas/`:

```json
{
  "id": "estructuras",
  "titulo": "Declarar, usar y dar un alias",
  "descripcion": "Lo que se lee debajo del título en la lista.",
  "consignas": [ ... ]
}
```

y se muestra recién cuando está anotada en `consignas/indice.json`, que
además fija el orden de la lista. Sacarla de ahí la esconde sin borrarla; para
dejarla anotada pero sin listarla, ver "Ocultar series y grupos" más abajo.

El índice agrupa las series:

```json
{
  "grupos": [
    { "id": "cadenas", "titulo": "Cadenas",
      "descripcion": "Textos en C: el carácter de fin, la biblioteca…",
      "series": ["cadenas-fin.json", "cadenas-vacia.json"] }
  ]
}
```

En la lista cada grupo es una sección, con su descripción y cuántas de sus
series están completas. **La serie no lleva el grupo ni el número en su
título**: el número es la posición que ocupa en el grupo, así que agregar o
mover una serie renumera las demás sin tocar sus archivos. Una serie está en
un solo grupo, y las pruebas lo verifican. Las direcciones `#/serie/<id>`
no cambian, y `#/grupo/<id>` lleva a la lista, en ese grupo.

Un grupo con `"agrupar": true` (hoy Arreglos y Cadenas) aparece en la lista como una
sola tarjeta; al hacer clic, `#/grupo/<id>` muestra sus series. Los demás grupos
muestran sus series directamente.

**Ocultar series y grupos** (para ir habilitando los temas a medida que se
ven en clase): en el índice, `"oculto": true` en un grupo, o `"ocultas":
["archivo.json"]` con las series que no se listan. Una serie oculta **no
aparece en la lista de los alumnos, pero se abre por su dirección**
(`#/serie/<id>`, `#/grupo/<id>`), y el número de las demás no tiene huecos.
Para habilitarla se saca la marca del índice. No es un secreto: los archivos
de la serie siguen siendo públicos.

**Modo docente**: con `?docente` en la dirección (por ejemplo
`https://.../?docente`) la lista muestra también las ocultas, marcadas como
tales, **y no se envía ninguna estadística ni informe**. El modo queda guardado
en ese navegador (`practica-c:docente`), así que sigue activo aunque se entre
después sin el parámetro; una franja arriba lo avisa y tiene un enlace "Salir".
`?docente=no` lo apaga (para probar lo que ve un alumno, con envío incluido).
En este modo **los pasos del encabezado son enlaces**: al hacer clic en uno se
salta a esa consigna hacia adelante, completando las anteriores
con sus soluciones de referencia, como hacen las pruebas, así que una consigna
encadenada se ve con el código que le corresponde (y un aviso lo dice). El
avance del modo docente se guarda **aparte** (`practica-c:avance-docente:<id>`),
sin mezclarse con el de un alumno.
Abriendo la página en esta PC (`localhost`) pasa lo mismo sin hacer nada.

**Repasar y releer mensajes (alumnos y docente).** Las consignas ya resueltas
son enlaces en los pasos del encabezado: al hacer clic se vuelve a resolver
esa consigna, con el código y los nombres que había antes de ella. Es un
repaso: no cambia lo guardado (ni la respuesta ni la estrella), no cuenta como
intento ni se envía a las estadísticas, y un aviso con un botón lleva de
vuelta a la consigna en la que estaba (lo que había escrito en su editor se
conserva), y un botón trae al editor la respuesta que había dado. También se repasa desde la pantalla final de la serie. En un
cuestionario, el mensaje de cada opción queda debajo de ella, los de las
equivocadas se acumulan, y al acertar se explican también las que no probó.

**El `id` de una serie no se cambia** una vez que los alumnos la usaron: el
avance de cada uno está guardado con ese nombre, y con otro arrancan de cero.
Vale lo mismo para el `id` de cada consigna, que es con lo que se anotan los
intentos. El título y la descripción sí se pueden cambiar cuando haga falta.

Cambiar las reglas de una consigna no rompe el avance: al abrir, las
respuestas guardadas se corrigen de nuevo, y el alumno retoma desde la primera
que ya no vale.

## La ficha de datos

Una consigna puede llevar una ficha: una tarjeta con el nombre de cada campo,
como una ficha en papel. **Muestra cómo tiene que quedar** lo que la consigna
pide cargar, igual que "Así tiene que quedar la tabla" en Arreglos:

```json
"enunciado": "Escriba el código que guarde en `alumno` el número de legajo `20431`.",
"ficha": {
  "leyenda": "Así tiene que quedar la ficha:",
  "titulo": "Ficha de alumno",
  "resaltar": ["legajo"],
  "campos": [
    { "nombre": "legajo", "ejemplo": "20431" },
    { "nombre": "promedio" }
  ]
}
```

- **Cada campo** lleva su `nombre` (resaltado, en una columna) y, si ya tiene
  valor, un `ejemplo`. Sin `ejemplo` lleva una línea donde iría el dato: todavía
  no está cargado. Donde se pide **declarar** la estructura no hay ejemplos,
  porque un valor insinúa el tipo.
- **`resaltar`** es la lista de campos que se cargan en esta consigna (o
  `"todos"`): se ven con un fondo suave, y lo ya cargado se ve sin resaltar.
- **`leyenda`** va arriba de la ficha. `titulo` lo escribe el docente.
- **La consigna dice los valores** que hay que cargar, tal como se escriben en
  el código (`'T'`, `"Perez, Ana"`). Las pruebas verifican que cada campo
  resaltado con ejemplo tenga su valor en el enunciado.
- **Una estructura de adentro** (un campo que es otra estructura) lleva sus
  campos: `{ "nombre": "nacimiento", "campos": [{ "nombre": "dia" }, …] }`. Se
  ve como una subficha, a la derecha del nombre. `resaltar` y `marcar` nombran
  sus campos con el camino (`"nacimiento.anio"`). Con `"marcar": ["ingreso"]`
  (el nombre de la estructura de adentro) se marca la subficha entera, con
  borde y fondo, y también todos sus valores: para la fecha que se copia o se
  pide.
- **`ficha` puede ser una lista**, para mostrar más de una variable (`alumno` y
  `copia`), cada una con su título.
- **Un arreglo de estructuras** se escribe de una vez y se abre en una ficha
  por elemento, con el título `alumnos[0]`, `alumnos[1]`…, una al lado de la
  otra (apiladas si no entran). Un elemento `null` es uno todavía sin cargar:
  sus campos llevan la línea. `destacar` marca los elementos (borde y título:
  el que cumple, el mayor) y `resaltar`, los campos que se marcan en todas
  porque la consigna los carga (las pruebas piden que su valor esté en el
  enunciado). `marcar` se ve igual, para señalar el campo sobre el que se
  trabaja (el que se suma), sin esa exigencia.
  Los valores van como texto cuando importa cómo se ven (`"9.10"`):

  ```json
  "ficha": {
    "arreglo": "alumnos",
    "leyenda": "Así tiene que quedar el arreglo:",
    "campos": ["legajo", "apellidoNombre", "promedio", "turno"],
    "elementos": [
      [20431, "Perez, Ana", "8.45", "T"],
      [30872, "Lopez, Juan", "9.10", "M"],
      null
    ],
    "destacar": [1],
    "resaltar": ["promedio"]
  }
  ```
- **`"marcarDestacado": ["legajo", "promedio"]`** marca esos campos solo en los
  elementos de `destacar` (en "el mayor promedio" y "buscar un legajo": lo que
  se compara y lo que se guarda, y no los de todos), con el mismo aspecto que
  `marcar`.
- **La descripción de cada dato** la dice el enunciado, en prosa y en el orden
  de la ficha, cuando hace falta (en "Declarar la estructura"). Si el enunciado
  tiene una línea que solo dice `[ficha]`, la ficha va ahí; si no, después de
  todo el texto.
- Las pruebas verifican que los nombres de la ficha sean los de la regla
  `struct`, y que una regla `campo` corrija valores que la ficha muestra.

## Qué código ve cada consigna

**Por defecto, cada consigna es un programa nuevo**: no ve el código de las
anteriores, ni los nombres que capturaron, y puede repetir sus nombres. La que
depende de lo anterior lo dice:

```json
{ "id": "estructuras-2", "continua": true, ... }
```

Una serie que se resuelve toda de corrido lo dice una sola vez, arriba, y la
excepción se marca consigna por consigna con `"continua": false`:

```json
{ "id": "estructuras", "continua": true, "consignas": [ ... ] }
```

`continua` es de **quien recibe**: "esta consigna sigue el código de la
anterior". Una consigna que no continúa corta la cadena: la siguiente, si
continúa, arranca desde ella. (Lo que no se puede expresar es una respuesta
descartable que la siguiente no deba ver, con las anteriores todavía visibles;
no hizo falta.)

Es por defecto así a propósito. Si se olvida marcar una consigna que continúa,
su solución de referencia no pasa y **las pruebas lo avisan**. Si fuera al
revés, el que se olvidara de cortar le daría al alumno un error por un nombre
repetido —lo más natural del mundo— y nada lo detectaría.

Lo que depende de esto:

- **Repetir un nombre** es un error solo contra el código que la consigna
  recibe (y contra lo que ya escribió en la misma respuesta). Una variable
  repetida es `VARIABLE_REDEFINIDA`; una constante con otro valor,
  `CONSTANTE_REDEFINIDA`. Una constante repetida **con el mismo valor**
  compila, así que no es un error sino una mejora (`CONSTANTE_REPETIDA`, solo
  con la práctica `constantes`).
- **Los nombres capturados** (`$S`, `{S}`) se heredan solo si continúa.
- **El dibujo y el código de arriba** ("El código hasta acá") muestran solo lo
  que la consigna recibe. Si no continúa y no trae `dado`, no hay recuadro.
- **La pantalla final** lista las respuestas de cada consigna, no un código
  acumulado.
- **`"persiste": true`** en una consigna (el `#include` de una biblioteca):
  su respuesta pasa a verse en "El código hasta acá" de **todas** las que
  siguen, continúen o no. No se mezcla con el código acumulado de las que
  continúan, así que no repite declaraciones.

## Escribir una consigna

```json
{
  "id": "estructuras-2",
  "titulo": "Declarar una variable",
  "enunciado": "Declare una variable usando la estructura {S}.",
  "requiere": [{ "variable": { "tipo": "$S" } }],
  "referencia": "struct Puesto unPuesto;"
}
```

Las reglas de `requiere`:

- `{ "struct": { "campos": [...], "capturar": "S" } }` — una estructura con
  esos campos, en cualquier orden y con cualquier nombre. Cada campo es
  `{ "nombre", "tipo" }`, y el tipo es `cadena` (arreglo de `char` de cualquier
  dimensión), `entero`, `real` o `caracter`. Un campo de más avisa pero no
  invalida.
  Un campo que es un arreglo de números lleva además `"arreglo": 8` (un arreglo
  de una dimensión y 8 elementos, escritos como número o con una constante que
  valga 8) y, si hace falta, `"constante": "MAX"` (el tamaño se escribe con esa
  constante). Errores: `CAMPO_NO_ES_ARREGLO`, `CAMPO_ARREGLO_DIMENSIONES`,
  `CAMPO_ARREGLO_SIN_CONSTANTE`, `ARREGLO_CHICO` y `ARREGLO_GRANDE`.
  Un campo que es un arreglo de **enumerados** se pide igual, con el tipo:
  `{ "nombre": "presente", "tipo": "enumerado", "de": "$B", "arreglo": 21, "constante": "TAM" }`
  Un **arreglo de cadenas** (`char nombres[MAX][LARGO]`) se pide con
  `{ "nombre": "nombres", "tipo": "cadena", "arreglo": 10, "constante": "MAX", "largo": 20, "constanteLargo": "LARGO" }`
  (errores: `CAMPO_NO_ES_TABLA`, `CAMPO_ARREGLO_SIN_CONSTANTE`, `CAMPO_CADENA_SIN_CONSTANTE`,
  `ARREGLO_CHICO` y `ARREGLO_GRANDE`). Y `"tipo": "largo"` pide un `long` (campo, parámetro o
  retorno), como `entero` pide cualquier entero. Y `"tipo": "largoSinSigno"` pide un `unsigned long`
  (para valores que no son negativos y pasan del máximo de un `int`, como un teléfono de 10 cifras;
  el mensaje de error explica el motivo).
  (`$B` es el alias del enumerado, que tiene que estar antes en la lista de reglas). Los
  errores son los mismos, y `CAMPO_TIPO` si los elementos no son de ese tipo.
- `{ "variable": { "tipo": "$S" } }` — una variable de ese tipo, global o
  local. El tipo es una captura (`$S`), un tipo de C (`int`) o una categoría
  (`entero`, `real`, `caracter`). Opcionales:
  - `"conAlias": true`: tiene que estar declarada con un alias.
  - `"nombre": "notas"`: tiene que llamarse así.
  - `"arreglo": 20`: tiene que ser un arreglo de 20 elementos, escritos como
    número o con una constante que valga 20. Con `"arreglo": true` vale
    cualquier tamaño. Sin esto, un arreglo no se acepta.
  - `"valores": [3, 6, 0, 7, 1, 5]`: tiene que ser un arreglo definido con
    esos valores, en ese orden, en la misma sentencia. Ver más abajo.
  - `"capturar": "V"`: guarda el nombre de la variable para las consignas que
    siguen.
- `{ "alias": { "de": "$S", "capturar": "A" } }` — un `typedef` de ese tipo.
- `{ "llamada": { "funcion": "strcpy", "argumentos": ["cadena2", "cadena1"] } }`
  — una llamada a esa función con esas variables, en ese orden. Opcionales:
  - `"alternativas": ["strncpy"]`: otras funciones que también valen. Tienen
    que empezar con los mismos argumentos y pueden llevar alguno más al final.
    Sin esto, solo vale la función pedida.
  - `"orden": "primero va el destino y después el origen"`: lo que se le
    explica al que los puso al revés.
  - Un argumento `"*"` acepta cualquier cosa en ese lugar.

  Si en vez de la llamada hay un ciclo, se le dice que la consigna pide la
  función de la biblioteca: **la copia "a mano" no se acepta**, porque sin
  ejecutar el código no hay forma de saber si copia bien.

### Arreglos con sus valores, y su dibujo

```json
"enunciado": "En la misma sentencia, defina e inicialice el siguiente arreglo:",
"requiere": [{ "variable": { "tipo": "entero", "valores": [3, 6, 0, 7, 1, 5] } }]
```

Debajo del enunciado se dibuja el arreglo como una fila de casilleros, con el
índice arriba de cada uno. **El dibujo no se escribe aparte: sale de los
`valores` de la regla**, así lo que el alumno ve es siempre lo que se le
corrige.

| Respuesta | Resultado |
|---|---|
| `int v[] = {3, 6, 0, 7, 1, 5};` | Correcta (excelente, si la serie pide prácticas). |
| `int v[6] = {…};` | Correcta. Con la práctica `constantes`, mejora: la cantidad ya la dicen los valores (`DIMENSION_REPETIDA`). No se trata como número mágico. |
| `int v[10] = {…};` | Error: sobra lugar. Compila, pero no es el arreglo del dibujo. |
| `int v[4] = {…};` | Error: no entran. |
| `int v[6];` y después `v[0] = 3;` | Error: la consigna pide hacerlo en la misma sentencia. |
| Un valor distinto, de más, de menos o en otro orden | Error, diciendo cuál. |

El nombre es libre. El tipo sigue la categoría pedida: con `entero` vale
`int`, `long` o `short`, y `float` es error.

**Lo que no está en la lista queda en cero**, y el corrector lo tiene en
cuenta: compara lo que el arreglo *termina teniendo*, no solo lo escrito.

| Valores pedidos | Respuesta | Resultado |
|---|---|---|
| `0, 0, 0, 0` | `int l[4] = {0};` | Correcta. Mejora: el `4` es un número suelto (`NUMERO_MAGICO`). |
| `0, 0, 0, 0` | `#define TAM 4` y `int l[TAM] = {0};` | Excelente. |
| `0, 0, 0, 0` | `int l[4] = {0, 0, 0, 0};` | Correcta. Mejora: alcanza con `{0}` (`CERO_ALCANZA`, práctica `claridad`). |
| `2, 2, 2, 2` | `int l[4] = {2};` | Error: lo que la lista no nombra queda en cero, no repite el valor (`VALORES_SIN_NOMBRAR`). |
| `5, 1, 0, 0` | `int l[4] = {5, 1};` | Correcta: es el mismo arreglo. |

Un número es mágico cuando **lleva información que no está escrita en otro
lugar de la misma sentencia**. En `int v[6] = {3, 6, 0, 7, 1, 5};` el 6 se
deduce de los valores (no es mágico, es repetido: ya tiene su mejora de dejar
los corchetes vacíos). En `int l[4] = {0};` no se deduce de nada, y por eso sí.

Para llenar de ceros se le propone `{0}` y no dejar los corchetes vacíos,
porque son dos consejos que no se pueden aplicar juntos.

**El dibujo se puede apagar** en una consigna con `"dibujo": false`, cuando el
enunciado ya describe el arreglo con palabras ("una lista de 4 elementos
enteros") y se quiere que el alumno lo deduzca. Los `valores` se siguen
usando para corregir.

**Una tabla** se pide con los valores en filas, y se dibuja con los índices de
las columnas arriba y los de las filas a la izquierda:

```json
"valores": [[5, 8, 1, 4], [0, 2, 9, 6], [3, 7, 4, 8]]
```

| Respuesta | Resultado |
|---|---|
| `int t[][4] = {{5, 8, 1, 4}, {0, 2, 9, 6}, {3, 7, 4, 8}};` | Excelente. |
| `int t[3][4] = {…};` | Correcta. Con la práctica `constantes`, mejora: la cantidad de filas ya la dicen los valores (`FILAS_REPETIDAS`), igual que en el arreglo. |
| `int t[3][] = {…};` | Error: la de columnas no. |
| `int t[3][4] = {5, 8, 1, 4, 0, 2, …};` | Correcta. Con la práctica `claridad`, mejora: no se ve dónde termina cada fila (`TABLA_SIN_FILAS`). |
| `int t[4][3] = {…}` con las filas bien | Error: las dimensiones están al revés. |
| Los valores cargados por columnas | Error, con su mensaje (`TABLA_AL_REVES`). En una tabla cuadrada se nota solo por los valores. |
| Una fila de más o de menos, o con otra cantidad de valores | Error, diciendo cuál. |

La cantidad de **columnas** no se marca nunca: C la exige, y se ve en cada fila
de la lista. La de filas sí, como en el arreglo, porque el compilador la
cuenta solo.

**Las tablas también completan con ceros**, con las mismas reglas que el
arreglo:

| Valores pedidos | Respuesta | Resultado |
|---|---|---|
| tabla de ceros | `#define FILAS 3`, `#define COLUMNAS 4` y `int t[FILAS][COLUMNAS] = {0};` | Excelente. |
| tabla de ceros | `int t[3][4] = {0};` | Correcta. Mejora: el `3` y el `4` son números sueltos (cada uno con su mensaje). |
| tabla de ceros | `int t[][4] = {0};` | Error: con las filas vacías es una sola fila. |
| tabla de ceros | `{{0, 0, 0, 0}, {0, 0, 0, 0}, …}` | Correcta. Mejora: alcanza con `{0}` (`CERO_ALCANZA`). |
| `5 8 0 0 / 1 0 0 0 / 0 0 0 0` | `int t[3][4] = {{5, 8}, {1}};` | Correcta: lo que no se nombra queda en cero. |
| `5 8 0 0 / 1 0 0 0 / 0 0 0 0` | `{{5}, {1}}` | Error: a la primera fila le falta un valor que no es cero. |

Una fila o unas filas que no se escriben valen si en el dibujo son de ceros;
si no, es un error que dice que lo que no se nombra queda en cero.

### Arreglos de letras

Un arreglo de `char` que **no es una cadena**: cada posición guarda una letra y
no hay `'\0'` al final. Los `valores` de la regla pueden ser letras, escritas
como textos de un solo carácter, y el dibujo las muestra entre comillas simples:

```json
"requiere": [{ "variable": { "tipo": "caracter", "valores": ["B", "A", "C", "A", "E", "B"] } }]
```

| Respuesta | Resultado |
|---|---|
| `{'B', 'A', …}` | Correcta. |
| `{B, A, …}` | Error: sin comillas se lee como un nombre de variable (`LETRA_SIN_COMILLAS`). |
| `{"B", "A", …}` | Error: comillas dobles son un texto (`LETRA_ENTRE_COMILLAS_DOBLES`). |
| `{66, 65, …}` | Error: es un número, no una letra (`LETRA_ES_NUMERO`). |
| Otra letra, de más, de menos o en otro orden | Los mismos errores que con números (`VALOR_DISTINTO`, `VALORES_DE_MAS`, …). |

Con `"tipo": "caracter"` y `"arreglo": 5` se pide declararlo con 5 posiciones
(una más, para el fin, es `ARREGLO_GRANDE`: acá no hay cadena).

En la regla `ejecuta`, los `casos` pueden traer letras en `datos`, `queda` y
`muestra`. Para el intérprete cada letra vale su número, y los mensajes las
dicen como letras (`calificaciones[0]` termina valiendo `'D'` y debería valer
`'B'`). `printf` usa `%c`; `%d` con una letra es `FORMATO_NO_CORRESPONDE_AL_TIPO`
(el formato que le corresponde es `%c`). Comparar o asignar una letra con
comillas dobles (`== "A"`) es `LETRA_ENTRE_COMILLAS_DOBLES`. Leer una letra con
`scanf` no se sigue (`EJECUCION_NO_VERIFICADA`): corresponde a las series de
tipos simples.

**Dibujos de un arreglo**: `"dibujo"` puede resaltar posiciones
(`"resaltar": [1, 3, 6]`), dejar posiciones vacías (un `null` en `valores`, para
un arreglo cargado a medias) y ser una lista de dibujos con su título cada uno
(el arreglo antes y después). Con `"salida"` se dibuja debajo lo que tiene que
mostrar el programa.

En la regla `ejecuta`, `"separadas": true` pide lo mostrado en una sola línea,
con un espacio entre cada valor y nada más (un espacio o un salto al final se
perdonan); si no, `MUESTRA_SIN_SEPARAR`, con lo que muestra y lo que tiene que
mostrar en bloques de consola. `"cuenta": "cantidad"` agrega la mejora
`LIMITE_SIN_LA_CANTIDAD` si un ciclo llega hasta ese mismo número escrito suelto
(con la práctica `constantes`).

Un cuestionario con `"queda": true` deja su código para la consigna que sigue
(con `"continua": true`); si él no continúa a la anterior, lo que queda arranca
de su propio código.

### Cadenas de caracteres

Las series `cadenas-*` (el fin de la cadena, la cadena vacía, la biblioteca,
largo y tamaño, recorrer, arreglos de cadenas, tablas de cadenas y typedef) usan estas reglas.

**Vocabulario**: en Cadenas, "cadena" es un arreglo de `char` que termina en
`'\0'`, y es la palabra para un texto. "Arreglo de caracteres" queda para
cuando se contrasta con la cadena (el de la serie *Arreglos de caracteres*, que
no tiene fin y lleva su cantidad aparte). Las diferencias se tratan en cuatro
cuestionarios, cada uno donde importa: `cadenas-q-es-cadena` (el fin: cierra la
serie *El carácter de fin*; `strlen` y `sizeof` se ven en la biblioteca y en
*Largo y tamaño de una cadena*), `cadenas-q-strlen-sin-fin` (largo y tamaño), `cadenas-q-dos-formas` (recorrer
hasta `cantidad` o hasta `'\0'`) y `lectura-q-cuantas-letras` (`%s` frente a
`%c`).

**Una cadena de hasta N letras necesita N + 1 espacios**, y la consigna pide el
tamaño justo. Con un "al menos" un número cualquiera (20) pasaría sin que el
alumno haya pensado en el `\0`, y eso es justo lo que se quiere comprobar:

```json
{ "variable": { "tipo": "caracter", "arreglo": { "tamano": 5, "letras": 4 }, "capturar": "C" } }
```

| Respuesta | Resultado |
|---|---|
| `char s[5];`, `char s[4 + 1];`, `char s[LETRAS + 1];` | Correcta. |
| `char s[4];` | Error `CADENA_SIN_FIN`: no queda espacio para el `\0`. |
| `char s[3];` | Error `ARREGLO_CHICO`. |
| `char s[20];` | Error `ARREGLO_GRANDE`: es más de lo que hace falta. |

`"alMenos"` en lugar de `"tamano"` acepta ese tamaño o más, para una consigna
en la que la dimensión no sea el tema.

Con varios textos, `"tamano": [30, 26]`: la cantidad de textos y el tamaño de
cada uno (la última dimensión es la que lleva el fin). `capturarDimension`
guarda lo que valía la dimensión, para nombrarla en un enunciado o una opción
(`{N}`).

**Cómo se llama cada cosa** (en los enunciados y en los mensajes): el último
corchete son siempre las letras de una cadena, y el nombre sale de lo que
guarda cada elemento.

| Declaración | Se dice |
|---|---|
| `char c[26]` | una cadena |
| `char nombres[30][26]` | un **arreglo de cadenas** (30 textos) |
| `char datos[30][3][26]` | una **tabla de cadenas** (30 filas y 3 columnas, con un texto en cada celda) |

"Tabla de caracteres" queda para lo que de verdad guarda caracteres sueltos
(`char tablero[3][3]`). "Lista" no se usa para esto: en estas series es lo que
va entre llaves (`{"lunes", ...}`). Con tres corchetes, `"tamano": [30, 3, 26]`:
las dimensiones al revés (`DIMENSIONES_AL_REVES`) se detectan entre cada par de
corchetes seguidos, y los argumentos como `datos[0]` (que aún tiene varios
textos adentro) tienen su mensaje (`ARGUMENTO_FALTA_INDICE`).

Otras formas de pedir una variable de caracteres:

- `"texto": "Hola"`: declarada con ese texto en la misma sentencia. `[]` es
  excelente; `[4]` es el error silencioso de C (`CADENA_SIN_FIN`); más lugar
  que el necesario es correcto con mejora. Con `"como": "lista"` se piden los
  caracteres uno por uno entre llaves (`{'H', 'o', 'l', 'a', '\0'}`).
- `"textos": ["lunes", ...]`: un arreglo de cadenas con sus textos. Se controla
  cada texto, que la cantidad sea la justa y que el tamaño deje espacio para el
  fin del más largo; los mensajes nombran ese texto tal como el alumno lo
  escribió. `"sinDistinguirMayusculas": true` acepta `"lunes"`, `"Lunes"` o
  `"LUNES"`: es para cuando la consigna no dicta cómo se escribe el texto. Sin
  esa opción, otra mayúscula es un error (`TEXTO_DISTINTO`), que es lo que
  enseñan las consignas donde el texto está escrito en el enunciado.
- `"caracter": "A"`: una variable de un solo carácter con ese valor (`'A'`, no
  `"A"`).
- `"vacia": true`, junto con `tamano`: tiene que empezar vacía (`""`, `{0}`
  o `{'\0'}`).

Reglas de código:

- `{ "elementos": { "de": "$C", "texto": "Hola" } }`: el texto asignado
  carácter por carácter (`frase[0] = 'H';` ...), con su `'\0'`, en cualquier
  orden. Falta el fin (`CADENA_SIN_FIN`), una posición salteada, todo corrido
  un lugar (`ELEMENTOS_CORRIDOS`), `"H"` en vez de `'H'`, `0` por `'\0'`
  (correcta, con mejora). Con `"en": [1]` el texto es un elemento de un
  arreglo de cadenas (`nombres[1][0] = ...`), y con `"en": [1, 0]` una celda
  de una tabla de cadenas (`datos[1][0][0] = ...`); los mensajes nombran
  `nombres[1]` o `datos[1][0]`.
- `{ "vaciar": "nombre" }`: dejar vacía una cadena, con el fin en la primera
  posición. `strcpy(nombre, "")` y vaciarla con un ciclo valen, con mejora.
- `{ "ciclo": { "indice": "i", "hastaElFinDe": "nombre" } }`: un ciclo que
  avanza el índice hasta el final del texto. **Sin ejecutarlo**: se reconocen
  las condiciones de siempre (`nombre[i] != '\0'`, `nombre[i]`,
  `i < strlen(nombre)`) y los errores típicos (`<=`, recorrer todo el
  tamaño, condición al revés, índice que no avanza). Una condición que no se
  reconoce **no es un error**: sale un aviso (`CICLO_NO_VERIFICADO`) y la
  respuesta queda como "Correcto, pero no pude comprobar todo": no es
  excelente, que quiere decir "lo verifiqué y no hay nada que mejorar". Sí es
  un error una condición que **no mira la cadena** (`i != '\0'`, `i != 5`):
  no hay forma de que vea el final.
  `"filasDe": "nombres"` pide recorrer un arreglo de cadenas, y que dentro se
  vacíe cada una. Con `"columnas": { "indice": "j" }` es una tabla de
  cadenas: un ciclo por las filas y, adentro, uno por las columnas, y en cada
  vuelta se vacía `datos[i][j]`. Un solo ciclo es `CICLO_INTERNO_FALTA`; los
  límites de cada uno se controlan por separado (`CICLO_SE_PASA`,
  `CICLO_NO_LLEGA`).
- `{ "incluye": "string.h" }`: agregar una biblioteca con `#include`. Con
  comillas (`"string.h"`) vale con mejora; sin el `.h`, otra biblioteca, o con
  `#define` en lugar de `#include`, es error con su mensaje. Se usa con
  `"persiste": true`.
- `{ "alias": { "arreglo": { "tamano": 26, "letras": 25 }, "capturar": "T" } }`
  y `{ "usaAlias": { "alias": "$T", "arreglo": { "tamano": 30 } } }`: un
  `typedef` de un arreglo de caracteres, y una variable declarada con él. Una
  variable de ese tipo se ve como el arreglo que es. `usaAlias` también acepta
  `"nombre"` (la variable tiene que llamarse así), `"capturar"` (guarda el
  nombre que le puso el alumno, como en las demás reglas) y un `tamano` con
  dos números (`[30, 3]`): una tabla, con sus filas y sus columnas. Solo
  cuentan las dimensiones que el alumno escribe; el tamaño de cada texto ya
  lo trae el tipo.

La regla `llamada` suma, para estas series:

- Un argumento puede ser un texto (`"\"Juan\""`) o una posición de un arreglo o
  de una tabla de cadenas (`"nombres[0]"`, `"datos[0][1]"`). Con el nombre
  que capturó una consigna anterior (`"$N[0]"`, `"$D[0][1]"`), para que se
  use el que escribió el alumno.
- `"resultadoEn": "largo"`: lo que devuelve tiene que guardarse en esa variable.
- `"comparar": true` (`strcmp`): tiene que estar en la condición de un `if` y
  mirar el cero. `strcmp(a, b)` sola o con `!= 0` se cumple al revés
  (error); `!strcmp(a, b)` vale, con mejora; `==` entre cadenas es error.
  El orden de las dos cadenas da lo mismo.
- `"aMano": { "variable": "nombre", "texto": "Juan" }`: guardar el texto
  carácter por carácter también llega, pero con mejora. Con `"en": [0]` o
  `"en": [0, 1]`, para un elemento de un arreglo o una celda de una tabla.
  Con `"prohibida": true` es error (`A_MANO`): en la serie de la biblioteca la
  consigna pide la función, y su enunciado dice "usando una función de la
  biblioteca de cadenas" sin nombrarla.
- `strncpy` con un límite que no deja lugar para el fin es error.

Para guardar un valor en una posición de un arreglo de números (grupo
Arreglos, serie "Elementos e índices"):

- `{ "asigna": { "variable": "notas", "indice": 0, "valor": 8 } }`:
  `notas[0] = 8;`. `"indice"` es un número, y vale una cuenta con constantes
  (`MAX - 1`); `"valor"`, un número o el texto de otra posición (`"notas[0]"`,
  para copiar). Con `"ultimo": true`, el número suelto (`notas[19]`, `notas[10 +
  9]`) vale con la mejora `ULTIMO_CON_NUMERO_SUELTO` (con `constantes`): sugiere
  `MAX - 1`, que sigue siendo el último si cambia la cantidad.

| Respuesta | Código | Mensaje |
|---|---|---|
| `notas[1] = 8;` pidiendo la primera | `ARGUMENTO_OTRA_POSICION` | La posición que sigue: dice que se numeran desde 0. |
| `notas[i] = 8;` | `ARGUMENTO_POSICION_CON_VARIABLE` | `i` no es un número. |
| `notas[20] = 10;`, `notas[MAX_ALUMNOS] = 10;` | `INDICE_FUERA_DE_RANGO` | Dice de qué posición a qué posición va. |
| `notas[0] == 8;` | `ASIGNACION_CON_IGUAL_DOBLE` | `==` pregunta y no guarda. |
| `notas = 8;` | `ASIGNACION_DE_ARREGLO` | Un arreglo no se asigna completo. |
| `notas[0] = notas[1];` copiando al revés | `ASIGNACION_AL_REVES` | Qué va a cada lado del `=`. |
| otro valor | `ASIGNACION_VALOR_DISTINTO` | No es el valor de la consigna. |
| falta una de varias posiciones pedidas | `ASIGNACION_FALTA_POSICION` | Falta una de las posiciones de la consigna. |

Una consigna que pide varias posiciones lleva una regla `asigna` por cada una:
una asignación que es de otra de ellas no se cuenta como "la posición
equivocada".

Para guardar un valor en un campo de una variable de estructura (grupo
Estructuras, serie "Usar los campos"):

- `{ "campo": { "variable": "alumno", "campos": [{ "nombre": "legajo", "tipo":
  "entero" }] } }`: `alumno.legajo = 20431;`. El valor no se escribe en la
  regla: es el `ejemplo` de la **ficha** de la consigna, así que lo que se ve
  es lo que se corrige. `"tipo"` es `entero`, `real` o `letra`. Un texto
  se guarda con una `llamada` a `strcpy` cuyo primer argumento es
  `"alumno.apellidoNombre"` (y `aMano` con la misma variable). La `variable`
  puede ser un elemento de un arreglo de estructuras (`"alumnos[0]"`): un
  índice de otra posición es `ARGUMENTO_OTRA_POSICION`, uno que no existe
  `INDICE_FUERA_DE_RANGO`, y el arreglo sin índice (`alumnos.legajo`)
  `ARREGLO_SIN_INDICE`.
- `"soloEsos": true` en la regla `campo`: la consigna es cerrada, y guardar
  otro campo de la misma estructura es `CAMPO_NO_PEDIDO` ("La consigna pide
  guardar solo `alumno.legajo`, y el programa también guarda en
  `alumno.promedio`"). Es opcional y se pone consigna por consigna; hoy lo
  llevan las que guardan valores con la ficha (usar los campos, un elemento del
  arreglo, las fechas de adentro). No se dice si falta un campo pedido (eso va
  primero), si ya se dijo `ASIGNACION_DE_ARREGLO`, ni cuando el campo de más
  es de otra estructura de adentro (`CAMPO_OTRA_ESTRUCTURA`).

**Una estructura que se apunta a sí misma** (serie "El nodo de una lista", `dinamica-nodo.json`): la regla `struct` acepta un campo `{ "nombre": "sig", "tipo": "puntero", "de": "misma" }`, un puntero a la estructura que se está declarando (con `"de": "TNodo"` apunta a otra). Errores: `CAMPO_NO_ES_PUNTERO` (el campo es la estructura entera: tamaño infinito, falta el `*`), `CAMPO_ALIAS_ADENTRO` (escrito con el alias del `typedef` que envuelve a la declaración, que ahí todavía no existe: hay que usar la etiqueta `struct nodo *sig`, y si no tiene etiqueta se la pide), `CAMPO_PUNTEROS_DE_MAS`, `CAMPO_PUNTERO_OTRO` (apunta a otro tipo), `CAMPO_ES_ARREGLO` y `CAMPO_TIPO`. Un `typedef struct nodo TNodo;` antes de la estructura sí permite escribir `TNodo *sig`. La serie tiene 10 consignas: por qué un nodo no puede contener a otro, qué guarda entonces `sig` (la dirección del siguiente), cuánto ocupa una dirección frente a una ficha (32 contra 8), cómo se nombra el tipo ahí adentro, declarar el nodo, corregir la declaración, enlazar tres nodos (se comprueba cómo quedaron enlazados con `cadena`, sin exigir el `NULL` del último), un programa que recorre la lista y se detiene con un error porque falta ese `NULL` (se ve en vivo con el paso a paso y se pide corregirlo), qué indica `NULL` en el último nodo, y sumar los datos de la lista.

**La lista enlazada** (series "Armar la lista", `dinamica-lista.json`, y "Buscar, eliminar y liberar", `dinamica-lista-quitar.json`): usan el nodo `TNodo` de la serie anterior. Cada consigna de código lo da hecho en `dado`, junto con las funciones que ya se escribieron (`crearNodo`, `mostrar`, `insertarFinal`, `liberarLista`), y pide solo la función nueva; el `main` va en `despues` y lee `n` y los datos por la entrada. Se corrigen con la regla `memoria` (`casos`, `sinFugas`, `usa`). La primera tiene 8 consignas: crear un nodo, mostrar la lista, saber si está vacía (`esVacia`, que devuelve `lista == NULL`), insertar al principio, dos cuestionarios con figura (por qué `insertarInicio` recibe un `TNodo **` y el orden de las dos líneas), insertar al final y un último cuestionario sobre recorrer hasta el último nodo (`aux->sig != NULL`, no `aux != NULL`); los cuestionarios van después de escribir el código para reforzar y no para dar la respuesta. La segunda tiene 8: qué pasa con los nodos al terminar `main`, liberar toda la lista, leer `sig` después del `free`, buscar (devuelve la dirección del nodo, no el dato), eliminar el primero, eliminar el primero con una copia del puntero, eliminar un valor cualquiera y eliminar uno del medio (el anterior tiene que saltearlo antes del `free`). `esVacia` pasa a estar escrita en las consignas de la segunda cuyo `main` pregunta por la lista vacía. Cuando una consigna nombra tres o más funciones ya escritas, las lista una debajo de otra. En los cuestionarios cuyo programa falla, la figura es la de antes del error y el `pasoAPaso` corre el programa completo hasta que el motor se detiene (`DESREFERENCIA_NULA`, `USO_DE_MEMORIA_LIBERADA`): la prueba de la figura exige que el programa de la figura corra sin error, por eso en esos casos el `dibujo.motor` usa una variante sin el error.

**Más operaciones y la lista como TAD** (series ocultas "Contar, insertar en orden y eliminar todos", `dinamica-lista-mas.json`, y "La lista como TAD, con nodos", `dinamica-lista-tad.json`). La primera sigue el formato de las dos anteriores, con 5 consignas: contar los nodos, insertar en orden (casos: lista vacía, al principio, en el medio, al final y repetidos), un cuestionario sobre mirar `aux->sig->dato` sin preguntar antes si hay un siguiente, eliminar todos los nodos con un valor (casos: seguidos, al principio, al final, todos y ninguno) y un cuestionario sobre saltear el nodo que sigue a uno eliminado. La segunda reescribe con nodos la lista de "Un TAD con posiciones" (`tad-lista.json`), con 5 consignas independientes (`continua: false`; cada una trae en `archivos` lo que necesita): qué archivos cambian (`lista.h` en la representación y `lista.c`; `main.c` no), el nuevo `lista.h` (`TNodo`, `TLista` con el campo `primero` y la operación nueva `destruir`), el `lista.c` con un `main.c` de prueba ya escrito, un cuestionario sobre el `main.c` de la lista con arreglo (compila y muestra lo mismo, pero deja los nodos reservados) y un `main.c` que inserta en orden sin máximo y llama a `destruir`. A diferencia de las series del grupo TAD, se corrigen con la regla `memoria` (el simulador no sigue `malloc`): el motor ejecuta los archivos unidos en un solo texto. `LISTA_LLENA` pasa a significar que `malloc` devolvió `NULL`.

Las series 5, 6 y 7 terminan con una consigna que pide escribir el `main` ("Pares adelante, impares atrás", "Buscar antes de eliminar" y "Ordenar y eliminar un valor"): las funciones de la serie vienen en `dado`, sin `despues`, y la regla `memoria` exige con `usa` que el `main` las llame. En las demás consignas de código el `main` viene hecho; así el alumno también practica usar las funciones que escribió. Las consignas de código que modifican la lista (insertar, eliminar, liberar; también el `lista.c` de la serie 8) llevan el dibujo de la lista antes y después (ver "Una lista enlazada en el dibujo").

**Estructuras dentro de estructuras** (serie "Estructuras dentro de estructuras"):

- `{ "struct": { "campos": [{ "nombre": "nacimiento", "tipo": "estructura", "de":
  "TFecha" }] } }`: un campo que es otra estructura (por su alias o su
  etiqueta). `CAMPO_TIPO` si es un entero, un arreglo o un puntero. El alias
  puede pedirse por nombre, `{ "alias": { "de": "$S", "nombre": "TAlumno" } }`
  (`ALIAS_NOMBRE`), para que las consignas que siguen lo usen.
- La regla `campo` acepta un camino en `variable`: `"alumno.nacimiento"`,
  `"alumnos[0].nacimiento"`. `copia` y `compara` también.
- **El simulador aplana** también lo anidado: `alumno.nacimiento.anio` es una
  variable con ese nombre y `alumnos[i].nacimiento.anio` un arreglo
  (`"alumnos.nacimiento.anio": [2004, 1998]` en los datos de prueba). Una
  estructura entera donde va un número es `CAMPO_ES_UNA_ESTRUCTURA`. Una estructura
entera sí se puede guardar en un campo que es otra estructura (`tarea.vence = vence;`),
devolver (`return tarea.vence;`) y pasar como argumento (`comparar(tarea.vence, hoy)`):
se copian todos sus campos.
- **`"sigueDe": "id"`** en una consigna: arranca con lo que **quedó después**
  de esa consigna, con la respuesta del alumno (como `parteDe`, pero después).
  Sirve cuando las que siguen necesitan lo que declaró el alumno y no pueden
  continuar una de la otra (cada una prueba con sus propios datos).

| Respuesta | Código | Mensaje |
|---|---|---|
| `alumno.anio = 2004;` (el año está en `nacimiento`) | `CAMPO_DE_OTRO_NIVEL` | Dice en qué campo está y cómo se llega. |
| `alumno.ingreso.anio = …` pidiendo el de nacimiento | `CAMPO_OTRA_ESTRUCTURA` | Dice cuál se pide. |
| `alumno.nacimiento = 2004;` | `CAMPO_ES_UNA_ESTRUCTURA` | Es una estructura: se guarda en cada campo. |

| Respuesta | Código | Mensaje |
|---|---|---|
| `legajo = 20431;` | `CAMPO_SIN_VARIABLE` | Es un campo: falta decir de qué variable, con un punto. |
| `Alumno.legajo = 20431;` | `TIPO_EN_VEZ_DE_VARIABLE` | `Alumno` es la estructura; los datos van en la variable. |
| `alumno->legajo = 20431;` | `FLECHA_CON_VARIABLE` | La flecha es para punteros; con una variable se usa el punto. |
| `alumno.codigo = 20431;` | `CAMPO_NO_EXISTE` | Nombra los campos que sí tiene (o el parecido). |
| `alumno.legajo == 20431;` | `ASIGNACION_CON_IGUAL_DOBLE` | `==` pregunta y no guarda. |
| `alumno.apellidoNombre = "Ana";` | `ASIGNACION_DE_ARREGLO` | Es una cadena: se usa una función de la biblioteca. |
| `strcpy(alumno, "Ana");` | `ARGUMENTO_SIN_CAMPO` | `alumno` es la variable completa: falta el campo. |
| `strcpy(alumno.promedio, "Ana");` | `ARGUMENTO_OTRO_CAMPO` | Dice en qué campo va. |
| otro valor, una letra entre comillas dobles, etc. | `ASIGNACION_VALOR_DISTINTO`, `LETRA_*`, `VALOR_ENTRE_COMILLAS` | Los de siempre. |
| falta cargar un campo pedido | `CAMPO_SIN_CARGAR` | Dice cuál. |

Para leer y mostrar los campos de una variable de estructura (serie "Leer y
mostrar los campos"):

- `{ "leeCampo": { "variable": "alumno", "campo": "legajo" } }`: leer un número
  o una letra con `scanf` en un campo. El formato es el que corresponde al
  tipo del campo en la estructura (`%d`, `%f`, `%lf`, `%c`). Un `%c` que
  viene después de otro `scanf` toma el Enter que quedó sin leer, así que
  hay que descartarlo antes: con un espacio delante (`" %c"`) o con el ciclo
  `while (getchar() != '\n');`, igual que antes de `gets` (valen las mismas
  formas y se corrigen igual). Con `"variable": "alumnos[*]"` el campo es el
  de cualquier elemento de un arreglo de estructuras (el que marque el
  índice del ciclo); sirve junto con `ejecuta`, para que leer otro campo no
  pase por "correcto" cuando el simulador no sabe seguirlo. Usar el arreglo
  sin índice (`&alumnos.legajo`, `alumnos.legajo[i]`) es `ARREGLO_SIN_INDICE`
  en cualquier consigna.
- Un campo que es una cadena se lee con la regla `lee` y `"destino":
  "alumno.apellidoNombre"` (con `gets`, `fgets` o `scanf`; `gets` vale con
  la nota `USO_DE_GETS`), y con `limpiaEntrada` si viene después de un `scanf`.
- `{ "muestraCampos": { "variable": "alumno", "campos": ["legajo", "promedio"] } }`:
  mostrar cada campo con `printf` (o `puts` para una cadena), en una o en varias
  llamadas, con el formato de su tipo.

| Respuesta | Código | Mensaje |
|---|---|---|
| `scanf("%d", alumno.legajo);` | `AMPERSAND_FALTA` | Falta el `&` adelante. |
| `scanf("%f", &alumno.legajo);` | `FORMATO_NO_CORRESPONDE_AL_TIPO` | Dice cuál le corresponde. |
| `scanf("%f", &alumno.promedio)` pidiendo el legajo | `LECTURA_OTRO_CAMPO` | Dice en qué campo va. |
| `scanf("%c", &alumno.turno);` después de un `scanf` | `LECTURA_LETRA_TOMA_EL_ENTER` | El espacio antes de `%c`. |
| `gets(&alumno.apellidoNombre);` | `ARGUMENTO_CON_AMPERSAND` | Una cadena va sin `&`. |
| un campo sin mostrar | `MUESTRA_CAMPO_FALTA` | Dice cuál y su formato. |
| `printf("%d", alumno);` | `ARGUMENTO_SIN_CAMPO` | Falta indicar el campo. |

Para copiar y comparar variables de estructura (serie "Copiar y comparar"):

- `{ "copia": { "de": "alumno", "en": "copia" } }`: `copia = alumno;`. Copiar
  campo por campo también vale (con `strcpy` en las cadenas) y, con la práctica
  de `claridad`, tiene la mejora `COPIA_CAMPO_POR_CAMPO`; si falta alguno,
  `COPIA_INCOMPLETA`. Al revés es `ASIGNACION_AL_REVES`, y `strcpy` o
  `memcpy` entre las dos variables, `FUNCION_EQUIVOCADA`.
- `{ "compara": { "izquierda": "alumno.legajo", "derecha": "copia.legajo" } }`:
  la comparación de dos campos con `==` dentro de un `if`, en cualquier orden.
  Comparar las estructuras enteras es `COMPARA_ESTRUCTURAS`; un solo `=` en la
  condición, `ASIGNACION_EN_CONDICION`; otro par de campos, `COMPARA_OTRO_CAMPO`.
  Las cadenas se comparan con la regla `llamada` a `strcmp` y `"comparar":
  true`, con los campos como argumentos (`alumno.apellidoNombre`).

Otras dos reglas de la misma serie:

- `{ "suma": { "de": ["notas[0]", "notas[MAX_ALUMNOS - 1]"] } }`: la suma de
  esas posiciones, guardada en una variable (con su tipo, o con una
  asignación). Los términos pueden ir en cualquier orden, y cada posición con
  la constante o con el número. Con `"capturar"` guarda el nombre que eligió
  el alumno. `SUMA_OTRAS_POSICIONES`, `SUMA_OPERADOR` (`-`, `*`),
  `SUMA_EN_UNA_POSICION` (el resultado en el arreglo) y `SUMA_FALTA`.
- `{ "intercambia": { "variable": "notas", "posiciones": [0, 1] } }`: no mira
  la forma sino lo que hace: sigue las sentencias con dos valores cualquiera y
  pide que al final cada posición tenga el de la otra. Vale con una variable
  auxiliar en cualquier orden, o con sumas y restas. Si no anda, dice por qué:
  `INTERCAMBIO_SIN_AUXILIAR` (las dos quedan iguales: el valor se perdió),
  `INTERCAMBIO_INCOMPLETO` (se guardó pero no volvió) e `INTERCAMBIO_FALTA`.
  Con un ciclo o un `if` no se puede seguir: `INTERCAMBIO_NO_VERIFICADO`
  (correcto, pero no excelente).

**Un ciclo se corrige siguiendo lo que hace** (`js/simulador.js`), no mirando
cómo está escrito. Es un intérprete mínimo de C: enteros y decimales, arreglos
de cualquier dimensión, asignaciones, `++` y `--`, la aritmética, las
comparaciones, `if`, `for`, `while` y `do while`, y las funciones `pow`,
`scanf` y `printf`; sin otras llamadas. También sigue **variables de
estructura**, aplanadas: `alumno.legajo` es una variable con ese nombre, y un
arreglo de estructuras (`TAlumno alumnos[MAX];`) es un arreglo por cada campo
numérico (`alumnos.legajo`, `alumnos.promedio`), así que `alumnos[i].promedio`
es la posición `i` de `alumnos.promedio`. Los datos de prueba de una consigna
usan esos nombres (`{ "alumnos.promedio": [7, 9, 5] }`). Un campo cadena, una
estructura entera (`copia = alumno;`) o una estructura con valores iniciales
entre llaves no se siguen: la verificación queda sin hacer. Lo usa la regla:

- `{ "resultado": { "variable": "notas", "valores": "i * i", "conCiclo": true } }`:
  después de ejecutar todo (lo que la consigna da y lo que escribió el
  alumno), el arreglo tiene que tener esos valores. `"valores"` es un número
  (todos iguales), una fórmula con `i` (la posición) o la lista completa. Con
  `"conCiclo": true` tiene que haber un ciclo; con `"orden": "atras"`, las
  posiciones se tienen que escribir de la última a la primera; con
  `"limite": true` (y `constantes`), el número suelto en la condición habiendo
  una constante con ese valor es la mejora `LIMITE_CON_NUMERO_SUELTO`.

Vale cualquier forma que llegue al resultado (`for`, `while`, `i += 2`, un `if`
adentro, una cuenta equivalente). Si no, dice dónde:
`RESULTADO_VALOR_DISTINTO` (qué posición, qué valor tiene y cuál se pide),
`RESULTADO_POSICION_SIN_VALOR` (el ciclo no llega a esa posición),
`INDICE_FUERA_DE_RANGO` (con `<=`, se llega a una posición que no existe),
`VARIABLE_SIN_VALOR` (se usa `i` sin darle valor) y `CICLO_NO_TERMINA`. Si usa
`pow` es correcto y excelente, con la nota `USO_DE_POW` (una vez por serie):
trabaja con decimales, y para un entero multiplicarlo por sí mismo es más
directo. El `#include <math.h>` lo escribe el alumno, al principio de su
respuesta: sin él, `pow` es el error `INCLUDE_FALTA_PARA_FUNCION` (la tabla
`BIBLIOTECA_DE` de `js/corrector.js` dice qué función necesita qué biblioteca;
solo la mira esta regla). Con
algo que no sabe seguir (una llamada, un `scanf`) es `EJECUCION_NO_VERIFICADA`:
correcto, pero no excelente.

**Los datos de la ficha completan los casos.** En `ejecuta` con `casos`, lo que
la ficha de la consigna muestra y el caso no dice (el mes y el día, si el caso
solo trae el año) tiene el valor de la ficha: así un alumno que usa otro campo
no recibe un "todavía no tiene un valor" que contradice lo que ve. Se toman
solo los números, y un arreglo solo si la ficha trae todas sus posiciones. El
caso manda: lo que dice el caso reemplaza a la ficha.

**El campo marcado se tiene que usar** (`CAMPO_MARCADO_SIN_USAR`): en un arreglo
de estructuras, si la ficha marca un campo con `marcar` (el que se suma, el que
se cuenta, el año) y el programa no lo lee en ninguna posición, el error es
"El programa nunca usa `alumnos[i].nacimiento.anio`, que es el dato que la
consigna pide mirar". No cuenta `marcarDestacado` (se lee solo si hay una
coincidencia). Los nombres de los mensajes salen como los escribe el alumno
(`alumnos[0].nacimiento.mes`), no como los guarda el simulador.

**Enumerados y `switch`** (grupo "Enumerados": declarar y usar, leer, mostrar):

- `{ "enum": { "enumeradores": ["MANANA", "TARDE", "NOCHE"], "valores": { "BAJA": 1 },
  "capturar": "E" } }`: los nombres, en orden, y sus valores. Sin `valores`, cada
  uno vale su posición; con ellos, el que se nombra vale eso y los que siguen,
  uno más que el anterior. Errores: `ENUM_FALTA`, `ENUMERADOR_FALTA`,
  `ENUMERADOR_NOMBRE`, `ENUMERADOR_ORDEN`, `ENUMERADOR_VALOR`, `ENUM_SIN_NOMBRE`;
  avisa `ENUMERADOR_DE_MAS`. El alias se pide con la regla `alias` de siempre
  (`"de": "$E"`); `variable` sirve con `"tipo": "TTurno"`. Una regla que usa
  lo que otra no pudo capturar (el enumerado sin nombre) se salta: el error ya
  está dicho.
- Con `"etiqueta": "Turno"` el enumerado tiene que llamarse así, `enum Turno
  {...};` (`ENUM_ETIQUETA`), y no hace falta alias. La serie "Declarar y usar"
  empieza así (enumerado, variable `enum Turno turno;`) y recién después da el
  alias (`typedef enum Turno TTurno;`) y el `typedef enum {...} TEstado;` en
  una sola sentencia. Un nombre de enumerado sin la palabra `enum`
  (`typedef Prioridad TPrioridad;`, `Turno turno;`) dice que falta `enum`, como
  con `struct`.
- **El valor de prueba prevalece sobre el código dado:** en `ejecuta` con
  `casos`, si el código que se le da a la consigna asigna una variable
  (`turno = TARDE;`) y el caso trae un valor de prueba para ella (`"datos":
  { "turno": "NOCHE" }`), esa asignación no la cambia. Las del alumno sí. Así la
  consigna puede mostrar un valor y probar con cualquiera.
- En `ejecuta`: `"conSwitch": true` pide un `switch` (`SWITCH_FALTA`) y
  `"conDefault": true` un `default` (`SWITCH_SIN_DEFAULT`). Un caso puede decir
  `"salida": "Tarde"`, el texto que tiene que mostrar (sin los espacios ni
  saltos del final): `MUESTRA_DISTINTA` o `MUESTRA_FALTA`, con un recuadro de lo
  que sale y lo que se pide. Los valores de `datos` y `queda` pueden ser el
  nombre del enumerador (`"turno": "TARDE"`): pasan a su número y los mensajes
  lo dicen con el nombre. Una letra en `entrada` (`"entrada": ["T"]`) llega
  como su código, y `scanf(" %c", &letra)` la lee.
- El simulador sigue un enumerado como un `int` (también un campo de una
  estructura y un cast `(TTurno) opcion`) y el `switch` con `case`, `default` y
  `break` (sin `break` pasa al caso que sigue).
- El simulador sigue un arreglo de números dentro de una estructura (`int
  datos[MAX]` en una pila): `p.datos[i]` y `p->datos[p->tope]` son un arreglo de
  una dimensión, y `pilas[k].datos[i]` uno de dos. Una estructura que se pasa o se
  asigna por valor copia también su arreglo. Un arreglo de `char` dentro de una
  estructura (una cadena) sigue sin verificarse.
- En todas las series: un caso con sentencias y sin `break` que no es el último
  es `SWITCH_SIN_BREAK`; un número suelto donde va el nombre del enumerado
  (`turno = 1`, `turno == 2`, `case 0:`) es la mejora `ENUM_CON_NUMERO`; leer con
  `scanf` directo en la variable del enumerado es la nota `SCANF_EN_ENUM` (una
  vez por serie).
- Un `if` o un ciclo que compara la variable del enumerado con un número
  (`turno <= 2`) también es `ENUM_CON_NUMERO`. En `ejecuta`,
  `"indicesConNombre": true` hace lo mismo con un índice escrito como número
  (`ventas[1]` donde va `ventas[TARDE]`): la serie "Arreglos con enumerados".
- Un dibujo de arreglo puede llevar `"nombres": ["MANANA", "TARDE", "NOCHE"]`: el
  nombre de cada posición, bajo su índice. La serie usa `#define TURNOS 3` en la
  cabecera y acepta `TURNOS`, `NOCHE + 1` y `3` (con la mejora de usar la
  constante). Una explicación de una opción equivocada no dice el valor correcto.
- **Un arreglo o una tabla que guarda enumerados** (series "Un arreglo de
  enumerados" y "Una tabla de enumerados"): `{ "variable": { "tipo": "TTurno",
  "nombre": "turnoDelDia", "valores": ["MANANA", "TARDE", ...] } }` pide los
  valores con los nombres de los enumeradores (una lista de listas, para una
  tabla); el corrector los pasa a su número y el alumno puede escribirlos con
  el nombre (correcto) o con el número (`ENUM_CON_NUMERO`). Un nombre de otro
  enumerado donde va uno de este (`LUNES` en un `TTurno`) es
  `ENUMERADOR_DE_OTRO_ENUMERADO`, en las asignaciones, en las listas de valores
  y en los elementos. En `ejecuta`, `datos` y `queda` aceptan nombres en un
  arreglo o en una tabla entera. `"indicesDe": { "agenda": [null, { "tipo":
  "TDia", ... }] }`: un `null` es un índice que no es de un enumerado (el
  empleado). El dibujo lleva `"enumerados": true` para mostrar los nombres sin
  comillas. Las consignas que definen con valores dejan los corchetes vacíos
  (`turnoDelDia[]`, `agenda[][DIAS]`), como en las series de valores.
- **Una tabla indexada con dos enumerados** (serie "Una tabla con enumerados"):
  `"indicesDe": { "ventas": [{ "tipo": "TDia", "uno": "un día", "varios": "los
  días" }, { "tipo": "TTurno", "uno": "un turno", "varios": "los turnos" }] }`
  en `ejecuta`: si un índice escrito es el nombre de otro enumerado (el turno
  donde va el día), es `INDICE_DE_OTRO_ENUMERADO`: "`TARDE` es un turno, pero
  el primer índice de `ventas` elige los días". Solo mira nombres escritos; con
  variables, el ciclo que se pasa da `INDICE_FUERA_DE_RANGO`. `indicesConNombre`
  también mira cada índice de una tabla (`ventas[2][1]`). El dibujo de una tabla
  lleva `"nombresFilas"` y `"nombresColumnas"` junto a los índices. El
  simulador llena una tabla con menos llaves (`= {0}`) en orden, como C.
- **Un enumerado como campo de una estructura** (serie "Un enumerado dentro de
  una estructura"): en la regla `struct`, `{ "nombre": "turno", "tipo":
  "enumerado", "de": "TTurno" }`; en `campo`, `{ "nombre": "turno", "tipo":
  "enumerado" }` (el valor sale de la ficha, que lo muestra con su nombre:
  `NOCHE`; con su número vale y es la mejora `ENUM_CON_NUMERO`; entre comillas,
  `ENUM_COMO_TEXTO`). En `ejecuta`, `"datos": { "alumnos.turno": ["NOCHE",
  "MANANA"] }` y `"queda": { "alumno.turno": "TARDE" }` aceptan los nombres, y
  los valores de la ficha que son nombres completan los datos del caso. El
  valor de prueba prevalece también sobre una asignación a un campo del
  código dado (`alumno.turno = TARDE;`). `SCANF_EN_ENUM` y `ENUM_CON_NUMERO`
  miran también los campos (`&alumno.turno`, `alumnos[i].turno == 2`).
- Con un enumerado en el resultado (`"queda": { "mejor": "NOCHE" }`) no se
  aplica la pista del acumulador que se pisa: el valor distinto se dice tal cual.

**Un `=` en una condición** (`if (x = 1)`, `while (n = 0)`, `for (...; i = MAX; ...)`,
también `+=` y similares): en todas las series, sin configurar nada, es el error
`ASIGNACION_EN_CONDICION` con "se usa `==`". Se deja pasar el idioma
`while ((c = getchar()) != '\n')`: una asignación simple, entre paréntesis y
comparada con algo (`revisarCondiciones` en `js/corrector.js`).

**Si la respuesta ya tiene un error** (uno de los que se ven sin ejecutar: un
arreglo de estructuras sin índice, una posición que no existe escrita, un campo
que no existe…), el código no se sigue: se dice ese error y nada más. Seguirlo
sería agregar un "no pude verificarlo" que no ayuda.

**Leer y mostrar números** (serie "Leer y mostrar un arreglo"): el intérprete
también sigue `scanf` y `printf` con `%d`, `%i`, `%f` y `%lf`, dándole al
programa los datos que "escribe el usuario". La regla es:

- `{ "ejecuta": { "entrada": [8, 5], "queda": { "notas": "entrada" }, "muestra": "entrada", "deArreglo": "notas", "pregunta": "Ingrese la nota %d:", "conCiclo": true, "limite": true } }`.
  `"entrada"` son los datos que se escriben; `"queda"` dice qué tiene que haber
  al final en cada arreglo (una lista, o `"entrada"` para lo escrito, en
  orden); `"muestra"` es la secuencia de números que tiene que mostrar (una
  lista, `"entrada"` o `"alReves"`); con `"deArreglo"` cuentan solo los que
  salen de una posición de ese arreglo, y lo que el alumno agregue (el número
  de alumno, un texto) no importa; `"pregunta"` es el mensaje que tiene que ir
  antes de cada lectura, con `%d` por el número de la que sigue (se compara sin
  mirar los espacios).

| Respuesta | Código | Mensaje |
|---|---|---|
| `scanf("%d", notas[0])` | `AMPERSAND_FALTA` | "A `notas[0]` le falta el `&` adelante": no explica por qué (los punteros vienen después). |
| `printf("%d", &notas[0])` | `AMPERSAND_DE_MAS` | `printf` muestra el valor, no el lugar. |
| `scanf("%d", &notas)`, `printf("%d", notas)` | `ARREGLO_SIN_POSICION` | Hay que decir cuál posición. |
| `%d` con un `float`, `%f` con un `int`, `%lf` con un `float` | `FORMATO_NO_CORRESPONDE_AL_TIPO` | Dice cuál es el formato del tipo. |
| más (o menos) conversiones que valores | `FORMATO_CANTIDAD_DISTINTA` | Tiene que haber uno por cada `%`. |
| no lee, o no muestra | `LECTURA_FALTA`, `MUESTRA_FALTA` | Pide usar `scanf` o `printf`. |
| lee más datos de los que se escriben | `LECTURA_DE_MAS` | Dice cuántos son. |
| muestra otros números, o en otro orden | `MUESTRA_DISTINTA` | Dice lo que muestra "cuando debería mostrar" tal cosa; si es un solo valor, de qué posición salió ("lo que hay en la posición 3 de `notas`"). |
| `notas[6]` en 5 posiciones | `INDICE_FUERA_DE_RANGO` | "`notas` tiene 5 posiciones, numeradas de 0 a 4: la posición 6 no existe." En un ciclo: "se llega a la posición 6, que no existe". |
| el número escrito en el programa | `MUESTRA_SIN_EL_ARREGLO` | Tiene que salir del arreglo. |
| otro mensaje | `TEXTO_DISTINTO` | Dice el mensaje que se pide. |

**Acumular y contar** (serie "Acumular y contar"): la misma regla `ejecuta`
con `"casos"`: el código se ejecuta una vez por cada caso, con otros valores
para los arreglos de una dimensión, y se compara lo que dio.

- `{ "ejecuta": { "casos": [ { "datos": { "ventas": [5, 3, 8] }, "queda": { "total": 16 } }, { "datos": { "notas": [7, 4] }, "muestra": [70] } ], "conCiclo": true, "limite": true } }`.
  `"datos"` reemplaza los valores con que se declara el arreglo (el mismo
  tamaño); `"queda"` es el valor final de cada variable; `"muestra"`, la
  secuencia de números que se muestra. El alumno ve un solo arreglo (el del
  `dado`) y su código se prueba con los otros: no vale escribir el resultado a
  mano. El primer caso lleva los valores del `dado`.
- El intérprete sabe el cambio de tipo (`(float) suma`) y que una cuenta entre
  dos enteros da un entero.

| Respuesta | Código | Mensaje |
|---|---|---|
| el valor distinto | `RESULTADO_VALOR_DISTINTO` | "Con `ventas` valiendo `5`, `3` y `8`, `total` termina valiendo `X` y debería valer `Y`." Todo número que es valor de una variable va entre acentos graves, con "y" antes del último. |
| una variable que no llega a recibir un valor | `RESULTADO_VARIABLE_SIN_VALOR` | Dice cuánto debería valer. |
| se usa sin darle valor antes | `VARIABLE_SIN_VALOR` | Hay que dárselo antes. |
| `total = 0;` adentro del ciclo | `ACUMULADOR_REINICIADO` | Se vuelve a poner en cada vuelta; esa línea va antes del ciclo. |
| `total = ventas[i];` en lugar de sumar | `ACUMULADOR_SE_PISA` | Se reemplaza el valor anterior en lugar de agregarle el nuevo. |
| `suma / cantidad` en un `float` | `DIVISION_ENTERA` | Dividir dos enteros da un entero; alguno tiene que ser decimal. |

**Buscar** (serie "Buscar en un arreglo"): la misma regla con `casos`, y tres
opciones más:

- `"busca": true` en la regla: no es una acumulación, así que no se buscan
  `ACUMULADOR_REINICIADO` ni `ACUMULADOR_SE_PISA`.
- `"extremo": true`: el resultado (el mayor, el menor) tiene que ser uno de los
  valores del arreglo. Si no, `EXTREMO_FUERA_DEL_ARREGLO`: el valor con que se
  empieza tiene que ser uno del arreglo.
- `"sinCortar": 4` en un caso: lo que queda si la búsqueda sigue después de
  encontrarlo (la última posición). Si el resultado es ese,
  `BUSQUEDA_SIN_CORTAR`. El mensaje no nombra `break`: el curso no lo usa, y
  `while (i < n && v[i] != x)` corta igual. `break` se acepta si lo escriben.

Los casos se eligen para pisar los errores típicos: valores repetidos (la
primera y la última posición), todos negativos (el mayor que empieza en cero),
todos positivos (el menor que empieza en cero) y un único elemento que falla,
primero, del medio o último (la bandera que vuelve a subir).

**Tamaño físico y lógico** (serie "Tamaño físico y tamaño lógico"): la misma
regla con `casos`, y estas ampliaciones:

- `"entrada"` en un caso: los datos que escribe el usuario en ese caso (si no,
  vale la de la regla). Sirve para leer hasta un `-1`: un caso con el `-1` al
  medio, uno sin `-1` que llena el arreglo y uno con más datos que lugar.
- `"datos"` también cambia el valor con que empieza una variable suelta
  (`{ "cantidad": 10 }`), y en un arreglo definido sin tamaño
  (`int notas[] = {...}`) la cantidad de valores: así no vale escribir el
  tamaño a mano.
- `"queda"` con una lista compara las primeras posiciones de un arreglo.
- `"centinela": -1` en la regla: el dato que marca el final. Si la cantidad
  termina valiendo una más, `CENTINELA_CONTADO`; si el programa sigue leyendo
  después, `LECTURA_DE_MAS` con un mensaje propio.
- El intérprete sabe `sizeof` de un tipo, de un arreglo y de un elemento
  (`char` 1, `short` 2, `int` y `float` 4, `long` y `double` 8), y una división
  o un resto por cero es `DIVISION_POR_CERO` (el mensaje dice con qué valores).
- Cuando falla un caso, los mensajes de posición que no existe, variable sin
  valor y ciclo que no termina empiezan con "Con `notas` valiendo …".

**Tablas** (serie "Tablas"): la regla `variable` con `valores` matriciales
define la tabla, y `ejecuta` con `casos` corrige el acceso a un elemento:

- `"datos"` y `"queda"` aceptan una lista de listas para una tabla (con la
  misma forma que la tabla declarada). Los mensajes nombran la posición con
  sus dos índices (`notas[2][1]`), y una fila de la tabla se escribe como en el
  código: "Con `notas` valiendo `{5, 8, 1, 4}`, `{0, 2, 9, 6}` y `{3, 7, 4, 8}`".
- Una fila o una columna que no existe dice "`notas` tiene 3 filas, numeradas
  de 0 a 2: la fila 3 no existe" (o "columnas"), igual que la revisión de los
  números escritos.

**Recorrer una tabla** (serie "Recorrer una tabla"): la misma regla `ejecuta`
con `casos`, para ciclos anidados:

- `"muestraEnFilas": [[120, 85], [175, 90]]` en un caso: lo que se muestra,
  fila por fila. El intérprete anota los números que salen en cada renglón
  (cada `\n` cierra uno) y se comparan renglón por renglón, sin mirar
  separadores ni textos agregados. Si los valores son los de la tabla pero no
  van en sus renglones, `TABLA_SIN_RENGLONES` (todo en uno, o uno por renglón);
  si no, `MUESTRA_DISTINTA` con las filas que muestra y las que debería.
- `"acumulado": { "totales": [505, 1125, 1600] }` en un caso: lo que queda en
  un arreglo si el acumulador no vuelve a cero en cada fila
  (`ACUMULADOR_SIN_REINICIAR_POR_FILA`).
- `"cambiadas": { "totales": [505, 620, 475] }` en un caso: lo que queda si la
  fila y la columna están cambiadas (`FILAS_Y_COLUMNAS_CAMBIADAS`). Con
  `[j][i]` en una tabla que no es cuadrada ya es "la fila N no existe".
- `"extremo"` ahora puede ser el nombre de la variable que tiene que ser uno de
  los valores de la tabla (`"extremo": "mayor"`), para que `fila` y `columna`
  no se comparen con los valores del arreglo.
- `sizeof(t[0])` es lo que ocupa una fila y `sizeof(t[0][0])`, un elemento: con
  eso se calculan las filas y las columnas. En `int t[][3]` la cantidad de
  columnas es parte de la declaración, así que las pruebas solo cambian las
  filas.

**Más de dos dimensiones** (serie "Más de dos dimensiones", el paso previo a las
tablas de cadenas): los casos de `ejecuta` aceptan listas anidadas de cualquier
profundidad en `datos`, `queda` y `muestraEnFilas`. Dos cosas propias:

- `{ "variable": { "tipo": "entero", "arreglo": { "tamano": [3, 30, 4], "unidades": ["cursos", "alumnos", "parciales"] } } }`:
  un arreglo numérico de tres dimensiones con el tamaño justo. `"unidades"`
  nombra cada corchete: "`notas` puede guardar 20 alumnos y hay que guardar
  30", "entre los primeros corchetes va la cantidad de cursos". Sin ella, los
  mensajes dicen "filas" y "columnas". Con otra cantidad de dimensiones dice
  cuáles pide: "un arreglo de tres dimensiones: una para los cursos, otra para
  los alumnos y otra para los parciales".
- Un índice que no existe en tres dimensiones dice "la posición N", en
  cualquier nivel: "fila" y "columna" son de las tablas.

**El dibujo y la salida, en las consignas que recorren una tabla.** Una consigna
que no define el arreglo (lo recorre, lo suma) puede llevar su propio dibujo:

```json
"dibujo": {
  "titulo": "La tabla `ventas`:",
  "valores": [[120, 85, 240, 60], [175, 90, 310, 45]],
  "filas": "sucursales", "columnas": "días",
  "resaltar": "diagonal",
  "arreglo": { "nombre": "totales", "valores": [505, 620, 475], "vertical": true }
},
"salida": "120 85 240 60\n175 90 310 45"
```

`filas` es el nombre de las filas, en vertical a la izquierda, y `columnas` el de
las columnas, arriba; `resaltar: "diagonal"` pinta de fondo la diagonal
principal; `arreglo` es el resultado que tiene que quedar, aparte de la tabla
y como cualquier arreglo (índices propios, bordes enteros): vertical, a la
altura de cada fila y con un espacio, con `"vertical": true`, o debajo con su
título. Si `valores` es una lista de tablas (tres dimensiones) se dibuja cada
una como `notas[0]`, `notas[1]`, con `"planos": "notas"`. `salida` es lo que tiene que mostrar el
programa, en un recuadro de consola, con su título "Así tiene que verse la
salida".

**Recorrer toda la tabla** (`"recorre": "tabla"` en la regla `ejecuta`, o
`{ "notas": ["el curso", "el alumno", "el parcial"] }` en tres dimensiones): el
intérprete anota qué filas y columnas se tocaron, y si el ciclo no llega a
todas es `RECORRIDO_INCOMPLETO`: "`tabla` tiene 4 filas y el ciclo no llega a
recorrerlas todas" (sin decir dónde se detiene: con `i = 1` y con `i < 2` el
"dónde" confunde). Se revisa antes que el valor.
Si el ciclo se pasa, "`tabla` tiene 4 filas, numeradas de 0 a 3, y el ciclo
llega hasta la fila 4, que no existe".

`"recorre"` sirve también para un arreglo de una dimensión y para uno de
estructuras (`{ "alumnos.promedio": ["el alumno"] }`: vale tocar cualquiera de
sus campos, y se dice `alumnos`), y se revisa también cuando la consigna corre
el código una sola vez (con `entrada`). Todas las consignas que recorren un
arreglo entero lo llevan, menos las que cortan a propósito (`busca`) y las que
muestran una parte (un solo curso). Si el ciclo ni toca un arreglo de una
dimensión, no es `RECORRIDO_INCOMPLETO`: lo dicen mejor los errores que siguen
(`MUESTRA_FALTA`, `MUESTRA_SIN_EL_ARREGLO`, `RESULTADO_VALOR_DISTINTO`).

**Un arreglo a medio cargar** (`"recorreHasta": { "letras": "cantidad" }`): el
ciclo tiene que leer las primeras `cantidad` posiciones, ni una menos
(`RECORRIDO_INCOMPLETO`) ni una más (`RECORRIDO_SE_PASA`: "el ciclo llega hasta
la posición 9 de `notas`, pero solo hay 4 cargadas"). La cantidad sale de los
datos del caso o del valor de esa variable. Cuenta lo que el programa *lee*, no
lo que escribió el código que da la consigna.

**Un nombre que no está declarado** (`MULTIPLICADOS` por `MULTIPLICANDOS`) es
el error `NOMBRE_NO_DECLARADO`, con "¿Quiso decir…?" si hay uno parecido, en
todas las series que se corrigen siguiendo el código. Los nombres de la
biblioteca (`NULL`, `EOF`, `stdin`…) no lo son.

**Los mensajes con salida de consola**: una tabla que no va en sus renglones o
con otros valores muestra lo que sacó el programa en un recuadro (campo
`bloques` del diagnóstico). Con los valores que el alumno ve en la consigna
(`"visible": true` en el primer caso) no se repite "Con `ventas` valiendo…" ni
lo que debería mostrar, que ya tiene arriba; con otros valores se muestran los
dos recuadros, "El programa muestra" y "Debería mostrar".

Un cuestionario puede agregar una suposición al enunciado ("y suponiendo que
cada `int` ocupa 4 bytes"), como el "si usted escribe" de los que leen.

Los errores de posición que ya existen (`INDICE_FUERA_DE_RANGO`,
`RESULTADO_POSICION_SIN_VALOR`, `RESULTADO_VALOR_DISTINTO`) valen también acá. La
`cabecera` de esa serie trae el `#include <stdio.h>`: no se ve en las consignas
de sentencias, pero sí en los programas de los cuestionarios.

Los nombres de variable de una sola letra se dejan para los índices (`i`, `j`),
los tamaños (`n`) y algún uso particular: en el resto, un nombre que diga qué
guarda (`dato`, `valores`, `resultado`) hace más fácil seguir el código.

Una opción de un cuestionario puede no llevar `valor` (solo `texto`: "No se
puede saber"); no se escribe `"valor": "undefined"`, que no es un valor de C. Un cuestionario
que continúa puede llevar `"codigo": ""`: muestra solo el programa que dejaron
las consignas anteriores, con las respuestas del alumno, y pregunta por él.

Para leer y mostrar una cadena hay tres reglas propias (grupo Cadenas, serie "Leer y mostrar una cadena"):

- `{ "lee": { "destino": "$N", "formato": "palabra" } }`: leer del teclado
  el texto de una variable o de una posición (`"curso[0]"`). `"palabra"` es
  `scanf` con `%s`; `"linea"` es hasta el Enter, con sus espacios: `gets`,
  `fgets` o `scanf` con `%[^\n]`.
- `{ "muestra": { "destino": "$N", "formato": "Hola, %s", "despuesDeLeer": true } }`:
  mostrarla con `printf` (un `%s` por cada valor, con su formato) o `puts`.
  `"formato"` pide ese texto (el `\n` del final no cuenta) y `puts` no vale
  entonces; `"despuesDeLeer"` pide que haya una lectura antes. Con un formato
  de la forma `texto%s` vale también el texto en un `printf` y el nombre en la
  llamada que sigue (`puts(nombre)` o `printf("%s", nombre)`), sin mejora: en
  pantalla es lo mismo. El texto tiene que ser justo ese, sin salto de línea
  en medio, y el saludo va antes que el nombre.
- `{ "limpiaEntrada": true }`: entre un `scanf` y un `gets` o `fgets` tiene
  que haber algo que descarte el Enter que quedó sin leer.

Y un `ciclo` con `"filasDe"` puede llevar `"lee": "palabra"`, que en lugar de
vaciar pide leer en `curso[i]` en cada vuelta.

| Respuesta | Código | Mensaje |
|---|---|---|
| `scanf("%s", &nombre)` | `ARGUMENTO_CON_AMPERSAND` | Le sobra el `&`; no explica por qué. |
| `scanf("%s", nombre)` | `LECTURA_SIN_LIMITE` (mejora, con `claridad`) | Dice el límite justo para esa variable (`%25s`). |
| `scanf("%26s", nombre)` con lugar para 25 letras | `LECTURA_SIN_LUGAR_PARA_FIN` | Falta el lugar del `'\0'`. |
| `scanf("%d", nombre)`, `printf("%d", nombre)` | `FORMATO_NO_ES_TEXTO` | Cada tipo de dato tiene su formato. |
| `scanf("%s", nombre)` donde se pide la línea | `LECTURA_CORTA_EN_ESPACIO` | `%s` se detiene en el espacio; nombra `gets`. |
| `gets(nombre)` | `USO_DE_GETS` (nota, una vez por serie) | "Su respuesta es correcta. Solo una advertencia…": sirve para practicar, no para programas reales; nombra `fgets` sin mostrar cómo. La respuesta sigue siendo excelente. |
| `scanf` en `nombre` y después `strcpy(curso[0], nombre)` | `LECTURA_CON_INTERMEDIA` (mejora, con `claridad`) | Se puede leer directo en la posición. |
| ídem, con `nombre` más grande que cada texto de `curso` | `LECTURA_MAS_GRANDE_QUE_LA_POSICION` | Dice los dos tamaños. |
| ídem, sin copiar | `LECTURA_FALTA_COPIAR` | Lo leído queda en `nombre`. |
| `fgets(nombre, 100, stdin)` con lugar para 26 | `LECTURA_SIN_LUGAR` | Lo que sobra pisa la memoria. |
| `printf("nombre")`, `printf(nombre)` | `MUESTRA_TEXTO_FIJO`, `PRINTF_SIN_FORMATO` | Falta el `%s`; o el primer argumento es el formato. |
| mostrar antes de leer | `MUESTRA_ANTES_DE_LEER` | Todavía no tiene el texto. |
| `scanf("%d", &x); gets(s);` | `FALTA_LIMPIAR_ENTRADA` | Queda el Enter sin leer y `s` queda vacío. |
| `while (getchar() != '\n');` | (nada) | Es la forma que anda en cualquier plataforma. |
| `getchar();` | `GETCHAR_UN_SOLO_CARACTER` (mejora, siempre) | Alcanza si no se escribió nada más antes del Enter. |
| `fflush(stdin);` | `FFLUSH_ENTRADA` (mejora, siempre) | Depende del compilador; propone el ciclo. |
| el ciclo después de `gets`, con `==` o sin mirar el Enter | `LIMPIEZA_DESPUES`, `LIMPIEZA_AL_REVES`, `LIMPIEZA_SIN_ENTER` | Qué falla del ciclo. |

`USO_DE_GETS` es una **nota** y no una mejora (ver "Buenas prácticas"): no quita
lo excelente, porque `gets` es lo simple para quien recién empieza. Por eso la
`referencia` puede usarlo. Si lo que se lee tiene que ir a una posición de un
arreglo, vale leer en una variable y copiarla con `strcpy`, siempre que entre.

Un texto entre comillas dobles con el fin escrito de más (`"Hola\0"`) es el mismo
texto: vale, con la mejora `FIN_EN_EL_TEXTO` (el compilador ya lo agrega). Vale
igual en `strcpy`, `strcmp` y en un arreglo de cadenas. Entre comillas simples
(`'Hola'`) es un error con su mensaje (`CADENA_CON_COMILLAS_SIMPLES`).

Para cualquier consigna, y sin pedirlo: una posición que no existe
(`nombres[30]` en un arreglo de 30 textos, `INDICE_FUERA_DE_RANGO`) y un texto
asignado a un carácter (`ELEMENTO_ENTRE_COMILLAS_DOBLES`) son errores. Y una
dimensión puede ser una cuenta sencilla (`MAX + 1`, `10 + 1`).

**Los mensajes dicen qué parte de la posición está mal**, cuando los índices
son números escritos (si no, queda el mensaje general):

| Respuesta | Código | Mensaje |
|---|---|---|
| `nombres[0] = 'L'; nombres[1] = 'u'; ...` | `ELEMENTOS_COMO_UNA_SOLA_CADENA` | Una vez: `nombres` guarda varias cadenas y hacen falta dos índices. |
| `nombres[i] = '\0';` | `ASIGNACION_CARACTER_A_CADENA` | Una cadena completa no recibe un carácter; con `'\0'`, recuerda que va en la primera posición. |
| el texto en `nombres[2][k]` en lugar de `[1]` | `ELEMENTOS_OTRA_POSICION` | Dice dónde está (y si el texto está bien escrito). |
| `datos[0][0][k]` en lugar de `datos[1][0][k]` | `ELEMENTOS_FILA_DISTINTA`, `_COLUMNA_DISTINTA`, `_FILA_Y_COLUMNA_DISTINTAS` | Cuál de las dos no es. |
| `strcpy(datos[2], ...)` | `ARGUMENTO_FALTA_INDICE` | Es un arreglo de cadenas: falta el segundo índice. |
| `strcpy(datos[2][1], ...)` | `ARGUMENTO_FILA_DISTINTA`, `_COLUMNA_DISTINTA`, `_FILA_Y_COLUMNA_DISTINTAS` (`ARGUMENTO_OTRA_POSICION` con un solo índice) | Cuál no es. Una cuenta (`1 + 1`) o una constante se evalúan. |
| `strcpy(datos[i][1], ...)` | `ARGUMENTO_POSICION_CON_VARIABLE` | `i` no es un número: la consigna pide una posición concreta. |
| `strcpy("Perez", datos[2][1])` | `ARGUMENTOS_EN_OTRO_ORDEN` | El orden se dice primero, aunque la celda tampoco sea la pedida. |

Si la posición escrita es justo la que sigue a la pedida (se contó desde 1),
el mensaje agrega que las posiciones se numeran desde 0. Lo repetido en varias
líneas se dice una vez ("lo mismo ocurre en las otras 4 asignaciones").

### Uniones

Grupo "Uniones" (`uniones-declarar.json`, `uniones-etiqueta.json`).

- **Una unión es una estructura marcada.** El modelo la guarda en
  `modelo.structs` con `union: true`, y el tipo de una variable lleva
  `union: true`: por eso las reglas `variable`, `alias` y `campo` andan sin
  cambios. Lo que se distingue es la palabra: una `struct` donde se pide una
  `union` (o al revés) es `UNION_FALTA` / `STRUCT_FALTA` con el aviso de que
  se declara con la otra palabra.
- **Regla `union`**: igual que `struct`, con `campos` (en los mensajes son
  "miembros"). `UNION_FALTA`, `UNION_SIN_NOMBRE`, y los de los campos
  (`CAMPO_FALTA`, `CAMPO_NOMBRE`, `CAMPO_TIPO`, `CAMPO_DE_MAS`). Un campo de una
  estructura que es una unión se pide con `{ "nombre": "medida", "tipo":
  "union", "de": "TMedida" }`.
- **Nombres**: `Medida unaMedida;` y `struct Medida unaMedida;` (cuando
  `Medida` es una unión) dicen que es una unión y con qué palabra se nombra
  (`TIPO_DESCONOCIDO`). Una unión entera donde va un número es
  `CAMPO_ES_UNA_ESTRUCTURA`, dicho con "unión".
- **`campo` con `valor`**: `{ "nombre": "real", "tipo": "real", "valor": "36.5" }`
  fija el valor que se guarda cuando la consigna no tiene ficha (la unión no
  tiene ficha). El mensaje dice "no es el que pide la consigna". La regla de
  un camino (`lectura.medida`) no se queja de los campos de la variable de
  afuera (`lectura.tipo`), ni al revés.
- **El simulador comparte el lugar**: guardar en un miembro deja sin valor a
  los otros. Leer uno de esos es **`UNION_MIEMBRO_NO_VIGENTE`** ("lo último que
  se guardó fue en `real`"), distinto de `VARIABLE_SIN_VALOR` (nadie guardó
  nada). `sizeof` de una unión (su tipo o una variable) es lo del miembro más
  grande; el de una estructura no se sigue (depende de la máquina).
- **Valores de prueba de una unión en un arreglo**: en cada posición solo uno
  de los miembros trae valor y los demás `null`:
  `"lecturas.medida.real": [36.5, null, 18.5]`,
  `"lecturas.medida.entero": [null, 7, null]`. Con eso se sabe cuál es el
  vigente en cada una, y leer otro es `UNION_MIEMBRO_NO_VIGENTE`. Si la
  prueba da un miembro, el código dado no guarda en los otros del mismo
  grupo (no pisa el valor de prueba).
- **Dibujo de una unión**: `"dibujo": { "titulo": "...", "union": { "nombre":
  "lectura", "miembros": ["entero", "real", "letra"], "vigente": "real",
  "valor": "36.5" } }`. Un solo lugar con los nombres de los miembros arriba y el
  vigente marcado; sin `valor`, el lugar queda vacío.

### Funciones

Grupo "Funciones y ámbito" (oculto hasta habilitarlo). El orden sigue una
cadena de necesidades: cada tema nace de un problema del anterior.

1. `funciones-definir.json`: funciones sin retorno (definir, llamar, prototipo).
2. `funciones-variables.json`: las variables de una función nacen y mueren en
   cada llamada.
3. `funciones-ambito.json`: ámbito de una variable (una función, unas llaves).
4. `funciones-globales.json`: las globales, la salida tentadora, y por qué
   conviene evitarlas.
5. `funciones-parametros.json`: parámetros por valor (la llamada asigna el
   argumento al parámetro, y por eso es una copia).
6. `funciones-parametros-compuestos.json`: estructuras (se copian), y
   arreglos, cadenas y tablas (no se copian), solo para mostrar.
7. `funciones-devolver.json`: funciones con retorno (la llamada vale lo que
   devuelve; mostrar frente a devolver; el tipo de retorno trunca).
8. `funciones-devolver-estructura.json`: devolver una estructura (`leerAlumno`)
   y que un arreglo no se devuelve.
9. `funciones-varios-valores.json`: una función devuelve un solo valor (la coma
   de `return a, b;`), y una estructura agrupa varios.

Los parámetros por referencia están en el grupo Punteros (oculto), en
`punteros-referencia.json` (serie 3). `punteros-arreglos.json` (el cuestionario
del `sizeof` de un arreglo recibido) es por ahora una serie provisoria del mismo
grupo.

El plan de la reestructuración está en la memoria del proyecto
(`funciones-ambito-flujo`).

- **Regla `global`**: `{ "global": { "nombre": "veces", "tipo": "entero" } }`. La
  consigna pide declarar una variable global: `GLOBAL_FALTA`, y
  `GLOBAL_DENTRO_DE_FUNCION` si la declaró adentro de una función (el mensaje
  explica que desaparece al terminar). Si la declaró sin valor inicial es
  correcto (una global empieza en `0`), pero sale una **nota** `GLOBAL_SIN_VALOR_INICIAL`
  que aconseja escribir `= 0`.
- **Parámetros de la regla `funcion`**: además de `entero`, `real` y `caracter`,
  `{ "tipo": "estructura" }` (una estructura por valor, no unión) y
  `{ "tipo": "entero", "arreglo": true, "dimensiones": 2 }` (una tabla; sin
  `dimensiones`, un arreglo cualquiera). Una cadena es un arreglo de `caracter`.
- **Probar una función con datos compuestos**: el caso de `ejecuta` puede traer
  `antes` (declaraciones escritas, p. ej. `"TFecha f;"`, cuyos campos salen de
  `datos` con `"f.dia": 10`), un arreglo o una tabla en `datos` (una lista de
  listas) y un **texto** (`"datos": { "texto": "Ana" }`, que es una cadena con su
  `'\0'`; ojo: un texto de una sola letra se toma como carácter, así que las
  pruebas usan al menos dos).
- **El simulador copia las estructuras** que se pasan por valor, y un arreglo o
  una tabla recibidos son los mismos. También sigue la copia de una estructura en
  otra (`a = b;`), una función que **devuelve** una estructura (`return r;`) y
  declarar con lo que devuelve (`TDivision r = dividir(17, 5);`).
- **Retorno de enumerado**: `"retorna": "enumerado"`, y en los casos
  `"devuelve": "VERDADERO"` se compara con lo que vale ese enumerador en el
  enumerado del alumno.
- **`printf` con `%s`**: el simulador muestra una cadena (un arreglo de
  caracteres, hasta su `' '`) o un texto escrito.
- **`ARGUMENTO_NUMERO`**: la regla `llamada` pide un número escrito en la llamada
  (`"21"`) y el alumno pasó una variable u otro número.
- **Retorno de estructura**: `{ "funcion": { "retorna": "estructura", ... } }` pide
  una estructura (no una unión), y el caso de `ejecuta` lo comprueba **campo por
  campo**: `{ "llama": "$D(17, 5)", "devuelve": { "cociente": 3, "resto": 2 } }`
  (`DEVUELVE_DISTINTO`; `DEVUELVE_CAMPO_FALTA` si la estructura no tiene el campo
  y `DEVUELVE_CAMPO_SIN_VALOR` si no llega a tener valor). Un campo de texto no
  se sigue en el simulador, así que las estructuras de las consignas son de
  números.
- **`DEVUELVE_EN_VEZ_DE_MOSTRAR`** (la consigna pide una función `void` y el
  alumno la declara con `return`) y la pista de la división entera en
  `DEVUELVE_DISTINTO`.
- **Las globales empiezan en `0`** en el simulador, como en C, y un dato de
  prueba (`datos`) sobre una global le da su valor inicial en lugar de declarar
  otra variable adentro de la prueba.
- **La respuesta antes de `main`**: si la consigna trae `dadoEnMain` (o
  `despues`) y su respuesta va afuera, la respuesta se arma **arriba de
  `main`**, como se le muestra, para que `main` pueda usar lo que el alumno
  escribe.

- **`MUESTRA_EN_VEZ_DE_DEVOLVER`**: si la consigna pide que la función devuelva
  un valor y el alumno la declara `void` y la muestra con `printf`, el mensaje
  dice que el resultado se entrega con `return` y lo usa quien llama.
- **Código dado alrededor de la respuesta**: una consigna puede traer
  `archivoDado` (código de afuera de `main` que ve solo ella, por ejemplo una
  función ya hecha, para no depender de cómo resolvió la anterior),
  `dadoEnMain` (código dado dentro de `main` cuando su respuesta va afuera) y
  `despues` (código de afuera que va **después** de `main`). Con `despues`, la
  respuesta va **arriba de todo**, antes de `main`: así se ve por qué hace
  falta un prototipo.
- **Argumentos de la regla `llamada`**: además de nombres, textos y campos,
  aceptan números (`"21"`) y variables con `&` (`"&contador"`).

- **El modelo** (`modelo.funciones`) guarda cada función definida y cada
  prototipo: nombre, tipo que devuelve, parámetros (nombre, tipo, `arreglo`,
  `punteros`) y cada `return` (con o sin valor).
- **Regla `funcion`**: `{ "funcion": { "retorna": "entero" | "real" |
  "caracter" | "void", "parametros": [{ "tipo": "entero", "referencia": true }],
  "capturar": "F" } }`. Acepta **cualquier nombre** (con `nombre` se pide uno) y
  captura el que el alumno puso, para usarlo después como `$F`. Códigos:
  `FUNCION_FALTA`, `FUNCION_TIPO_RETORNO`, `PARAMETROS_CANTIDAD`,
  `PARAMETRO_TIPO`, `PARAMETRO_REFERENCIA_FALTA` (el que modifica lo de afuera
  y no lleva `*`), `PARAMETRO_ASTERISCO_DE_MAS`, `RETORNO_FALTA`,
  `RETORNO_EN_VOID`. Un parámetro `"arreglo": true` es `v[]` o con `*`.
- **Regla `prototipo`**: `{ "prototipo": { "de": "$F" } }`. `PROTOTIPO_FALTA`,
  `PROTOTIPO_NOMBRE`, `PROTOTIPO_NO_COINCIDE` (el tipo o los parámetros).
- **Probar una función**: un caso de `ejecuta` con `llama` y `devuelve`:
  `{ "llama": "$F(3, 4)", "devuelve": 7 }`. El corrector arma una función
  aparte (`__prueba`) que declara las variables de `datos` y hace la llamada;
  el resultado se compara con `devuelve` (`DEVUELVE_DISTINTO`) y las variables
  con `queda`, así que sirve también para los parámetros por referencia:
  `{ "datos": { "a": 3, "b": 8 }, "llama": "$I(&a, &b)", "queda": { "a": 8, "b": 3 } }`.
  Con `salida` se comprueba lo que muestra la función.
- **El simulador** sigue las funciones del programa: ámbito propio, parámetros
  por valor (una copia), `return`, recursión (con tope) y variables globales.
  Un arreglo pasado es el mismo arreglo. Sabe un **subconjunto mínimo de
  punteros**: `&variable` (o `&arreglo[i]`, también con un arreglo de estructuras: `&cuentas[i]`,
  que apunta a ese elemento) al llamar, `*p` como argumento de una estructura por valor
  (`pertenece(*c, x)`: se pasa una copia), un campo que es un arreglo de enumerados
  (`TBool presente[TAM]` dentro de una estructura: se sigue como uno de enteros), **cadenas**
  (`char s[20] = "hola"`, `strcpy`, `strcmp`, `strncmp`, `strlen`, `scanf("%s", s)`, `gets(s)`, una cadena
  como argumento: variable, campo de una estructura, fila de una tabla de cadenas o texto escrito; en
  `entrada` cada dato de texto es una palabra (o una línea, para `gets`); `==` entre dos cadenas compara
  direcciones, como en C; `nombre = otro` es el error `CADENA_COPIADA_CON_IGUAL`; copiar un texto que no
  entra se sale del arreglo), el `%ld` de un `long` y el `%lu` de un `unsigned long` (cada uno con el formato del otro, o con `%d`, es `FORMATO_NO_CORRESPONDE_AL_TIPO`), un parámetro declarado con
  `*` y `*x` adentro; nada de aritmética de punteros. Entra por `practica`
  (o `main`); las funciones se conocen aunque estén definidas después.
- **Errores de la receta `&` / `*`**, todos con la fórmula completa
  ("`&` al llamarla, `*` en la declaración del parámetro y `*` cada vez que se
  lo usa adentro"): `LLAMADA_SIN_AMPERSAND`, `LLAMADA_CON_AMPERSAND` (el
  parámetro no lleva `*`), `PARAMETRO_SIN_ASTERISCO_AL_USARLO` (`x = 5;` en vez
  de `*x = 5;`) y `ASTERISCO_DE_MAS`. Los mensajes no nombran el concepto de
  puntero.
- **Otros**: `LLAMADA_ARGUMENTOS_CANTIDAD`, `FUNCION_SIN_RETORNO` (se usa el
  valor de una función que no devuelve nada), `VOID_COMO_VALOR`,
  `FUNCION_NO_DECLARADA` y `LLAMADA_ANTES_DE_DEFINIR` (sin prototipo antes).
  Estos dos solo cuando el programa define funciones propias.
- **La regla `llamada`** acepta `"funcion": "$F"`.

### Ámbito de las variables

Las series de ámbito (2, 3 y 4 de "Funciones y ámbito") son casi todo
cuestionarios (predecir qué muestra o si compila) y unas pocas consignas de
código.

- **El simulador tiene ámbito de bloque**: lo declarado entre llaves, o en el
  encabezado de un `for`, desaparece al terminar el bloque, y una variable de
  adentro con el mismo nombre tapa a la de afuera.
- **`NOMBRE_FUERA_DE_ALCANCE`**: un nombre declarado más arriba pero en un lugar
  que ya no existe. Si es de otra función, el mensaje dice que es local de esa
  función y que lo que otra necesita le llega por parámetros y `return`; si es de
  un bloque que terminó, que hay que declararla antes del bloque.
  **`NOMBRE_USADO_ANTES`**: se usa antes de declararla.
- **Regla `sinGlobales`**: `{ "sinGlobales": true }`. Error `GLOBAL_DE_MAS` si lo
  que escribió el alumno declara una variable afuera de las funciones.
- **Código dado de la consigna**: se usan `archivoDado`, `ejemplo` y `salida`
  (ver las series de funciones).

### Punteros

El grupo Punteros (oculto por ahora) empieza con dos series: "Dónde vive una
variable" (`punteros-direcciones`, solo cuestionarios) y "Variables puntero"
(`punteros-variables`).

- **Figura de memoria**: `"dibujo": { "titulo": "...", "memoria": [...] }`. Cada
  celda es una variable: `{ "nombre": "x", "valor": 5 }`, o un puntero
  `{ "nombre": "p", "puntero": true, "apunta": "x" }`. Las direcciones son
  inventadas y fijas: empiezan en 1000 (`"desde"` las cambia) y avanzan lo que
  ocupa cada tipo (`int` y `float` 4, `char` 1, `double` 8, un puntero 8; con
  `"tipo"` en la celda se cambia, y `"direccion"` fija una). Un puntero que
  `apunta` guarda la dirección de su destino y lleva una flecha. Un `valor` null
  se dibuja como `?` (sin valor todavía). Las direcciones salen de
  `celdasDeMemoria` (`js/enunciado.js`), que se puede probar sola.
- **Regla `puntero`**: `{ "puntero": { "tipo": "entero", "nombre": "p", "capturar": "P" } }`.
  Pide una variable declarada con un `*` (`int *p;`, con o sin valor inicial).
  `PUNTERO_FALTA`, `PUNTERO_FALTA_ASTERISCO` (declaró una variable común),
  `PUNTERO_NOMBRE`, `PUNTERO_UN_SOLO_ASTERISCO` (pidió `b` y declaró `int *a, b;`:
  el `*` vale solo para el nombre que tiene al lado) y `PUNTERO_TIPO` (apunta a otro
  tipo del pedido). A quién
  apunta no se mira acá: lo dice el caso de `ejecuta`.
- **Caso `apunta`**: en `ejecuta`, `{ "apunta": { "$P": "n" } }` pide que `P`
  termine apuntando a `n`. `PUNTERO_SIN_APUNTAR` y `PUNTERO_APUNTA_A_OTRO`.
- **Regla `usaContenido`**: `{ "usaContenido": { "de": "p", "para": "mostrar el valor de n" } }`.
  Exige un `*p` (o `*(p + 2)`: cuenta cualquier nombre que esté después del `*`)
  en lo que escribió el alumno (`CONTENIDO_FALTA`), para las consignas que piden
  llegar a la variable "a través del puntero". Va después de `ejecuta`, y no
  dice nada si ya hay otro error.
- **Regla `avanza`**: `{ "avanza": { "de": "p", "para": "recorrer el arreglo" } }`.
  Exige que el puntero avance (`p++`, `p--`, `p += 1`; `AVANCE_FALTA`). Con
  `"de": "*"`, cualquier variable o parámetro puntero.
- **El simulador** sigue variables puntero (`int *p;`, `int *p = &n;`,
  `p = &n;`, `q = p;`, `NULL`), `*p` para leer y escribir, y pasarlas a una
  función. El nombre de un arreglo vale la dirección de su primer elemento
  (`p = v;`) y se siguen `p + k`, `p - k`, `*(p + k)`, `p[k]`, `p++`, `p--`,
  `p += k`, `*p++` y `&v[k]`; un puntero corrido fuera del arreglo da
  `INDICE_FUERA_DE_RANGO` al leerlo o escribirlo (una posición después del
  final se puede tener, no leer). Un arreglo recibido por una función es una
  dirección: `sizeof(v)` da `8`. Quedan "sin verificar" la resta y la
  comparación entre punteros y las cuentas con punteros fuera de un arreglo.
  Errores: `PUNTERO_SIN_ASTERISCO` (`printf("%d", p)`),
  `PUNTERO_SIN_AMPERSAND` (`p = n;`), `PUNTERO_CON_UN_VALOR` (`p = 10;`),
  `PUNTERO_TIPO_DISTINTO` (`int *p = &f;` con `f` float),
  `DIRECCION_EN_UNA_VARIABLE` (`n = &x;`, `*p = &x;`) y `PUNTERO_SIN_DESTINO`
  (`*p` sin haberle dado una dirección, o con `NULL`) y `PUNTERO_EN_SCANF`
  (`scanf("%d", &p)` o `*p` con `p` ya declarado con `*`: se le pasa tal cual).
  Los mensajes de los parámetros por referencia nombran al puntero. Un parámetro declarado
  con `*` sigue con sus mensajes de siempre (`PARAMETRO_SIN_ASTERISCO_AL_USARLO`).

El grupo tiene, en este orden, `punteros-direcciones`, `punteros-variables`,
`punteros-referencia`, `punteros-aritmetica` ("Arreglos y punteros"),
`punteros-arreglos` ("Arreglos que cambian dentro de una función"),
`punteros-estructuras` ("Punteros a estructuras"), `punteros-errores` ("Errores
típicos con punteros") y, al final, `punteros-acceso` ("Dar el menor acceso", a
rehacer). Están ocultas las dos últimas.

- **Punteros y `NULL` (simulador)**: un puntero en una condición (`if (p)`, `!p`, `p && ...`,
  `while (p != NULL)`) vale verdadero si apunta a algo y falso si es `NULL`; `p == q` y
  `p != q` comparan direcciones (la misma posición de la misma variable o del mismo
  arreglo), no los valores a los que apuntan, y también se puede comparar con `NULL` o
  con `0`. Un puntero que todavía no apunta a nada, usado en una condición o en una
  comparación, queda sin verificar (en C vale cualquier cosa). A una función con un
  parámetro `int *x` o `TAlumno *a` se le puede pasar `NULL`, y entonces `*x` o `a->campo`
  dan `PUNTERO_SIN_DESTINO`, con el mensaje de `NULL`.

- **Memoria con arreglos**: una celda `{ "nombre": "v", "arreglo": [10, 20, 30] }`
  se dibuja como una celda por elemento (`v[0]`, `v[1]`, ...) con direcciones
  seguidas. Un puntero apunta a un elemento (`"apunta": "v[1]"`) o, con el nombre
  del arreglo (`"apunta": "v"`), al primero.
- **Memoria con estructuras**: una celda `{ "nombre": "alumno", "estructura": [
  { "nombre": "legajo", "valor": 20431 }, { "nombre": "promedio", "valor": 8.5,
  "tipo": "float" } ] }` se dibuja como una celda por campo (`alumno.legajo`,
  `alumno.promedio`), seguidas. Un puntero con `"apunta": "alumno"` llega al primer
  campo, y `"tipo": "TAlumno"` en el puntero cambia lo que dice su etiqueta.
- **Punteros a estructuras (simulador)**: `TAlumno *p = &alumno;`, `p = &alumno;`,
  `p->campo`, `(*p).campo` y `&p->campo` (también en `scanf`), `p->a.b` con
  estructuras de adentro, y un parámetro `TAlumno *a` al que se le pasa `&alumno`
  (o un puntero que ya apunta a una estructura). Un puntero a una estructura guarda
  `{ nombre, claves }`: el nombre de la variable y sus campos tal como son, no
  copiados. Quedan sin verificar los arreglos de estructuras con punteros, `p++`
  sobre ellos y los campos que son punteros. Errores nuevos: `PUNTO_CON_PUNTERO`
  (`p.edad`, o `*p.edad`, que C lee como `*(p.edad)`) y `FLECHA_CON_VARIABLE` (`alumno->edad`)
  también al ejecutar, además de en las reglas de campo; `LLAMADA_SIN_AMPERSAND`,
  `PUNTERO_SIN_AMPERSAND`, `PUNTERO_TIPO_DISTINTO` y `PUNTERO_SIN_DESTINO` valen igual
  que con números. La regla `funcion` acepta `{ "tipo": "estructura", "referencia": true }`
  para un parámetro puntero a una estructura.
- **`sigueDe` no arrastra el `archivoDado`** de la consigna de la que sigue (por
  ejemplo, una estructura declarada ahí): si la que sigue la necesita, la repite o trae
  todo en su propio `archivoDado`.
- **`"recursiva": true`** en la regla `funcion` pide que la función se llame a sí misma: si no lo hace da `FUNCION_NO_RECURSIVA` (y dice si resolvió con un ciclo). Una recursión que no termina (más de 100 llamadas sin volver) da `RECURSION_SIN_FIN`, distinto de `CICLO_NO_TERMINA`, que es de los ciclos.
- **`"unica": true`** en la regla `funcion` pide definir solo esa función, sin otras que la ayuden: con más de una definida da `FUNCION_DE_MAS` (nombra las que encontró). Lo usa «El dígito mayor» de Recursividad, serie 4.
- **La regla `apoyo`** pide una recursión con parámetros de apoyo, en dos funciones: `{ "apoyo": { "retorna": "entero", "parametros": [{ "tipo": "entero" }], "extra": 1, "capturar": "S" } }`. Una recibe solo `parametros`, no es recursiva y llama a la otra con el valor inicial del apoyo; la otra es recursiva y recibe lo mismo más `extra` parámetros. Lo demás (`retorna`, `parametros`, `soloEnumeradores`, `capturar`) se pide de la primera, que es la que prueban los casos (`reglaApoyo` en `corrector.js`, que usa `reglaFuncion` con el nombre de la primera). Errores: `APOYO_CANTIDAD` (no son dos funciones), `APOYO_PARAMETROS` (no hay una con los parámetros de la consigna y otra con los de apoyo de más), `APOYO_PUBLICA_RECURSIVA`, `FUNCION_NO_RECURSIVA` (la del apoyo), `APOYO_NO_LLAMA` (la primera no llama a la otra) y `APOYO_RETORNO`. Los casos `llama` con el valor inicial equivocado dan `DEVUELVE_DISTINTO`. En una consigna con `apoyo` ese mensaje agrega «Revise el valor con que la primera función llama a la recursiva», porque los enunciados de la serie no dicen con qué valor arranca el apoyo. Cuenta como función recursiva para el paso a paso, el trazado (la primera es la primera fila de la tabla) y el banco de casos. La usa la serie **Recursión con un parámetro de apoyo** (`recursion-apoyo.json`, oculta en el grupo Recursividad): dos cuestionarios con la suma de los dígitos y un acumulador (qué muestra si el caso base devuelve `0` en vez del acumulado, y qué muestra si se llama a la recursiva con otro valor inicial, que explica por qué hay una función pública), invertir un número, un número en binario como entero (el apoyo es el lugar: 1, 10, 100...), la posición de un valor en un arreglo (el apoyo es el índice) y capicúa (dos apoyos: el número al revés y el original).
- **`"soloEnumeradores": true`** en la regla `funcion` con `"retorna": "enumerado"` exige que ningún `return` lleve un número escrito tal cual (`return 1;`): tiene que llevar un valor del enumerado. Si no, da `RETORNO_NUMERO_EN_ENUMERADO`, que nombra los valores del enumerado. Lo usan "Una función que decide" (serie de Funciones) y las consignas 2 y 7 de la serie "Recursión con arreglos y cadenas".
- **`"deja": "arreglo"`** en la regla `funcion`: el error de devolver con
  `return` en una función `void` dice que el resultado se deja en el arreglo que
  recibe, no que se muestra con `printf`.

- **Figura `escalera`**: `"dibujo": { "titulo": "...", "escalera": true }`. Tres
  escalones fijos (una copia, esa variable, todas las variables), de menos a más
  acceso. Sin resaltado: en los cuestionarios no puede marcar la respuesta.
- **Parámetro "libre"**: en la regla `funcion`, `"referencia": "libre"` deja que
  el alumno elija entre recibir el dato por valor o por referencia (con un
  arreglo sigue siendo error).
- **Mejora `REFERENCIA_INNECESARIA`**: en `ejecuta`, `"referenciaInnecesaria":
  true`. Si algún parámetro por referencia nunca cambia de valor en los casos, la
  respuesta es correcta pero se avisa que alcanza con recibirlo por valor.
- **Llamadas de prueba con números**: en `llama`, un número donde la función
  recibe un puntero (`$S(3, 4)` con `int *a, int b`) se guarda en una variable
  y se pasa su dirección, así que el mismo caso sirve para una función por valor
  o por referencia.

### Tablas de llamadas (recursión a mano)

Una consigna con `"pila"` no lleva código para escribir: el alumno completa una
tabla con una fila por llamada (en el celular, una tarjeta por llamada). Como las
de opciones, muestra un programa completo (`archivo` y `codigo`) y no tiene
"Ver una solución". La corrige `js/pila.js`; la pantalla la dibuja `dibujarPila`
en `js/app.js`.

```json
"pila": {
  "columnas": [ { "id": "ida", "titulo": "Ida", "tipo": "llamada" },
                { "id": "vuelta", "titulo": "Vuelta", "tipo": "cuenta" } ],
  "dadas": ["vuelta"],
  "filas": [ { "llamada": "main", "ida": "factorial(3)", "vuelta": "6", "dadas": ["ida"] },
             { "llamada": "factorial(3)", "ida": "3 * factorial(2)", "vuelta": "3 * 2" }, ... ],
  "pistas": { "ida": "...", "vuelta": "..." },
  "salida": { "titulo": "...", "esperada": "3 2 1 1 2 3", "pista": "..." }
}
```

- **Tipos de columna**: `llamada` y `cuenta` se escriben como expresiones (números,
  `+ - * / %`, paréntesis y llamadas); `texto` es lo que muestra el programa y se
  compara sin espacios. En `cuenta`, mientras escribe, la pantalla muestra `= 24`
  (sin decir si está bien).
- **Se compara la estructura, no el resultado**: `4 * 6` y `4*6` y `4 x 6` valen igual
  (`x`, `×` y `·` se leen como `*`; lo que sigue a un `=` no cuenta), pero `24` no. Los
  operandos van en el orden del código: `6 * 4` da `PILA_ORDEN_DISTINTO`.
- **`dadas`**: columnas que vienen escritas en todas las filas; una fila puede traer
  las suyas, y con `"ejemplo": true` se la marca como un modelo resuelto (etiqueta
  "ejemplo"). Las filas son fijas.
- **Códigos**: `PILA_IDA_INCORRECTA`, `PILA_VUELTA_INCORRECTA`, `PILA_ORDEN_DISTINTO`,
  `PILA_VUELTA_SIN_CUENTA` (escribió solo el resultado), `PILA_ARGUMENTO_SIN_CALCULAR`
  (`factorial(3 - 1)`), `PILA_EXPRESION_ILEGIBLE`, `PILA_TEXTO_INCORRECTO`,
  `PILA_SALIDA_INCORRECTA`, `PILA_TOTAL_INCOMPLETO` y `PILA_CELDA_VACIA`. Cada error lleva la celda para marcarla.
- **Columna `"total": true`** (solo en una columna `texto`): es todo lo que muestra esa llamada hasta terminar, con lo que muestran las de abajo. Se llena de abajo hacia arriba y la primera fila es lo que muestra el programa, así que la tabla no necesita el campo `"salida"`. Si lo que escribe el alumno está contenido en lo esperado (se dejó afuera lo de las llamadas de abajo), da `PILA_TOTAL_INCOMPLETO` en lugar de `PILA_TEXTO_INCORRECTO`. Las pruebas comprueban que la primera fila sea la salida real y que cada fila contenga a la de abajo. La usa "Mostrar antes y después de llamar".
- **Las pruebas** comparan cada tabla con la ejecución real del programa
  (`problemasDeLaTabla` en `pruebas/casos-pila.js`): lo que muestra `main`, que cada vuelta
  use lo que devolvió la llamada de abajo y que cada ida nombre la llamada siguiente. La
  respuesta del alumno es un JSON `{ "celdas": [[ida, vuelta], ...], "salida": "..." }`.

### Descargar los archivos

Toda consigna con `escribe` (y sin archivos `oculto`) muestra el botón
"Descargar archivos": baja los archivos que trae a la vista más el del alumno tal
como está en el editor. Uno solo se baja tal cual; varios, en un `.zip` sin
comprimir (`js/descarga.js`, armado a mano con CRC32) con un `LEEME.txt` que dice
cómo compilarlos con `gcc`. Si algún archivo va oculto (caja negra) no se ofrece,
porque el proyecto no se podría armar.

### Fórmulas en el enunciado

Una línea del enunciado que empieza con `> ` se muestra como una fórmula: en su propio
renglón, con sangría y sin partirse (si no entra en la pantalla, se desplaza hacia el
costado). Cada línea es una fórmula. Se escriben con los símbolos de Unicode (`x₁`, `²`,
`√`, `−`); conviene ponerles una etiqueta corta (`distancia = ...`) si hay lugar:

```
"Si los puntos son (x₁, y₁) y (x₂, y₂):
> distancia = √((x₂ − x₁)² + (y₂ − y₁)²)
> punto medio = ..."
```

### Advertencias en el enunciado

Una línea del enunciado que empieza con `! ` se muestra como una advertencia: un recuadro
ámbar (los colores de los avisos, también en modo oscuro) con la palabra **Atención:** y el
texto. Varias líneas seguidas con `! ` forman un solo recuadro. Va donde se la escriba;
conviene al final del enunciado. Se reserva para las trampas (si todo es una advertencia,
ninguna resalta), por ejemplo que el corrector compara toda la salida y un `printf` que
pide un dato la haría fallar:

```
"... Use solo las operaciones del `.h`.\n! No use `printf` para mostrar mensajes que pidan los datos: léalos directamente con `scanf`."
```

### Referirse a otra consigna

En cualquier texto de una consigna (enunciado, opciones, explicaciones) se puede escribir
`[[id-de-la-serie#id-de-la-consigna]]`, por ejemplo `[[tad-lista-ampliar#tadla-main]]`. La página
lo muestra como un enlace con el número que tenga en ese momento ("consigna 23.3"), así que si las
series se reordenan el texto se corrige solo. Si apunta a una lectura dice "lectura" ("lectura 23.1"). Si
apunta a otro grupo va sin número, que confundiría (la serie 2 del TP1 no es la serie 2 del TP2), y con su
serie y el nombre corto del grupo (lo de antes de los dos puntos de su título): "lectura «La escalera de
órdenes», de la serie «De contar a la notación O grande» del TP1". El enlace va a `#/serie/<serie>/<consigna>`:
- si el alumno ya resolvió esa consigna, la abre para repasarla (su avance no cambia);
- si es la que le toca, queda abierta;
- si todavía no llegó, abre la serie donde está y avisa qué consignas tiene que resolver antes;
- en el modo docente salta ahí, completando las anteriores con sus soluciones de referencia.

Las pruebas rechazan una referencia que no apunta a ninguna consigna y una serie visible que
enlaza a una oculta (el alumno no la vería): `problemasDeReferencias` en `js/enunciado.js`.

Para enlazar un grupo entero (por ejemplo, al final de un repaso de AED, el grupo de Programación
donde se practicó lo mismo) se escribe `[[grupo:id-del-grupo]]`, como `[[grupo:recursividad]]`: se ve
"grupo «Recursividad»" con un enlace a `#/grupo/<id>`. Vale también en las lecturas, y las pruebas
rechazan un grupo que no existe y un grupo oculto enlazado desde una serie visible.

### Reescribir en dos pasos un archivo

La cadena de consignas (`continua`) va juntando lo que el alumno escribe: si una consigna escribe
`conjunto.c` y la siguiente lo vuelve a escribir, quedarían las dos versiones juntas (las funciones
repetidas) y el corrector probaría la primera. Para reescribir el mismo archivo en dos consignas,
la segunda va con `"continua": false`, trae lo demás ya escrito en `archivos` (por ejemplo el `.h`
actualizado) y arranca con lo que dejó la primera en `comienza`. Ejemplo: `tad-conjunto-representacion`.

### Un diagrama de Venn en el dibujo

El `dibujo` de una consigna también puede ser un diagrama de Venn de dos conjuntos de números,
con una región resaltada (el resultado de la operación). Los números se acomodan solos en su
región, así que el dibujo no puede contradecir al ejemplo del enunciado:

```
"dibujo": {
  "titulo": "La unión de `a` y `b` (lo resaltado):",
  "venn": { "a": [1, 2, 3, 4], "b": [3, 4, 5, 6], "resaltar": "union", "nombres": ["a", "b"] }
}
```

- `resaltar`: `union`, `interseccion`, `diferencia` (los de `a` que no están en `b`) o
  `diferenciaInversa` (los de `b` que no están en `a`). `nombres` es opcional (por defecto `a` y `b`).
- Una región (solo de `a`, de los dos, solo de `b`) lleva a lo sumo 4 números y un conjunto no
  repite ninguno: si no, `vennDe` (en `js/enunciado.js`) avisa y las pruebas fallan.
- Los números del resultado van en negrita; la región, con relleno de color. Lleva una
  descripción en palabras para los lectores de pantalla.
- Con una **lista** de dibujos (`"dibujo": [ {...}, {...} ]`) se muestran uno debajo del otro,
  cada uno con su título; sirve para dos diagramas en la misma consigna.

### La tarjeta del dibujo

En una consigna de código, el dibujo (y la consola con la salida) va en su propia tarjeta,
entre la consigna y "El código hasta acá", con un encabezado que dice qué es:

- **Ejemplo**: por defecto, para un `dibujo` propio (un caso, un antes y después).
- **Los datos**: el arreglo o la tabla que ya está en el código dado, con esos valores, o la
  memoria de la que parte el ejercicio.
- **Cómo tiene que quedar**: lo que la consigna pide dejar; por defecto, para el arreglo que
  se dibuja solo a partir de los valores que se piden definir.
- **Lo que muestra el programa**: por defecto, cuando solo hay consola.

Una consigna elige el encabezado con `"tituloDibujo": "Los datos"` (o cualquiera de los
cuatro; `ENCABEZADOS_DE_DIBUJO` en `js/enunciado.js`, y las pruebas lo comprueban). En un
cuestionario la figura es parte de la pregunta: queda dentro de su tarjeta, sin encabezado.

### Una lista enlazada en el dibujo

El `dibujo` de una consigna puede ser una lista enlazada dibujada en abstracto, como el
arreglo: la variable que apunta al primer nodo, cada nodo con su dato y su `sig` unidos por
flechas, y `NULL` al final. No muestra direcciones ni la pila: para eso está el dibujo del
motor (`motor`), que se usa en los cuestionarios, donde la pregunta es justamente sobre la
memoria (un nodo liberado, un `NULL` que se desreferencia). La lista abstracta va en las
consignas de código que modifican la lista, con un dibujo de antes y otro de después:

```
"dibujo": [
  { "titulo": "Antes:", "pie": "los que se eliminan, marcados.", "lista": { "datos": [4, 9, 6, 9, 2], "resaltar": [1, 3] } },
  { "titulo": "Después de `eliminarTodos(&lista, 9)`:", "pie": "los demás quedan enlazados.", "lista": { "datos": [4, 6, 2] } }
]
```

- `titulo` y `pie` (opcional), en cualquier dibujo propio: el `titulo`, arriba, dice solo qué
  momento muestra ("Antes de insertar el `6`:", "Después de `insertarInicio(&lista, 6)`:"); el
  `pie`, debajo, explica lo que se ve. Ninguno repite lo que el dibujo ya muestra (los valores de
  los nodos o de las casillas); sí lo que no se ve, como `cantidad` en un TAD con arreglo. El pie
  entra también en la descripción para los lectores de pantalla.
- `datos`: los datos de los nodos, en orden; sin datos, la variable apunta a `NULL`.
- `resaltar` (opcional): las posiciones (desde 0) de los nodos que se marcan: el que se agrega
  o los que se van a eliminar.
- `cabeza` (opcional): el nombre de la variable que apunta al primer nodo; por defecto `lista`
  (en un TAD, `l.primero`).
- Cada nodo es una caja de esquinas redondeadas, y la flecha nace del punto del `sig`. En el
  celular los nodos son más chicos.
- Si no entra en el ancho, sigue en la fila de abajo, y la flecha la sigue: sale del último
  nodo de la fila, pasa por debajo y entra por la izquierda al primer nodo de la fila nueva.
  Las piezas van en unidades que no se cortan (`lista` siempre junto al primer nodo y el
  último nodo junto a su `NULL`), y la vuelta la traza `dibujarLista` (en `js/app.js`)
  midiendo dónde quedó cada unidad; la vuelve a trazar si cambia el ancho. Lleva una descripción en palabras para
  los lectores de pantalla. `listaDe` (en `js/enunciado.js`) valida el formato y las pruebas
  lo comprueban en todas las consignas.

### Un plano en el dibujo

El `dibujo` de una consigna puede ser un plano con ejes y cuadrícula: puntos, segmentos y una
circunferencia, en SVG (se escala con el ancho de la pantalla y respeta el modo oscuro). Es un
dibujo fijo, el del ejemplo del enunciado: no cambia con lo que escriba el alumno.

```
"dibujo": {
  "titulo": "Los puntos del ejemplo:",
  "plano": {
    "puntos": [[0, 0], { "en": [3, 4], "rotulo": "A", "estilo": "resaltado", "lado": "izquierda" }],
    "segmentos": [{ "desde": [0, 0], "hasta": [3, 4], "rotulo": "5", "estilo": "guia", "lado": -1 }],
    "circulo": { "centro": [0, 0], "radio": 5 }
  }
}
```

- Un punto es `[x, y]` o `{ "en": [x, y], ... }`. Sin `rotulo` lleva sus coordenadas, `(3, 4)`;
  con `"rotulo": ""` no lleva ninguno. `estilo`: `normal`, `dentro` (relleno), `fuera` (hueco y
  de otro color) o `resaltado` (con un anillo). `lado`: dónde va el rótulo, `derecha` (por
  defecto; si no entra pasa solo a la izquierda), `izquierda` o `abajo`.
- Un segmento lleva `desde` y `hasta` (coordenadas, no hace falta que sean puntos), un `rotulo`
  opcional sobre él y un `estilo`: `normal`, `resaltado` (grueso y de color) o `guia` (rayado).
  El rótulo va arriba del segmento (a la derecha si es vertical); `"lado": -1` lo pasa al otro lado.
- El rango de los ejes se arma solo: incluye el cero, todo lo que se dibuja y una unidad de margen,
  y la cuadrícula marca de a 1, 2 o 5 según el tamaño.
- Lleva una descripción en palabras para los lectores de pantalla.

Las pruebas arman cada plano de las series (`planoDe` en `js/enunciado.js`) y avisan si una
descripción está mal escrita. Lo que no pueden avisar es si los rótulos se pisan: hay que mirar
el dibujo.

### Ampliar un archivo: `comienza`

Una consigna con `escribe` puede traer `"comienza": "texto"`: el editor arranca con
ese texto (el archivo ya hecho) y el alumno lo completa. La respuesta es el archivo
entero, como en cualquier consigna de escribir un `.h` o un `.c`; lo guardado o el
borrador tienen prioridad sobre `comienza`. La serie `tad-ampliar` lo usa para agregar
`sumarMeses` y `sumarAnios` a `fecha.h` y `fecha.c`, con casos que comprueban que lo
de antes sigue funcionando.

### Listas en el enunciado

Las líneas del enunciado que empiezan con `- ` se muestran como lista (con
sangría en las líneas que continúan: `bloquesDeEnunciado` en `js/enunciado.js`).
Se usa para enumerar las operaciones de un TAD, una por línea con la forma
"- nombre: qué hace."; el texto de la lista va pegado a la línea que la presenta y
una línea en blanco la separa de lo que sigue.

### Cuestionarios con varios archivos

Un cuestionario puede traer `archivos` ([{ nombre, codigo }]) en lugar de
`programa`: se ven en pestañas ("Los archivos"), uno por vez. `programa` queda para
el texto de un solo archivo. Las opciones nombran un archivo cada una para que su
forma no delate la respuesta.

### Una cadena de archivos (serie `tad-fecha`)

Con `"continua": true` en la serie y `escribe` en cada consigna, el alumno escribe
`fecha.h`, luego `fecha.c` y por último `main.c`, cada uno sobre el anterior. El
corrector sigue viendo un solo programa (lo anterior queda en `contexto`); el
avance guarda además `escritos` ([{ nombre, codigo }], `escritosPrevios` en
`js/serie.js`) para mostrar esos archivos en pestañas, sin repetirlos como "El
código hasta acá", y para el botón de descarga.

### Archivos ya escritos en pestañas

Si una consigna trae dos o más archivos a la vista, se muestran en pestañas de
solo lectura (una por archivo, con su nombre); con uno solo, como antes.

### Archivos de un proyecto (TAD: `.h`, `.c` y `main.c`)

Una consigna puede ser un archivo de un proyecto de varios. Dice cuál escribe el
alumno y trae los otros ya escritos; la serie no lleva `dentroDeMain`, así que
la respuesta es un archivo completo.

```json
{
  "id": "tad-usar-contar",
  "escribe": "main.c",
  "inicializa": "inicializar",
  "archivos": [
    { "nombre": "contador.h", "codigo": "#ifndef CONTADOR_H\n..." },
    { "nombre": "contador.c", "codigo": "#include \"contador.h\"\n...", "oculto": true }
  ],
  "requiere": [ ... ]
}
```

- **`escribe`** es el nombre del archivo de la respuesta: la pantalla dice "Su
  respuesta: main.c". **`archivos`** se muestran cada uno con su nombre, salvo los
  que llevan `"oculto": true` (la implementación como caja negra): esos cuentan
  para corregir y para ejecutar, pero el alumno no los ve. Se arman en orden
  delante de la respuesta, como un solo programa, así que un `.h` va antes que el
  `.c` y que `main`. Los `#include "x.h"` no se expanden: el `.h` ya está arriba.
- **Los números de línea** de los mensajes son los del archivo del alumno. Un error
  que ocurre en un archivo oculto no lleva línea.
- **`inicializa`**: la operación que deja el tipo listo (`inicializar`). Si al ejecutar
  el cliente se usa un valor sin darlo, y el valor falta en un archivo que la
  consigna traía, el error es `TAD_SIN_INICIALIZAR` en lugar de `VARIABLE_SIN_VALOR`.
- **`usoIncorrecto`**: el texto con que se avisa que una operación del TAD se
  salió de su arreglo (apilar en una pila llena, desapilar una vacía) cuando el
  error ocurre en un archivo que la consigna traía. El código es
  `TAD_USO_INCORRECTO`. Sin este campo el mensaje es el general
  `INDICE_FUERA_DE_RANGO`, que habla de un arreglo que el alumno no escribió.
- **Reglas** (en `requiere`):
  - `{ "encabezado": { "guarda": "CONTADOR_H" } }`: el `.h` va entre `#ifndef`,
    `#define` (con el mismo nombre) y `#endif`, y solo trae declaraciones. Errores:
    `ENCABEZADO_SIN_GUARDA`, `ENCABEZADO_GUARDA_INCOMPLETA`, `ENCABEZADO_GUARDA_NOMBRE`,
    `ENCABEZADO_FUERA_DE_LA_GUARDA`, `ENCABEZADO_CON_CUERPO`, `ENCABEZADO_CON_VARIABLE`.
  - `{ "funcion": { "prototipo": true, "nombre": "crear", "retorna": ..., "parametros": [...] } }`:
    la regla `funcion` aplicada a un prototipo (no se mira el `return`). Falta: `PROTOTIPO_FALTA`.
  - `{ "incluyeLocal": "contador.h" }`: `#include "contador.h"` con comillas
    (`INCLUDE_PROPIO_FALTA`, `INCLUDE_PROPIO_CON_MENOR_MAYOR`); incluir un `.c` es
    `INCLUYE_UN_C`.
  - `{ "sinTipos": true }`: el `.c` no vuelve a declarar el tipo (`TIPO_REPETIDO_EN_EL_C`).
  - `{ "defineTodo": true }`: el `.c` define cada prototipo del `.h`, con la misma
    firma (`PROTOTIPO_SIN_DEFINICION`, `FIRMA_DISTINTA_DEL_PROTOTIPO`). Una operación que otro
    archivo del programa ya define (el `fecha.c` oculto, cuando el `.c` es el de un TAD que usa a otro)
    no se le exige.
    Con `defineTodo`, una regla `funcion` por nombre que busca una operación sin
    definir no la confunde con otra: deja el aviso a `defineTodo`.
  - `{ "soloOperaciones": "TContador" }`: quien usa el TAD no accede a los campos
    de su estructura (`TAD_ACCESO_DIRECTO`, que nombra las operaciones que hablan de ese tipo).
    Sigue el tipo por un camino (`t.vence.dia`, `t->vence.dia`, `ts[i].vence.dia`) y por el
    resultado de una función (`vencimiento(t).dia`): sirve para que el `.c` de un TAD que
    usa a otro no entre a los campos del de adentro (serie `tad-tarea`, con `"soloOperaciones": "TFecha"`).
  - `{ "usaOperaciones": ["inicializar", "contar"] }`: el programa llama a esas
    operaciones (`TAD_OPERACION_SIN_USAR`).
  - `{ "unaVariable": "TLista" }`: el programa declara una sola variable de ese tipo, para
    pedir que se trabaje sobre la misma lista y no sobre una copia (`TAD_VARIABLE_AUXILIAR`).
- **Probar el `.c`**: un caso de `ejecuta` con `antes` (lo que se hace antes de
  probar: `TContador c; inicializar(&c); contar(&c);`), `llama` y `devuelve`. El caso puede
  traer `contexto` ("Después de inicializar un contador y contar tres veces"), que encabeza el
  mensaje de `DEVUELVE_DISTINTO` para que el alumno sepa en qué escenario falló.
  `llama` también puede ser una expresión sin llamada, como `p.tope`, que se evalúa
  tal cual después de `antes`: así una consigna exige cómo se usa un campo (la serie
  `tad-representacion` pide el tope en -1) cuando el comportamiento solo no lo distingue.
- Cada consigna es independiente: lo que el alumno escribió en una no pasa a la
  siguiente; los otros archivos los trae la consigna.
- **Cuestionarios con varios archivos**: en lugar de `archivo` y `codigo` llevan
  `"programa"`, el texto completo tal cual, con el nombre de cada archivo en un
  comentario (`/* main.c */`). No se reacomoda: con `archivo` y `codigo` la pantalla
  sube todas las líneas que empiezan con `#` (los `#include`, las guardas) arriba de todo.

### Consignas de opciones

En un enunciado, lo que va entre acentos graves (`nombre`, `"Maria"`, `1`) se
muestra en estilo de código, igual que lo que capturó el alumno (`{C}`): que
un nombre no se lea como una palabra más. Va en estilo de código lo que
aparece tal cual en el código (nombres, funciones, índices, valores, textos
con sus comillas) y no las cantidades del problema ("hasta 10 letras").

Las preguntas de cuánto vale algo se escriben siempre igual: "Después de
ejecutar el código de abajo, ¿qué valor tendría `x`?" o "¿qué contendría
`nombre[1]`?". Es un seguimiento mental: el presente ("se ejecuta") se leía
como algo que ocurre ante el alumno.

Una consigna con `"opciones"` se responde eligiendo, no escribiendo. Sirven
para lo que no se puede corregir sin ejecutar: "¿cuánto vale `n` al terminar
el ciclo?".

```json
{
  "id": "cadenas-q-strlen",
  "titulo": "Cuántas letras tiene",
  "continua": true,
  "enunciado": "Con el texto que guardó en {C}, ¿cuál es el valor de longitud?",
  "codigo": "int longitud = strlen({C});",
  "opciones": [
    { "valor": "{N}", "texto": "el tamaño que usted declaró", "codigo": "OPCION_TAMANO_DECLARADO",
      "explicacion": "`strlen` no mira el tamaño con el que se declaró la cadena..." },
    { "valor": "4", "texto": "la cantidad de letras", "correcta": true,
      "explicacion": "`strlen` cuenta las letras hasta el primer `'\\0'`..." }
  ]
}
```

- **Una sola correcta**, y cada equivocada con su `codigo` y su
  `explicacion`: cada opción es un error de concepto con nombre, y los
  intentos quedan anotados con ese código. Las pruebas lo verifican.
- **La correcta también lleva `explicacion`**: por qué es la correcta, para
  que un acierto por azar no deje al alumno sin saber por qué. Se muestra
  siempre debajo del "Correcto.", con el azul de una nota, y no se anota en los
  intentos. Dice la regla y, cuando ayuda, lo que la distingue de la confusión
  que atacan las equivocadas. Las pruebas piden que toda opción la tenga.
- `codigo` es el código que se muestra (con `{C}` el nombre que eligió el
  alumno). Las opciones y las explicaciones también pueden usar `{C}`, `{N}`.
  **Se muestra como un programa completo**: lo de la consigna (y, si
  continúa, lo que dejaron las anteriores) dentro de `int main() {` con su
  `return 0;`, en una sola caja, sin "El código hasta acá" aparte. Lo que va
  fuera de `main` (un `typedef`) se escribe en `"archivo"`; el `#define` se ve
  arriba solo. No lleva el comentario de "su respuesta va aquí": no hay nada
  que escribir.
- `valor` es lo que la opción vale (`11`, `'\0'`), y `texto` lo que dice de él: se
  muestran separados. Una opción sin valor (`No se puede saber`) lleva solo
  `texto`.
- Las opciones se muestran **mezcladas, con un orden fijo para cada alumno**.
- No agrega código a lo que sigue, salvo que la consigna diga `"queda": true`:
  entonces su `codigo` aparece en "El código hasta acá" de las siguientes (la
  de `strlen` deja `int longitud = strlen(frase);` para que otra lo use). Un
  cuestionario puede tener `"codigo": ""` y `"continua": true`: no agrega
  nada y muestra el código del alumno, para preguntar sobre lo que ya declaró
  (`cadenas-q-vacia-cero`).
- El resumen final muestra la opción elegida con los nombres que tenía en esa
  consigna.
- Una consigna de opciones no tiene "Ver una solución".

### Consignas de sentencias

Para pedir código que va dentro de una función ("escriba el código que copia
`cadena1` en `cadena2`"), la **serie** lleva `"dentroDeMain": true`: todo su
código se analiza como si estuviera dentro de `main`, sin que el alumno lo
escriba. Si lo escribe igual, se le avisa que no hace falta.

Y cada consigna puede traer un `"dado"`: código que aparece ya escrito arriba
de la respuesta, como las variables sobre las que se trabaja.

```json
"dado": "char cadena1[30] = \"Hola mundo\";\nchar cadena2[30];"
```

El `dado` de una consigna queda para las siguientes **que continúan**, así que
no hay que repetirlo.

Dos formas de no repetirlo cuando las consignas no continúan unas de otras:

- **`"dado"` de la serie**: código de `main` que ven todas sus consignas,
  continúen o no. Es el arreglo sobre el que trabajan todas (serie "Recorrer
  un arreglo de estructuras": `TAlumno alumnos[MAX_ALUMNOS]; int i;`).
- **`"parteDe": "id-de-una-consigna"`**: la consigna arranca con el código que
  veía esa otra antes de ser respondida (con su `dado`, y sin las respuestas
  que vinieron en el medio), en lugar de seguir la cadena. En "Copiar y
  comparar", la última parte de la consigna de los legajos, así no ve su `if`.
  Las pruebas verifican que `parteDe` nombre una consigna anterior y que no se
  cuele ninguna respuesta del medio.

**Dónde va la respuesta: `"en": "archivo"`.** En una serie de sentencias
(`"dentroDeMain": true`) todo se analiza dentro de una función que el alumno no
escribe. Una consigna que pide una definición de tipo (`typedef`, `struct`,
`union`, `enum`) lleva `"en": "archivo"`: su respuesta, y lo que le siga, se
analiza fuera de esa función, que es donde va en C. Las demás (variables y
sentencias) siguen yendo dentro. El `#include` de una consigna `persiste` va
también afuera.

Solo cuando una serie **mezcla** las dos cosas se le muestra al alumno el
marco, con `int main() {` (los paréntesis quedan vacíos hasta que se vean las
funciones), un comentario donde va su respuesta y `return 0;` al final, y la
consigna dice "esta respuesta va fuera de `main`" o "dentro de `main`". Las
líneas del preprocesador (`#define`) se ven arriba de todo. En las demás series
todo se ve como siempre. Las series de estructuras son de este tipo: sus
variables son locales y no escriben `main` (si lo escriben, `MAIN_DE_MAS`).

**`"cabecera"`** de una serie es un `#include` (`"#include <string.h>"`) que se
ve arriba de todo, fuera de `main`, en el marco y en los programas de los
cuestionarios. Puede traer también una definición ya hecha (la serie "Usar los
campos" trae `struct Alumno`): como no es parte de lo que escribe el alumno,
no cuenta como suyo, y la serie se ve con el marco de `main`. Las series que usan `strcpy` (arreglos, tablas y typedef) la
llevan.

**`"ejemplo"`** de una consigna (`{ "texto": ..., "codigo": ... }`) muestra,
antes del enunciado, un código para comparar: lo que se hacía hasta ahora, por
ejemplo. No es parte del código de arriba, así que no choca con lo que el
alumno escribe.

**`capturar` guarda el nombre que eligió el alumno** para que lo usen las
consignas que siguen con `$S`: así "la estructura anterior" es la suya, se
llame como se llame.

**El enunciado también puede usar una captura, con `{S}`**, y cada alumno lee
el nombre que eligió él: "la estructura `Alumno`", "la estructura
`Estudiante`". Se muestra solo el nombre, sin la palabra `struct`: decirle
`struct Alumno` sería darle escrita la parte de la respuesta que más se
olvida. Ojo que son dos escrituras distintas: `$S` en las reglas, `{S}` en el
enunciado. Las pruebas avisan si un enunciado nombra algo que ninguna consigna
anterior capturó.

La `referencia` tiene que pasar su propia consigna, encadenada con las
referencias anteriores: las pruebas lo verifican.

**La `referencia` también puede nombrar una captura con `{S}`**: "Ver una
solución" la muestra con los nombres que el alumno eligió antes
(`{C}[0] = 'H';` queda `nombre[0] = 'H';` si así llamó a su cadena). Sirve
donde el nombre viene de una consigna anterior; lo que el alumno nombra en la
misma consigna, o lo que fija un `dado`, queda escrito tal cual. Las pruebas
sustituyen igual que la pantalla.

## Buenas prácticas

Una respuesta puede estar bien sin ser la ideal. Una serie que lleva

```json
"buenasPracticas": ["constantes"]
```

distingue **correcto** de **excelente**: lo que no sigue la práctica no
invalida la respuesta, pero se le explica al alumno como una mejora, y puede
corregirlo y comprobar de nuevo o seguir así. La lista de series y el final de
la serie muestran cuántas quedaron excelentes.

Las mejoras se dicen solo cuando la respuesta ya está bien: con un error, se
muestra el error y nada más.

Una **nota** (`nivel: 'nota'`) es algo que conviene saber y no es para corregir:
se ve con el mismo azul que una mejora, pero no cuenta como "se puede mejorar",
así que la respuesta sigue siendo excelente. Como las mejoras, solo se muestra
con la respuesta ya bien, y **se dice una sola vez por serie**: el avance
guarda los códigos ya dados (`avisados`), que se rearman al corregir de nuevo
las respuestas, y el corrector no los repite.

**Va por serie y no para todo** porque no se le puede reclamar a un alumno
algo que todavía no vio: se activa a partir de la unidad donde se enseña.

La práctica `constantes` mira las dimensiones de los arreglos:

| | Resultado |
|---|---|
| `#define MAX 20` y `int lista[MAX];` | Excelente. |
| `int lista[20];` | Correcto. Mejora: un número suelto (`NUMERO_MAGICO`). |
| `int lista[20];` habiendo antes un `#define` que vale 20 | Correcto. Mejora: ya hay una constante con ese valor (`CONSTANTE_SIN_REUTILIZAR`). Se la nombra y se deja a juicio del alumno si es la misma cantidad. |
| `const int MAX = 20;` o una variable como dimensión | Correcto. Mejora: lo ideal es `#define` (`DIMENSION_CON_VARIABLE`). |
| `#define max 20` | Correcto. Mejora: las constantes van en mayúscula (`CONSTANTE_EN_MINUSCULA`). |

La práctica `claridad` es para lo que funciona pero se lee mal: la tabla con
todos los valores seguidos, `{0, 0, 0}` donde alcanza `{0}`, `0` por `'\0'`,
guardar un texto letra por letra habiendo una función, `!strcmp(a, b)` sin el
cero, leer sin un límite.

**Una consigna puede pedir otras prácticas que su serie**:
`"buenasPracticas": ["claridad", "constantes"]` en la consigna reemplaza a la
de la serie.

La solución de `referencia` de una serie con prácticas tiene que ser
excelente: las pruebas lo verifican.

Aparte de las prácticas, y **en todas las series**: una dimensión con un
nombre que nadie definió (`int lista[MAX];` sin `#define`) es un error. El
`#define` tiene que estar en la misma respuesta o en el código hasta acá, y
antes de la línea que lo usa.

## Al corregir

- Si la sintaxis está rota, se informa solo eso. Primero se buscan los errores
  de siempre (llave sin cerrar, `Struct` con mayúscula, comas por punto y
  coma), que tienen su explicación; si no es ninguno, lo que diga el
  analizador.
- **Un mensaje dice qué está mal y nombra el concepto, no el código que hay
  que escribir**: "tiene que ser un número entero", no "tiene que ser `int`"
  (que además dejaría afuera a `long`, que también vale). La respuesta escrita
  está en "Ver una solución", donde la pide el alumno y queda anotado que la
  miró. Dos excepciones: cuando ya mostró que conoce la palabra (`Int`,
  `struc`: es un error de tipeo, y se le dice cómo se escribe), y las mejoras
  de buenas prácticas, que enseñan algo sobre una respuesta que ya está bien.
- Lo que el alumno declaró se describe en palabras ("un arreglo de `float`"),
  nunca como `float[20]`, que no es algo que se escriba en C. Y sin la palabra
  "puntero", que en la materia se ve al final: se dice "le sobra el `*`".
- El `'\0'` se nombra por su símbolo, con comillas simples, igual que como se
  escribe en el código y como lo muestran las opciones. Se lo dice por su
  concepto ("el carácter que marca el final") solo donde nombrarlo le daría al
  alumno la respuesta de una consigna que justamente quiere comprobar que lo
  recuerda: `FIN_DISTINTO`, `FIN_CON_ESPACIO`, `CADENA_SIN_FIN` de una lista.
- Se dice siempre **"biblioteca"** (la de cadenas, la de entrada y salida), no
  "librería": una sola palabra en todos los enunciados y mensajes.
- Cada mensaje lleva un **código fijo** (`CAMPO_FALTA`, `FALTA_PUNTO_Y_COMA`).
  El texto se puede reescribir; el código es lo que sirve para contar errores.
- Cada intento queda anotado en el navegador (`practica-c:intentos`) con sus
  códigos.
- Además, cada intento se puede enviar de forma anónima (serie, consigna,
  resultado, códigos, si pidió la solución y un número al azar por navegador;
  nunca el código escrito) a una hoja de cálculo de Google. Está apagado hasta
  completar `DIRECCION` en `js/estadisticas.js`; los pasos y el script están en
  `estadisticas/LEEME.md`. No envía desde `localhost` ni desde `/pruebas/`, y
  cuando envía, la pantalla muestra un aviso al pie. Un intento igual al
  anterior (misma consigna, resultado y códigos) en menos de 5 segundos no se
  vuelve a enviar, y Ctrl+Enter mantenido apretado cuenta como una sola
  comprobación: así el clic repetido no llena la hoja de filas idénticas.
- "Informar un problema": después de cada comprobación el alumno puede mandar
  un informe (motivo, comentario, mensajes que vio y, solo con su permiso, su
  respuesta y el código anterior). Llega a la hoja `Informes`; ver
  `estadisticas/LEEME.md`.

- **`typedef { ... } Nombre;`** (falta la palabra): `TYPEDEF_SIN_TIPO` dice
  cuál va, según la regla de la consigna (`struct`, `union` o `enum`), en lugar
  del `NO_SE_ENTIENDE` general. Solo cuando la consigna pide una de esas tres
  cosas; si pide solo el alias (`typedef struct Alumno TAlumno;`) sigue el
  mensaje de siempre.

Cuando un alumno escriba algo que el corrector entienda mal, se suma el caso a
`pruebas/casos.js` antes de arreglarlo.

## Motor de memoria (`js/motor/`)

Un intérprete de C aparte del simulador (`js/simulador.js`), con una memoria real: cada
variable y cada bloque de `malloc` tiene identidad y dirección, hay montículo, marcos de
función y punteros que se siguen de verdad (también `TNodo **`). Es para el grupo de Tipos
dinámicos y para otras materias (Algoritmos y Estructuras de Datos). No usa nada de la
página (`document`, `window`): recibe el analizador y el texto del programa.

```js
import { ejecutar } from './js/motor/interprete.js';
const r = ejecutar(analizador, fuente, { entrada: '3 1 2', traza: true });
// r.salida, r.error ({ codigo, mensaje, fila, datos } o null), r.retorno, r.fugas, r.traza, r.pasos
```

- `memoria.js`: reservas (variables y bloques), punteros `{ reserva, st, arr, i }`, direcciones
  inventadas y fijas (globales desde 200, pila desde 1000, montículo desde 5000).
- `interprete.js`: recorre el árbol de tree-sitter. Cubre `int`/`char`/`float`/`double`,
  estructuras (también anidadas y autorreferidas), arreglos y tablas, enumerados, `#define`
  numérico, punteros y su aritmética, `malloc`/`calloc`/`realloc`/`free`, `sizeof` con la
  alineación de las estructuras, funciones y recursión, `switch`, `printf`, `scanf`,
  `strlen`/`strcpy`/`strcat`/`strcmp`, `gets` (la línea completa, con sus espacios, hasta el Enter, que no se guarda; un Enter que quedó sin leer después de un `scanf("%d")` es una línea vacía; sin nada que leer devuelve `NULL`; una línea que no entra es un error) y las de `ctype.h` (`toupper`, `tolower`, `isupper`, `islower`, `isalpha`, `isdigit`, `isalnum`, `isspace`, `ispunct`, para las letras sin acentos). Lo que no sabe seguir termina en `SIN_VERIFICAR`. Guardar un número en un puntero (salvo el literal `0`, que es `NULL`) o una dirección en un número, sin una conversión explícita, es un error de tipos (`TIPOS_INCOMPATIBLES`, con la línea y los tipos): por ejemplo `*p = valor;` con `int **p`. Con una conversión explícita, `(int *) 8`, el motor no lo sigue. Comparar una estructura o usarla en una cuenta (`OPERACION_CON_ESTRUCTURA`; si sale de un `*` sobre un puntero, como `*lista == NULL`, el mensaje explica que `*lista` es a lo que apunta), aplicar `*` a algo que no es un puntero (`ASTERISCO_SIN_PUNTERO`), usar `->` sin un puntero a una estructura (`FLECHA_SIN_PUNTERO`) o `.` sin una estructura (`PUNTO_SIN_ESTRUCTURA`) son errores, porque gcc no los compila; los mensajes explican sin decir cómo se arregla.
- `traza.js`: una fotografía por sentencia (línea, variables de cada función, montículo, con los
  punteros como `{ k: 'ptr', a: id, ruta }`) para el reproductor paso a paso. Un error deja la
  última fotografía con el estado en que se produjo.
  Un `for` con llaves se detiene en su llave de cierre al terminar cada vuelta (también después de un `continue`): esa fotografía
  muestra solo lo que hizo la última línea del cuerpo, con las variables del cuerpo todavía vivas; al ejecutar la llave se hace lo
  del final de la vuelta (`i++`), se van las variables del cuerpo y se vuelve a la cabecera, cuya fotografía lo dice con
  `finDeVuelta` (la figura lo nombra en su etapa: «Fin de la vuelta: se ejecuta i++»). Un `break` sale sin pasar por la llave
  ni hacer el `i++`. Un `for` sin llaves, un `while`, un `do-while` y un `if` no se detienen en la llave.
  Si la sentencia anterior accedió a algo por un puntero, la fotografía trae `accesos: [{ de: { a, ruta }, a: { a, ruta } }]`
  (de la casilla del puntero a la casilla que alcanza; `**pp` son dos, `p->campo` llega hasta el campo; los de un arreglo común no se
  anotan; los que terminan en error tampoco). La figura los anima al avanzar un paso (`mostrar(..., { flujo })`): sobre la
  figura anterior, un destello viaja por la flecha de cada puntero y la casilla que alcanza se resalta; recién después cambia la figura.
  Los últimos 4 bloques liberados quedan a la vista (con su aviso) aunque ya nadie los señale.
  Cuando un puntero recibe la dirección de un bloque o de una variable (`p = malloc(...)`, `p = &n`, también un parámetro que recibe `&x`),
  ese bloque o esa casilla parpadea al llegar la flecha (`objetivosDeParpadeo`). Un bloque nuevo (`malloc`, `calloc`, `realloc`) siempre se anima: aparece primero con un fundido (aunque nada más se mueva), hay una pausa de 0,2 de la unidad y recién entonces se dibuja la flecha que lo apunta. El bloque o la casilla que recibe una flecha que se anima antes de la reubicación (`*lista = nuevo`) parpadea apenas ella termina de llegar, dentro de la pausa que hay hasta que los bloques se reubican (sin alargar el paso); el de una flecha hacia un bloque recién nacido, cuando termina de dibujarse. Cuando se copia otro puntero (`q = p`, `p = p->sig`,
  `nuevo->sig = lista`, también `int *q = p;`) la fotografía trae un acceso `tipo: 'copia'` y, antes de que cambie la figura, parpadean la
  flecha del puntero copiado y el bloque al que apunta . Cuando se copia el valor de una casilla en otra (`b = a`, `int c = a`, `q = p`, `r->campo = x`; no `b = a + 1`) se resalta primero el origen (en un puntero, junto con su flecha y el bloque) y después el destino (acceso `tipo: 'valor'` o `'copia'`, con `para`: la casilla que recibe el valor; si el recorrido hasta ella ya la resaltó, no se repite; en una declaración la variable todavía no existe en la figura anterior y solo se resalta el origen). En una asignación el orden es: lo que se guarda (el recorrido que lleva al valor y la copia) y después dónde se guarda (el recorrido hasta la casilla de destino, aunque C evalúe primero el lado izquierdo); la casilla de destino queda encendida una pausa corta (0,3 de la unidad) antes de que se dibuje la flecha nueva, o, si el puntero ya apuntaba a algo vivo, mientras destella su flecha vieja (acceso `tipo: 'vieja'`; en ese caso la flecha no se queda quieta resaltada antes de deslizarse). Si algún acceso recorre una flecha, todas las flechas arrancan atenuadas al 38 % (entrada de 0,2 de la unidad) y cada una se enciende, con su destello, cuando le toca, y sigue encendida hasta el final del paso: queda el rastro de lo que intervino (si el paso solo resalta casillas, no se atenúa nada). Durante la animación de la figura nueva siguen atenuadas las que no intervienen (clase `rep-atenua` en el svg y `rep-activa` en las que sí) y todas vuelven a la normalidad al terminar; y cuando llega la flecha nueva, ese bloque vuelve a parpadear, como el de cualquier puntero que recibe una dirección.
  También se resalta la casilla de una variable puntero que se pregunta en una condición (`p == NULL`, `!p`, `if (p)`) o que se libera
  (`free(p)`), sin flecha: `{ de: null, a }`. Al liberarse un bloque, la flecha, el borde y el aviso "liberado" cambian de a poco (una unidad,
  después del flujo). La flecha de un puntero liberado que pasa a `NULL` se retira roja y más gruesa.
  El reproductor mantiene la marca de la línea (y el cuadro "por ejecutar" y la consola) en la línea ya ejecutada mientras dura la animación,
  y la mueve al terminar; si se avanza antes, la marca se pone de inmediato. Hacia atrás no espera.
- `errores.js` y `mensajes.js`: los códigos y el catálogo de mensajes al alumno (el único lugar
  donde está la voz del docente).
- `regla.js`: la regla `memoria`.
- `figura.js`: la clase `Figura(contenedor, { cabezas })` con `mostrar(foto, anterior, { animar, duracion })`
  dibuja un `<svg>` con la pila (una caja por función en curso; las variables del cuerpo de la función
  aparecen desde el comienzo, atenuadas, hasta que se ejecuta su declaración) y el montículo en tres
  grupos: la lista (lo que se alcanza desde las `cabezas`, de izquierda a derecha), los nodos sin enlazar
  (los que solo señalan variables de la función en curso; van en una fila aparte, sin título, y pasan a la
  lista, con una animación, cuando algo de afuera los señala) y los inalcanzables (los que no alcanza
  ninguna variable: una fuga, en ámbar punteado). Sin `cabezas`, la lista es lo
  que alcanzan las variables de las funciones que llamaron a la que está en curso (con una sola función,
  todo es la lista). Las flechas van por canales y carriles, con el nombre de la variable junto a la punta. Una casilla de puntero mide siempre lo mismo (52, como cualquier casilla: `anchoDeCasilla`), guarde el punto, `NULL` o nada: así ni ella ni el bloque que la contiene cambian de tamaño cuando el puntero recibe una dirección, y los bloques vecinos no se corren.
  Un bloque liberado va rayado (patrón `rep-rayado`, borde de puntos y casillas translúcidas, para que no dependa solo del color; el «inalcanzable» —el que no alcanza ninguna variable, aunque otro bloque perdido lo señale: una fuga— sigue con borde ámbar de guiones y relleno liso); la flecha que sale de él, un dato viejo que quedó en la memoria, se apaga en gris (`rep-de-liberado`), y su cartel pasa a la izquierda, junto a la dirección, si de una casilla sale una flecha que lo taparía (las flechas se dibujan encima de todo). Un bloque liberado se ve mientras algo lo señale, y su flecha sigue con punta, continua y en rojo (el puntero todavía apunta; lo que ya no vale es la memoria), y en el paso en que se libera, primero destella (dos pulsos: se engrosa y brilla, `dDestello`, 0,9 de la unidad de tiempo) y después pasa de azul a rojo con un fundido, a la vez que el borde del bloque y su aviso. La roja queda más gruesa (3, clase `rep-roja-nueva`, como la retirada roja) mientras se ve ese paso, para que no dependa solo del color; toda flecha que se retira (el puntero pasa a `NULL`, el bloque sale de la vista, termina la función) conserva su color, azul o rojo, y va con grosor 3 (`rep-retirada`): el ámbar es solo de lo que llega; punteada y en rojo queda solo la que apunta a algo que ya no está o fuera de un arreglo. Lo que cambió con el paso
  anterior va en amarillo, y también lo que se escribió aunque haya quedado con el mismo valor (`x = 5;` con `x` en 5, un `scanf` que lee lo mismo: el motor anota en cada fotografía todas las casillas escritas, `escritas`, desde `escribir`, `escribirCadena`, `scanf` y las declaraciones con valor; de una estructura asignada entera, todos sus campos). Un puntero que recibe la misma dirección que tenía no se redirige: su flecha pasa a ámbar sin engrosarse, con la punta de siempre (`rep-reescrita`). La flecha que salió de una casilla que cambió va en ámbar y más gruesa (se
  dibuja desde su casilla hasta el destino). Un paso con movimiento tiene dos fases: primero se dibuja esa
  flecha (se dibuja hacia el bloque, que todavía está donde estaba; si el puntero iba a otro lado, la punta se
  desliza del destino viejo al nuevo; si pasó a `NULL`, la flecha se retrae hacia su casilla; las rutas se
  calculan también contra la disposición del paso anterior y se mezclan punto a punto; si había una flecha
  antes, primero se la ve resaltada y quieta, 0,6 de la unidad de movimiento), una pausa con todo quieto (1,1 veces lo que dura el dibujo) y después los bloques se
  reubican; las flechas hacia un bloque que acaba de aparecer se dibujan al final. `mostrar()` devuelve lo
  que dura la animación, para que la reproducción espere. Los nombres de las flechas que salen de una variable
  están ocultos y se ven con la ayuda «Nombres de las flechas» del panel de ajustes (se recuerda), o al señalar una flecha, una
  variable o un bloque; las flechas tienen un trazo ancho invisible para poder señalarlas, el cuadro dice
  de dónde sale y a dónde va, y un clic la deja fija hasta otro clic. Al terminar el programa (ya no hay
  funciones) los bloques se quedan donde estaban, solo con la marca «inalcanzable». Las cajas de la pila también
  se animan, en el tiempo B: la de una función que termina se cierra (su borde se achica de abajo hacia arriba mientras el contenido se recorta) y las de abajo suben;
  la de una llamada se abre de arriba hacia abajo y las de abajo bajan, a la par, sin pisarse. Al llamar a una función propia, el paso de los argumentos se ve con la caja de la función ya abierta (`planDeLlamada` en `figura.js`; los accesos de la traza llevan `llamada: true`, y el del parámetro `tipo: "parametro"`). Por cada argumento, de a uno: parpadea la casilla de la que sale (una variable, o la variable de `&x`; con un puntero, también su flecha y el bloque, como en `q = p`), parpadea la del parámetro y, si el parámetro es un puntero, se dibuja su flecha y parpadea lo que señala (salvo que ya haya parpadeado como origen). Cuando el argumento es `&x`, la casilla de `x` lleva además un `&` mientras parpadea (acceso con `direccion: true`; `marcaDeDireccion`): lo que se pasa es su dirección, no su contenido. La caja de la función se abre con los parámetros todavía sin valor (se esconden el texto y el punto de sus casillas, `ocultarParametros`): cada uno recibe su valor cuando termina de destellar (`revelar`) y en ese instante el valor resplandece y crece un poco (`brillar`) en el parámetro y en la casilla de la que sale, si el argumento es un valor. Lo mismo pasa con una copia de valor de una casilla a otra (`y = x`, `q = p` con `NULL`, `*p = x`): cuando llega la figura nueva el valor resplandece en el origen y en el destino. Con un puntero a un bloque, con `&x` o con una cuenta no hay brillo (ahí están la flecha, la `&` y el resalte del parámetro), y tampoco con una estructura entera. Un argumento que no sale de una casilla, como un número o una cuenta, resalta solo el parámetro. Con más de tres argumentos cada paso se hace para todos a la vez (`junto`). Un puntero que devuelve una función y se guarda en una variable se anima como una copia, sin casilla de origen. Una caja que gana una variable (la local de un bloque, como la `p` de un `else`) se expande, junto con las de abajo, antes que cualquier otra animación del paso: `mostrar` muestra primero la fotografía anterior con la variable ya en su caja, sin declarar (`fotoConLugar`), y después, desde ahí, el paso de verdad. Cada caja es un grupo con coordenadas propias, y las casillas
  de la pila (y las flechas que salen de ellas) la siguen mientras se mueve; la caja que se fue se conserva
  (clonada de la escena anterior) hasta que termina el movimiento. Cuando cambia el valor de una casilla que no es un puntero y a la que llega alguna flecha (`valorApuntadoCambio`), todas las flechas quedan difuminadas 0,6 unidades (clase `rep-aparte`) para que se vea la casilla en ámbar, y después recuperan su color con un fundido de 0,3 s (`rep-vuelve`); si no llega ninguna flecha, no se agrega pausa. Un paso que reserva un bloque (`malloc`) y además recorre una flecha (`*p = malloc(...)`, `p = malloc(...)` con `p` apuntando a algo) muestra primero el bloque solo, con su fundido, y 0,3 unidades después corre el paso de verdad desde esa figura (`fotoConBloque`): el recorrido, el destello de la flecha vieja y la flecha, que si el puntero ya apuntaba a algo se redirige en vez de desaparecer y dibujarse otra. Cada condición (`if`, `while`, `do`, la del medio de un `for`) son dos pasos del reproductor. Con la opción `preguntas` del motor (la pide `app.js` para el reproductor, y también `pruebas/reproductor.html`: quien arme un reproductor tiene que pedirla), la fotografía de la sentencia lleva `pregunta: { texto, celdas }` (un `for` en su primera vuelta tiene una fotografía propia para la pregunta, después de la inicialización) y la siguiente lleva `condicion: { texto, valor }`; las lecturas de la condición (punteros y variables numéricas) van en la pregunta y no en `accesos`. `Figura.mostrar` dibuja lo fijo de cada paso (`fijarEstado`): en el paso de la pregunta, un rótulo en la esquina de la figura (`¿ p != NULL ?`) y las casillas leídas con borde discontinuo (`rep-consulta`), que aparecen cuando termina la animación del paso; en el paso de la respuesta, el recorrido por las flechas que haya, `→ verdadero` o `→ falso` (0,8 unidades) y el rótulo con el resultado queda hasta el paso siguiente. No hay pausas de lectura: el alumno decide cuánto mira. Los valores que muestra un `printf` se resaltan al ejecutarse la línea, no al llegar a ella: con la opción `preguntas`, la fotografía siguiente lleva `muestra: { celdas }` (las casillas de las que salieron). En el paso de la transición, después del recorrido por las flechas que haya, `iniciarFlujo` enciende esas casillas en violeta (borde sólido y grueso, `rep-muestra`, variable `--salida`) y las deja 2 unidades; a la vez, el reproductor (por `alMuestra`) muestra el texto nuevo de la consola en letra blanca y negrita sobre violeta intenso (`rep-salida-nueva`, `--salida-intensa`, uno por tema) y lo vuelve normal cuando las casillas se apagan, justo antes de que la marca de línea avance. Al retroceder no hay resalte. Una variable numérica, un campo, un elemento o lo que apunta un puntero marcan su casilla; una expresión (`i * 2`) marca las variables que usa; un literal no marca nada. Falta `puts` y `putchar`. Lo mismo con `scanf`, al revés (de la entrada a la figura): con la opción `preguntas`, la fotografía siguiente lleva `lectura: { desde, hasta, celdas, agotada }` (el trozo de la entrada que se leyó, las casillas que recibieron los valores y si ya no quedaba nada que leer) y `ejecutar` devuelve `entrada` (el texto completo). Si el programa tiene entrada, el reproductor (`crearReproductor({ entrada })`, que `app.js` le pasa) muestra una línea «Lo que ingresa el usuario» con el texto, lo ya leído atenuado y, al ejecutarse el `scanf`, el trozo nuevo en blanco sobre violeta mientras las casillas de destino se encienden en violeta (el mismo mecanismo y los mismos tiempos que `printf`); si la entrada se agota, se marca con un `⏎` atenuado y no se resalta ninguna casilla. Si el destino es una variable puntero (`scanf("%d", p)`), primero se recorre su flecha, con el destello y el atenuado de siempre, y después se encienden la casilla y el trozo de la entrada. Una entrada que no coincide con el formato no resalta nada por ahora. El rótulo no corta la condición: si no entra en el ancho pasa a la línea de abajo, y en el teléfono en vertical la respuesta va en su propia línea. En pantallas grandes (`rep-ancho` y no `rep-compacto`, también en pantalla completa) el rótulo no flota sobre la figura: va en una franja reservada arriba de ella (`rep-franja-pregunta`, `Figura.franja`, `ponerRotulo`), alineada con el código, que existe siempre y no mueve nada (su alto se le descuenta a la figura). Para que el rótulo llame la atención aunque esté en un lugar fijo, al avanzar llega desde la izquierda como un resorte (`rep-pregunta-entra`: se pasa 14 px, vuelve 8 px hacia atrás, rebota dos veces más y queda fijo, en 1,1 s; sale del borde izquierdo de la franja, recortado con `overflow-x: clip`; en el teléfono con un tercio de recorrido, `--amp`) y después su borde destella una vez (`rep-pregunta-llama`); la respuesta, que ensancha el rótulo, lo empuja 8 px (`rep-pregunta-empuja`). `llamarLaAtencion` / `empezarAtencion` calculan la demora al ponerlo en la página, porque una animación de CSS empieza al entrar. La franja tiene un fondo apenas teñido mientras hay una condición. Cuando se sabe el resultado, el borde del rótulo y el fondo de la franja pasan a verde si es verdadero (`--bien`) y a gris pizarra si es falso (`--falso`, no el rojo: «falso» no es un error), y la respuesta lleva `✓` o `✗` (`rep-pregunta-si`, `rep-pregunta-no`). Con movimiento reducido no hay animación. La respuesta del rótulo no ocupa lugar hasta que le toca aparecer (`hidden`): el rótulo se ensancha recién entonces, no mientras corre el flujo de la flecha. Una condición que llama a una función cuyo cuerpo tiene otras condiciones: cada una tiene su pregunta y su respuesta (el motor cuenta las condiciones anidadas por función, `enCondicion` se reinicia al entrar en una). Si la condición lee punteros, mientras se ve la pregunta las flechas que no intervienen se atenúan al 38 % (`rep-foco-pregunta`) y quedan a la vista las que salen de los punteros que se leen o que la evaluación recorre (`pregunta.enfoque`, `rep-enfocada`); con solo números no se atenúa nada. En el paso de la respuesta no se vuelve a atenuar: el recorrido sigue desde ese estado. Al pasar el cursor sobre una variable o un bloque se muestra su contenido (tipo,
  dirección, campos, adónde apunta cada puntero y, si cambió con la línea anterior, adónde apuntaba antes) y se resaltan sus flechas. `dibujarFotografia(foto, anterior)`
  es la versión sin animación que usa la página de pruebas.
- `reproductor.js`: `crearReproductor({ codigo, traza, error, titulo, funciones, cabezas })` devuelve el paso
  a paso: el código con resaltado de sintaxis (el de `editor.js`) y desplazamiento horizontal, la línea que
  está por ejecutarse resaltada y el código de afuera de la función en curso atenuado (`r.funciones` dice
  dónde empieza y termina cada una), la figura, lo que muestra el programa y los controles (botones, barra,
  flechas del teclado y velocidad, que se recuerda; la velocidad fija la unidad de movimiento y la reproducción
  espera a que termine la animación de cada paso, con un descanso). La velocidad más lenta es «Cámara lenta» (4,8 s por paso) y se guarda por su nombre. Los botones «Detener» (o la barra espaciadora) y «Repetir» (o la tecla R) sirven para explicar un paso con calma; solo se ven si se tilda «Explicar» (se recuerda); en ese modo se ocultan Inicio, Reproducir y Final (quedan la barra de pasos y las teclas Inicio y Fin) y la barra se queda con cuatro botones. Las teclas funcionan siempre: detener congela la animación donde está y seguir la reanuda; avanzar, retroceder o repetir la reanudan. Para poder congelarlo todo, los temporizadores y la hora de las animaciones calculadas cuadro a cuadro salen del reloj de `js/motor/tiempo.js` (`tiempo.esperar`, `tiempo.cancelar`, `tiempo.ahora`) y no de `setTimeout` ni `performance.now`; las animaciones del navegador se pausan con `getAnimations`. Los pulsos del paso de argumentos de una llamada duran una unidad y se solapan un poco (`PULSO`, en `figura.js`). Una función que termina sin `return` muestra un paso
  en su llave de cierre, con sus variables todavía en la pila. Los estilos están en `css/reproductor.css`.
  Las ayudas visuales se eligen en un panel de ajustes (el engranaje de las herramientas del reproductor, `js/ajustes.js`): dos perfiles,
  «Práctica» y «Explicación», que fijan todas de una vez, y «Personalizar», con una casilla por ayuda (si no coincide con
  ningún perfil, se lee «Personalizado»). Se guardan en este navegador y solo cambian lo que se dibuja, nunca lo que
  corrige el motor. Hoy son «Brillo de los valores que se copian» (activada de fábrica: el valor resplandece en el origen
  y el destino de una copia y en el parámetro que lo recibe), «Brillo del valor que se asigna» (solo en Explicación: el valor nuevo que no sale de otra casilla —un literal, una cuenta, `x++`, `NULL`— resplandece en su casilla; el motor anota esas casillas en `foto.escrituras`, y un puntero a un bloque no tiene texto, así que no brilla), «Brillo de los valores de una condición» (solo en Explicación: los valores que se leen resplandecen al empezar el paso de la respuesta (después de ver la pregunta y al apretar «Siguiente»; antes del recorrido y del resultado: la condición lleva `celdas` en la traza), y el de la casilla a la que se llega siguiendo un puntero —`p->dato`, `*p`— cuando el recorrido llega a ella) y «Nombres de las flechas». Para sumar una, se agrega una
  entrada a `AYUDAS` (con su valor en cada perfil de `PERFILES`) y el panel la muestra sola; el reproductor la lee con
  `ajustes.valor(clave)` y la figura la recibe con `fijarAyudas`. «Explicar» y la velocidad siguen en la barra.
  **Punteros sin inicializar** (ayuda «Punteros sin inicializar», apagada en Práctica y encendida en Explicación): un puntero que nunca recibió una dirección (`int *p;`, el campo `sig` de un nodo recién reservado) se dibuja con la casilla vacía, un punto hueco y una flecha punteada, en un color propio (`--incierto`, ni el rojo del error ni el ámbar de lo nuevo), hacia un «?»: apunta a algún lado, pero no se sabe adónde (la fotografía lo marca con `ptr: true` en el valor `sinvalor`, y `pendiente()` de `traza.js` se lo quita a las variables que todavía no se declararon). Sin la ayuda, la casilla dice «?» como antes. Al encenderla o apagarla se vuelve a dibujar el paso de ahora. **Copiar** un puntero sin inicializar (`int *q = p;`, `q = p;`) ya no detiene el programa, como en C: `q` queda igual de sin valor (`evaluarConOrigen(n, true)` en el motor); el error `VARIABLE_SIN_VALOR` aparece donde se lo usa (`*q`, `q == NULL`, `q->campo`). Pasarlo como argumento o devolverlo siguen deteniéndose.
  **Flechas que se contraen y flechas que se desvanecen** (figura, siempre, sin ayuda): el criterio es qué le pasa al puntero. Si el puntero sigue ahí y su flecha termina (`p = NULL;`, también si apuntaba a un bloque liberado, o si no tenía dirección y su flecha iba a un «?»), la flecha **se contrae** hasta su casilla (`retiradas` con `haciaNulo`, en `construir`; se dibuja en `pintarFlechas`): hasta el 70 % del tiempo A se recoge y después el punto se achica y la palabra `NULL` emerge (`puntoANulo`). Si el puntero mismo desaparece (se va la caja de su función, también la de `main` al terminar el programa, o termina el bloque `{ }` o el cuerpo de un `for` donde estaba declarado), la flecha **se desvanece** en su lugar (`seVa`), y también la casilla de la variable (`variablesQueSalen` en `mostrarBase`: se clona su grupo `.rep-var` de la escena anterior y se desvanece con `desvanecen`; la caja conserva su alto hasta el tiempo B, en que se achica: `m.encoge`). Solo se desvanecen las variables que contienen punteros: una `int` que sale de un bloque sigue desapareciendo de golpe. En sentido contrario, un puntero que pasa de `NULL` a una dirección retira la palabra y crece el punto antes de que la flecha salga (`nuloQueSale`; no cuando la flecha va a un bloque que acaba de aparecer, que se dibuja al final), y en uno que no tenía dirección y recibe una (`desdeIncierto`, `flechaDesdeIncierta`), durante la retención la flecha del «?» pasa de magenta punteada a ámbar continua (y el punto hueco de la casilla, a lleno) y después se ensancha, con la punta de su tamaño de siempre (el recorrido al «?» es corto y sale del medio de la casilla: una punta grande lo taparía); luego se redirige al destino deformándose de un recorrido al otro (`mezclar`, así la punta gira de a poco de la derecha a la dirección en que llega, en lugar de cambiar de golpe), mientras la punta crece hasta la de una flecha nueva y el «?» se desvanece en su lugar; esa punta se dibuja aparte, y el cuerpo termina adentro de ella para que no asome por sus costados. Cada momento tiene su etapa. Si el destino es un bloque que acaba de aparecer (`nuevo = malloc(...)`: la flecha es `tarde`, con `viejoIncierto` en lugar de `viejo`), la misma secuencia en otros tiempos (`inciertaTarde` en `mostrarBase`): la flecha al «?» sigue igual mientras corre lo de antes, pasa a ámbar y se ensancha mientras aparece el bloque, y se redirige a él cuando ya está, en el tiempo en que se dibujaría una flecha nueva. Mientras una flecha mide menos que su punta (mientras nace o se recoge) se dibuja sin ella (`grupoDeFlecha`, `dibujarNuevas`): si no, la punta, que se dibuja hacia atrás desde el extremo, taparía la casilla de la que sale. `NULL` se ve en negrita y en el gris pizarra de lo falso (`--falso`). Las etapas (`avanzarPorEtapas`) las nombran: «La flecha de p se recoge: el puntero pasa a NULL» y «Se desvanecen las variables del bloque que termina».
  **El orden de un paso con algo que sale de su ámbito**: en la traza, la fotografía que sigue a la última sentencia de un bloque o de una función ya trae la salida de ese ámbito, y la figura anima primero el efecto de la sentencia y recién después lo que sale. Si el paso tiene un efecto y a la vez sale una caja o variables con punteros (y no es el de una condición), `mostrarBase` lo encadena en dos tiempos, como las cajas que crecen: primero la fotografía de ahora con lo que sale todavía en su lugar (`fotoConSalida`: flechas que cambian, bloques que se reubican) y, desde ahí, el paso que desvanece la caja de la función (con sus flechas) o las variables del bloque y después acomoda la pila (la caja se achica, `main` sube). Ese segundo tiempo usa el tiempo A solo para desvanecer (0,7 de una unidad, sin la pausa previa con la flecha resaltada, que queda para las flechas que se contraen o se redirigen) y el B para reubicar. La caja de una función que termina ya no se pliega: se desvanece (`cajasQueSalen`). Un paso con una condición no se encadena (se anima de una vez). Al contraerse una flecha que iba a un «?», el «?» se queda donde estaba y se desvanece de a poco.
  **«?» magenta y «×» roja** (figura): el «?» es de lo que no se sabe (un puntero que nunca recibió una dirección) y la «×» de lo que ya no está (la flecha roja punteada, hacia una variable que dejó de existir). La flecha del «?» conserva su magenta siempre: cuando aparece (se engrosa como toda flecha nueva, pero no pasa al ámbar de lo que llega, con la cabeza también magenta, en `grupoDeFlecha` y `.rep-flecha-g.rep-nueva .rep-flecha-incierta` de `reproductor.css`) y cuando se retira. Toda flecha que se retira, también la punteada, se resalta y engrosa conservando su color (`retirada` ya no excluye las de tipo `perdida`), salvo la del «?», que se retira con su grosor: es corta y sale del medio de la casilla, y una punta grande la taparía. El «✗» queda reservado para el falso de una condición.
  **La flecha cuyo destino se va** (figura, siempre): cuando un puntero guarda la dirección de una variable de una función o de un bloque `{ }` que termina (`return &x;`, `b = &y;` al final del bloque), se ven tres tiempos. Primero el efecto, con lo que se va todavía en su lugar: la flecha ámbar llega hasta la variable (es el paso encadenado de `fotoConSalida`, que ahora también encadena cuando lo que sale es el destino de un puntero, aunque no tenga punteros). Después, en el primer 40 % del tiempo A del segundo paso, la caja de la función (o la variable del bloque) se desvanece, con la flecha ya roja y continua desde el comienzo de este tiempo. Por último, desde el 50 %, la punta retrocede hasta el muñón de la «×» mientras la flecha roja se vuelve punteada (`flechaQueRetrocede`; `destinoSeVa` y `destinoViejo` se marcan en `construir` cuando una flecha que sobrevive tenía destino en una caja de la pila y ahora termina en una «×»). Dura 1,6 unidades; la etapa se llama «La flecha de c retrocede: lo que señalaba ya no existe». Si el puntero ya apuntaba a la variable de antes (el paso de cierre del bloque es otra sentencia), solo se ven el desvanecimiento y el retroceso. La fotografía de en medio muestra lo último que valían las variables que se van (la traza lleva `salieron`: se captura en `cerrarAmbito` del intérprete; así se ve `y = 4;` antes de que `y` desaparezca) y deja de marcar como «muerto» (rojo) al puntero que las apunta: mientras la variable sigue ahí, la flecha, su punta y su punto son ámbar, y pasan a rojo con el segundo tiempo (la flecha ya roja desde su comienzo; se vuelve punteada al retroceder). Las variables sin punteros del bloque que son el destino de una flecha también se desvanecen ahora (las demás, `int` sueltos, siguen desapareciendo de golpe).
  **«Inalcanzable» después de que la flecha se va** (figura, siempre): un bloque que hasta el paso anterior alguien apuntaba y ahora no (`*lista = nuevo;` deja solo al nodo viejo) mostraba su borde punteado y el aviso «inalcanzable» desde el primer cuadro, cuando la flecha todavía lo apuntaba. Ahora el borde y el aviso (`rep-huerfano-nuevo`, un borde superpuesto y el texto) aparecen con un fundido de media unidad cuando termina el tiempo A, es decir, cuando la flecha ya se fue (`aparecerHuerfanos` en `mostrarBase`; la escena guarda `huerfanos` para saber quién ya lo era). Sin animar, se ven de una vez. Y el bloque que `malloc` acaba de reservar no dice «inalcanzable» mientras espera su flecha: en el paso `p = malloc(...);` con `p` apuntando ya a otro bloque, la figura pone primero el bloque nuevo, todavía sin flecha (`fotoConBloque`), y esa fotografía lleva `enCamino` con los bloques recién reservados para que no se los marque como huérfanos; la flecha llega en el paso de verdad.
  **Referencias de la figura** (`js/motor/leyenda.js`): el botón «ⓘ», junto al engranaje de las ayudas, abre una tarjeta que explica cada tipo de flecha (normal, nueva, que se retira, a un bloque liberado, a algo que ya no existe con su «×», fuera del arreglo, sin dirección con su «?», de un bloque liberado, con nombre), las casillas y bloques (`NULL`, sin valor, que cambió, «liberado», «inalcanzable») y cómo se mueven las flechas (se contrae, se desvanece, retrocede, se desliza). Cada muestra se dibuja con las mismas clases CSS de la figura (con sus propias puntas y su propio rayado, para no depender de las de la figura), así cambia con el tema y no se desfasa si se cambia un estilo. Las que dependen de una ayuda visual (hoy «Punteros sin inicializar» y «Nombres de las flechas») dicen «Requiere: …», si está activada o no, y llevan un botón para activarla o desactivarla que se mantiene al día con el panel de las ayudas. Para sumar una flecha nueva hay que sumar su entrada en `FLECHAS`: la prueba de pruebas/index.html compara las clases `rep-flecha-…` que escribe `figura.js` con las de las entradas y falla si falta una.
  **Exámenes resueltos** (`examenes.html`, `js/examenes.js`, `css/examenes.css`, carpeta `examenes/`): una página aparte (no está enlazada desde la portada todavía) con los ejercicios de los exámenes y su solución. `examenes/indice.json` lista los archivos (`{ "examenes": ["2026-c2-parcial-2.json"] }`, uno por examen y con el nombre de su `id`) y cada examen es `{ id, titulo, detalle, fecha, visibleDesde, ejercicios }`; cada ejercicio, `{ id, titulo, puntos, resumen?, enunciado, codigoDado?, continua?, ejemplo?, dibujos?, modulos, programa, entrada, salida, nota? }` (`ejemplo`: el «Por ejemplo» del examen, tal cual, con sus espacios), y cada módulo, `{ id, titulo, puntos, enunciado, solucion, explicacion }` (un ejercicio sin funciones, como los de los recuperatorios, es un solo `main` con un comentario que marca cada inciso, y cada módulo es el tramo de su inciso; las declaraciones y la lectura inicial van en un módulo previo sin `puntos` cuyo `id` no es una letra, y su solapa va sin letra) (el enunciado, con `código` entre acentos graves, `- ` para listas y `! ` para advertencias, como el de las consignas). La solución de cada módulo se muestra con el código pintado y una explicación breve (por qué un procedimiento o una función, por qué por valor o por referencia, el caso base de una recursión), y debajo de las solapas, en su propia sección, el paso a paso del programa completo (`programa` y `entrada`) con la figura y todas las ayudas. Se navega en tres niveles, como las series: la lista de exámenes (una tarjeta cada uno, con el aviso «Oculto para los alumnos» en el modo docente si todavía no llegó su `visibleDesde`), la página de un examen (su detalle y una tarjeta por ejercicio, con el campo opcional `resumen` o, si falta, los nombres de los módulos) y la página de un ejercicio (el enunciado general a la vista y debajo las solapas, una por módulo, y por último el paso a paso del programa completo). Las direcciones son `#/`, `#/2026-c2-parcial-2`, `#/2026-c2-parcial-2/ej2` y `#/2026-c2-parcial-2/ej2/b`; pasar de una página a otra suma una entrada al historial («atrás» sube un nivel) y cambiar de solapa, no. Cada solapa lleva los rótulos «Enunciado · 12 puntos», «Resolución» y «Explicación» (la primera línea de antes, con el nombre del módulo, repetía la solapa). Al elegir una solapa la tira se desliza (solo ella, no la página) hasta dejarla entera a la vista y, si se puede, en el centro; al abrir un enlace directo se centra de una vez y otra vez cuando termina de cargar. **Formato del código de los exámenes** (`solucion` y `programa`; el `codigoDado` queda como en el examen): una línea en blanco entre las funciones y después de los `#include`, después de cada bloque cerrado, antes de cada estructura de control (salvo la primera de su bloque o la que sigue a un comentario de una línea, como el que marca un inciso), después del grupo de declaraciones y antes del `return` final; ninguna justo después de abrir una llave ni justo antes de cerrarla; las líneas en blanco van vacías, sin espacios. La prueba de `pruebas/index.html` (`faltasDeFormato`) falla si se rompe alguna de esas reglas, salvo la de las declaraciones, que se cuida a mano. **Estilo del código de los exámenes** (pensado para no perder a los alumnos en el paso a paso; `faltasDeEstilo`, también en esa prueba): una estructura se inicializa **campo por campo**, no con llaves (los arreglos con llaves sí; así cada campo es un paso y la figura muestra los que faltan con «?»), y como mucho **una función propia por línea**, contando las anidadas (`f(g(x))`) y las repetidas (`f(1) + f(2)`): cada llamada que abre una caja tiene su paso. Las funciones de la biblioteca (`printf`, `scanf`, `strlen`) no cuentan porque el reproductor no las ejecuta paso a paso, y «propia» es la que se define en el mismo programa. Una condición con `&&` entre dos funciones propias también se avisa (separarlas cambia el cortocircuito: se decide caso por caso). Además, como **estilo** (la prueba no lo exige), el valor que devuelve una función propia se guarda antes en una variable (`float media = temperaturaMedia(resumen);` y después el `printf`), para que el alumno vea cómo el resultado cae en una casilla. Se aplica a lo que escribimos nosotros (ejemplos, soluciones, exámenes, programas de prueba), no se le exige al alumno; las consignas ya publicadas (sobre todo TAD) se revisan aparte. Las tarjetas son las de las series (`.tarjeta`, `.estado`, `.grupo`). El paso a paso es uno solo por ejercicio y no depende de las solapas; si el enunciado pide módulos sin `main()`, el `programa` lleva uno de demostración y la `nota` (que se ve justo arriba del reproductor) lo aclara. Un reproductor limitado a cada módulo, con su propia demostración, queda como mejora posible. Los dibujos de un ejercicio por ahora son arreglos (`{ titulo, valores }`, los mismos casilleros de las consignas); fichas, cadenas y tablas se sumarán sacando de `app.js` las funciones que dibujan. `visibleDesde` (AAAA-MM-DD) esconde el examen de la lista hasta esa fecha, salvo en el modo docente o en esta PC (`esLocal()` y `esDocente()` de `estadisticas.js`, como las series ocultas): es un resguardo, no un secreto, porque el archivo se puede leer en el repositorio si es público, así que lo seguro es no subir el examen hasta después de tomarlo. La prueba de `pruebas/index.html` comprueba la forma de cada archivo, que la solución de cada módulo esté escrita igual dentro de `programa`, que los puntos de los módulos sumen los del ejercicio, y que el programa corra en el motor con su entrada y muestre lo que dice `salida`. Si el ejercicio pide módulos sin `main()`, el `programa` lleva uno de demostración y la `nota` lo aclara.
  **Regla de los exámenes resueltos:** el enunciado (el general de cada ejercicio y el de cada módulo) es fiel al examen original y no lleva nada que el examen no tuviera (ni dibujos, ni ejemplos, ni fichas). Todo lo que agregamos va en la explicación o en el «Seguimiento» desplegable de cada módulo (`tituloDibujos`, `introDibujos` y `dibujos`: arreglos, dígitos con aportes o fichas, cada uno con título, dibujo y texto), y el seguimiento se entiende solo: no depende del `main` de demostración (que no es parte del examen y solo se ve en el paso a paso del final); si usa un ejemplo, lo presenta en su introducción.
  **Ejercicios de varios archivos** (un TAD: `libTADOrden.h`, `libTADOrden.c` y `main.c`): en lugar de `programa`, el ejercicio trae `archivos: [{ nombre, codigo }]` y cada módulo, `archivo` (a cuál pertenece; su `solucion` es un pedazo de ese archivo, tal cual). `completarEjercicio` (`js/examenes-archivos.js`) arma `programa` (los archivos unidos, separados por una línea en blanco; el motor ignora los `#include` propios y carga lo que está dentro de las guardas `#ifndef`/`#endif`: `preproc_ifdef` en `interprete.js`) y `tramos` (`[{ nombre, desde, hasta }]`, las líneas de cada archivo en el texto unido). El reproductor recibe `archivos: tramos` y muestra una pestaña por archivo, con la numeración de cada uno desde 1, que sigue al cursor (`verLinea`); el estado dice «línea N de archivo». En cada módulo, el botón de descarga baja el archivo entero al que pertenece (un pedazo no compila solo) y el del programa, un `.zip` con los archivos y su LEEME (cada archivo con su cabecera de comentario). Cada archivo sigue el formato de código de los exámenes y la prueba comprueba que los tramos coinciden con el código de cada archivo.
  **Un arreglo de estructuras es una tabla** (figura, siempre; `esTabla`, `disenoDeTabla` y `Pintor.tabla` en `figura.js`): una fila por elemento, con su índice a la izquierda, y los nombres de los campos una sola vez, arriba (una estructura dentro de otra es un grupo de columnas con su nombre encima; una cadena sin valor es una sola casilla «?» para no ensanchar la columna). Ocupa el ancho de UNA estructura y crece hacia abajo (antes, 14 estructuras una al lado de otra pasaban de 14.000 unidades de ancho). Las anclas de una tabla son `lateral`: una flecha de la pila que apunta a una fila o un campo llega por el costado (`pila-pila`, no `pila-sobre`: bajar desde arriba cruzaría las filas de arriba) y marca la fila con su recuadro (`rep-fila-tabla` + `rep-apuntada`).
  **Seguir la acción** (herramienta de reproducción, encendida por defecto: `seguirAccion` en `ajustes.js`): después de pintar un paso, `Figura.seguirAccion` desplaza el contenedor de la figura (scroll) para que quede a la vista lo que pasa en el paso: las casillas con `rep-cambio` y las puntas de las flechas nuevas (`rep-nueva`). Mientras corre el flujo (el recorrido de las flechas sobre la figura del paso anterior) la figura nueva todavía no está en la página y no se la puede medir: el seguimiento espera y se hace cuando aparece (`seguirPendiente`, en `terminarFlujo`); antes se medía en cero y la vista subía al comienzo del paso y volvía a bajar al final. Si todo junto entra, se muestra todo; si no, las dos puntas de las flechas, o solo adonde llega, o (sin flechas, como una función nueva) el comienzo de lo que cambia. Todo se mide donde QUEDA al terminar el paso (`hasta` de cada caja y bloque, `absolutoFinal` para las puntas de las flechas, y las cajas nuevas enteras: `m.nuevo`), no donde está al empezar la animación (la caja nueva todavía cerrada y las de abajo sin correr): así la vista ya está bien cuando empieza el paso. Si entra, se suma la caja de la función en curso (la que se sigue con el código, aunque en ella no cambie nada) y, a cada casilla que cambia, el nombre de su variable; se prefiere esa caja con lo que cambia antes que la caja entera de `main` sin ella. Se llama dos veces por paso (ya, y cuando termina la animación, por si algo cambió); si se desplaza la figura a mano (`wheel`, `touchmove`) no se mueve hasta el paso siguiente (`tocada`). (Vista simplificada) Las celdas de índice que aparecen o pasan a otra casilla (`indiceCambia`, comparando su `data-i` con la figura anterior, aunque el paso no se anime) se siguen junto con la casilla que señalan, y van antes que lo demás: en un arreglo largo se ve moverse la celda, no la variable del índice (que queda al principio). Si la casilla que cambia no entra con su nombre, se la muestra sola (`sueltas`) en vez de volver al principio. Y si no aparece nada (ni cajas ni flechas nuevas) y lo que cambia ya está a la vista, la figura no se mueve: así no va y viene cuando el alumno la desplazó hasta donde trabaja el índice. La casilla que señala una celda de índice se mide por su ancla (`absolutoFinal`), no por su texto: el de un espacio no mide nada y daba el origen del dibujo.

  **Zona de datos fija** (vista simplificada): las variables que no son punteros (la zona de arriba de la línea) van en un grupo propio, `g.rep-zona-fija`, que en cada `scroll` del contenedor se corre lo mismo que se desplazó la figura de costado (`aplicarZonaFija`, también al dibujar un paso, al poner la copia del paso anterior y al cambiar la escala): al recorrer un arreglo largo, las variables siguen a la vista. Se fija solo si ninguna flecha llega a la zona (la de un puntero a un `int`, que sale de la zona de abajo y quedaría cortada: `data-libre`) y si la zona entra a lo ancho en la vista (`data-ancho` por la escala); si no, queda como antes. Las piezas de la zona llevan `fija`: `absolutoDe` y `absolutoFinal` les suman el corrimiento (así los destellos y trazos de la animación van donde se ve la casilla), y las marcas que quedan durante el paso (las de una pregunta) van en la capa de la zona (`zonaFija.capa`), para seguirla si se desplaza la figura. En `seguirAccion`, lo de la zona fija solo cuenta por su altura: de costado se ve siempre.
  **El cuadro de información con el dedo** (figura, `vigilarTip` y el manejo de `pointerup` en `figura.js`): se abre con un toque (apoyar y soltar sin mover más de 10 px), no al apoyar el dedo (que es cómo empieza un desplazamiento de la página: el navegador manda `pointercancel` y no se abre nada). Un cuadro abierto con el dedo (`tipTactil`) se cierra solo con un toque fuera del dibujo, al desplazar la página o la figura (`scroll` en captura) o cuando la figura sale de la pantalla (`IntersectionObserver`): está pegado a la pantalla y, si no, quedaba lejos de lo que describe.
  **Plegar las cajas de una recursión** (ayuda «Plegar las cajas de una recursión», `plegarPila`: encendida en los perfiles Explicación y Detallado, apagada en Práctica; `marcosAPlegar` y `textoPlegado` en `figura.js`): en un tramo de dos o más cajas seguidas de la misma función queda completa solo la caja en curso (y, cuando esa va a devolver un valor, `foto.retorno`, también la que la llamó: ahí llega lo que devuelve); las demás se juntan en UN bloque plegado (`caja.plegada`) con un renglón por llamada, `aplicarDano(vidas, 2, 50)` (los parámetros por valor; de un puntero, su nombre), de la más reciente a la más vieja: hasta cuatro, o tres y «… y N más». La altura del bloque no crece con la profundidad de la recursión, así `main` se sigue viendo con N = 50. Sin variables ni flechas. Una caja a cuyas variables apunta alguna flecha no se pliega (y corta el bloque). La fotografía de cada caja trae `parametros` (cuántas de sus primeras variables son parámetros). El bloque se puede señalar o tocar: su cuadro dice, de cada llamada, lo que vale cada variable (`datos` con id negativo, el de la caja más vieja del bloque, y `plegada: true`; `descripcionLarga`). Una caja que se pliega sale como cualquier otra (las variables con punteros se desvanecen); la que se abre crece.
  **Vista simplificada** (herramienta de reproducción «Vista simplificada», apagada por defecto; en el código conserva el nombre de antes, «abstracta», para no apagarla a quien ya la tenía prendida ni romper los dibujos que la fijan: `vistaAbstracta` en `ajustes.js`; `esAbstracta`, `disponerAbstracta` y `fijarVista` en `figura.js`): una segunda vista de la figura del reproductor, sin las cajas de las funciones. Cada puntero va **encima de lo que señala**, con una flecha corta hacia abajo (tipo `encima` en `describirEn` y `rutaPuntos`); con un solo puntero sobre un bloque, su casilla queda sobre el centro del bloque y el nombre sobresale a la izquierda; con varios, el primero (la cabeza, por ejemplo `lista (main)`) queda sobre el centro y su flecha llega al medio del bloque, y los demás van a su derecha. Si dos variables a la vista se llaman igual, la función de cada una va en un renglón debajo del nombre, entre paréntesis, a 10 px y en gris (`rep-nombre-funcion`), alineada a la derecha contra la casilla y sin pasar su alto: el rótulo casi no se ensancha y los bloques no se corren cuando el nombre pasa a repetirse. Cuando el rótulo cambia (el nombre deja de repetirse o empieza a hacerlo), la casilla se queda donde estaba (`corrimiento` en `mostrarBase`), el renglón de la función se desvanece o aparece y el nombre baja o sube a su lugar, de a poco. Una estructura cuyos punteros van todos al mismo bloque (una `TLista` con su `primero`) también va encima. Un puntero en `NULL` no señala nada: lleva `NULL` escrito en su casilla, igual que el `sig` del último nodo, y va a la fila libre (no hay un bloque NULL al final de la lista: un `anterior = NULL` no tiene que ver con el final de la lista). Cuando un puntero pasa a `NULL` (por ejemplo `aux` al terminar un recorrido), su flecha se recoge, aparece la palabra y después la casilla sube a la fila libre. Un puntero sin valor también va ahí, con su flecha al «?», como en el mapa de memoria: apunta a algún lado, pero no se sabe a dónde. Cuando en un mismo paso la sentencia hace algo y además termina una función (el `return nuevo;` de `crearNodo`), el orden es: primero la flecha llega a su destino, sin que nada se mueva; después se desvanece lo que sale (`nuevo (crearNodo)`), y recién ahí todo se reubica, una sola vez (opción `congelar` de `mostrarBase`, que usa el primer tramo de `fotoConSalida` solo en esta vista; si en ese tramo aparece algo nuevo, se reubica como siempre). En ese primer tramo la figura conserva el alto que tenía, para que no se corte lo de abajo, y el rodeo de la flecha baja al nodo con un tramo final más largo que la punta. En el mapa de memoria sigue el orden de siempre: el efecto completo y después se cierra la caja. **La dirección de un puntero en una condición** (con la ayuda «Brillo de los valores de una condición»; también en el mapa de memoria, donde el bloque ya tiene su dirección escrita arriba: esa resplandece en lugar de agregar otra): el puntero cuyo valor va a la pregunta (`aux` en `aux != NULL`, el `sig` en `aux->sig != NULL`, `lista` de `main` en `*lista == NULL`) muestra en su casilla, en lugar del punto, la dirección que guarda, la misma que aparece en el rótulo, y encima de lo que señala aparece esa misma dirección; las dos resplandecen como los demás valores, quedan a la vista mientras el rótulo muestra la condición con los valores y, cuando se ve la respuesta, vuelven de a poco a como estaban (`mostrarDirecciones` en `iniciarFlujo`, `direccionLeida`). El puntero que solo se recorre para llegar al valor (`aux` en `aux->sig`) conserva su punto: su dirección no está en la pregunta. Solo se muestra si la dirección se sabe sin contar tamaños (un puntero al comienzo de un bloque o de una variable: `direccionEnEscena`). En la vista simplificada, la dirección de encima de un nodo va sobre su línea de arriba, del lado donde no llega la punta de ninguna flecha (a la izquierda; si no, a la derecha; si no, al medio: `lugarDeDireccion`). **La dirección de un puntero que se copia** (`q = p`, `aux = aux->sig`, `*lista = nuevo`, `p->sig = nuevo`; con la misma ayuda y en las dos vistas): 1) parpadean el puntero que se copia, su flecha y lo que señala; 2) al terminar el parpadeo aparece con su brillo, en la casilla de ese puntero, la dirección que guarda (y encima de lo que señala, la misma); 3) se resalta la casilla que la recibe; 4) se dibuja su flecha nueva, con las direcciones todavía a la vista; 5) cuando la flecha llegó, la dirección aparece con su brillo en la casilla que la recibe (y la de encima del bloque resplandece otra vez); 6) todas vuelven de a poco a ser puntos, y recién después (en la vista simplificada) se reubican los bloques. Los pasos 1 a 3 corren en el recorrido, sobre la figura anterior (el tipo de acceso `copia` en `iniciarFlujo`, que deja la lista en `direccionesCopiadas`); los 4 a 6, en la figura nueva (`pasarDireccion`, que alarga la pausa antes de la reubicación). Para que la dirección de encima del nodo no cambie de lado entre las dos figuras, en el recorrido se elige contando también donde va a llegar la flecha nueva (con los bloques donde todavía están mientras se dibuja), y la figura nueva la deja ahí si sigue libre. Los números que agrega `pasarDireccion` están ocultos por sí mismos (los muestra su animación) y se quitan cuando ella termina, y el recorrido del paso siguiente descarta los que hayan quedado: una copia de la figura (el recorrido, lo que se desvanece) no los mostraría quietos encima del punto. Con el puntero que devuelve una función (`nuevo = crearNodo(dato);` con `return nuevo;` adentro) es igual: el `return` anota de qué casilla lo tomó (`evaluarConOrigen` deja `origenDeRetorno` y `copiaDevuelta` lo pone como `de` de la copia, con `devuelto: true`), y como ese paso se dibuja en dos tramos (`fotoConSalida`: el efecto con la caja de la función todavía abierta y después lo que sale), los seis pasos ocurren antes de que se desvanezca `nuevo (crearNodo)`. Cuando lo que se guarda no sale de la casilla de otro puntero (`lista = malloc(...)`, `q = &x`, una función que hace `return malloc(...)`) hay solo los pasos 4 a 6 (`direccionesTardias` en `mostrarBase`, a partir de `escrituras` y de las copias devueltas sin `de`): con un bloque nuevo, la dirección aparece encima de él junto con el bloque (en el mapa de memoria, la que ya tiene escrita) y, como la flecha hacia un bloque que acaba de aparecer se dibuja al final (es `tarde`), la dirección llega a la casilla del puntero cuando esa flecha termina; con `&x`, la dirección aparece a la vez encima de la casilla de `x` y en la del puntero. En la vista simplificada, una variable de la zona de datos (como `x`) no es un bloque: su dirección va encima de su casilla, y por eso la zona de datos empieza 12 px más abajo, para que la de la primera fila no quede cortada. **Las flechas cortas** (`encima` en `rutaPuntos`): un puntero justo encima de su nodo baja derecho; uno corrido a un costado (varios sobre el mismo nodo) entra por ese costado del nodo, así no se cruza con la del puntero del medio. Esto vale aunque, mientras se anima, la distancia crezca un momento (por ejemplo, el nodo baja antes que la casilla cuando aparece la fila libre): la flecha sigue igual, solo más larga, en lugar de desviarse. Mientras se anima un paso, la casilla todavía está en su lugar viejo y su flecha ya va al destino nuevo: en lugar de atravesar las otras casillas, dobla y baja derecho por la columna donde entra al nodo si esa columna está libre y, si no, rodea por la derecha (por el primer hueco libre a la derecha del nodo, entre las dos alturas) y entra por el costado derecho del nodo, al lado de la flecha que ya llegaba. Lo que estorba es solo lo que está quieto entre el borde de abajo de la casilla y lo que señala: una casilla que está en movimiento (como `aux` cuando baja a su lugar entre `lista (insertarFinal)` y `lista (main)`) o una que queda al costado, a la misma altura, no desvía la flecha. La flecha de un `sig` que baja a un nodo con punteros encima (como `nuevo`) entra por el costado de donde viene, al lado de la de ellos, sin pasar por sus casillas (`entradaArriba` en `rutaPuntos`). Y mientras ese nodo se reubica para ponerse al lado (todavía abajo o a la izquierda), la flecha sigue entrando por arriba, por su costado derecho; cuando el nodo llega a la derecha pasa a ser la flecha recta; entre una forma y otra pasa de a poco (`mezclar`). **Las flechas no saltan de recorrido:** mientras los bloques se reubican (la fase B), toda flecha que ya estaba pasa de su recorrido viejo al nuevo a la par del movimiento (`mezclar` en `pintarFlechas`, con `kB`), aunque cambie de forma. En la vista simplificada los dos recorridos se calculan con todo quieto: el viejo con los bloques donde estaban y el nuevo con los bloques donde van (`enMomento`), así las puntas acompañan a los bloques y el recorrido no cambia por lo que pasa un momento cerca; un bloque que todavía no empezó a moverse cuenta como estorbo. Al empezar un paso, los recorridos de antes conservan la ranura y los carriles que tenían en el paso anterior (no se recuentan en la escena nueva), y la reubicación arranca de cero (`kB = 0`): nada se corre de golpe en el primer instante (por ejemplo, el `sig` de un nodo que sale de la lista: antes bajaba al nodo siguiente y despues lo rodea y le entra por abajo). Esto vale en las dos vistas. Y si una casilla que se corre empieza a pasar por encima de algo quieto, su flecha corta no cambia de golpe a rodearlo: pasa del recorrido directo al rodeo a medida que la columna se mete en lo que estorba (del todo a los 40 px). Para eso, en la vista simplificada toda flecha de un puntero que baja hacia lo que señala es de tipo `encima` (las piezas llevan `pieza: true` en su lugar). **El ancho**: las filas se cortan donde termina el lugar que tiene la figura (`anchoDisponible`: el ancho del contenedor, a la escala de ahora; al ajustar, la figura queda a escala 1 y ocupa todo el ancho), y el dibujo mide siempre todo ese ancho, así lo que se mueve durante una animación no se corta. Si el ancho cambia (se gira el celular, se agranda la ventana, se cambia el zoom), `aplicarEscala` vuelve a dibujar el paso sin animación. **Dos zonas**, separadas por una línea fina (`rep-separador`): arriba, la **zona de datos**, con las variables que no son punteros (siempre con el alto de una fila, aunque esté vacía, para que la lista no suba y baje al entrar y salir de las funciones); abajo, la **zona de la lista**, con los nodos y **todos** los punteros. Un puntero a otro puntero (el `TNodo **lista` de un parámetro) se apila encima de ese puntero (`medirTorre`, `colocarTorre`: una «torre» por puntero, con los que lo señalan encima), y queda la cadena `lista (insertarFinal)` → `lista (main)` → nodo. Los punteros que no señalan un nodo ni otro puntero (sin valor, con su `?`, o hacia un dato como `int *c` hacia `cantidad`) van en una fila libre al comienzo de la zona de la lista; el que señala un dato tira su flecha hacia arriba, la única que cruza de una zona a la otra. **Qué variables se ven**: las globales y todas las de la función en curso; de las demás funciones, solo los punteros (y las estructuras con punteros) y lo que algo visible señala (una `int` de `main` que la función cambia por medio de un puntero). Al entrar en una función, las demás se desvanecen (`piezasQueSalen` en `mostrarBase`, con la flecha de la variable que se va) y reaparecen con un fundido al volver. Un nombre que está en dos de las variables que se ven lleva la función: `lista (main)`. Cada variable es una pieza que se mueve como un bloque (está en `bloques`), así que cuando un puntero pasa al nodo siguiente su casilla se desliza hasta allí. Los bloques no llevan dirección. Se usa solo si el programa usa memoria dinámica (`sinMonticulo` falso) o recorre un arreglo (`conArreglos`, que el reproductor calcula con la traza entera: hay celdas de índice o un puntero señala un arreglo de la pila), y no hay una recursión en la pila (la misma función dos veces): en los demás casos queda la vista de memoria. Al cambiar de vista se vuelve a dibujar el paso sin animación (la escena guarda `vista`). Un dibujo de memoria de una consigna (`dibujo.motor`) puede fijarla con `"vista": "abstracta"`. Las listas fueron la etapa 1. **Arreglos (etapa 2):** los índices no son punteros y no llevan flecha: debajo del arreglo, bajo la casilla que indexa (bajo su número), va una **celda de índice**: un globo hueco con una muesca arriba que señala la casilla, con el índice escrito (`i`, o una cuenta como `i + 1` o `N - 1 - i`; `rep-celda-indice`, del color del texto). Tiene tres estados (`medirCeldasIndice`): normal si la casilla que señala tiene valor; punteada y gris (`rep-indice-latente`, como las casillas sin valor) si señala una casilla sin valor o una posición fuera del arreglo (en el lugar de la casilla que seguiría, que queda reservado), porque todavía no es un error: en un ciclo de carga se escribe justo ahí, y al terminar un `for` el índice queda uno después de la última; y roja (`rep-indice-error`) en el paso en que se lee esa casilla sin valor o se accede afuera del arreglo. Para eso el motor pone en el error la casilla donde ocurrió (`celda`, en `valorDe` y `deref`), y la fotografía del error la lleva como `errorEn`. El motor, mirando el código antes de ejecutarlo, junta cada arreglo con cada índice con que se lo usa (`indicesDelCodigo` en `interprete.js`): una variable o una cuenta de variables, números y macros con `+ - * / %`, de hasta 20 letras (no `v[0]`, ni `v[a[i]]`, `v[f(x)]` o `v[i++]`); con `w[i]` y `w` un puntero, o un parámetro `int v[]`, va bajo el arreglo al que llega el puntero. En cada fotografía, `celdasIndice` trae las que se ven y lo que vale cada índice (`celdasDeIndice` en `traza.js`): si tiene valor (una sin inicializar no aparece) y, la de una variable, si la variable se ve. Cada celda se ve solo en sus **tramos** (`tramosDeIndice`, al terminar la ejecución, porque hace falta saber si se va a volver a usar): mientras se ejecuta el ciclo de más afuera de la función donde se usa (o, fuera de los ciclos, su sentencia), contando sus llamadas. Entre dos tramos sigue a la vista si en el medio no se usó otro índice del mismo arreglo (uno sin variables en común: `j - 1` no hace desaparecer a `j`); si se usó, desaparece y vuelve en el tramo siguiente. Antes del primero y después del último no se ve. Un mismo índice que recorre dos arreglos aparece bajo los dos. Cada celda es una pieza: cuando el índice cambia se desliza a su casilla nueva, y aparece y se desvanece como una variable; cada una va en el primer renglón donde no choca con otra (primero las que aparecieron antes), y el arreglo ocupa solo los renglones que necesita en cada paso: no reserva lugar. Cuando se resalta el índice de una casilla (el número de debajo, con la ayuda «Resaltar el índice»), la celda de índice que la señala se resalta a la par: crece desde la muesca y toma el color de acento (`pulsarIndice`). Todos los arreglos de una dimensión van en la zona de la lista, como un nodo, recorridos o no (así no cambian de zona cuando un puntero empieza a señalarlos), y un puntero a un elemento va encima de la casilla que señala (`p = &v[3]`, el `w` de `malloc` sobre la casilla 0), en pisos si no entran uno al lado del otro (`medirSombrero`). **Cadenas:** una cadena que el programa recorre letra por letra (con una celda de índice, `s[i]`, o señalada por un puntero que avanza por ella) se dibuja partida en letras, como un arreglo, con una casilla angosta por letra (`CL`, 26 px, la letra sin comillas; `letra` en el pintor); el reproductor decide cuáles, para el programa entero, con la traza (`cadenasRecorridas`, por `función|nombre`), así no se parte y se junta mientras se avanza. El `\0` va escrito así, tenue y en cursiva (`rep-texto-fin`): es donde terminan los recorridos. Se dibuja hasta el primer `\0` y dos casillas más (más tenues, `rep-tras-fin`) y después `…`; si después del `\0` quedan letras (de antes, o escritas al correr la cadena para insertar algo), hasta la última de ellas y una más. Una cadena que se usa entera (con `printf`, `strcpy`) sigue en una sola casilla. También en el mapa de memoria (si no, un puntero a una letra no encontraba su casilla y se dibujaba como si apuntara a algo que ya no existe), aunque ahí sin celdas de índice. No van partidos los punteros a un literal (`char *s = "hola"`) ni las cadenas dentro de estructuras o tablas. Siguen las tablas y las estructuras.
  **Un arreglo muestra 8 casillas** (o hasta la última que ya recibió un valor, con tope de 14; `filasDeTabla` en `figura.js`, la misma regla de las filas de una tabla): un arreglo sin valores no dibuja 14 casillas. Achica la caja de `main` (y con ella el ancho de la pila, por donde bajan las flechas) en las figuras con arreglos grandes.
  **La llamada que sale de un bloque plegado** no desaparece de golpe: su renglón (`.rep-fantasma`, en el color de acento) queda en su lugar y se desvanece a la vez que se abre su caja, que lleva un resplandor del mismo color (`.rep-resplandor`); los renglones que quedan suben a su lugar y el bloque se achica (`encoge`). Lo anima `fotograma(e)` con el mismo `e` que abre la caja; si no hay movimiento, el renglón se quita. Se ve solo con la ayuda de plegar.
  **Sin memoria dinámica, sin montículo**: si en ningún paso de la traza hay un bloque del montículo, el reproductor pone `sinMonticulo` en la figura y esta no dibuja el título "Montículo" ni reserva su columna (el ancho baja de ~1100 a lo que mide la pila). Con un solo `malloc` en todo el programa la columna está desde el primer paso (el diseño no salta). **La consola es casi negra en los dos temas** (`--consola-fondo`, `--consola-texto`, `--consola-eco` en `.rep`, no dependen del tema; el eco de lo tipeado va en celeste claro). **La pregunta** (`.rep-pregunta-g`) es `sticky` también a la izquierda: al desplazar la figura de lado se queda en su esquina.
  **Cuando el cursor pasa a otro archivo** (una llamada o un retorno entre archivos), `verLinea` cambia de pestaña y lo avisa: un mensaje "→ nombre.c" (`.rep-aviso-archivo`, 2 s; con el dedo, una píldora al pie de la pantalla como la del zoom; con el cursor, más discreta sobre el pie del código), un destello en la pestaña (`.rep-pestana-destello`) y la pestaña activa se desplaza a la vista si la fila no entra. Una pestaña elegida a mano no avisa. Un solo aviso al pie a la vez (el del zoom y este se reemplazan).
  **La consola de una línea** (solo en la pantalla completa apaisada baja, `.rep-flota`): la caja de la consola no lleva relleno de más (3 px arriba y abajo), el botón de ampliar es un ícono chico de 24 px con la zona de toque de siempre (un `::after` que no ocupa alto) y, mientras no haya nada que mostrar, la caja no se ve (`rep-consola-vacia`, que pone `pintarConsola`): ese alto es de la figura. En la página de exámenes, `.ejercicio pre` ya no alcanza a los bloques del reproductor (`:not(.rep pre)`): le sumaba 8 px de margen a la consola. Con el dedo (`pointer: coarse`) el botón de ampliar mide 42 px: la caja de la consola mide al menos 52 px (con el texto centrado) para que el botón quede adentro; en la pantalla completa apaisada baja vuelve a ser de una línea.
  **La lectura sin cinta** (`cintaVisible`, `volarFichas` y `factorLectura`): si la cinta de la entrada no se ve (la esconde el diseño, como en la pantalla completa apaisada, o está fuera de la pantalla), el paso de un `scanf` no la anima y dura menos (`Figura.factorLectura` = 0,45 sobre las 2 unidades de siempre); en su lugar, lo tipeado viaja como una ficha (`.rep-ficha`, encima de todo, sin ocupar lugar) desde la línea de la consola (o el borde de abajo de la figura) hasta la casilla que lo recibe (`Figura.rectaDeCelda`; sigue a la casilla si la figura se desplaza). Con «reducir movimiento» no hay ficha. Un `getchar` sin casillas pasa a la consola enseguida.
  **Un `printf` sin valores** (solo texto): el texto nuevo de la consola se resalta 0,8 unidades (antes 2) y «Reproducir» espera la mitad hasta el paso siguiente (`soloTexto` en `programar`). Los `printf` con valores de casillas no cambian.
  **La tabla y la figura se turnan** (ayuda «Trazado de las llamadas recursivas», `reproductor.js`: `alternaConLaFigura`, `enRecursion`, `tablaEnEstePaso`, `figuraEnEstePaso`): en un programa **sin memoria dinámica** cuyo `main` declara algo, la tabla de llamadas (solo para recursiones **con valores**, es decir con ida y vuelta; una recursión que no devuelve nada, como `aplicarDano` que cambia un arreglo, no tiene tabla y se ve en la figura, cuya pila ya muestra las llamadas) ocupa el lugar de la figura solo mientras se ejecuta la recursión (desde el primer paso dentro de la primera llamada, `desde`, hasta que vuelve la de más afuera, `hasta`) y la figura se ve el resto del programa (el `main` y las funciones que no son recursivas). Cada recursión separada es un tramo de tabla (`tramos`) y **empieza con la tabla limpia**: solo se muestran las filas del tramo del paso (`filasDelPaso`: las llamadas y las de quienes la llaman), no las de la recursión anterior, cuyo resultado queda en la figura; una recursión que llama a otra adentro es un solo tramo. En los programas con memoria dinámica, donde la tabla se ve todo el tiempo, entre dos recursiones queda a la vista la última, ya terminada, hasta que empieza la siguiente. Si ninguna recursión del programa devuelve valores, la tabla nunca aparece. Si el `main` no declara nada (solo hace la llamada), la figura estaría vacía y la tabla se ve siempre, como antes; con memoria dinámica se ven las dos a la vez, como antes; con la ayuda apagada, solo la figura. Al cambiar de una a otra lo que aparece entra con un fundido (`.rep-entra-modo`). El paso en que termina la recursión se anima en dos tiempos: primero la tabla, con la vuelta de la llamada de más afuera, y después de una pausa la figura, que se anima ahí (la caja de la función se cierra y el valor llega a su variable); si el paso se interrumpe antes, la figura queda al día sin animar. Al retroceder se pasa de una a otra sin animación. El rótulo de una pregunta solo se omite cuando la tabla se ve en ese paso. No hay cartel que pregunte: tener la ayuda encendida ya es la respuesta.
  **La flecha a un elemento llega desde arriba** (figura, siempre; `pila-sobre` en `describirEn` y `rutaPuntos`): una flecha de la pila que apunta *adentro* de otra variable de la pila (un elemento de un arreglo, un campo de una estructura: `ruta` no vacía) ya no llega horizontalmente al borde derecho de la casilla, cruzando las demás casillas de la fila, sino que baja por el canal de la derecha, corre por un carril encima de la fila (a una altura que depende de la flecha: lo que mide su cabeza menos medio trazo, para que la base de la cabeza quede a la altura del borde de arriba del carril; unos 10 px la azul y 16 la ámbar o la que se retira, que son más gruesas y tienen la cabeza más grande; uno por flecha, escalonados: `medidasDeCabeza`; la punta de toda flecha gruesa, la que llega, la que se retira y la que acaba de pasar a roja, mide 14 px fijos, `PUNTA_GRUESA` y los marcadores `-gruesa`, en lugar de crecer con el trazo, que la llevaba a 18 o 21 px y en una flecha corta tapaba el cuerpo) y baja en vertical sobre la casilla, con la punta apoyada en su borde de arriba. Las que apuntan a una variable entera (`&n`, `ruta` vacía) siguen como antes. Las filas que reciben estas flechas reservan encima un lugar para el carril (`lugarDelCarril`: 14 px y 4 más por cada flecha extra, hasta 22), y la casilla a la que llegan lleva la clase `rep-apuntada` (borde de color y un halo suave; el ámbar de lo que cambió la tapa si es la misma). **Resaltar el índice** (ayuda «Resaltar el índice al acceder a un arreglo», apagada en Práctica y encendida en Explicación, `resaltarIndice`): en el flujo de un acceso (`iniciarFlujo`), después de recorrer la flecha hasta el arreglo y antes de resaltar la casilla (y antes de resaltar el destino de una copia), el índice del elemento (el número de debajo, que lleva `data-i` con la clave de su casilla) pulsa media unidad: crece y toma el color de acento; en una matriz, los dos índices. Es una etapa más («Se marca el índice 2 de «vidas»»). Antes del índice se expande el valor de las variables de las que sale (`i` en `v[i]`, `n` en `v[n - 1]`; con una matriz, `i` y `j` a la vez): 0,5 unidades, más corto que en una condición (0,8, donde ya se expandió al comienzo y no se repite) para no alargar los bucles. El motor las anota en `foto.indices` (`origenDelIndice`, solo si el índice no llama a nada ni cambia nada: `v[i++]` no). El orden de un acceso queda: se recorre la flecha (si es por puntero), se expande el valor del índice, se marca el índice y se resalta la casilla. Como el resto del flujo, se ve al avanzar un paso (no al saltar). El motor anota ahora todo acceso a un elemento de un arreglo (`v[i]`, se lea o se escriba, con puntero o sin él) como un acceso de tipo `elemento` (`elementoAccedido`; no se repite si ya hay otro acceso a esa casilla: el de un puntero, una copia de valor o la lectura de una condición), y la figura lo anima solo con la ayuda: así el orden es siempre índice y después casilla, en `main` o en una función. En una **condición** con un elemento o un campo (`if (vidas[i] == 0)`, `alumno.nota >= 6`), la pregunta resalta las variables que nombra, con su borde discontinuo: el arreglo o la estructura **enteros** (`vidas`, `alumno`) y las que forman el índice (`i`), no la casilla que resulta (`lectura` con `entera`, desde `lecturasEnCondicion`). Al ejecutar la sentencia el orden es: se expande el valor de `i` (el brillo de las condiciones), se marca el índice (con «Resaltar el índice») y recién entonces se resalta la casilla del elemento y se expande su valor, y después viene el resultado de la condición. El campo (`campoAccedido`, solo dentro de una condición; los de `->` ya llevan su flecha) se expande igual, sin índice. Esos accesos se animan con el brillo de las condiciones aunque la ayuda del índice esté apagada.
  **Detallar la ida de las llamadas** (ayuda «Detallar la ida de las llamadas», depende del trazado, apagada en los dos perfiles): la columna Ida (o Devuelve) muestra la línea tal cual está en el código —`resto = mayorDigito(n / 10)`— desde que el cursor llega a ella y, al abrirse la llamada, pasa por sus estados: con las variables por su valor (`mayorDigito(4172 / 10)`) y con las cuentas resueltas (`mayorDigito(417)`), animando solo lo que cambia (`textoPorPartes`, como las preguntas). El motor lo calcula con `detalleDeIda` y lo guarda en `registro.ida.detalle` = `{ paso0, pasos, partes }`: `paso0` es la fotografía de la sentencia en que está el cursor (cada marco guarda las de sus sentencias en `fotos`, que anota `paso`), y la llamada que se hizo es un tope (se resuelven sus argumentos y queda escrita hasta la vuelta). Solo hay detalle en una fila con una sola línea que llama (un `return`, o una declaración, asignación o condición) y si el último estado coincide con la ida de siempre: si no, queda como antes. Cada estado es una etapa («Se escribe «…», tal cual está en el código», «Se reemplazan las variables por su valor: …», «Se resuelven las cuentas: …»); en el paso en que el cursor llega a la línea, la ida entra después de las respuestas de las preguntas de esa fila. Las filas de quienes llaman a la recursión (main, o la función que la prepara, como `invertir` que llama a `invertirAux(n, 0)`) también la tienen: cada marco anota en `llamando.detalle` el de la llamada que hace (`llamada` en el motor, con `extraId` para una llamada que no se registró) y `cadenaDeLlamadores` lo pasa a su entrada; si la fila ya existe cuando el cursor llega a la línea (la de la función llamada), entra con la línea escrita. El caso base que devuelve una variable (`return invertido;`) no muestra nada cuando el cursor llega al `return`; en el paso en que se ejecuta aparece el nombre, durante el foco se ve el nombre y, cuando el foco termina, pasa por sus estados hasta el valor, y recién entonces el valor entra en Devuelve; una cuenta sin llamadas (`return n + 1;`) queda como cuenta (`4 + 1`), con su resultado en la vuelta. Los estados siguen los niveles de la expresión: `suma + n % 10` pasa por `0 + 123 % 10`, `0 + 3` y `3`.
  **Avanzar por etapas** (ayuda «Avanzar por etapas», apagada en los dos perfiles): una etapa es una parte con nombre de la animación de un paso, con el momento en que empieza (`{ t, nombre }`). Con la ayuda, «Siguiente» y la flecha derecha (`avanzar` en `reproductor.js`) anima el paso hasta el comienzo de la próxima etapa y ahí detiene el reloj (el de «Detener»: `tiempo.pausar()`; las pausas son temporizadores del mismo reloj, programados al empezar el paso: `programarEtapas`); otro «Siguiente» sigue con la que viene, y la última etapa es la llegada del cursor a la línea («Llega el cursor a la línea N»), así que el cursor no se mueve hasta que se lo pide. El nombre se ve en `.rep-estado-etapa` («Etapa 2 de 4: … ✓. Sigue: …») y una barra fina (`.rep-etapas`, bajo la barra de botones) tiene un segmento por etapa, la actual resaltada y las terminadas atenuadas. La reproducción automática, «Anterior», la barra de pasos y las demás teclas ignoran las etapas (completan el paso); no se retrocede por etapas (el reloj solo avanza). «Repetir» (R) vuelve a dar el paso desde el comienzo, también por etapas. Las marcas de un paso salen de la figura (`Figura.etapas`, que arma `mostrar` con `anotar(t, nombre)`; las casillas se nombran con `nombreCelda`: «lista» de «main», «sig» del bloque en 5000), del trazado (`etapasDelTrazado`, que repite la estructura de los tiempos de `pintarTrazado`: abrir una llamada, el caso base, la respuesta de una pregunta, la vuelta; `raiz.marcasDelTrazado(k)` las da para las pruebas), del resalte de la función y del cursor; las que caen a menos de 25 ms se unen en una etapa, y un paso con una sola no tiene etapas. Las de la figura, en orden: lo que se ve antes del cambio (`iniciarFlujo`: el brillo de los valores de una condición, «Se recorre la flecha de X hasta Y», la lectura de una casilla, la flecha que tenía un puntero que se sobrescribe, «Se copia el puntero X», la casilla que va a recibir el valor, lo que muestra un `printf`, la respuesta de la condición) y el cambio mismo (`marcarCambio` en `mostrarBase`: «Se libera el bloque» y «las flechas quedan colgando», «La flecha de X pasa a apuntar a Y», la caja que se abre o se cierra, el bloque nuevo, o el acomodo de bloques y cajas) y, en una llamada, un argumento tras otro (`planDeLlamada`: «Se pasa X al parámetro Y»). Cuando el paso empieza agrandando la caja de una función o con un bloque que aparece antes del recorrido, las marcas de lo que sigue se miden en una figura de prueba (`medirPaso`, que deja las suyas en `etapasMedidas`) y se corren lo que dura esa primera parte. Al detener el reloj también se detienen las animaciones de la figura nueva, que todavía no está en la página mientras corre el recorrido de la anterior (el brillo del valor, el resalte de una llamada…): el navegador no lista las animaciones de un elemento que no está en el documento, así que `Figura.mostrar` junta las que crea (`animacionesDelPaso`, envolviendo `Element.prototype.animate` mientras dura la llamada) y el reproductor las pausa y las reanuda con las demás. Sin esto, con las etapas, esas animaciones corrían durante la pausa y se gastaban antes de que apareciera la figura. El rótulo con la respuesta de una condición se retira con un fundido cuando el cursor pasa a la línea siguiente (`Figura.retirarRotulo`, que el reproductor pide en `aplicar` al terminar la animación de ese paso); si se llega a ese paso sin animación (Anterior, la barra de pasos), queda a la vista. La pausa de una etapa que sigue a un resalte de casilla (un pulso, el brillo de una condición, el destino de una copia) cae en la meseta del resalte —cuando está del todo encendido—, no cuando ya se apagó (`pausa` en la marca; `Figura.destello` lo anota y `anotar` lo toma si el resalte termina donde empieza la marca): así, al detenerse, se ve en qué quedó la etapa anterior, y el resalte se apaga al seguir. El valor que llega a una casilla (`a = b`, `nuevo->dato = x`) es una etapa con nombre: «Se guarda el valor de X en Y: brillan las dos casillas». **Detallar las condiciones** (ayuda «Detallar las condiciones», apagada en los dos perfiles; con o sin etapas): el motor guarda en `foto.condicion.pasos` la condición de más afuera paso a paso (`pasosDeCondicion` en `interprete.js`): escrita, con los valores puestos (las variables y lo que se lee —`*p`, `p->x`, `a[i]`— pasan a su valor; un puntero, a `NULL` o a su dirección) y con cada nivel de operaciones resuelto, de abajo hacia arriba (`n % 10 == d`, `127 % 10 == 5`, `7 == 5`), sin la respuesta. En `a && b` y `a || b` que se deciden con la izquierda, la derecha no se evalúa y queda escrita. Se calcula sin efectos (se restauran los accesos y escrituras) y da `null` si hay llamadas, asignaciones, `++`, `?:` o conversiones, si hay menos de dos pasos o si algún paso pasa de 110 letras. La figura (`iniciarFlujo`), después de los accesos y antes de la respuesta, hace pasar el texto del rótulo por esos estados: solo lo que cambia en ese paso (una variable que pasa a su valor, una cuenta que pasa a su resultado) se contrae hasta desaparecer y de ahí emerge lo nuevo, con un destello, y el resto del texto no se mueve (`cambiarPartes`; el motor guarda en `foto.condicion.partes` las partes de cada paso, `{ t }` y, la que acaba de cambiar, `{ t, antes, nuevo }`; cada estado dura dos unidades), cada uno una etapa («Se ponen los valores en la condición: …», «Se resuelve la condición: …»), y se queda con el último (`¿ NULL == NULL ? → ✓ verdadero`), que explica la respuesta y es también el texto del rótulo fijo del paso (`fijarEstado`) cuando la ayuda está encendida; se retira cuando el cursor pasa a la línea siguiente. Las pausas de etapa se cuentan desde que empezó el paso (`programarEtapas(marcas, inicio)`), no desde que se terminó de dibujar la figura: si no, a veces se ejecutaban después de lo que la figura programó para el mismo momento. **Detallar las preguntas de las llamadas** (ayuda «Detallar las preguntas de las llamadas», depende de «Preguntas de las llamadas», apagada en los dos perfiles): lo mismo en la tabla del trazado. La pregunta de la llamada guarda también `pasos` y `partes` (`anotarPregunta` las recibe de `condicion`); con la ayuda, la pregunta se ve escrita como en el código (`¿n % 10 == d?`) hasta el paso de su respuesta, y en ese paso su texto pasa por cada estado (`textoPorPartes`, que `Figura.cambiarPartes` también usa: solo lo que cambia se contrae y emerge, dos unidades por estado) y después entra el símbolo ✓/✗; el brillo del texto entero se reemplaza por esto. Cada estado es una etapa («Se ponen los valores en la pregunta: ¿127 % 10 == 7?», «Se resuelve la pregunta: ¿7 == 7?»; `duracionRespuesta`, `etapasDelTrazado`). Las preguntas con llamadas, asignaciones o `?:` no tienen detalle.
  **Condiciones compuestas** (ayuda «Detallar las condiciones»): `a && b` y `a || b` se evalúan una condición simple por vez, en el orden de C. El rótulo reemplaza solo las variables de la condición simple que se evalúa (la siguiente recién después de resolver la anterior, y solo si hace falta); el motor anota en `condicion` los `grupos` (las casillas que lee cada condición simple, y los accesos llevan `g`), el `grupoDePaso` de cada etapa y los `cortos` (el cortocircuito: `ordinal` de la condición que decidió, `verdad`, `quedan` sin evaluar). La figura recorre cada grupo en ese orden (brillo, accesos y etapas). Los operandos de `&&`, `||` y `!` que ya son un 0 o un 1 se pintan en gris (falso) o verde (verdadero) (`logico` en las partes del texto); debajo del rótulo se ve la leyenda «0 es falso; cualquier otro valor es verdadero» mientras haya un número suelto de esos, y, si hubo cortocircuito, la nota «la 1.ª es falsa: la 2.ª no se evalúa», que tiene una etapa propia (el rótulo se queda quieto, 0,07 unidades por letra y no menos de 2, para poder leerla). En pantallas anchas (la franja de la condición) la leyenda y la nota van en la misma línea que la condición, y la franja solo crece si no entran.
  **Consola y entrada** (programas con `scanf`): la consola del reproductor muestra lo que se vería en una de verdad, con lo que se tipeó intercalado. El motor lo guarda en `consola` (en cada fotografía y en el resultado, solo si hay entrada; `salida` no cambia: el corrector y los exámenes la comparan): cada línea de la entrada, con su salto, va entre `ECO_ABRE` y `ECO_CIERRA` (`traza.js`) y aparece entera cuando se lee su primer valor. El reproductor la pinta con el eco en cursiva y de otro color, con tres filas visibles (siempre la última) y un botón ⤢ que abre una ventana con todo. La entrada es una cinta de una línea: la zona de lectura (izquierda, vacía en reposo) y, desvanecido a la derecha, lo que falta leer (cada valor, y un ⏎ por cada salto de línea que el `scanf` dejó). Al leer, los valores se desplazan hasta la zona de lectura, quedan un momento y desaparecen; a continuación llega el eco a la consola (con movimiento reducido solo se ven los estados).
  El Enter que un `scanf` deja sin leer espera, resaltado, a la cabeza de la cinta (no pasa a la zona de lectura: `scanf("%d")` no lo consume). Lo toma la lectura siguiente: un `getchar()` (el motor lo ejecuta: un carácter de la entrada, el Enter también, o -1 al final; solo `scanf` y `getchar` leen la entrada, `gets` y `fgets` no) lo lee como valor (zona de lectura, en violeta), y un `scanf` lo salta como blanco inicial (viaja atenuado y tachado junto al valor; `lectura.inicio` es donde empezó, con los blancos). Así se ve por qué `while (getchar() != '\n');` descarta lo que quedó. Una lectura sin casillas (getchar) no pasa por la figura: la cinta y la consola siguen su propio tiempo (2 unidades y media). En pantalla completa apaisada la cinta no se ve y la consola muestra una sola fila (en las demás, tres filas enteras).
  «Resaltar la función cuando se la llama» (solo en Explicación; vale con o sin trazado): al entrar en una función (la pila crece; también en cada llamada de una recursión) se lleva la vista al comienzo de la función y se resalta todo su código con el color del cursor (`resaltarFuncion` en `reproductor.js`: el fondo sube, se queda y se apaga, 3,5 fundidos) antes de que aparezca el cursor en su primera línea; sucede después de lo que anima la tabla o la figura.
  **Pulso de la línea repetida** (siempre, al avanzar o retroceder un paso con animación): si el paso deja el cursor en la misma línea que el anterior (la vuelta de una función con un solo `return`), el fondo de la línea sube un instante y vuelve a su color (`pulsarLinea` en `reproductor.js`, 2 fundidos; no se apaga la línea). Con «Avanzar por etapas» es la etapa «El cursor sigue en la línea N: la línea pulsa».

  **Filas que quedan atrás en el trazado** (siempre que haya trazado): cuando una llamada termina, su fila se atenúa (la columna Llamada y la Ida, a opacidad 0,55: `.rep-traz-atras`; lo que devolvió queda como estaba), con un fundido que empieza al terminar lo que pasa en su vuelta (`atenuacionDe`). En el último paso ("Fin del programa") todas vuelven a su color con otro fundido (`vuelveAlColor`). Reemplaza al color suave que tenían las filas cerradas.

  **Texto alineado al pie en el trazado**: las celdas de la tabla alinean su contenido abajo (`vertical-align: bottom`) y lo que acompaña al texto (las preguntas y la etiqueta «↩ caso base», que ahora va arriba del texto de la llamada) queda encima, así la llamada, la ida y la vuelta de una fila quedan en la misma línea aunque solo una columna tenga preguntas.

  **Texto nuevo de la consola** (siempre, al avanzar un paso con animación): lo que muestra un `printf` o un `puts` se resalta en violeta y negrita; si sale de variables, a la vez que se encienden sus casillas (lo avisa la figura), y si es solo texto, cuando llega el cursor y durante 2 unidades de movimiento, y después vuelve a ser normal.

  **Franja de la pregunta con el trazado** (pantallas anchas): con el trazado y «Preguntas de las llamadas» activos, la pregunta de un paso que la tabla ya muestra (la de una llamada de la función recursiva) no se repite en la franja de arriba de la figura (`omitirRotulo` de `Figura`, sin rótulo en el paso del if ni en el de su respuesta). Si ningún paso del programa tiene una pregunta que la tabla no muestre (un if de `main`, de una función no recursiva, un bucle), la franja ni se reserva (`rep-sin-franja`); si alguno la tiene, queda reservada y esos pasos se ven como siempre.

  «Puntos de parada» (ayuda «Puntos de parada», apagada en Práctica y encendida en Explicación): tocar el número de una línea del código (o Enter o la barra espaciadora con el foco en él) le pone un punto de parada, un círculo rojo entre el número y el código (`rep-parada-puesta`; vacío si la línea no se ejecuta con esos valores: `rep-parada-sin-uso`). «Reproducir» se detiene cuando el cursor llega a una línea marcada, antes de ejecutarla, y al volver a pulsarlo sigue hasta la próxima; dos botones («Parada», con un círculo y una flecha) saltan a la parada anterior o a la siguiente (`irAParada`: si se viene de atrás, el paso de llegada se anima). Los botones se deshabilitan si no hay parada en esa dirección. `crearReproductor` recibe un `puntos` opcional (un `Set` de líneas) que `js/app.js` conserva por consigna entre un caso y otro, y descarta si cambia el código de la respuesta (`puntosDeParadaDe`). Con la misma ayuda, si el programa tiene una recursión aparece un atajo automático, «Caso base» (el primer paso en que una llamada llega al suyo, sin volver a llamarse: `r.base` del registro de llamadas). Salta como la parada siguiente (`irAParada`) y se deshabilita si ya se está en ese paso; en un programa sin recursión no aparece. No hay un atajo a «la primera vuelta»: en la recursión lineal es el paso que sigue al caso base, en una con `void` el motor no la registra y en un árbol (Fibonacci) saltaría la segunda rama. Todavía no hay puntos condicionales ni contadores de pasadas.

  «Trazado de las llamadas recursivas» (solo en Explicación; solo aparece si el programa tiene una función que se llama a sí misma): una tabla con una fila por llamada (`quitar(213, 1)`), su ida (`quitar(21, 1) * 10 + 3`, el `return` con lo que vale cada variable y las llamadas que hace) y su vuelta (`2 * 10 + 3 = 23`, con lo que devolvió cada llamada), que se completa con los pasos; la fila de la caja que está arriba de la pila va marcada y la celda nueva en amarillo. Si el programa no usa memoria dinámica, la tabla reemplaza a la figura; si la usa, queda arriba de ella. El motor devuelve `llamadas` (`abrirRegistro` en `interprete.js`: `{ funcion, llamada, nivel, desde, hasta, ida: { texto, paso }, vuelta: { texto, valor, paso } }`, con los lugares de la traza desde los que se conoce cada dato); una cuenta de la ida o la vuelta que no llama a nadie (`n % 10`) se escribe ya hecha. Una función sin `return` con valor (`void`) muestra solo la columna de la llamada.
  La casilla «Reemplazar la llamada por su valor, en una sola columna» (depende del trazado: `depende` en `AYUDAS`, `js/ajustes.js`) cambia la tabla a dos columnas, «Llamada» y «Devuelve». La cuenta de cada fila pasa por tres estados (`quitar(21, 1) + 3`, `2 + 3`, `5`; el que no cambia nada se salta): al llegar la vuelta, la llamada brilla (y a la vez el valor de la fila de la que sale), se contrae hasta desaparecer y de ahí emerge el valor (centrado en el hueco; crece de más y se acomoda) mientras lo de la derecha se corre para cerrar el hueco, el valor queda un momento y la cuenta entera se contrae hacia su borde izquierdo y emerge el resultado (`contraer` y `emerger` en `reproductor.js`); todo dentro del mismo paso (1,9 + 0,8 + 0,9 unidades, que se suman a lo que espera la reproducción; con la reproducción detenida se puede dejar en el segundo estado). Al retroceder no se anima. La vista parte la ida en partes (`ida.partes` del registro: texto y, en cada llamada, `{ llamada, valor, id }`) y mide los anchos con la tabla ya en la página (`transformar` en `reproductor.js`). La sangría de la columna «Llamada» solo se usa si algún `return` hace dos llamadas a la misma función (un árbol); si no, todo va a la izquierda.
  En los dos modos, lo que aparece al avanzar un paso entra con un fundido corto (0,4 de unidad, con un piso de 150 ms para las velocidades rápidas). Una llamada que se abre sigue una secuencia (`pintarTrazado` en `reproductor.js`): la ida —o «Devuelve»— de la fila que la hace aparece sola con su fundido si recién se escribe (sin resaltar nada), hay un respiro (1,5 fundidos) y la llamada brilla en ella (solo la llamada, no toda la celda: el resplandor de los valores, con un crecimiento de 12 %, 2 fundidos); en lo más alto de ese brillo aparece el texto de la fila nueva en «Llamada», ya expandido y anclado a la izquierda, y se contrae con la misma animación (`resplandorQueAparece`). La fila nueva se agrega a la tabla en ese mismo momento, con un fundido (`mostrarFila`, con el reloj de la reproducción), y no antes: no hay una fila vacía esperando su texto. Esa celda y la de la llamada no llevan la marca amarilla de «lo nuevo»; los valores que aparecen por fuera de la secuencia sí, y entran con el fundido del texto y del color. El caso base (`registro.base`: la fotografía donde una llamada llega a su `return` o al cierre de su llave sin haber hecho otra llamada a la función) se anuncia con foco y rebote (`focoEnFila`, `reboteAmortiguado`): el resto de las filas se atenúan al 35 % (medio fundido), el valor de la Ida y la etiqueta «↩ caso base» (en su propio renglón bajo la llamada; se queda) aparecen chicos, crecen mucho y rebotan con oscilaciones cada vez menores (2,5 fundidos), y la tabla vuelve a la normalidad; tras una espera de un fundido, la Vuelta con un rebote simple (`rebote`, 1,5 fundidos): 5,5 fundidos en total. Sin marca amarilla ni pulso de la fila. En una columna solo hay un valor, y una función `void` solo tiene la etiqueta. En tres columnas, la Vuelta de una fila con llamadas se anima en su lugar (`transformarVuelta`): aparece la misma expresión que en la Ida (un fundido), la llamada brilla —y a la vez el valor de la Vuelta de la fila de abajo, que es un fragmento propio, `rep-traz-valor`—, se contrae hasta desaparecer, emerge su valor y lo de la derecha cierra el hueco; tras una pausa entra el « = valor» con el mismo rebote (se omite si la expresión es solo la llamada). El amarillo de «lo nuevo» de una Vuelta entra al final de su animación (`ambarEn`), también en el caso base, donde entra cuando termina el rebote de la Vuelta; la celda de la Ida del caso base no lleva amarillo. La primera fila de la tabla es la de quien hace la llamada de más arriba (`llamador` en el registro; casi siempre `main`; una fila por cada una de esas llamadas): su Ida es la llamada (`quitar(2132, 1)`) y su Vuelta, lo que devolvió (`7`), que aparece en el paso en que el control vuelve (`registro.hasta`) con la misma sustitución de las demás vueltas. Si la llamada está dentro de una cuenta algebraica (`+ - * / %`) sin otras llamadas (`fact(3) * 2 + 1`), la Ida es la cuenta entera y la Vuelta `6 * 2 + 1 = 13` (`anotarLlamador` en `interprete.js`; el valor final se anota al terminar de evaluarse la cuenta, con un hook en `binary_expression`); una comparación, un `printf` o una cuenta con otras llamadas no cuentan: se muestra solo la llamada. Con eso, la primera llamada tiene fila de arriba como todas y sigue la misma secuencia de apertura. Un enumerado es un `int` que recuerda cómo se llama cada valor (`enumerados` en el tipo, `interprete.js`: el primer nombre si dos valen lo mismo; `enum Color c;` usa el declarado antes con esa etiqueta): el trazado y el cartel «por devolver» escriben `VERDADERO` y no `1` (lo que devuelve se escribe con el tipo de retorno de la función, aunque la cuenta sea de `int`, y un argumento con el del parámetro), y la figura de memoria lo muestra en las variables de ese tipo (`enum` en el valor serializado; el tooltip dice «VERDADERO (1)»). La zona de la tabla crece con sus filas hasta un alto máximo (`clamp(14rem, 62vh, 36rem)`: casi dos tercios de la ventana) y ahí se desplaza sola, con el encabezado fijo; con ancho (el código a la izquierda), las dos columnas miden lo mismo y a la tabla le toca también el alto que le sobra a la de la derecha. En cada paso la fila de la que trata (la última abierta) se lleva a la vista con el mínimo desplazamiento y un margen de una fila (`aLaVista`; suave, o directo con movimiento reducido); una fila nueva lo hace cuando entra, con la etiqueta del caso base ya en su lugar, antes del foco y el rebote. Si la llamada recursiva no está en el `return` sino en otra línea (`int resto = mayorDigito(n / 10);`, una asignación, la condición de un `if`), la Ida de la fila es esa línea (`resto = mayorDigito(41)`; una por sentencia, cada una en su renglón: `lineaDeLlamada` y `armarFilaConLineas` en `interprete.js`) y la Vuelta tiene dos momentos: cuando vuelve la última llamada la línea se resuelve (`resto = 4`: `vuelta.paso`, la fotografía que sigue a la llamada) y, cuando la función ejecuta su `return`, se agrega lo que devuelve con una flecha (`resto = 4 → 7`: `vuelta.pasoValor`, `vuelta.flecha`), con su rebote. En una columna son los tres estados de siempre, repartidos en esos dos pasos (`faseDe`: `todo`, `cuenta` o `resultado`). Una función `void` sigue sin Ida ni Vuelta. Las preguntas (`if`, `while`, `do`, `switch`) que hace cada llamada van en la tabla según su fase (`fase` en el registro: `ida` si todavía no volvió ninguna llamada de la función; `vuelta` si ya volvió alguna, o si la pregunta contiene la llamada): en tres columnas, las de la ida arriba del texto de «Ida» y las de la vuelta arriba del de «Vuelta» (así la pregunta del caso base queda sobre su valor, y la de `7 > 4` sobre `resto = 4 → 7`); en una columna, todas arriba del texto de «Devuelve», en orden, con una flecha gris delante (↓ ida, ↑ vuelta, con un `title`); en una función sin Ida ni Vuelta (`void`), bajo la llamada. Son dos casillas del panel encadenadas (`depende`): «Preguntas de las llamadas» (depende del trazado) y «Mostrar siempre el texto de cada pregunta» (depende de la anterior; `habilitada` en `ajustes.js`); en Explicación, la primera encendida y la segunda no. Con la primera sola (resumen): la pregunta se ve con su texto —`¿417 < 10?` con los valores puestos; el simbólico, `n < 10`, va en el `title`— mientras pasa (el paso de la pregunta y el de su respuesta) y, pasados esos pasos, queda solo su símbolo: ✓ (verdadero, verde) o ✗ (falso, gris pizarra: no es un error, como en la figura), con su significado en el `title` y en `aria-label`. Los símbolos de una celda forman un botón (`aria-expanded`); tocarlo, o cualquier parte de la fila (si no se está seleccionando texto), amplía el texto de todas las preguntas de esa fila, en todas sus celdas, hasta tocarla de nuevo (`expandidas`; la tabla no se mueve al ampliar). Con la segunda casilla, todas con su texto siempre. El motor anota en el registro de la llamada `preguntas: [{ texto, simbolico, valor, fase, pregunta, respuesta }]` (`anotarPregunta`; hasta 8 por llamada): `pregunta` es la fotografía en que se ve la pregunta (con el cursor sobre el `if`) y `respuesta` aquella en que se sabe lo que dio. Las preguntas viven en un contenedor aparte dentro de la celda (`textoDeCelda`: el texto animado de la celda es lo último), para que las transformaciones del texto no las borren. La pregunta entra con un fundido cuando aparece el cursor (en el `aplicar` de `pintarPaso`: la tabla se vuelve a dibujar ahí con `preguntaNueva`); la respuesta forma parte de las animaciones del paso, antes del cursor: el texto de la pregunta brilla (si está la ayuda «Brillo de los valores de una condición») y después entra el símbolo con un rebote. La etiqueta «↩ caso base» sigue en «Llamada». Todo se suma a lo que espera la reproducción (`duracionTrazado`). Al retroceder no se anima.
  Las filas de quienes llaman a la recursión: la de la función que hace la primera llamada (`registro.llamador`) y, si ella no es recursiva (`sumaDigitos` llama a `sumaAux` con el valor inicial), también las de las que la llamaron hasta main (`llamador.anteriores`, armadas por `cadenaDeLlamadores`). Cada una se llama como se la llamó (`sumaDigitos(1234)`; main, solo `main`), su ida es la llamada que hace y aparece cuando esa llamada se abre, y su vuelta es lo que devolvió la llamada (`valor` y `hasta`, que anota `ejecutarFuncion`). Se corta en la primera función recursiva, que ya tiene sus filas. La fila de una función llamada (`sumaDigitos(1234)`) aparece cuando se abre su caja y su ida cuando llama a la recursión; para que su vuelta tenga su propio paso, esa función también termina con un paso «por devolver» (`conRetorno` en el `return` del motor), como las recursivas.
  Toda llamada de una función recursiva que devuelve un valor termina con una fotografía más, «por devolver X» (`foto.retorno`, ver `fotoDeRetorno` en `interprete.js`: «En `f()`, por devolver `232`, línea 8»), con el cursor sobre el `return` y el valor ya escrito: es el paso en que se conoce lo que devuelve (y, si es la base, el que la anuncia), y la llamada de la fila de arriba se reemplaza en el paso siguiente, cuando la caja se cierra. Así las cajas se cierran de a una y se ve el valor que sube. Las funciones `void` y las que no se llaman a sí mismas no la tienen. 
  Se adapta al espacio: con mucho ancho el código ocupa menos y la figura puede crecer hasta 1,5 veces su
  tamaño; con poco ancho la figura va arriba, a una escala legible (nunca menos de 70 %, se desplaza) y el
  código pasa a una ventana de cinco líneas centrada en la que se va a ejecutar, con un botón «Ver todo el
  código». Los botones «−», «+» y «Ajustar» cambian la escala de la figura (se recuerda). «Ampliar» lleva
  el panel a toda la ventana (y a la pantalla completa del navegador donde existe, intentando apaisarla en
  Android): apaisado, el código va en una columna angosta y la figura al lado; vertical, la figura arriba
  con un aviso «Gire el teléfono». Un deslizamiento horizontal sobre la figura pasa de paso, y en pantallas
  táctiles un toque describe lo que se toca. Escape cierra lo ampliado.
  El código sigue a la ejecución sin marearse: al cambiar de función se desplaza (suave) hasta que su primera
  línea queda arriba, o centra la línea si la función no cabe; dentro de la misma función no se mueve, salvo
  lo mínimo cuando la línea sale de lo visible. En toda la pantalla el panel del código se limita al alto de
  la pantalla (`align-items: stretch` en `.rep-ampliado .rep-cuerpo`; sin eso crecía hasta su contenido,
  quedaba recortado y no podía desplazarse).
  `pruebas/reproductor.html` es la página para probarlo con programas de lista.
Errores de memoria: `DESREFERENCIA_NULA`, `PUNTERO_SIN_INICIALIZAR`, `USO_DE_MEMORIA_LIBERADA`,
`VARIABLE_FUERA_DE_ALCANCE` (la local muerta), `LIBERACION_DOBLE`, `LIBERACION_INVALIDA`,
`FUERA_DE_BLOQUE`, `FUERA_DE_RANGO`, `ESCRITURA_EN_TEXTO`. Las fugas no son un error del motor:
`r.fugas` lista los bloques sin liberar y la regla decide si importan.

### La regla `memoria`

Ejecuta el programa completo (los archivos de la serie más la respuesta) y lo compara:

- `{ "memoria": { "casos": [ { "entrada": "3
1 2 3", "salida": "6" } ], "sinFugas": true, "usa": ["malloc", "free"] } }`.
  Cada caso corre el programa con ese texto de entrada y compara lo que muestra (sin espacios ni
  saltos al final: `MUESTRA_DISTINTA`, `MUESTRA_CASI_IGUAL`, `MUESTRA_FALTA`). `sinFugas` exige
  liberar todo (`FUGA_DE_MEMORIA`). `usa` exige llamar a esas funciones (`MALLOC_FALTA`,
  `FREE_FALTA`...). Un error de ejecución se informa con su mensaje y la línea de la respuesta.

- `{ "memoria": { ..., "comparaConNulo": true } }`: el programa tiene que preguntar si un puntero es `NULL` (`== NULL`,
  `!= NULL`, `== 0`, `!p` o `if (p)`): `NULL_SIN_COMPROBAR`. Evita "comprobar" el resultado de `malloc` con un número escrito a mano.
- `{ "memoria": { ..., "cadena": { "desde": "a", "datos": [5, 8, 2] } } }`: siguiendo los enlaces (`sig`) desde una variable de `main`, los datos de los nodos tienen que ser esos (`CADENA_DISTINTA`; `CADENA_VARIABLE_FALTA` si no existe la variable). Así se comprueba cómo quedaron enlazados sin pedir que se muestren.
- `{ "memoria": { ..., "cabezas": ["lista"] } }`: las variables que guardan el comienzo de la estructura, para el paso a paso.
  Una consigna con la regla `memoria` ofrece, después de comprobar (también con la respuesta equivocada), el botón
  «Ver paso a paso»: ejecuta el programa completo con el motor y lo muestra en el reproductor (el caso que falló o, si
  todo está bien, el primero). El corrector devuelve ese programa en `r.memoria` (`{ fuente, entrada, cabezas }`).
- `"dibujo": { "motor": { "codigo": "...", "linea": 9, "entrada": "", "cabezas": [] } }` en una consigna de opciones: se
  ejecuta el programa y se muestra la figura de la pila y el montículo justo antes de ejecutar esa línea (sin controles).
  La página de pruebas comprueba que el programa corra sin error y pase por esa línea.
- `"pasoAPaso": { "guia": "Avance hasta ...", "codigo": "...", "entrada": "", "cabezas": [] }` en un cuestionario: después de
  acertar (no antes: no adelanta la respuesta) aparece el botón «Ver paso a paso» y, debajo, la guía (una oración: qué mirar).
  El programa es `pasoAPaso.codigo` o, si no lo trae, el de `dibujo.motor`. Puede terminar en un error del motor (un `free`
  doble, una posición fuera del bloque): el reproductor lo muestra. La página de pruebas comprueba que se pueda ejecutar y dibujar.
  Con `"figura": true` el reproductor muestra la pila de la figura en vez de la tabla de las llamadas recursivas (para contar los
  marcos; `conTrazado: false` en `crearReproductor`).
  Con `"arbol": true`, si la recursión hace más de una llamada por invocación (`fib`), el reproductor dibuja el **árbol de
  llamadas** en el lugar de la tabla, aunque el ajuste del trazado esté apagado (`arbol: true` en `crearReproductor`; el dibujo
  está en `js/motor/arbol.js`). Cada llamada es un nodo colgado de la que la hizo (`padre` en el registro de llamadas del motor)
  y aparece cuando se abre; las abiertas van con borde de acento y la que se está ejecutando, más grueso; al volver muestra lo
  que devolvió (`valor`). Las llamadas con el mismo texto llevan el mismo color desde que aparece la segunda: así se ven los
  cálculos repetidos. La posición sale del árbol completo (las hojas en orden, cada llamada en el medio de las que hizo), así
  nada se mueve al avanzar. El dibujo se achica para entrar en su lugar (hasta el 70 %; ampliado, ocupa todo el alto libre) y, si
  ni así entra, se desplaza para mostrar la que se está ejecutando. Hay un árbol por cada llamada que hace `main`: en cada paso se
  ve el de la llamada en curso. No se anima ni hace preguntas. En una consigna de código, `"arbol": true` en la consigna hace lo
  mismo con el programa del alumno (la memoización de Fibonacci: su `main` prueba primero con `n = 6`, un árbol que entra).
  El árbol también se dibuja con la recursión anidada (`ack`), donde cada invocación hace una sola llamada en el texto pero dos
  en la ejecución: cuenta si alguna llamada tiene más de un hijo (`padre`). La recursión indirecta (`esPar` llama a `esImpar` y
  `esImpar` a `esPar`) se reconoce siguiendo el grafo de llamadas (`alcanzables` y `mismaRecursion` en `js/motor/interprete.js`):
  una función es recursiva si se alcanza a sí misma, y las llamadas entre funciones de la misma recursión van en la misma tabla.
- Los desplegables del reproductor (velocidad), del gráfico (medida, rango y escala, también en la página de comparar) y de
  clasificar llevan la clase `desplegable` (`css/estilo.css`): borde, esquinas, fondo y colores de la aplicación, borde de acento
  al pasar el mouse, el alto de un botón y 42 px en pantallas táctiles. El informe, los ajustes y la cabecera tienen reglas propias.
- **Clasificar** (`"clasificar"`, `js/clasificar.js`, `css/clasificar.css`): una tarjeta por elemento (una función con su código
  o una situación descripta con palabras) y un selector por criterio; dos tarjetas por fila en pantallas anchas, una en el
  teléfono. Se corrige casilla por casilla: las que faltan se marcan en amarillo (`CASILLA_SIN_ELEGIR`) y las equivocadas en rojo
  (`CLASIFICACION_DISTINTA`), con la pista del criterio (o la del elemento, `pistas`), que pregunta qué mirar sin dar la
  respuesta. Un elemento puede no pedir algún criterio (no lo trae en `respuestas`). Con todo bien, `explicacion` va como nota.
  La página de pruebas comprueba que lo modelo pase, que cada respuesta sea una opción de su criterio, que cada criterio tenga
  pista, que sin elegir nada se pida elegir y que una casilla cambiada marque solo esa. La usan las series "Tipos de recursión"
  (cuatro criterios) y "¿Recursiva o iterativa?" (uno solo) del TP2 de AED.
- Una consigna con `descarga` puede traer sus propios `comandos` (en lugar de compilar y ejecutar una vez): `{archivo}` es el
  nombre descargado. La usa "La recursión de cola y el compilador", que compila con `-O0` y con `-O2`.
- Una consigna de código con `descarga` puede traer `descargaMain`: el archivo descargado lleva ese `main` (y lo que se
  escriba antes de él) en lugar del de la plantilla. Sirve para un experimento que el sitio no puede correr, como listas de un
  millón de nodos: el sitio corrige con las pruebas chicas y el alumno ejecuta el experimento en su computadora. Lo usan
  "La longitud con un ciclo" y "Numerar desde el final con un ciclo" (serie 7 del TP2 de AED).
- Los mutantes de la regla `memoria` (pruebas escritas por el alumno) cuentan como detectados si las pruebas fallan con un
  `assert` o si el programa se detiene con cualquier error de ejecución (una desreferencia de `NULL`, una recursión sin fin, leer
  fuera de una cadena), porque en la computadora también detendría las pruebas. Un mutante que el motor no sabe ejecutar
  (`SIN_VERIFICAR`, `INTERNO`) no se cuenta. El TP2 de AED pide pruebas propias en la potencia rápida, el palíndromo y la
  comparación de `longitudIterativa` contra `longitud`.
  `comparaConNulo` también acepta `*p == NULL`, `!*p` e `if (*p)` (un puntero recibido por su dirección).
- El botón "Ver paso a paso" de un cuestionario queda fijo al pie de la ventana mientras se ven los mensajes (`#resultado > .paso-a-paso`, `position: sticky`).
- Los botones del reproductor llevan un símbolo y un texto (`rotular` en `reproductor.js`: ⏮ Inicio, ◀ Anterior, ⏩ Reproducir / ⏸ Pausa, Siguiente ▶, Final ⏭, ⤢ Ampliar). En el teléfono en vertical (hasta 600 px de ancho) se ve solo el símbolo y la barra pasa a tres filas (los cinco botones; los pasos y la cuenta; la velocidad y ampliar). Cada botón lleva `aria-label`, porque sin texto el `title` no se ve en el celular. En pantallas grandes (`rep-ancho`, el reproductor de 900 px o más, fuera de la pantalla completa) la figura mide una altura fija (`clamp(300px, 46vh, 480px)`, y se desplaza adentro si no entra), lo que muestra el programa también y el estado tiene un mínimo: los controles quedan siempre a la misma altura sin importar cuánto crezca la figura. Los iconos que dependen de la tipografía del aparato (avanzar, pausa, ampliar, cerrar) son SVG (`ICONOS` en `reproductor.js`): el emoji ⏩ salía a colores y ⤢ salía diminuto en algunos celulares.
- Las consignas de código de recursión (la regla `funcion` con `"recursiva": true`: series 2, 3 y 4 del grupo) también tienen el botón "▶ Paso a paso". Como se corrigen con la regla `ejecuta` (el simulador), el corrector arma un programa para el motor de memoria: la respuesta (con su cabecera y lo que la consigna da) más un `main` que llama a la función con el primer caso visible —los arreglos y los textos con los valores del caso— y muestra lo que devuelve (`programaParaElMotor` en `corrector.js`; una tabla o una estructura en los datos no se arma y el botón queda sin programa). Se arma aunque la respuesta tenga errores, así se ve por qué no anda: una recursión sin fin se sigue hasta que el motor la corta, con su mensaje. La página de pruebas comprueba, con la solución de referencia de cada consigna, que el programa corra sin error, muestre lo que el caso espera y se dibuje en todos sus pasos. Con la ayuda «Trazado de las llamadas recursivas» del panel, el alumno ve la tabla de llamadas de su propia función.
  - **El banco de casos.** Encima del reproductor hay un selector «Probar con:» con los casos de prueba de la consigna (todos los que tienen `llama`), para ver también los casos límite: al elegir otro, el reproductor se arma de nuevo con ese caso y vuelve al paso 1. El corrector devuelve en `memoria` el `banco` (`[{ etiqueta, llamada, fuente }]`) y `actual` (el caso que ya está en el reproductor); cada caso trae su programa (`programaParaElMotor`) y su llamada escrita como se lee (`llamadaDelCaso`: `mayorDigito(4172)`, o `sumar(v, 4) con v = {1, 2, 3, 4}`). Antes de aprobar la consigna el banco solo tiene los casos `visible` (los que el enunciado ya muestra, así los demás siguen sirviendo de prueba), y con uno solo no hay selector; con la consigna aprobada se abren todos (`conElBanco`). El selector lo arma `reproductorDe` en `app.js`. Un caso puede traer `"etiqueta"` («cero», «un solo dígito», «exponente cero»): se ve antes de la llamada. Por ahora solo las consignas de recursión; el campo para escribir valores propios queda pendiente. La página de pruebas comprueba, en todas las consignas de recursión, que el banco tenga todos los casos, que cada programa corra y muestre lo que el caso espera, y que una respuesta que no aprueba no abra el banco.
  **Probar con otros valores** (en el paso a paso de una consigna de recursión cuya función recibe solo números `int` o `double`; hay con o sin banco de casos y, a diferencia del banco, también antes de aprobar: el programa corre solo el código del alumno): junto al selector, el botón «Otros valores…» abre una tarjeta (no modal: el enunciado y el código siguen a la vista) con un campo por parámetro, la llamada que se va a ejecutar a la vista y los valores del caso elegido (o los últimos escritos, mientras dura la sesión) ya puestos. Enter prueba, Esc cierra; si un valor no es válido (un entero con decimales o letras, uno que no entra en un `int`) la tarjeta no se cierra y lo marca. Los enteros se normalizan (`007` en C es un octal). El corrector arma los datos en `propiosDeLaFuncion` (`memoria.propios`: `funcion`, `parametros`, `formato`, `cabeza`, `inicial`) y `js/app.js` arma el `main` (`fuenteConValoresPropios`). Si con un valor propio la recursión pasa de las 200 llamadas seguidas del motor, el mensaje no dice «sin fin»: dice que el valor puede ser grande. Los arreglos, cadenas, punteros y enumerados quedan sin esta opción.
- Una consigna de código cuya regla es `memoria` tiene, en el encabezado del editor, un botón "▶ Paso a paso". Solo ejecuta lo ya comprobado:
  guarda el texto comprobado (sin espacios del final ni líneas en blanco finales) y su ejecución (`r.memoria`). Si el editor cambia, el botón
  queda apagado (`aria-disabled`, sigue recibiendo el toque) y un aviso (`#aviso-paso`, con el estilo de `mensaje aviso`) explica por qué:
  nunca se comprobó, se editó después, o el programa no llegó a ejecutarse. Una consigna con `comienza` arranca con ese texto como
  comprobado (se ejecuta al mostrarla). El botón destella al volver a poder usarse. No cuenta como intento.
  Los cuestionarios no tienen editor: su botón "▶ Paso a paso" (`#ver-paso-cuestionario`) va a la derecha de «Siguiente», solo después de
  acertar, con destello; la guía de `pasoAPaso` se muestra encima del reproductor al abrirlo.
- `malloc`, `calloc`, `realloc` y `free` piden `#include <stdlib.h>` (`INCLUDE_FALTA_PARA_FUNCION`). Una consigna `"en": "archivo"`
  con `"despues"` (un `main` que usa lo que el alumno escribe) también vale en una serie que no es `dentroDeMain`.
Pruebas: `pruebas/casos-motor.js` (el motor y la regla); se corren en la página de pruebas y, más
rápido, con Node (no hay `package.json`: `node --experimental-default-type=module` y el analizador
cargado con `createRequire` desde `vendor/tree-sitter`).

## Pendiente

- Exportar e importar el avance, para cambiar de computadora.
