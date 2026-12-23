# Ficha de la empresa

La ficha (`empresa.json`) es la única fuente de datos sobre la empresa. El prompt, los guards y las pruebas salen de ella.

## Qué averiguar

| Tema | Pregunta | Por qué |
|---|---|---|
| País y trato | ¿De dónde son los clientes? ¿Vos, usted o tú? | Define toda la voz |
| Emojis | ¿La empresa los usa en su WhatsApp? | Apagados salvo que lo pidan |
| Qué vende y a quién | ¿Farmacias, comercios, público? | Decide si hace falta registrarse |
| **A quién no atiende** | ¿Quién escribe por error y a dónde va? | Sin esto, el bot repite su pregunta a quien no puede responderla |
| Unidad | ¿Qué es «10»: unidades, cajas, bultos? | Un error multiplica el pedido |
| Presentaciones | ¿Qué productos vienen en varias? | Ahí se pregunta |
| Entrega | ¿Envío, retiro, costo, sedes? | Lo calcula el código |
| Datos que puede decir | Horario, dirección, teléfono, por qué se cobra el envío | Lo que falte lo responde una persona |
| Temas del equipo | ¿Qué no debe responder nunca? | Salud, legales, reclamos |
| Quién toma el control | ¿Dónde ve el equipo el chat? | Prometer una persona sin avisarle a nadie es peor que no ofrecerla |

## Campos de `empresa.json`

Todos obligatorios; `npm test` nombra el que esté mal.

| Campo | Tipo y valores |
|---|---|
| `nombre`, `rubro`, `descripcion`, `vendeA`, `moneda` | texto (`moneda`: `ARS`, `COP`, `USD`) |
| `pais` · `idioma` · `trato` | `AR`, `CO`, `US` · `es`, `en` · `vos`, `usted`, `tú`, `you` |
| `emojis` | `true` o `false` |
| `zonaHoraria` | zona IANA, como `America/Chicago` |
| `unidad` | `{ "singular", "plural" }`: la unidad de venta habitual |
| `noAtiende` | lista de `{ "quien", "respuesta", "ejemplo"? }`; puede ir vacía |
| `datos` | objeto `{ nombre: texto }`: lo único que puede afirmar de la empresa |
| `envio` | `{ "costo": número o null, "retiro": true/false }`; `null` = lo confirma el equipo, `0` = sin cargo |
| `requiereRegistro` | `true` o `false`. Con `false`, a quien no tiene sucursales se le pide la dirección antes de crear el pedido |
| `temasDelEquipo` | lista de textos; puede ir vacía |

## Campos de `catalogo.json`

Lista de `{ "codigo", "nombre", "presentacion", "alias"?, "precio"?, "unidad"? }`. `codigo` no se repite; `alias` es una lista de textos; `precio` es un número, o `null` si no se muestra; `unidad` (`{ "singular", "plural" }`) reemplaza a la de la ficha para ese producto en el listado. El mismo `nombre` en varias presentaciones hace que pregunte cuál.

## Idioma y redacción

- Lo que ve o dice el cliente va en **su idioma**: `quien`, `respuesta`, `ejemplo`, `temasDelEquipo`, `datos`, `vendeA`, `unidad` y el catálogo. El prompt está en español y los envuelve igual.
- `noAtiende.respuesta` dice a dónde ir, sin repetir a quién le vende la empresa: eso ya está en `vendeA` y el control del prompt lo marca como regla repetida.
- `noAtiende.ejemplo` es cómo escribe de verdad esa persona; las pruebas lo usan tal cual.
- En `temasDelEquipo` usa palabras propias del tema. El guard las busca en el mensaje: una palabra corriente del rubro (vehículo, envase) frena pedidos normales.

## Empresa inventada o sin respuesta

Para una demo ficticia, o si nadie puede contestar, no inventes: completa solo lo que te dieron, deja en `datos` lo que se sabe (lo demás lo responde una persona), usa `costo: null` y entrega la lista de lo que falta.

## Cómo completarla

1. Lee la web pública y anota la fuente de cada dato.
2. Separa lo que la empresa **publica** de lo que se **supone**. Lo supuesto no entra en `datos`.
3. Pregunta en una sola tanda lo que falte. Para una demo alcanza con país, trato, qué vende, a quién y 15 productos reales.
4. No afirmes convenios, coberturas ni plazos con terceros que la empresa no confirme.

El catálogo lleva nombre, presentación, precio si se puede mostrar, y alias: cómo lo piden de verdad los clientes. Los alias evitan más errores que cualquier regla del prompt.
