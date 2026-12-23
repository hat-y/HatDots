# Reglas fijas y guards

**Si un error cuesta plata, un pedido o confianza, lo decide el código.**

## Quién decide

| Tema | Agente | Código |
|---|---|---|
| Qué quiso decir el cliente | Interpreta | Comprueba que el producto y la sede existan |
| Cantidades, cajas, precios, envío | Anota lo que pidió | Calcula |
| Confirmar | Entiende que acepta | Exige pedido ya mostrado, sin cambios, sin dudas y cliente habilitado |
| Listado del pedido | No lo escribe | Lo pega |
| Dirección de entrega | La copia en `direccion` | Solo la acepta si la escribió el cliente; sin ella no crea el pedido |
| Pasar a una persona | Se da cuenta de que hace falta | Avisa al equipo de verdad |

## Pasar a una persona

- Cuando el cliente pide una persona, el sistema avisa al equipo y el asistente **sigue contestando** hasta que alguien tome el chat. Quien llama lo silencia solo mientras una persona tiene el control.
- Un pedido, por sí solo, nunca marca el chat como que necesita una persona. Tampoco decir que el equipo confirma el día o el costo del envío: eso llega con el pedido.

## Orden

1. **Antes del agente:** quién escribe, permisos, mensaje repetido, archivo ilegible.
2. **Búsqueda:** el código encuentra los productos y se los da al agente. Así contesta con datos reales en una sola llamada.
3. **Después del agente:** datos válidos, reglas del pedido y guards sobre el texto.
4. **Si falla:** un reintento con el modelo de respaldo y el motivo; después, texto seguro.

## Qué frenan los guards

Precio o estado inventado (también al revés: negar un pedido que sí se creó), promesas (gratis, descuentos, plazos), temas del equipo, enlaces o claves, trato equivocado, emojis apagados, texto repetido, dos preguntas, y el listado escrito por el agente.

## Cómo agregar uno

1. Escribe una **trampa** que debe frenar y una **respuesta buena** parecida que debe pasar.
2. Mira la trampa fallar, escribe la regla y corre los dos.
3. Mide cuántas respuestas frena en el banco. Si frena respuestas buenas, la regla está mal aunque la trampa pase.
4. El motivo debe servirle al agente para corregir en el reintento.

Un guard que frena de más se nota como un bot repetitivo: sale siempre el texto seguro. Por eso la tasa de texto seguro se mira en cada medición.

## Cuidado con las palabras

`temaDelEquipo` y `noAtiende` comparan palabras de la ficha con las del cliente. Pruébalos en el idioma de los clientes, con sus atajos (`im`, `yall`) y con un pedido normal que use palabras parecidas. No ven otra forma de decir lo mismo: esa parte la cubren el prompt y los casos propios.

## Cuándo no sumar un segundo agente

Un revisor con otro modelo detecta cambios de sentido que una lista de palabras no ve, pero cuesta tiempo en cada mensaje. En un proyecto real, redactar y revisar aparte llevó la mediana de 1,9 a 3,6 segundos. Úsalo solo si el código no puede comprobarlo, el error es grave y la medición lo justifica.
