# Auditar un prompt que ya existe

Para un asistente en marcha, de cualquier proyecto. El objetivo es que sea coherente y fácil de revisar; que quede más corto es una consecuencia. El tope de 4.000 es para los nuevos: uno grande se baja de a poco.

## 1. Junta todo lo que lee el modelo

Prompt fijo, herramientas con sus parámetros, bloques que se agregan según el mensaje y los textos que devuelve el código. Medir solo el prompt fijo engaña: en un proyecto real las herramientas eran casi el 40 % de lo fijo.

```
node plantilla/auditar-prompt.mjs prompt.txt herramientas/*.txt bloques/*.txt
```

Da el tamaño de cada sección y marca candidatos: reglas repetidas, texto fuera de sección, líneas muy largas, secciones citadas que no aparecen y listas anunciadas que faltan. Son candidatos, no errores: una sección puede agregarla el código.

## 2. Lee y arma la lista

El programa no ve contradicciones. Lee todo con esta pregunta: **¿qué dos órdenes pueden llegar en el mismo mensaje y pedir cosas opuestas?** Usa los pares de `prompt.md` y presta atención a lo que agrega o reescribe el código.

Por cada hallazgo anota las dos frases, el mensaje que lo dispara, qué ve el cliente y qué harías.

## 3. Mide antes de afirmar

Leer encuentra órdenes opuestas; no dice cuánto pasan. Búscalas en conversaciones grabadas: cuántas veces se dio la situación y cuántas salió mal. En un proyecto real, de tres contradicciones medidas una fallaba 4 de 9 veces, otra 3 de 246 y otra nunca en 612. Las tres se corrigen, pero no son igual de urgentes. Lo que no se puede medir se dice.

## 4. Corrige en este orden

1. **Código**, si el dato ya existe o si equivocarse no tiene vuelta atrás.
2. **Un solo lugar** por regla. Al unir dos copias suelen aparecer diferencias: decide cuál vale.
3. **Texto**: `CUÁNDO`, pasos numerados y `NUNCA`, una regla por línea.
4. **Bloques que viajan solo cuando hacen falta**, si medir muestra que ahorran. Una sección que se necesita en casi todos los mensajes queda fija.

Si la duda es de la empresa («¿nafta es la común o se pregunta?»), decide la empresa.

## 5. No pierdas reglas

Cada regla que sale tiene anotado quién la cumple ahora: otra sección, una herramienta, una respuesta o el código. Si no hay quién, no sale. Un texto que llega en la respuesta de una herramienta no sirve para algo que el agente debe saber antes de llamarla.

Una prueba por contradicción corregida, para que no vuelva.

## 6. Comprueba

Corrida completa sobre la versión final, conversaciones a mano con los casos tocados y una revisión aparte que intente romperlo, repetida después de cada arreglo hasta que no encuentre nada grave. En un proyecto real, una corrida de 759 controles pasó con 7 errores nuevos adentro. Achicar destapa errores del código que el modelo venía tapando: si algo empeora, busca primero ahí.

Prueba también los mensajes más comunes y cortos («hola, quiero 5 mil de súper»), no solo los del banco.

## Cuándo parar

Cuando ya no quedan repeticiones. Seguir bajando es sacar reglas de a una o pasarlas a código, y se hace si una conversación real lo pide.
