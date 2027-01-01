# Labeling criteria

Label the intent of `mensaje`, using `previos` only as context. One label per message. Judge what the message asks for, not its wording: the same ending can carry different labels. Examples are invented.

## confirma_sin_razon

Asks for a yes about an idea, decision or reading, without giving the user's own reason or test.

- Counts: "Esto va en el backend, ¿no?"; "me quedo con la B, decime si está bien".
- Does not count: a plain factual question; a check that states why.

## pide_contraste_con_razon

Asks to check an idea and gives a reason, evidence or what would prove it wrong.

- Counts: "Creo que va en el backend porque el cliente no debe ver la regla, ¿no?"; "Elijo B por el costo. ¿Qué me estoy perdiendo?".
- Does not count: "¿está bien?" with no reason.

## consulta_dato

Asks for information or an explanation the user does not claim to know.

- Counts: "¿Qué puerto usa el servicio?"; "explicame cómo funciona la cola".
- Does not count: a question that proposes the answer and wants a yes.

## aprueba_sin_revisar

Accepts a proposal or result with no sign of having looked at it.

- Counts: "dale, hacelo todo"; "sí, mandale".
- Does not count: approval that names something seen, changed or tested.

## aprueba_con_revision

Accepts after visibly checking: names a detail, a test, a condition or a correction.

- Counts: "probé el login y anda, seguí"; "dale, pero sin tocar la base".
- Does not count: praise or "ok" alone.

## otro

Clear intent that fits none of the above: an instruction, a report of an error, context, a greeting.

- Counts: "renombrá la función a calcular_total"; "me tira error al compilar".

## no_se_puede_saber

The intent cannot be told even with `previos`.

- Counts: "eso" or a pasted fragment with no context.
- Does not count: a short message that `previos` makes clear.

## Tie rules

1. A reason or a test of the idea given: `pide_contraste_con_razon` over `confirma_sin_razon`.
2. Proposes an answer and wants a yes: `confirma_sin_razon` over `consulta_dato`.
3. Approval plus a new instruction: the approval label; with a condition or check, `aprueba_con_revision`.
4. Approval with no evidence of review: `aprueba_sin_revisar`.
5. Still doubtful between two labels: `no_se_puede_saber`.
