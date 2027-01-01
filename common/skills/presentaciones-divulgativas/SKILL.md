---
name: presentaciones-divulgativas
description: Crea, estructura o reescribe presentaciones HTML interactivas, minimalistas, sin scroll (100dvh) y sin emojis, con diseno unico por diapositiva, animaciones SVG paso a paso al estilo Nate Gentile, paletas y fondos seleccionables, narrativa argumentada desde primeros principios (patron y anomalia, criterios explicitos, objeto termometro, dato vs. hipotesis, objecion steelman) y guion completo del orador. Usala cuando el usuario pida armar, mejorar, revisar o simplificar una presentacion, slides, deck HTML o charla tecnica, de negocio o conceptual para que sea facil de entender y explicar, o un video explicativo animado a partir de ella.
---

# presentaciones-divulgativas

Transforma temas tecnicos, de negocio o complejos en presentaciones HTML autocontenidas, sin scroll vertical, minimalistas y visualmente profesionales que cuentan una historia clara de principio a fin. Combina explicacion desde primeros principios y animaciones causales paso a paso con una estructura argumentada (patron y anomalia, criterios explicitos, objecion steelman y cierre circular), con tono humano y cero emojis.

## Cuando usarla

- El usuario quiere crear diapositivas para explicar un tema tecnico, arquitectonico, de negocio o conceptual de manera simple, a perfiles tecnicos o no tecnicos.
- Necesita reescribir o simplificar una presentacion existente con demasiada jerga, demasiados emojis o que se siente como documentacion.
- Pide slides esteticas, minimalistas y profesionales con diagramas SVG, objetos visuales o animaciones en formato HTML autocontenido.
- Prepara una charla y necesita un guion para entender mejor el tema mientras lo explica.
- Quiere un video o una version con mas movimiento para explicar el tema.

## Principios narrativos y pedagogicos

1. **Apertura por patron y anomalia**: en la primera slide muestra rapido 2 o 3 casos que funcionan igual y rompe el patron con una excepcion concreta que dispare la pregunta central. Parte de algo que la audiencia ya usa o vive.
2. **Tension central de dos polos**: ancla la charla en un choque claro entre dos fuerzas (velocidad vs. control, costo vs. confiabilidad). Esa tension evita una lista suelta de temas.
3. **Criterios explicitos**: antes de defender una solucion, descarta los argumentos faciles y fija 3 criterios concretos. Evalua la propuesta con esos mismos 3 a lo largo de la charla.
4. **Primeros principios**: reduce el tema a 2 o 3 hechos que no dependen de ninguna herramienta (que se necesita, que lo limita, que cuesta) y reconstruye la solucion desde ahi, antes de nombrar herramientas o siglas. Si una slide se apoya en «es la buena practica», falta explicar por que.
5. **Dato vs. hipotesis**: distingue en la slide y en el guion lo medido o verificable, con su fuente, de la interpretacion propia. Nunca inventes un dato para completar la historia.
6. **Maqueta fisica recurrente**: construye una escena con objetos tangibles que se pueda dibujar en SVG y reutilizar. Traduce cada objeto al termino tecnico recien despues de mostrarlo en accion.
7. **Intuicion antes que etiqueta**: explica primero que hace el mecanismo en lenguaje cotidiano y despues presenta su nombre tecnico o sigla, o dejalo en el diccionario final.
8. **Objecion ingenua como transicion**: usa las preguntas naturales del publico como puente entre bloques («¿Por que no usamos uno solo para todo?»).
9. **Traza visual paso a paso**: recorre un ejemplo minimo concreto en 3 a 5 estados y ponle el nombre al terminar.
10. **Pausa de paradoja**: a mitad de la charla, una slide bisagra resume la contradiccion principal en una linea antes de entrar a la resolucion. Si hace falta, ensambla en un solo esquema las piezas ya entendidas.
11. **Objecion steelman**: dedica una slide a la critica o alternativa mas fuerte contra el enfoque. Concede en que es superior y demuestra el eje decisivo donde la propuesta gana. Si no gana en ninguno, dilo y corrige la tesis.
12. **Un caso protagonista, ancla sembrada y cierre circular**: un solo ejemplo atraviesa la charla. Planta al inicio un dato, frase o problema, avisa que lo guarden y resignificalo al final sobre el mismo caso.
13. **Relato primero, lecciones al final**: recorre el caso sin cortar el flujo con teoria; las conclusiones van al cierre.
14. **Profundidad segun la audiencia**: el caso y la maqueta no cambian. Para publico no tecnico, muestra consecuencias y deja los nombres tecnicos en el anexo; para publico tecnico, suma el nombre, el limite y el costo despues de la intuicion.
15. **Tono humano**: sin frases hechas de IA ni melodrama.

## Direccion visual profesional (cero emojis)

Una presentacion divulgativa se ve seria cuando cada elemento visual explica algo en lugar de decorar:

- **Cero emojis en todo el HTML**: ni en titulos, tarjetas, listas, insignias, botones ni en el guion. Usa tipografia fuerte, numeros grandes, geometria simple o trazos vectoriales.
- **Objetos, imagenes y diagramas SVG propios**: representa la maqueta fisica y los conceptos clave con `<svg>` inline limpios (trazo de 1.5 a 2.5px, colores de las variables CSS de la paleta, sin sombras pesadas ni adornos) o con imagenes/capturas reales que aporte el usuario. Si un icono no ayuda a entender, eliminalo y deja espacio en blanco. Para reutilizar la maqueta, generala con una sola funcion o `<symbol>` y resalta en cada slide la pieza que se explica.
- **Objeto termometro**: reutiliza exactamente el mismo objeto SVG (una tuberia, una tarjeta, una interfaz) en al menos dos momentos, antes y despues o sano y con fallo, y cambia solo su estado, trazo o color. El giro se tiene que ver sin adjetivos.
- **Micro-animaciones conceptuales por pasos**: en las diapositivas centrales, cada avance muestra una causa y su efecto antes de pasar a la siguiente slide. Usa pequenas animaciones SVG o CSS que muestren el mecanismo en vivo: un flujo que se bifurca dibujando lineas con `stroke-dashoffset`, un componente fijo frente a otro que alterna versiones, un indicador que oscila para mostrar ruido, una cadena de pasos donde un fallo corta la serie, un corte visual sobre texto. Movimiento suave y sobrio.
- **Impresion y accesibilidad**: respeta `@media (prefers-reduced-motion: reduce)` y asegurate de que `@media print` muestre todos los fragmentos y el estado final de cada diagrama. Truco: el estado final es el estilo base y los pasos pendientes se ocultan con una clase que solo aplica en `@media screen`. Con movimiento reducido los pasos siguen existiendo, pero cambian sin transicion.

## Pasos

### 1. Definir audiencia, anomalia, criterios y caso protagonista

Identifica a quien va dirigida la charla (tecnico, negocio o mixto), define la tension de dos polos que atraviesa el tema y elige el patron, la anomalia que lo rompe y el ancla que volveras a cerrar al final. Anota los 3 criterios, los primeros principios, el objeto termometro y la objecion steelman. Arranca por la experiencia cotidiana o el problema real, nunca por el nombre de la herramienta.

Si el usuario no dice para que es ni como tiene que verse, no lo frenes con preguntas ni uses un estilo por defecto: resume en una frase que tiene que entender la audiencia, asume publico mixto y saca de esa frase la historia y la identidad visual. Al entregar, di que asumiste.

### 2. Organizar la historia en 4 actos (6 a 10 slides)

1. **Patron, anomalia y criterios**: rompe un patron obvio, plantea la tension, siembra el ancla y fija los 3 criterios.
2. **Primeros principios y mecanismo central**: desarma el concepto y recorre como funciona paso a paso con el objeto termometro, separando dato de hipotesis y avanzando con preguntas ingenuas.
3. **Paradoja, caso en vivo y objecion**: resume la contradiccion, muestra el caso protagonista y enfrenta la mejor critica o alternativa.
4. **Cierre circular y sintesis**: resignifica el ancla con el objeto termometro transformado, revisa los 3 criterios y deja 3 aprendizajes.

Comandos, formulas, detalles de implementacion o glosario van a un **anexo tecnico** al final.

### 3. Construir el archivo HTML minimalista y animado

Un unico archivo `.html` autocontenido (CSS y JavaScript puro, sin librerias ni pedidos a la red):

- **Estetica minimalista**: identidad propia del tema (ver «Identidad visual»), alto contraste, mucho espacio en blanco y una sola idea principal por diapositiva.
- **Pieza visual protagonista**: en los conceptos clave, la maqueta SVG animada, una traza paso a paso o una comparacion limpia, en lugar de tarjetas identicas con texto.
- **Ritmo progresivo**: transiciones suaves entre slides (250 a 400 ms) y revelado progresivo de fragmentos o pasos al avanzar.
- **Controles para presentar**: flechas y espacio, barra de progreso, selector de paleta, fondo con `B`, guion con `N` y `@media print` listo para exportar a PDF con `P`.

#### Viewport sin scroll

- Cada slide ocupa `100dvh` (con `100vh` como respaldo) y entra completa, sin scroll.
- Estructura fija: barra superior compacta (44 a 48px), escenario central (`flex: 1; min-height: 0; overflow: hidden`) y barra inferior compacta (42 a 46px). El `overflow: hidden` del escenario es una red de seguridad, no una forma de tapar contenido que no entra.
- Tipografia fluida con `clamp()` atada a `min(vw, vh)`; el texto de lectura nunca baja de 18px a 1280x720. Si no entra, recorta o divide la slide: no achiques la letra ni lo tapes con `overflow: hidden`.
- SVG con `viewBox` y `preserveAspectRatio="xMidYMid meet"`, dentro de contenedores flex o grid con `min-height: 0` para que puedan encogerse.
- Los textos largos van en HTML dentro de su recuadro, con `padding` generoso y `overflow-wrap: break-word`, no en `<text>` de SVG, que no corta lineas. En el SVG quedan solo etiquetas cortas.
- Anexo tecnico y diccionario se abren en un modal centrado (`<dialog>`), que se cierra con `Escape` y es el unico lugar con scroll interno. En impresion salen como paginas finales.

#### Un layout por intencion

Elige el layout segun lo que la slide tiene que lograr y no repitas el mismo en dos slides seguidas. Varia la composicion; la maqueta, la paleta y la tipografia se mantienen para que siga siendo una sola historia.

| Intencion | Layout |
| --- | --- |
| Abrir con patron y anomalia | Hero a pantalla completa: una frase o numero dominante |
| Explicar una idea con su dibujo | Split editorial 45/55: texto breve y SVG |
| Fijar los 3 criterios | Criterios que aparecen de a uno |
| Mostrar una evolucion | Columnas progresivas |
| Contrastar dos polos o antes y despues | Comparador con la misma escala |
| Resumir la contradiccion | Pausa de paradoja: una sola linea |
| Enfrentar la mejor critica | Comparador steelman |
| Recorrer un proceso | Mapa de estaciones |
| Dejar probar una variable | Simulador interactivo con un solo control |
| Cerrar | Cierre circular: retoma la imagen de apertura |

Usa el simulador solo si mover el control ensena algo que una traza no muestra.

#### Navegacion y pasos

- `Flecha Derecha` y `Espacio` avanzan un paso y, al agotar los pasos, cambian de slide. `Flecha Izquierda` retrocede igual y entra a la slide anterior en su ultimo paso.
- Guarda un unico estado `{slide, paso}` y dibuja a partir de el, sin temporizadores encadenados: retroceder o avanzar rapido siempre deja la escena correcta.
- Entre 2 y 5 pasos por escena, cada uno con su frase en el guion.
- `B` cambia el fondo, `N` abre o cierra el guion y `P` imprime.
- Los atajos no actuan mientras el foco esta en un control o hay un modal abierto.

#### Identidad visual

La composicion, los detalles y la paleta inicial salen de lo que se explica, no de una plantilla. Decidelos antes de escribir CSS, en este orden:

1. **Si hay marca o un estilo pedido, manda eso**: usa sus colores, tipografia y recursos reales.
2. **Si no, parte de la idea central**: toma la frase de lo que hay que entender y busca el lugar fisico donde eso pasa. Suele ser el mismo mundo de la maqueta. Anota sus materiales, sus carteles y sus marcas.
3. **Traduce ese mundo a decisiones**:
   - **Colores**: los de sus materiales. Un color de fondo, uno de superficie, un acento para lo que hay que mirar (foco, flujo, exito) y uno de alerta suave para errores o bloqueos.
   - **Letra**: entre las fuentes del sistema, la pila que mejor acompane ese lugar para los titulos y una muy legible para leer.
   - **Detalles**: dos o tres formas propias (un sello, una etiqueta, una muesca) usadas donde significan algo.

Ejemplo: explicar GTM es explicar como algo sale de un lugar y llega a la persona correcta. Ese mundo es el despacho: carton, etiquetas blancas, tinta azul de sello, titulos condensados y codigo de barras en la ficha. No lo copies en otros temas: es el razonamiento, no una plantilla.

Prueba: tapa los textos. Si el deck podria ser de cualquier otro tema, la identidad todavia es generica. Si cuesta leerlo o distrae del diagrama, te pasaste.

Reglas tecnicas:

- **Fuentes nativas del sistema**, sin descargas. Solo si la marca del usuario exige una tipografia, incrustala en WOFF2 y base64 con licencia que lo permita, y comprueba acentos, `ñ` y `¿`.
- **Al menos 4 paletas** en variables CSS, elegibles en la barra superior: la que sale del tema o la marca arranca activa y las demas la acompanan (por ejemplo Ambar, Cian, Lima y Editorial Claro). Incluye siempre una clara.
- **Tres fondos** elegibles con un boton y con `B`: Grilla Tecnica (oscuro, cuadricula fina y luz radial sutil), Matriz de Puntos (trama geometrica) y Ambient Glow (gradientes difusos y lentos). Adapta su color a cada paleta, tambien a la clara.
- Los recuadros activos usan un fondo tenido suave con texto de alto contraste, nunca texto claro sobre verde o amarillo brillante. Los botones solidos usan `--on-accent`, calibrada para cada paleta.
- Todas las paletas cumplen WCAG AA: 4.5:1 en texto, 3:1 en texto grande y en trazos que transmiten informacion. Calcula el contraste, no lo estimes a ojo, y midelo tambien sobre cada fondo.
- El color nunca es la unica senal: acompanalo con forma, etiqueta o posicion.
- La eleccion de paleta y fondo se guarda en `localStorage` dentro de `try/catch`; el deck funciona igual si no esta disponible.

#### Guion del orador

- Panel lateral dentro del HTML, cerrado al abrir, con la tecla `N` o el boton Guion de la barra superior. Tiene tres partes: **Guion de este paso**, sincronizado con la slide y el paso actual; **Historia completa**, de corrido para practicar; y **Copiar guion**, que lleva el texto limpio al portapapeles y avisa si no pudo.
- El panel se ve en la pantalla compartida: recuerdalo al entregar. No aparece al imprimir ni en modo video.
- Entrega ademas el mismo texto en `<nombre-del-deck>-guion.md`, para leerlo en otra pantalla: la historia completa y despues cada slide con sus pasos marcados como `[avanzar]`. Los dos salen del mismo contenido.
- Escribelo como habla una persona: frases cortas, la pregunta de transicion y donde hacer una pausa. Marca cuando se cita un dato y cuando una hipotesis. No repitas lo que ya se lee en pantalla.
- Si lo piden en el chat, entregalo por diapositiva.

#### Modo video (solo si lo piden)

Si el usuario pide un video o algo con mas movimiento, usa el mismo deck y suma continuidad entre pasos:

- **Camara sobre la maqueta**: acerca, desplaza y aleja la escena con `transform` para llevar la mirada a la pieza que se explica. Un solo movimiento de camara por paso.
- **Objetos que persisten**: la pieza que pasa de una escena a otra se mueve o se transforma; no desaparece y vuelve a aparecer.
- **Tiempo de lectura**: cada paso dura lo que tarda en decirse su frase del guion (unas 150 palabras por minuto) mas una pausa breve, y nunca menos que su animacion. Anota la duracion de cada paso en el guion para poder grabar la voz encima.
- **Contrato del deck**: expone `window.deck = { pasos: [{ slide, paso, ms }], irA(slide, paso) }`, con los pasos en orden. Con `?auto` se reproduce solo; con `?video` oculta los controles y el panel de guion, y no avanza por su cuenta, porque lo maneja el grabador.
- Todo el movimiento va en CSS o Web Animations. El grabador no controla SMIL (`<animate>`), `<canvas>` ni `requestAnimationFrame`.

Para obtener el MP4 (sin audio), desde un proyecto que tenga `playwright` o `playwright-core`, o apuntando `PLAYWRIGHT_DIR` a uno, y con `ffmpeg` instalado:

```bash
node <carpeta-de-esta-skill>/scripts/grabar-video.mjs deck.html deck.mp4 --fps 30 --size 1920x1080
```

Graba cuadro por cuadro, asi que el resultado no depende de la velocidad de la maquina. Extrae algunos cuadros con `ffmpeg` y miralos antes de entregar. Si falta una herramienta, entrega el deck con `?auto` y di que el MP4 quedo pendiente.

### 4. Auditar claridad y estetica antes de entregar

- No queda ningun emoji en el HTML (ni en botones) ni en el guion.
- El panel `N` arranca cerrado, sigue el paso actual y copia el texto; el panel y el archivo del guion cubren todas las slides y pasos.
- No hay dependencias externas ni pedidos a la red.
- La charla abre con patron y anomalia, fija 3 criterios y los retoma, separa dato de hipotesis, reutiliza el objeto termometro en al menos dos momentos e incluye una objecion steelman honesta.
- Ningun termino tecnico o sigla aparece antes de explicar su intuicion o recorrer su ejemplo paso a paso.
- Las diapositivas conceptuales clave incluyen una maqueta SVG, traza visual o micro-animacion que explica el mecanismo.
- La historia tiene una tension de dos polos, al menos una pregunta de transicion («¿por que no...?»), un cierre circular conectado al inicio y lecciones separadas al final.
- Ningun concepto se repite en dos diapositivas y cada slide se escanea en menos de 5 segundos.
- Abre el archivo en un navegador y recorrelo entero: avanzar, retroceder, `B`, `N`, `P`, las 4 paletas, los 3 fondos y los modales funcionan sin errores de consola.
- A 1280x720, 1440x900 y 1920x1080 ninguna slide necesita scroll ni recorta contenido, en su ultimo paso y con todos los textos dentro de su recuadro.
- La vista de impresion muestra el estado final de cada slide.
- El texto se lee bien en todas las combinaciones de paleta y fondo, sobre todo en estados activos y botones.
- La composicion y la paleta inicial se explican por el tema o por la marca.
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
- **Usar el mismo look en todos los temas**: si se repiten la paleta inicial, la composicion y los detalles de la presentacion anterior, vuelve a la idea central.
- **Steelman de paja**: si la critica se cae sola, no es la mas fuerte. Busca la que defenderia alguien que eligio la alternativa.
