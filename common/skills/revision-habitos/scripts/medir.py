#!/usr/bin/env python3
"""Measure working habits from the local Engram prompts and the daily log.

Subcommands: horarios, muestra, resultado, registro (see --help).
The database is always opened read-only. Reports never contain message text.
"""

from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import hashlib
import json
import math
import os
import random
import re
import sqlite3
import statistics
import sys
from pathlib import Path

LABELS = ["confirma_sin_razon", "pide_contraste_con_razon", "consulta_dato",
          "aprueba_sin_revisar", "aprueba_con_revision", "otro"]
UNKNOWN = "no_se_puede_saber"
BANDS = [("0-6", 0, 6), ("6-12", 6, 12), ("12-20", 12, 20), ("20-24", 20, 24)]
MAX_LENGTH = 1500
MIN_USABLE = 100
Z = 1.959964  # 95%

REMINDER = re.compile(r"<system-reminder\b[^>]*>.*?(?:</system-reminder\b[^>]*>|\Z)", re.S)
NOT_USER = re.compile(r"(?:You are|Your task|# |## |Review|Eres un|Sos un)")
ENGLISH = re.compile(r"\b(?:the|and|with|this|should|return)\b", re.I)


class Error(Exception):
    pass


# -- Data -------------------------------------------------------------------

def limpiar(content: str) -> str | None:
    """The common filter: the user's own text, or None if the prompt is not it."""
    text = REMINDER.sub("", content or "").strip()
    if (not text or text.startswith("<") or "agent-message" in text[:200]
            or len(text) > MAX_LENGTH or NOT_USER.match(text)
            or len(ENGLISH.findall(text)) >= 2):
        return None
    return text


def default_db() -> Path:
    return Path(os.environ.get("ENGRAM_DB", Path.home() / ".engram" / "engram.db"))


def conectar(db: Path) -> sqlite3.Connection:
    return sqlite3.connect(Path(db).resolve().as_uri() + "?mode=ro", uri=True)


def cargar(db: Path) -> list[dict]:
    """Filtered prompts, oldest first, with local time and no same-minute repeats."""
    with contextlib.closing(conectar(db)) as con:
        rows = con.execute("select id, session_id, content, project, created_at"
                           " from user_prompts order by created_at, id").fetchall()
    messages, seen = [], set()
    for row_id, session, content, project, created_at in rows:
        text = limpiar(content)
        if text is None or (created_at[:16], text) in seen:
            continue
        seen.add((created_at[:16], text))
        utc = dt.datetime.fromisoformat(created_at).replace(tzinfo=dt.timezone.utc)
        messages.append({"id": row_id, "sesion": session, "texto": text,
                         "proyecto": project or "sin proyecto",
                         "local": utc.astimezone().replace(tzinfo=None)})
    return messages


def in_period(messages: list[dict], desde: dt.date, hasta: dt.date) -> list[dict]:
    return [m for m in messages if desde <= m["local"].date() <= hasta]


# -- Schedule ---------------------------------------------------------------

def horarios(messages: list[dict]) -> dict:
    bands = {name: 0 for name, _, _ in BANDS}
    projects: dict[str, int] = {}
    days: dict[dt.date, list[dt.datetime]] = {}
    for m in messages:
        at = m["local"]
        bands[next(n for n, low, high in BANDS if low <= at.hour < high)] += 1
        projects[m["proyecto"]] = projects.get(m["proyecto"], 0) + 1
        days.setdefault(at.date(), []).append(at)

    night_days = long_nights = 0
    gaps = []
    for times in days.values():
        night = [t for t in times if t.hour < 6]
        night_days += bool(night)
        if len({t.hour for t in night}) >= 3:
            long_nights += 1
            later = [t for t in times if t.hour >= 6]
            if later:
                gaps.append((min(later) - max(night)).total_seconds() / 3600)
    return {
        "totales": {"mensajes": len(messages), "dias_activos": len(days),
                    "dias_con_actividad_0_6": night_days, "noches_largas": long_nights},
        "franjas": bands,
        "proyectos": dict(sorted(projects.items(), key=lambda p: (-p[1], p[0]))),
        # A gap between messages, not a measure of sleep.
        "mediana_horas_entre_ultimo_y_primer_mensaje_en_noches_largas":
            round(statistics.median(gaps), 2) if gaps else None,
    }


# -- Blind sample -----------------------------------------------------------

SECRET_WORD = (r"(?<![A-Za-z])(?:passwords?|passwd|contrase[nñ]as?|claves?|tokens?"
               r"|api[-_ ]?keys?|keys?)(?![A-Za-z])")
REDACTIONS = [
    (re.compile(r"(?:https?://|www\.)\S+", re.I), "[url]"),
    (re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"), "[email]"),
    (re.compile(rf"({SECRET_WORD}(?:[\"'\s:=]|\b(?:es|is)\b)+)[^\s\"',;]+", re.I),
     r"\1[redactado]"),
    (re.compile(r"(?<![\w+=-])(?:(?=[\w+=-]*\d)[\w+=-]{20,}|[\w+=-]{32,})(?![\w+=-])"),
     "[token]"),
    (re.compile(r"(?<![\w.])\+?\(?\d(?:[ ().-]{0,2}\d){7,}(?!\w)"), "[teléfono]"),
]


def redactar(text: str) -> str:
    for pattern, replacement in REDACTIONS:
        text = pattern.sub(replacement, text)
    return text


def private_write(path: Path, text: str) -> None:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        os.fchmod(handle.fileno(), 0o600)
        handle.write(text)


def muestra(messages: list[dict], periods: dict, n: int, seed: int, folder: Path) -> dict:
    """Write muestra.jsonl (blind) and clave.json; n is the size of each period."""
    chosen = []
    for name, (desde, hasta) in periods.items():
        pool = in_period(messages, desde, hasta)
        # Ranking by a hash of the row id keeps the choice stable between runs.
        pool.sort(key=lambda m: hashlib.sha256(f"{seed}:{m['id']}".encode()).digest())
        chosen += [(name, m) for m in pool[:n]]
    random.Random(seed).shuffle(chosen)

    sessions: dict[str, list[dict]] = {}
    position = {}
    for m in messages:
        history = sessions.setdefault(m["sesion"], [])
        position[m["id"]] = len(history)
        history.append(m)

    lines, key = [], {}
    for number, (name, m) in enumerate(chosen, 1):
        opaque = f"m{number:04d}"
        at = position[m["id"]]
        previous = sessions[m["sesion"]][max(0, at - 3):at]
        lines.append(json.dumps({"id": opaque, "mensaje": redactar(m["texto"]),
                                 "previos": [redactar(p["texto"]) for p in previous]},
                                ensure_ascii=False))
        key[opaque] = {"periodo": name, "proyecto": m["proyecto"]}

    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    folder.chmod(0o700)
    private_write(folder / "muestra.jsonl", "".join(line + "\n" for line in lines))
    private_write(folder / "clave.json", json.dumps(key, ensure_ascii=False))
    return {"mensajes": {name: sum(k["periodo"] == name for k in key.values())
                         for name in periods}}


# -- Result -----------------------------------------------------------------

def wilson(hits: int, total: int) -> tuple[float, float] | None:
    if not total:
        return None
    p = hits / total
    center = p + Z * Z / (2 * total)
    half = Z * math.sqrt(p * (1 - p) / total + Z * Z / (4 * total * total))
    scale = 1 + Z * Z / total
    return max(0.0, (center - half) / scale), min(1.0, (center + half) / scale)


def newcombe(hits1: int, total1: int, hits2: int, total2: int) -> tuple[float, float, float]:
    """Difference p2 - p1 with Newcombe's score interval (method 10)."""
    p1, p2 = hits1 / total1, hits2 / total2
    low1, high1 = wilson(hits1, total1)
    low2, high2 = wilson(hits2, total2)
    diff = p2 - p1
    return (diff, diff - math.hypot(p2 - low2, high1 - p1),
            diff + math.hypot(high2 - p2, p1 - low1))


def percent(value: float) -> float:
    return round(100 * value, 1)


def comparar(hits1: int, total1: int, hits2: int, total2: int) -> dict:
    """Change from the base period (1) to the current one (2), in percentage points."""
    if not total1 or not total2:
        return {"cambio": "pocos datos", "diferencia": None, "ic95": None}
    diff, low, high = newcombe(hits1, total1, hits2, total2)
    if min(total1, total2) < MIN_USABLE:
        change = "pocos datos"
    else:
        change = "sube" if low > 0 else "baja" if high < 0 else "sin cambio claro"
    return {"cambio": change, "diferencia": percent(diff),
            "ic95": [percent(low), percent(high)]}


def share(hits: int, total: int) -> dict:
    interval = wilson(hits, total)
    return {"n": hits, "porcentaje": percent(hits / total) if total else None,
            "ic95": [percent(x) for x in interval] if interval else None}


def block(labels: list[str]) -> dict:
    usable = [x for x in labels if x != UNKNOWN]
    return {"total": len(labels), "usables": len(usable),
            UNKNOWN: share(len(labels) - len(usable), len(labels)),
            "etiquetas": {label: share(usable.count(label), len(usable)) for label in LABELS}}


def changes(base: dict, current: dict) -> dict:
    return {label: comparar(base["etiquetas"][label]["n"], base["usables"],
                            current["etiquetas"][label]["n"], current["usables"])
            for label in LABELS}


def read_classification(path: Path, key: dict) -> dict[str, str]:
    result: dict[str, str] = {}
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        # Errors name the line only: the values could carry message text.
        try:
            row = json.loads(line)
            item, label = row["id"], row["etiqueta"]
            known = item in key
        except (ValueError, KeyError, TypeError):
            raise Error(f"línea {number}: se espera un objeto con id y etiqueta") from None
        if not known:
            raise Error(f"línea {number}: id desconocido")
        if item in result:
            raise Error(f"línea {number}: id repetido ({item})")
        if label not in LABELS and label != UNKNOWN:
            raise Error(f"línea {number}: etiqueta desconocida")
        result[item] = label
    missing = sorted(set(key) - set(result))
    if missing:
        raise Error(f"faltan {len(missing)} ids, por ejemplo: {', '.join(missing[:5])}")
    return result


def resultado(folder: Path) -> dict:
    key = json.loads((folder / "clave.json").read_text(encoding="utf-8"))
    labels = read_classification(folder / "clasificacion.jsonl", key)

    def blocks(ids: list[str]) -> dict:
        return {period: block([labels[i] for i in ids if key[i]["periodo"] == period])
                for period in ("base", "actual")}

    periods = blocks(list(key))
    projects = {}
    for project in sorted({k["proyecto"] for k in key.values()}):
        data = blocks([i for i in key if key[i]["proyecto"] == project])
        projects[project] = {**data, "cambios": changes(data["base"], data["actual"])}
    return {"periodos": periods, "cambios": changes(periods["base"], periods["actual"]),
            "proyectos": projects}


# -- Daily log --------------------------------------------------------------

def default_log() -> Path:
    root = Path(os.environ.get("HATNOTES_PATH") or Path.home() / "HatNotes")
    return root / "4-Projs" / "Habitos" / "registro.md"


def number_or_none(cell: str) -> float | None:
    try:
        return float(cell.replace(",", "."))
    except ValueError:
        return None


def mean(values: list[float]) -> float | None:
    return round(statistics.fmean(values), 2) if values else None


def registro(path: Path, desde: dt.date, hasta: dt.date) -> dict:
    rows = []
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    for line in text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|") or len(cells) != 5:
            continue
        try:
            date = dt.date.fromisoformat(cells[0])
        except ValueError:
            continue
        if desde <= date <= hasta:
            rows.append(cells)

    by_moment: dict[str, list[float]] = {}
    moments: dict[str, int] = {}
    for row in rows:
        if row[4] != "s/d":
            moments[row[4]] = moments.get(row[4], 0) + 1
        energy = number_or_none(row[2])
        if energy is not None and row[4] != "s/d":
            by_moment.setdefault(row[4], []).append(energy)
    return {
        "dias_anotados": len(rows),
        "sueno_promedio_h": mean([x for r in rows if (x := number_or_none(r[1])) is not None]),
        "energia_promedio": mean([x for r in rows if (x := number_or_none(r[2])) is not None]),
        "energia_por_mejor_momento": {k: mean(v) for k, v in sorted(by_moment.items())},
        "dias_por_mejor_momento": dict(sorted(moments.items())),
        "dias_con_frase": sum(r[3] == "si" for r in rows),
    }


# -- Command line -----------------------------------------------------------

def period(text: str) -> tuple[dt.date, dt.date]:
    start, _, end = text.partition(":")
    bounds = dt.date.fromisoformat(start), dt.date.fromisoformat(end)
    if bounds[0] > bounds[1]:
        raise ValueError(text)
    return bounds


def positive(text: str) -> int:
    value = int(text)
    if value < 1:
        raise ValueError(text)
    return value


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(description="Medición de hábitos (solo lectura).")
    commands = root.add_subparsers(dest="command", required=True)

    sub = commands.add_parser("horarios", help="cuándo se escribió")
    sample = commands.add_parser("muestra", help="muestra ciega para clasificar")
    result = commands.add_parser("resultado", help="porcentajes y cambios")
    log = commands.add_parser("registro", help="resumen del registro diario")
    for command in (sub, log):
        command.add_argument("--desde", type=dt.date.fromisoformat, required=True)
        command.add_argument("--hasta", type=dt.date.fromisoformat, required=True)
    for command in (sub, sample):
        command.add_argument("--db", type=Path, default=default_db())
    sample.add_argument("--base", type=period, required=True, metavar="D:D")
    sample.add_argument("--actual", type=period, required=True, metavar="D:D")
    sample.add_argument("--n", type=positive, default=300, help="mensajes por período")
    sample.add_argument("--semilla", type=int, default=7)
    for command in (sample, result):
        command.add_argument("--carpeta", type=Path, required=True)
    log.add_argument("--archivo", type=Path, default=default_log())
    return root


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    try:
        if args.command == "horarios":
            output = horarios(in_period(cargar(args.db), args.desde, args.hasta))
        elif args.command == "muestra":
            if args.base[0] <= args.actual[1] and args.actual[0] <= args.base[1]:
                raise Error("los períodos base y actual se superponen")
            output = muestra(cargar(args.db), {"base": args.base, "actual": args.actual},
                             args.n, args.semilla, args.carpeta)
        elif args.command == "resultado":
            output = resultado(args.carpeta)
        else:
            output = registro(args.archivo, args.desde, args.hasta)
    except (Error, OSError, sqlite3.Error, ValueError) as exc:
        print(f"medir: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
