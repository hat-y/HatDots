---
name: presentaciones-divulgativas
description: Crea, estructura o reescribe diapositivas HTML minimalistas, esteticas, sin emojis y con diagramas SVG y micro-animaciones conceptuales para explicar temas complejos de forma simple y memorable, combinando divulgacion clara (estilo Nate Gentile) y narrativa con hilo conductor (estilo Farid Dieck). Usala cuando el usuario pida armar, mejorar, revisar o simplificar una presentacion, slides, deck HTML o charla tecnica o conceptual para que sea facil de entender y explicar.
---

# presentaciones-divulgativas

Transforma temas tecnicos o complejos en presentaciones HTML autocontenidas, minimalistas y visualmente profesionales que cuentan una historia clara de principio a fin. Combina intuicion visual antes que jerga, maquetas mentales reutilizables, una tension narrativa clara con cierre circular y diagramas o micro-animaciones que demuestran cada mecanismo sin emojis.

## Cuando usarla

- El usuario quiere crear diapositivas para explicar un tema tecnico, arquitectonico o conceptual de manera simple.
- Necesita reescribir o simplificar una presentacion existente con demasiada jerga, demasiados emojis o que se siente como documentacion.
- Pide slides esteticas, minimalistas y profesionales con diagramas SVG, objetos visuales o animaciones en formato HTML autocontenido.
- Prepara una charla con notas del orador para entender mejor el tema mientras lo explica.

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

## Direccion visual profesional (cero emojis)

Una presentacion divulgativa se ve seria cuando cada elemento visual explica algo en lugar de decorar:

- **Cero emojis en todo el HTML**: ni en titulos, tarjetas, listas, insignias, botones ni notas del orador. Usa tipografia fuerte, numeros grandes, geometria simple o trazos vectoriales.
- **Objetos, imagenes y diagramas SVG propios**: representa la maqueta fisica y los conceptos clave con `<svg>` inline limpios (trazo de 1.5 a 2px, colores de las variables CSS de la paleta, sin sombras pesadas ni adornos) o con imagenes/capturas reales que aporte el usuario. Si un icono no ayuda a entender, eliminalo y deja espacio en blanco. Para reutilizar la maqueta, generala con una sola funcion o `<symbol>` y resalta en cada slide la pieza que se explica.
- **Micro-animaciones conceptuales**: en las diapositivas centrales, pequenas animaciones SVG o CSS que muestren el mecanismo en vivo: un flujo que se bifurca dibujando lineas con `stroke-dashoffset`, un componente fijo frente a otro que alterna versiones, un indicador que oscila para mostrar ruido, una cadena de pasos donde un fallo corta la serie, un corte visual sobre texto. Movimiento suave y sobrio.
- **Impresion y accesibilidad**: respeta `@media (prefers-reduced-motion: reduce)` y asegurate de que `@media print` muestre todos los fragmentos y el estado final de cada diagrama. Truco: el estado final es el estilo base y la animacion arranca desde el inicial (`animation-fill-mode: both`), asi apagar la animacion deja el diagrama completo.

## Pasos

### 1. Definir audiencia, tension central y gancho

Identifica a quien va dirigida la charla (tecnico, negocio o mixto), define la tension de dos polos que atraviesa el tema y elige el conflicto o dato inicial que volveras a cerrar al final. Arranca por la experiencia cotidiana o el problema real, nunca por el nombre de la herramienta.

### 2. Organizar la historia en 4 actos

1. **El problema real**: parte de algo cotidiano, plantea la tension central y siembra el fallo o dato inicial que queda pendiente.
2. **La maqueta y el mecanismo central**: introduce la escena fisica o el caso protagonista y recorre como funciona paso a paso, avanzando con preguntas ingenuas (idea -> limite -> solucion).
3. **Pausa y giro inesperado**: consolida en un esquema rapido lo entendido y despues introduce el limite, el error o el descubrimiento que obliga a refinar la idea.
4. **Cierre circular y lecciones**: resuelve el problema inicial con el antes y despues sobre el mismo caso, y recien al final destila 3 o 4 aprendizajes.

Comandos, formulas, detalles de implementacion o glosario van a un **anexo tecnico** al final.

### 3. Construir el archivo HTML minimalista y animado

Un unico archivo `.html` autocontenido (sin fuentes ni librerias externas):

- **Estetica minimalista**: paleta sobria de alto contraste (fondo oscuro profundo o claro editorial), tipografia del sistema, mucho espacio en blanco y una sola idea principal por diapositiva.
- **Pieza visual protagonista**: en los conceptos clave, la maqueta SVG animada, una traza paso a paso o una comparacion limpia, en lugar de tarjetas identicas con texto.
- **Ritmo progresivo**: transiciones suaves entre slides (250 a 400 ms) y revelado progresivo de fragmentos al avanzar.
- **Controles para presentar**: flechas y espacio, barra de progreso superior, notas del orador con la tecla `N` (etiquetadas «Notas del orador») y `@media print` listo para exportar a PDF con `P`.

### 4. Auditar claridad y estetica antes de entregar

- No queda ningun emoji en el HTML (ni en botones ni notas).
- Ningun termino tecnico o sigla aparece antes de explicar su intuicion o recorrer su ejemplo paso a paso.
- Las diapositivas conceptuales clave incluyen una maqueta SVG, traza visual o micro-animacion que explica el mecanismo.
- La historia tiene una tension de dos polos, al menos una pregunta de transicion («¿por que no...?»), un cierre circular conectado al inicio y lecciones separadas al final.
- Ningun concepto se repite en dos diapositivas y cada slide se escanea en menos de 5 segundos.
- Animaciones, teclado, revelado de fragmentos y toggle de notas funcionan sin errores; ninguna slide necesita scroll en 1440x900.

## Errores comunes

- **Plagar las slides de emojis («look de IA»)**: sustituyelos por diagramas SVG minimalistas, numeros de alto impacto o indicadores geometricos.
- **Animar solo texto y no el concepto**: anima flujo, bifurcacion, ruido, comparacion o causa y efecto.
- **Usar analogias descartables en cada slide**: en vez de una metafora distinta cada dos diapositivas, mantene una maqueta fisica coherente que evolucione con la charla.
- **Dar lecciones o teoria en medio del relato**: la sintesis va al acto final.
- **Caer en tono melodramatico o poetico**: lenguaje claro, directo y profesional.
- **Abrir con un mapa lleno de jerga**: reemplaza el indice tecnico por 3 o 4 preguntas cotidianas.
- **Sobrecargar la pantalla con texto o terminal**: codigo, tablas densas y comandos van al anexo.
