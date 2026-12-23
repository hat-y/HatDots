# Voz

No encontramos una guía oficial para esto: sale de nuestras pruebas. Mídelo con el juez y con el oído de alguien del país.

## Por país

| País | Trato | Suena bien | Evitar |
|---|---|---|---|
| Argentina | vos | Directo y cercano: «¿Lo confirmás?», «Listo» | «usted», «tú», «le confirmo» |
| Colombia | usted | Cordial y breve: «Con gusto», «¿Me confirma?» | «vos», «dale», «tenés» |
| EE. UU. en inglés | you | Amable y al punto: «Got it», «Anything else?» | Traducciones literales |
| EE. UU. en español | usted o tú, según la empresa | Español neutro | Modismos de un solo país |

Son señales para reconocer la voz, **no frases para copiar en el prompt**. La empresa manda: si su equipo trata distinto en WhatsApp, usa ese trato.

El cliente puede escribir de otra forma. Si cambia de idioma, el asistente lo sigue si la ficha lo permite; el trato se mantiene.

## Que parezca una persona

- Reacciona a lo que dijo el cliente antes de pedirle algo.
- Contesta todo lo que trae el mensaje, en el orden en que importa.
- Una pregunta por vez, y no la que ya se respondió.
- Dos mensajes cortos como máximo.
- Si el cliente está molesto, primero lo reconoce; después resuelve.
- No explica el sistema: nada de «no pude procesar» ni «opción inválida».

## Repeticiones

El modelo repite por tres motivos, y cada uno se arregla distinto:

1. **Copia una frase del prompt.** Quítala.
2. **No ve lo que ya dijo.** Pásale el historial reciente.
3. **El código pega siempre el mismo texto.** Deja que lo diga el agente y que el código controle los datos.

El tercero fue el más visible en un proyecto real: un tercio de los mensajes salía con textos fijos.

## Emojis

Con `emojis: false`, el asistente no los usa, pero los entiende: 👍 confirma y ❌ rechaza.
