En esta materia va a compilar y ejecutar los programas en su computadora, además de trabajar en esta página. Para encontrar errores de memoria se usa **Valgrind**, que funciona en Linux. En Windows se utiliza **WSL**, que permite usar Linux dentro de Windows.

Esta instalación se hace una sola vez. Si ya usa Linux, pase directamente al punto 2.

## 1. Instalar WSL (solo en Windows)

Abra **PowerShell como administrador** y ejecute:

$ wsl --install

Reinicie la computadora. Después abra **Ubuntu** desde el menú Inicio y cree el usuario y la contraseña que le pida. Mientras escribe la contraseña no se ve nada en la pantalla: es normal.

## 2. Instalar el compilador y Valgrind

En la terminal de Ubuntu ejecute, de a uno:

$ sudo apt update

$ sudo apt install build-essential valgrind

Para comprobar que quedaron instalados:

$ gcc --version

$ valgrind --version

## 3. Llegar a los archivos que descarga

Desde Ubuntu, los discos de Windows están en `/mnt`. La carpeta de descargas se abre así, cambiando `SuUsuario` por el nombre de su usuario de Windows:

$ cd /mnt/c/Users/SuUsuario/Downloads

> Si el nombre tiene espacios, escriba la ruta entre comillas.

## 4. Compilar y ejecutar

Las consignas que se pueden probar en su computadora tienen el botón de descarga y, debajo, los comandos listos para copiar. Son de esta forma:

$ gcc -g -Wall -std=c99 programa.c -o programa

$ ./programa

$ valgrind --leak-check=full ./programa

- `-g` guarda los números de línea, para que Valgrind pueda decir dónde está el problema.
- `-Wall` muestra las advertencias del compilador. Conviene corregirlas todas.
- `-std=c99` usa la versión de C de la materia.
- `./programa` ejecuta el programa que se compiló en la carpeta actual.

! En la terminal de Ubuntu, para pegar un comando copiado use el clic derecho o `Ctrl + Shift + V`.
