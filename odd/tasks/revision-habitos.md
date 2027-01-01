# revision-habitos

Objective: let the user measure working habits over time and get one piece of advice every two weeks.
Why: keyword counts mix different intentions, and a skill cannot start by itself.
Route: delegated direct (one writer). TDD on, runner `python3 -m unittest`. Delivery: direct to main, as the rest of this repo.

## Constraints

- Python 3 standard library only. Engram (`~/.engram/engram.db`, table `user_prompts`: `id, session_id, content, project, created_at` in UTC) is opened with `mode=ro`.
- This repo is PUBLIC on GitHub: no real messages, client names or personal figures in code, tests or docs. Use invented examples.
- User-facing text in Spanish (Rioplatense, plain). Code identifiers and comments in English.
- Reports and the vault never contain message text. Samples go to a private temp directory and are deleted after use.

## Tasks

### T1. `common/skills/revision-habitos/scripts/medir.py` and `scripts/tests/test_medir.py`

Common filter, one function: strip `<system-reminder>` blocks; drop empty, starting with `<`, containing `agent-message` in the first 200 chars, longer than 1500 chars, starting with `You are|Your task|# |## |Review|Eres un|Sos un`, with 2+ matches of the English words the/and/with/this/should/return, and same-minute duplicates. Convert UTC to the system's local time. Period bounds are local dates, inclusive.

- `horarios --desde D --hasta D`: JSON with totals, messages by band (0-6, 6-12, 12-20, 20-24), messages by project, active days, days with 0-6 activity, long nights (3+ distinct hours within 0-6), and for long nights the median hours between the last message before 06:00 and the first from 06:00 that day. Name that field so it is not read as sleep.
- `muestra --base D:D --actual D:D [--n 300] [--semilla 7] --carpeta DIR`: writes `muestra.jsonl` (opaque `id`, `mensaje`, `previos`: up to 3 earlier messages of the same session) shuffled across periods, with no date, period or project; and `clave.json` (id to period and project). Takes all messages if fewer than n. The base sample is the same for the same seed. Redact emails, phone numbers, URLs, long tokens and values after password/clave/token/key words. Directory mode 700, files 600.
- `resultado --carpeta DIR`: reads `clasificacion.jsonl` (`id`, `etiqueta`) and the key; rejects unknown labels, missing, duplicate or unknown ids. JSON per period and per project: count, percentage and 95% Wilson interval per label, with `no_se_puede_saber` reported apart and excluded from the denominator. For each label compare periods with the Newcombe interval of the difference: `cambio` is `sube`, `baja` or `sin cambio claro`; if either period has under 100 usable messages, `pocos datos`.
- `registro --desde D --hasta D [--archivo F]`: summary of the daily log (T3 format): days logged, mean sleep, mean energy, energy mean by best moment, days the phrase was used. Ignores `s/d`.

Labels: `confirma_sin_razon`, `pide_contraste_con_razon`, `consulta_dato`, `aprueba_sin_revisar`, `aprueba_con_revision`, `otro`, `no_se_puede_saber`.

### T2. `SKILL.md` and `references/criterios.md`

Follow `~/.claude/skills/skill-creator/references/skill-style-guide.md`. Name `revision-habitos`. Triggers: revisar mis habitos, como vengo con mis habitos, revision quincenal, calibrar habitos.

Steps: read `~/HatNotes/4-Projs/Habitos/README.md` (current practice, base period) and the latest review; run `horarios` for base and current; build the sample in `mktemp -d`; a fresh subagent classifies, given only `muestra.jsonl` and `criterios.md` and told not to open `clave.json`; run `resultado` and `registro`; ask the user three short questions and wait (how they slept, when they skipped the practice, whether writing the reason ever changed their mind); write `revisiones/AAAA-MM-DD.md`; delete the temp directory even on failure.

First run, when README says calibration is pending: show 30 sample messages without the agent's labels, let the user label them, compare, report agreement, and fix `criterios.md` together (invented examples only). Until then, percentages are provisional.

Hard rules: one piece of advice per review (seguir, ajustar or pasar al siguiente); never say a habit changed when the result is `sin cambio claro` or `pocos datos`; separate what was measured from what the user said and from interpretation; no diagnosis; hours between messages are not hours slept; do not judge a late schedule as such, look at rest; compare by project before blaming a habit; keyword percentages of the article note are not comparable.

`criterios.md`: definition, counts / does not count, and invented examples per label, including the same "¿no?" ending in two different labels and "me quedo con la B, decime si está bien" as `confirma_sin_razon`. Tie rules.

### T3. `common/bin/habito` (executable) and `common/bin/tests/test_habito.py`

- `habito HORAS ENERGIA si|no [mañana|tarde|noche] [--fecha D]`: one row in the log for YESTERDAY by default (sleep = the night after that day). Accepts `7.5`, `7,5` and `s/d`. Validates 0-24 and 1-5. Replaces the row of the same date, keeps rows sorted and the rest of the file untouched, atomic write. Accept `manana` too.
- `habito aviso-manana`: notification with the command to log and the phrase "Creo X, porque Y. Estaría equivocado si Z."
- `habito aviso-noche`: notifies only if Engram has a user message (same filter idea, simple version) in the last 45 minutes: "Dejá escrito el próximo paso y decidí a qué hora te levantás." Otherwise silent, exit 0.
- Log: `${HATNOTES_PATH:-~/HatNotes}/4-Projs/Habitos/registro.md`, table `| Fecha | Dormí (h) | Energía (1-5) | Usé la frase | Mejor momento |`. Notifications through `notify-send`.

### T4. `os/linux/systemd/habitos-manana.{service,timer}` and `habitos-noche.{service,timer}`

Oneshot services calling `%h/.local/bin/habito ...`. Morning: `Mon..Fri 10:00`, persistent. Night: daily `00:30`, not persistent. `AccuracySec=1min`.

### T5. HatNotes, schedule and install (done by the parent)

## Progress

- [x] T1 - [x] T2 - [x] T3 - [x] T4 - [x] T5

### Evidence (T1-T4)

- TDD: both suites failed first (`No module named 'medir'`; `habito` missing, 8 errors), then passed.
- `python3 -m unittest discover -s common/skills/revision-habitos/scripts/tests`: 23 tests OK.
- `python3 -m unittest common/bin/tests/test_habito.py`: 8 tests OK.
- `medir.py horarios --desde 2026-06-13 --hasta 2026-12-31`: ran read-only on the real database, returned the aggregated JSON (figures not recorded here).
- `systemd-analyze verify os/linux/systemd/habitos-*.{timer,service}`: only the expected "`~/.local/bin/habito` is not executable: No such file or directory" for both services (exit 1).
- T2: `SKILL.md` is about 400 words; the skill itself has not been run end to end.
- Choices: `--n` is per period; overlapping periods are rejected; `resultado` also compares periods per project.

T5 evidence: links installed, both timers enabled and both services ran with exit 0. Module `skill-habitos` added to `modules.toml`.
