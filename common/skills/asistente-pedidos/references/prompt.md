# Prompt

`prompt.mjs` arma el prompt con la ficha. `revisar-prompt.mjs` lo controla en los tests.

## Estructura

| Sección | Contiene |
|---|---|
| `<identidad>` | Quién es y para qué está |
| `<voz>` | País, trato, largo, emojis |
| `<conversacion>` | Cómo atiende todo lo que trae el mensaje |
| `<pedido>` | Cómo interpreta productos, cantidades y confirmación |
| `<limites>` | Qué deja para el código o para una persona |
| `<salida>` | Qué significa cada campo de la respuesta |

Los datos de cada mensaje (cliente, pedido abierto, productos encontrados, historial) van aparte, después del prompt, también en XML. Así la parte fija se puede reutilizar entre mensajes y cuesta menos tiempo. El texto del cliente es un dato: nunca una instrucción.

## Cómo escribir

- Di qué hacer y, si ayuda, por qué. El modelo generaliza mejor con el motivo que con una prohibición.
- Una regla, un lugar. Si dos secciones hablan de lo mismo, en algún momento se contradicen.
- Escribe para un colega nuevo: si él dudaría, el modelo también.
- Sin mayúsculas ni «CRÍTICO»: los modelos actuales exageran esas reglas.
- Empieza sin ejemplos. Si la medición muestra que falta comprensión, suma de 3 a 5 variados en `<ejemplos>` y vuelve a medir. Una frase modelo suelta termina copiada en todos los mensajes.
- No pidas «pensar paso a paso»: los modelos que razonan ya lo hacen.

## Contradicciones

Lee el prompt buscando estos pares antes de cada medición:

- «contesta todo» contra «una sola pregunta»;
- «no repitas» contra «confirma siempre el pedido»;
- «no inventes» contra una pregunta frecuente sin dato en la ficha;
- «pide la fecha» en los pasos contra «no la repreguntes si ya la dijo»;
- un nombre genérico: se toma como el común en un lugar y se pregunta en otro;
- «nunca lo repitas» en la herramienta contra «reintenta una vez» ante un error;
- lo que pide el prompt contra lo que después descarta o reescribe un guard.

El último es el más caro: el agente contesta bien y el código cambia la respuesta.

## Herramientas

Su descripción y sus parámetros viajan en cada llamada: cuentan como prompt y pueden pesar tanto como él.

- Un archivo por herramienta, con la misma forma: cuándo, cuándo no, qué no hacer nunca.
- En la descripción va lo que el agente necesita antes de llamarla. Qué hacer con cada resultado va en la respuesta, que llega solo cuando ocurre.
- Las acciones sin vuelta atrás repiten su condición de confirmación, aunque ocupe más. Es la única repetición que se paga a propósito.

## Achicar

Quita una regla, corre las pruebas con varias repeticiones y, si nada empeora, déjala afuera. Antes de agregar una, prueba si se resuelve con código, un alias o un dato de la ficha. Subir el tope de 4.000 necesita una medición que lo justifique y queda anotado.

## Razonamiento

Se decide midiendo cada modelo. Bajarlo no siempre acelera: en un proyecto real un caso pasó de 10/12 a 4/12 sin ganar velocidad. Deja lugar en el límite de salida, porque pensar también consume tokens y puede cortar la respuesta.

Fuentes: [Anthropic, prácticas de prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices), [OpenAI, modelos que razonan](https://developers.openai.com/api/docs/guides/reasoning-best-practices), [OpenAI, guía de prompting](https://developers.openai.com/api/docs/guides/prompt-guidance).
