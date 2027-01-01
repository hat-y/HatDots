---
name: revision-habitos
description: "Trigger: revisar mis habitos, como vengo con mis habitos, revision quincenal, calibrar habitos. Measure working habits and give one advice."
license: Apache-2.0
metadata:
  author: HatDots
  version: "1.0"
---

## Activation Contract

The user asks to review or calibrate their working habits. Talk to them in plain Rioplatense Spanish.

## Hard Rules

- Give exactly one piece of advice: `seguir`, `ajustar` or `pasar al siguiente`.
- Never say a habit changed when the result is `sin cambio claro` or `pocos datos`.
- Separate what was measured, what the user said and your interpretation. No diagnosis.
- Hours between messages are not hours slept. Do not judge a late schedule as such; look at rest.
- Compare by project before blaming a habit.
- Keyword percentages from the article note are not comparable with these.
- Never copy message text into reports or the vault. Never read `clave.json` into the classifier.
- Delete the temp directory at the end, also on any failure or abort.

## Decision Gates

| Situation | Action |
|---|---|
| README says calibration is pending | Calibrate first; until done, call percentages provisional |
| `pocos datos` | Report it; advise from the log and the user's answers |

## Execution Steps

Paths below are relative to this skill's directory; call scripts by absolute path.

1. Read `~/HatNotes/4-Projs/Habitos/README.md` (current practice, base period) and the latest file in `revisiones/`. Current period: day after the last reviewed one (or after base) to yesterday.
2. Run `python3 scripts/medir.py horarios --desde D --hasta D` for base and current.
3. `DIR=$(mktemp -d)`, then `medir.py muestra --base D:D --actual D:D --carpeta "$DIR"`.
4. Launch a fresh subagent. Give it only `$DIR/muestra.jsonl` and `references/criterios.md`; tell it not to open `clave.json` and to write `$DIR/clasificacion.jsonl`, one `{"id", "etiqueta"}` per line.
5. Calibration only: show 30 sample messages without the agent's labels, let the user label them, compare, report agreement, and fix `criterios.md` together (invented examples only). Reclassify if it changed, then update the README.
6. Run `medir.py resultado --carpeta "$DIR"` and `medir.py registro --desde D --hasta D`.
7. Ask, one at a time, waiting for each answer: ¿Cómo dormiste? ¿Cuándo te salteaste la práctica? ¿Alguna vez escribir la razón te hizo cambiar de idea?
8. Write `~/HatNotes/4-Projs/Habitos/revisiones/AAAA-MM-DD.md`.
9. `rm -rf "$DIR"`.

## Output Contract

Review file and short reply with: periods, **Medido**, **Dijiste**, **Interpretación**, and one **Consejo**. Include calibration agreement or "porcentajes provisorios".

## References

- `references/criterios.md`: labels and tie rules.
- `scripts/medir.py`: `--help` per subcommand.
