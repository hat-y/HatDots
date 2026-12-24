---
name: presentaciones-divulgativas
description: Crea, estructura o reescribe diapositivas HTML minimalistas, esteticas, sin emojis y con diagramas SVG y micro-animaciones conceptuales para explicar temas complejos de forma simple y memorable, combinando divulgacion clara (estilo Nate Gentile) y narrativa con hilo conductor (estilo Farid Dieck). Usala cuando el usuario pida armar, mejorar, revisar o simplificar una presentacion, slides, deck HTML o charla tecnica o conceptual para que sea facil de entender y explicar, o un video explicativo animado a partir de ella. Entrega el guion del orador en un archivo aparte.
---

# presentaciones-divulgativas

Transforma temas tecnicos o complejos en presentaciones HTML autocontenidas, minimalistas y visualmente profesionales que cuentan una historia clara de principio a fin. Combina intuicion visual antes que jerga, maquetas mentales reutilizables, una tension narrativa clara con cierre circular y diagramas o micro-animaciones que demuestran cada mecanismo sin emojis.

## Cuando usarla

- El usuario quiere crear diapositivas para explicar un tema tecnico, arquitectonico o conceptual de manera simple.
- Necesita reescribir o simplificar una presentacion existente con demasiada jerga, demasiados emojis o que se siente como documentacion.
- Pide slides esteticas, minimalistas y profesionales con diagramas SVG, objetos visuales o animaciones en formato HTML autocontenido.
- Prepara una charla y necesita un guion para entender mejor el tema mientras lo explica.
- Quiere un video o una version con mas movimiento para explicar el tema.

## Principios narrativos y pedagogicos

1. **Tension central de dos polos**: ancla toda la charla en un choque claro entre dos fuerzas (velocidad vs. control, costo vs. confiabilidad, opinar vs. medir). Esa tension da columna vertebral y evita una lista suelta de temas.
2. **Anclaje cotidiano primero**: arranca conectando con algo que la audiencia ya usa o vive todos los dias y revela la grieta oculta detras de eso que parece simple.
3. **Maqueta fisica recurrente**: construye una escena mental con objetos tangibles (una oficina con mesa y archivo, una fila de cajas con un brazo, un escenario partido en celdas) que se pueda dibujar en SVG y reutilizar en varias diapositivas. Traduce cada objeto al termino tecnico recien despues de mostrarlo en accion.
4. **Intuicion antes que etiqueta**: explica primero que hace el mecanismo y recien al final presenta su nombre tecnico o sigla.
5. **Objecion ingenua como transicion**: usa las preguntas naturales del publico como puente entre bloques («¿Por que no usamos uno solo para todo?», «¿Fue el cambio o fue suerte?»). Convierte la exposicion en un dialogo.
6. **Traza visual paso a paso**: en lugar de definir un algoritmo, regla o flujo en abstracto, recorre un ejemplo minimo concreto en 3 a 5 estados progresivos y ponle el nombre al terminar.
7. **Un unico caso protagonista y cierre circular**: un solo ejemplo concreto atraviesa la charla. Planta un detalle, fallo o numero llamativo al comienzo y vuelve exactamente a ese punto al cerrar para mostrar como cambio el desenlace.
8. **Relato primero, lecciones al final**: recorre el caso y sus consecuencias sin cortar el flujo con teoria; las conclusiones van al cierre, cuando la audiencia ya vio la evidencia.
9. **Pausa de consolidacion**: antes del escalon tecnico mas complejo, una diapositiva breve de «Repasemos hasta aca» que ensamble en un solo esquema visual las piezas ya entendidas.

10. **Primeros principios**: reduce el tema a los hechos que no dependen de ninguna herramienta (que se necesita, que lo limita, que cuesta) y reconstruye la solucion desde ahi. Si una slide se apoya en «es la buena practica», falta explicar por que.
11. **Profundidad segun la audiencia**: el caso y la maqueta no cambian. Para publico no tecnico, muestra consecuencias y deja los nombres tecnicos en el anexo; para publico tecnico, suma el nombre, el limite y el costo despues de la intuicion.

## Direccion visual profesional (cero emojis)

Una presentacion divulgativa se ve seria cuando cada elemento visual explica algo en lugar de decorar:

- **Cero emojis en todo el HTML**: ni en titulos, tarjetas, listas, insignias, botones ni en el guion. Usa tipografia fuerte, numeros grandes, geometria simple o trazos vectoriales.
- **Objetos, imagenes y diagramas SVG propios**: representa la maqueta fisica y los conceptos clave con `<svg>` inline limpios (trazo de 1.5 a 2px, colores de las variables CSS de la paleta, sin sombras pesadas ni adornos) o con imagenes/capturas reales que aporte el usuario. Si un icono no ayuda a entender, eliminalo y deja espacio en blanco. Para reutilizar la maqueta, generala con una sola funcion o `<symbol>` y resalta en cada slide la pieza que se explica.
- **Micro-animaciones conceptuales por pasos**: en las diapositivas centrales, cada avance muestra una causa y su efecto antes de pasar a la siguiente slide. Usa pequenas animaciones SVG o CSS que muestren el mecanismo en vivo: un flujo que se bifurca dibujando lineas con `stroke-dashoffset`, un componente fijo frente a otro que alterna versiones, un indicador que oscila para mostrar ruido, una cadena de pasos donde un fallo corta la serie, un corte visual sobre texto. Movimiento suave y sobrio.
- **Impresion y accesibilidad**: respeta `@media (prefers-reduced-motion: reduce)` y asegurate de que `@media print` muestre todos los fragmentos y el estado final de cada diagrama. Truco: el estado final es el estilo base y los pasos pendientes se ocultan con una clase que solo aplica en `@media screen`. Con movimiento reducido los pasos siguen existiendo, pero cambian sin transicion.

## Pasos

### 1. Definir audiencia, tension central y gancho

Identifica a quien va dirigida la charla (tecnico, negocio o mixto), define la tension de dos polos que atraviesa el tema y elige el conflicto o dato inicial que volveras a cerrar al final. Arranca por la experiencia cotidiana o el problema real, nunca por el nombre de la herramienta.

Si el usuario no dice para que es ni como tiene que verse, no lo frenes con preguntas ni uses un estilo por defecto: resume en una frase que tiene que entender la audiencia, asume publico mixto y saca de esa frase la historia y la identidad visual. Al entregar, di que asumiste.

### 2. Organizar la historia en 4 actos

1. **El problema real**: parte de algo cotidiano, plantea la tension central y siembra el fallo o dato inicial que queda pendiente.
2. **La maqueta y el mecanismo central**: introduce la escena fisica o el caso protagonista y recorre como funciona paso a paso, avanzando con preguntas ingenuas (idea -> limite -> solucion).
3. **Pausa y giro inesperado**: consolida en un esquema rapido lo entendido y despues introduce el limite, el error o el descubrimiento que obliga a refinar la idea.
4. **Cierre circular y lecciones**: resuelve el problema inicial con el antes y despues sobre el mismo caso, y recien al final destila 3 o 4 aprendizajes.

Comandos, formulas, detalles de implementacion o glosario van a un **anexo tecnico** al final.

### 3. Construir el archivo HTML minimalista y animado

Un unico archivo `.html` autocontenido (sin librerias ni pedidos a la red; las fuentes van incrustadas):

- **Estetica minimalista**: identidad propia del tema (ver «Identidad visual»), alto contraste, mucho espacio en blanco y una sola idea principal por diapositiva.
- **Pieza visual protagonista**: en los conceptos clave, la maqueta SVG animada, una traza paso a paso o una comparacion limpia, en lugar de tarjetas identicas con texto.
- **Ritmo progresivo**: transiciones suaves entre slides (250 a 400 ms) y revelado progresivo de fragmentos o pasos al avanzar.
- **Controles para presentar**: flechas y espacio, barra de progreso superior, fondo con `B` y `@media print` listo para exportar a PDF con `P`.

#### Viewport sin scroll

- Cada slide ocupa `100dvh` (con `100vh` como respaldo) y entra completa, sin scroll.
- Tipografia fluida con `clamp()`; el texto de lectura nunca baja de 18px a 1280x720. Si no entra, recorta o divide la slide: no achiques la letra ni lo tapes con `overflow: hidden`.
- SVG con `viewBox` y `preserveAspectRatio="xMidYMid meet"`, dentro de contenedores flex o grid con `min-height: 0` para que puedan encogerse.
- Los textos largos van en HTML dentro de su recuadro, no en `<text>` de SVG, que no corta lineas. En el SVG quedan solo etiquetas cortas.
- Anexo tecnico y diccionario se abren en un modal centrado (`<dialog>`), que se cierra con `Escape` y es el unico lugar con scroll interno. En impresion salen como paginas finales.

#### Un layout por intencion

Elige el layout segun lo que la slide tiene que lograr y no repitas el mismo en dos slides seguidas. Varia la composicion; la maqueta, la paleta y la tipografia se mantienen para que siga siendo una sola historia.

| Intencion | Layout |
| --- | --- |
| Abrir con el gancho | Hero: una frase o numero dominante |
| Explicar una idea con su dibujo | Split editorial: texto breve y SVG |
| Mostrar una evolucion | Columnas progresivas |
| Contrastar dos polos o antes y despues | Comparador con la misma escala |
| Recorrer un proceso | Mapa de estaciones |
| Dejar probar una variable | Simulador interactivo con un solo control |
| Cerrar | Cierre circular: retoma la imagen de apertura |

Usa el simulador solo si mover el control ensena algo que una traza no muestra.

#### Navegacion y pasos

- `Flecha Derecha` y `Espacio` avanzan un paso y, al agotar los pasos, cambian de slide. `Flecha Izquierda` retrocede igual y entra a la slide anterior en su ultimo paso.
- Guarda un unico estado `{slide, paso}` y dibuja a partir de el, sin temporizadores encadenados: retroceder o avanzar rapido siempre deja la escena correcta.
- Entre 2 y 5 pasos por escena, cada uno con su frase en el guion.
- Los atajos no actuan mientras el foco esta en un control o hay un modal abierto.

#### Identidad visual

La letra, los colores y el fondo salen de lo que se explica, no de una plantilla. Decidelos antes de escribir CSS, en este orden:

1. **Si hay marca o un estilo pedido, manda eso**: usa sus colores, tipografia y recursos reales.
2. **Si no, parte de la idea central**: toma la frase de lo que hay que entender y busca el lugar fisico donde eso pasa. Suele ser el mismo mundo de la maqueta. Anota sus materiales, sus carteles y sus marcas.
3. **Traduce ese mundo a decisiones**:
   - **Colores**: los de sus materiales. Un color de fondo, uno de superficie, un acento para lo que hay que mirar y uno de alerta para los errores.
   - **Letra**: la que se veria en ese lugar para los titulos, y una muy legible de la misma familia de ideas para leer.
   - **Fondo**: una textura del material, tenue. Solo se mueve si en ese mundo se mueve.
   - **Detalles**: dos o tres formas propias (un sello, una etiqueta, una muesca) usadas donde significan algo.

Ejemplo: explicar GTM es explicar como algo sale de un lugar y llega a la persona correcta. Ese mundo es el despacho: carton, etiquetas blancas, tinta azul de sello, titulos en estencil, fondo corrugado y codigo de barras en la ficha. No lo copies en otros temas: es el razonamiento, no una plantilla.

Prueba: tapa los textos. Si el deck podria ser de cualquier otro tema, la identidad todavia es generica. Si cuesta leerlo o distrae del diagrama, te pasaste.

Reglas tecnicas:

- Fuentes con licencia que permita incrustarlas (por ejemplo, SIL OFL), en WOFF2 y base64, solo con los pesos usados y con la licencia anotada en un comentario. Comprueba que tengan acentos, `ñ` y `¿`. Si no puedes conseguirlas, usa la del sistema mas cercana y dilo al entregar.
- Dos versiones de la misma identidad, clara y oscura, en variables CSS y elegibles desde un control discreto. La tecla `B` muestra o quita el fondo.
- Las dos cumplen WCAG AA: 4.5:1 en texto, 3:1 en texto grande y en trazos que transmiten informacion. Calcula el contraste, no lo estimes a ojo, y midelo tambien sobre la textura del fondo.
- El color nunca es la unica senal: acompanalo con forma, etiqueta o posicion.
- La eleccion se guarda en `localStorage` dentro de `try/catch`; el deck funciona igual si no esta disponible.

#### Guion del orador (archivo aparte)

- Entrega el guion en `<nombre-del-deck>-guion.md`, junto al HTML. El HTML no lleva guion, notas, panel ni atajo `N`, tampoco ocultos o en comentarios: lo que ve el publico es solo la presentacion.
- Empieza con la historia completa de corrido y sigue con el paso a paso: numero y titulo de cada slide, y que decir en cada paso, marcado como `[avanzar]`.
- Escribelo como habla una persona: frases cortas, la pregunta de transicion y donde hacer una pausa. No repitas lo que ya se lee en pantalla.

#### Modo video (solo si lo piden)

Si el usuario pide un video o algo con mas movimiento, usa el mismo deck y suma continuidad entre pasos:

- **Camara sobre la maqueta**: acerca, desplaza y aleja la escena con `transform` para llevar la mirada a la pieza que se explica. Un solo movimiento de camara por paso.
- **Objetos que persisten**: la pieza que pasa de una escena a otra se mueve o se transforma; no desaparece y vuelve a aparecer.
- **Tiempo de lectura**: cada paso dura lo que tarda en decirse su frase del guion (unas 150 palabras por minuto) mas una pausa breve, y nunca menos que su animacion. Anota la duracion de cada paso en el guion para poder grabar la voz encima.
- **Contrato del deck**: expone `window.deck = { pasos: [{ slide, paso, ms }], irA(slide, paso) }`, con los pasos en orden. Con `?auto` se reproduce solo; con `?video` oculta los controles y no avanza por su cuenta, porque lo maneja el grabador.
- Todo el movimiento va en CSS o Web Animations. El grabador no controla SMIL (`<animate>`), `<canvas>` ni `requestAnimationFrame`.

Para obtener el MP4 (sin audio), desde un proyecto que tenga `playwright` o `playwright-core`, o apuntando `PLAYWRIGHT_DIR` a uno, y con `ffmpeg` instalado:

```bash
node <carpeta-de-esta-skill>/scripts/grabar-video.mjs deck.html deck.mp4 --fps 30 --size 1920x1080
```

Graba cuadro por cuadro, asi que el resultado no depende de la velocidad de la maquina. Extrae algunos cuadros con `ffmpeg` y miralos antes de entregar. Si falta una herramienta, entrega el deck con `?auto` y di que el MP4 quedo pendiente.

### 4. Auditar claridad y estetica antes de entregar

- No queda ningun emoji en el HTML (ni en botones) ni en el guion.
- El HTML no contiene el guion ni un atajo `N`, y el archivo del guion cubre todas las slides y pasos.
- Ningun termino tecnico o sigla aparece antes de explicar su intuicion o recorrer su ejemplo paso a paso.
- Las diapositivas conceptuales clave incluyen una maqueta SVG, traza visual o micro-animacion que explica el mecanismo.
- La historia tiene una tension de dos polos, al menos una pregunta de transicion («¿por que no...?»), un cierre circular conectado al inicio y lecciones separadas al final.
- Ningun concepto se repite en dos diapositivas y cada slide se escanea en menos de 5 segundos.
- Abre el archivo en un navegador y recorrelo entero: avanzar, retroceder, `B`, `P`, las versiones clara y oscura y los modales funcionan sin errores de consola.
- A 1280x720, 1440x900 y 1920x1080 ninguna slide necesita scroll ni recorta contenido, en su ultimo paso y con todos los textos dentro de su recuadro.
- La vista de impresion muestra el estado final de cada slide.
- La letra, los colores y el fondo se explican por el tema o por la marca, y las fuentes incrustadas cargan sin conexion.
- Si no pudiste abrir un navegador, dilo al entregar en lugar de dar estas comprobaciones por hechas.

## Errores comunes

- **Plagar las slides de emojis («look de IA»)**: sustituyelos por diagramas SVG minimalistas, numeros de alto impacto o indicadores geometricos.
- **Animar solo texto y no el concepto**: anima flujo, bifurcacion, ruido, comparacion o causa y efecto.
- **Usar analogias descartables en cada slide**: en vez de una metafora distinta cada dos diapositivas, mantene una maqueta fisica coherente que evolucione con la charla.
- **Dar lecciones o teoria en medio del relato**: la sintesis va al acto final.
- **Caer en tono melodramatico o poetico**: lenguaje claro, directo y profesional.
- **Abrir con un mapa lleno de jerga**: reemplaza el indice tecnico por 3 o 4 preguntas cotidianas.
- **Sobrecargar la pantalla con texto o terminal**: codigo, tablas densas y comandos van al anexo.
- **Repetir la misma plantilla en todas las slides**: elige el layout por intencion.
- **Animar para lucirse**: si un paso no agrega una causa o un efecto, quitalo.
- **Usar el mismo look en todos los temas**: si se repiten la paleta, la letra y el fondo de la presentacion anterior, vuelve a la idea central.
