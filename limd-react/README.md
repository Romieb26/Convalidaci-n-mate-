# LIMD - Plataforma web (conectada a la API)

## Requisitos
- Node.js 20 o superior
- npm

## Ejecutar en Visual Studio Code
1. Descomprime el ZIP.
2. Abre la carpeta `limd-react` en Visual Studio Code.
3. Abre Terminal > Nueva terminal.
4. Ejecuta `npm install`.
5. Ejecuta `npm run dev` y abre la dirección local que indique Vite.

## Pantallas incluidas
- Pantalla 1: inicio de sesión con validación de campos, mensajes de error y acceso por rol.
- Pantalla 2: panel del administrador, gestión de cuentas, directorio académico, asignaturas, periodos, grupos y configuración.
- Pantalla 3: panel del docente, grupos y estudiantes, creación y asignación de prácticas, resultados, intentos y métricas.
- Pantalla 4: panel del estudiante, prácticas asignadas, acceso preparado a laboratorios, actividades, resultados y avance personal.

## Cuentas de demostración
Contraseña común: `Limd2026!`
- Administrador: `admin@limd.edu.mx`
- Docente: `docente@limd.edu.mx`
- Estudiante: `estudiante@limd.edu.mx`

## Alcance actual
Esta es una versión frontend de demostración. La validación de inicio de sesión usa cuentas de prueba definidas en el navegador; no es autenticación segura. Los datos se mantienen en memoria y se reinician al recargar. Los laboratorios 01 a 09 incluyen cálculos interactivos ejecutados en el navegador. No incluye API ni base de datos.

## Laboratorios interactivos incluidos

- **Laboratorio 01 — Lógica proposicional:** editor y evaluación de expresiones, tablas de verdad, equivalencias y árbol sintáctico.
- **Laboratorio 02 — Teoría de conjuntos:** edición de A, B y universo U; unión, intersección, diferencias, complementos, diagrama visual y producto cartesiano.
- **Laboratorio 03 — Relaciones:** construcción de relaciones mediante pares ordenados; análisis de reflexividad, simetría, antisimetría y transitividad; clasificación de equivalencia y orden parcial; matriz, clases de equivalencia y representación de flechas.
- **Laboratorio 04 — Funciones:** captura de dominio, codominio y correspondencias; cálculo de imagen y preimágenes; verificación de inyectividad, sobreyectividad y biyectividad; composición g(f(x)) y tabla de pares ordenados.
- **Laboratorio 05 — Grafos:** captura de vértices y aristas; modo dirigido/no dirigido y ponderado/no ponderado; recorridos BFS y DFS; matriz y lista de adyacencia; rutas mínimas mediante Dijkstra con pesos no negativos.

Los laboratorios procesan los datos localmente en el navegador. Todavía no guardan resultados en una base de datos. Esta versión no incluye API ni autenticación segura.

- **Laboratorio 06 — Árboles:** construcción de árboles binarios de búsqueda y AVL; inserción, búsqueda, eliminación, recorridos preorden/inorden/postorden, altura, factor de balance y rotaciones AVL automáticas.
- **Laboratorio 07 — Conteo:** cálculo de permutaciones y combinaciones, desarrollo factorial y generación de casos para conjuntos pequeños.
- **Laboratorio 08 — Recurrencias:** generación de términos y visualización de sucesiones para modelos Fibonacci, lineal y aritmético.
- **Laboratorio 09 — Álgebra booleana:** evaluación de expresiones, tablas de verdad, clasificación lógica, simplificación por agrupación de minterms y representación estructural de compuertas.

Los nueve módulos son interactivos en el frontend. Sus resultados no se persisten y aún falta conectarlos con la base de datos y el sistema de prácticas.


## Conexión con el backend (v7)
1. Levanta el backend (`limd-backend`, ver su README) en `http://localhost:8000`.
2. `cp .env.example .env` (cambia `VITE_API_URL` si el backend está en otra dirección).
3. `npm install && npm run dev`.

Ya funcionan con datos reales: login con JWT (sesión en `sessionStorage`), alta y baja lógica de cuentas (admin),
lectura de asignaturas/periodos/grupos, grupos, estudiantes, prácticas y métricas (docente), creación y asignación
de prácticas (docente), y prácticas asignadas, intentos y progreso (estudiante).

## Prácticas con evaluación automática (v8)
Al pulsar "Comenzar práctica", el estudiante abre el laboratorio con una barra de reto. Se registra el intento
(`/attempts/start`), los eventos (`sesion_inicio`, `ejecucion`, `operacion`, `error`, `sesion_fin`) y el envío
(`/attempts/{id}/submit`). El reto se elige según el número de intento y se verifica con el propio motor del laboratorio.

- **Lógica:** escribir una expresión equivalente a una dada, sin usar cierto operador (comparación por tabla de verdad).
- **Conjuntos:** definir A y B que cumplan cardinalidades de A, B, A∩B o A∪B.
- Puntaje: 100 % si cumple; 40 % en lógica si es equivalente pero usa un símbolo prohibido; 0 % en otro caso.
- Al crear una práctica, el docente solo puede elegir laboratorios con evaluación (por ahora Lógica y Conjuntos).
- Para agregar otro laboratorio: añade su entrada en `GRADED` (retos + `check`) y, en el componente del laboratorio,
  recibe `session` y llama `session?.onState({...})` y `session?.onEvent(tipo, datos)`.

**Aún pendiente:** los otros 7 laboratorios no tienen reto ni envío; el puntaje se calcula en el cliente (el servidor
lo valida solo por rango); el avance cuenta actividades enviadas, no aprobadas; alta de asignaturas, periodos y grupos
desde la interfaz; configuración del panel (local).
