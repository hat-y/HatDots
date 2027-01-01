"""Unit tests for medir.py (temporary database and log, invented data only)."""
import contextlib
import datetime as dt
import io
import json
import os
import sqlite3
import stat
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import medir  # noqa: E402


def setUpModule():
    global _OLD_TZ
    _OLD_TZ = os.environ.get("TZ")
    os.environ["TZ"] = "America/Argentina/Buenos_Aires"  # UTC-3
    time.tzset()


def tearDownModule():
    if _OLD_TZ is None:
        os.environ.pop("TZ", None)
    else:
        os.environ["TZ"] = _OLD_TZ
    time.tzset()


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.db = self.tmp / "engram.db"
        con = sqlite3.connect(self.db)
        con.execute("create table user_prompts (id integer primary key, session_id text,"
                    " content text, project text, created_at text)")
        con.commit()
        con.close()

    def add(self, content, created_at="2026-03-02 15:00:00", project="demo", session="s1"):
        con = sqlite3.connect(self.db)
        con.execute("insert into user_prompts (session_id, content, project, created_at)"
                    " values (?,?,?,?)", (session, content, project, created_at))
        con.commit()
        con.close()

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            try:
                code = medir.main([str(a) for a in args])
            except SystemExit as exc:
                code = exc.code
        return code, out.getvalue(), err.getvalue()

    def json_cli(self, *args):
        code, out, err = self.run_cli(*args)
        self.assertEqual(code, 0, err)
        return json.loads(out)


class Filter(Base):
    def test_strips_reminders(self):
        self.assertEqual(medir.limpiar("<system-reminder>\nx\n</system-reminder>\n hola "), "hola")
        self.assertIsNone(medir.limpiar("<system-reminder>x</system-reminder>"))

    def test_drops_non_user_text(self):
        for text in ["", "   ", "<task>algo</task>", "x agent-message y", "a" * 1501,
                     "You are a bot", "Your task is", "# Titulo", "## Titulo", "Review this",
                     "Eres un agente", "Sos un agente", "please fix the code and test"]:
            self.assertIsNone(medir.limpiar(text), text[:30])

    def test_keeps_user_text(self):
        for text in ["dale, probalo ¿no?", "a" * 1500, "x" * 201 + " agent-message",
                     "revisá the code"]:
            self.assertEqual(medir.limpiar(text), text)

    def test_same_minute_duplicates(self):
        self.add("dale", "2026-03-02 15:00:01")
        self.add("dale", "2026-03-02 15:00:40")
        self.add("dale", "2026-03-02 15:01:00")
        self.assertEqual(len(medir.cargar(self.db)), 2)

    def test_database_is_read_only(self):
        with contextlib.closing(medir.conectar(self.db)) as con:
            with self.assertRaises(sqlite3.OperationalError):
                con.execute("delete from user_prompts")


class Horarios(Base):
    def horarios(self, desde, hasta):
        return self.json_cli("horarios", "--db", self.db, "--desde", desde, "--hasta", hasta)

    def test_utc_to_local_across_midnight(self):
        self.add("uno", "2026-03-03 02:30:00")  # 2026-03-02 23:30 local
        self.add("dos", "2026-03-03 03:10:00")  # 2026-03-03 00:10 local
        first = self.horarios("2026-03-02", "2026-03-02")
        self.assertEqual(first["totales"]["mensajes"], 1)
        self.assertEqual(first["franjas"], {"0-6": 0, "6-12": 0, "12-20": 0, "20-24": 1})
        self.assertEqual(self.horarios("2026-03-03", "2026-03-03")["franjas"]["0-6"], 1)

    def test_long_nights_and_projects(self):
        # Local 00:10, 01:10, 02:00 then 10:00 on 03-02: long night, 8 h without messages.
        for i, at in enumerate(["03:10", "04:10", "05:00", "13:00"]):
            self.add(f"m{i}", f"2026-03-02 {at}:00")
        self.add("otro", "2026-03-04 15:00:00", project=None)
        data = self.horarios("2026-03-01", "2026-03-31")
        self.assertEqual(data["totales"], {"mensajes": 5, "dias_activos": 2,
                                           "dias_con_actividad_0_6": 1, "noches_largas": 1})
        self.assertEqual(data["proyectos"], {"demo": 4, "sin proyecto": 1})
        self.assertEqual(data["mediana_horas_entre_ultimo_y_primer_mensaje_en_noches_largas"], 8.0)

    def test_no_data(self):
        data = self.horarios("2026-03-01", "2026-03-31")
        self.assertEqual(data["totales"]["mensajes"], 0)
        self.assertIsNone(data["mediana_horas_entre_ultimo_y_primer_mensaje_en_noches_largas"])


class Redaction(Base):
    def test_redacts_sensitive_values(self):
        cases = {
            "escribime a ana.perez@example.com hoy": "ana.perez",
            "mirá https://example.com/x?a=1 ahora": "example.com",
            "llamá al +54 11 5555-1234 mañana": "5555",
            "va abcd1234efgh5678ijkl9012 ahí": "abcd1234",
            "la password: hunter2 anda": "hunter2",
            "la clave es perrito": "perrito",
            "token=zzz999": "zzz999",
            "MY_API_KEY=qq11": "qq11",
            'poné "password": "gato"': "gato",
        }
        for text, secret in cases.items():
            self.assertNotIn(secret, medir.redactar(text), text)

    def test_leaves_normal_text(self):
        text = "me quedo con la opción 2, tarda 15 min ¿no?"
        self.assertEqual(medir.redactar(text), text)


class Sample(Base):
    BASE, ACTUAL = "2026-03-01:2026-03-31", "2026-04-01:2026-04-30"

    def fill(self):
        for i in range(20):
            self.add(f"mensaje b{i}", f"2026-03-{i + 1:02d} 15:00:00", "alfa-secreto", "sb")
        for i in range(5):
            self.add(f"mensaje a{i}", f"2026-04-{i + 1:02d} 15:00:00", "beta-secreto", "sa")

    def muestra(self, name, n=10, seed=7):
        folder = self.tmp / name
        code, out, err = self.run_cli("muestra", "--db", self.db, "--base", self.BASE,
                                      "--actual", self.ACTUAL, "--n", n, "--semilla", seed,
                                      "--carpeta", folder)
        self.assertEqual(code, 0, err)
        self.assertNotIn("mensaje b", out)
        rows = [json.loads(x) for x in (folder / "muestra.jsonl").read_text().splitlines()]
        return folder, rows, json.loads((folder / "clave.json").read_text())

    def test_blind_sample(self):
        self.fill()
        folder, rows, key = self.muestra("a")
        self.assertEqual(len(rows), 15)  # 10 of 20 base, all 5 current
        for row in rows:
            self.assertEqual(set(row), {"id", "mensaje", "previos"})
        raw = (folder / "muestra.jsonl").read_text()
        for leak in ["2026", "secreto", "base", "actual", '"sb"']:
            self.assertNotIn(leak, raw)
        periods = [key[r["id"]]["periodo"] for r in rows]
        self.assertEqual(sorted(periods), ["actual"] * 5 + ["base"] * 10)
        self.assertNotEqual(periods, sorted(periods))
        self.assertNotEqual(periods, sorted(periods, reverse=True))
        self.assertEqual({v["proyecto"] for v in key.values()}, {"alfa-secreto", "beta-secreto"})

    def test_permissions(self):
        self.fill()
        folder, _, _ = self.muestra("a")
        self.assertEqual(stat.S_IMODE(folder.stat().st_mode), 0o700)
        for name in ["muestra.jsonl", "clave.json"]:
            self.assertEqual(stat.S_IMODE((folder / name).stat().st_mode), 0o600)

    def test_previous_messages(self):
        for i in range(5):
            self.add(f"paso {i} token: s3cr{i}", f"2026-03-01 15:0{i}:00")
        _, rows, _ = self.muestra("a")
        last = next(r for r in rows if r["mensaje"].startswith("paso 4"))
        self.assertEqual([p[:6] for p in last["previos"]], ["paso 1", "paso 2", "paso 3"])
        self.assertNotIn("s3cr", json.dumps(rows))

    def test_base_sample_is_stable(self):
        self.fill()
        first = self.muestra("a")
        self.add("mensaje nuevo", "2026-04-20 15:00:00")
        second = self.muestra("b")

        def base(result):
            _, rows, key = result
            return {r["mensaje"] for r in rows if key[r["id"]]["periodo"] == "base"}

        self.assertEqual(base(first), base(second))
        self.assertNotEqual(base(first), base(self.muestra("c", seed=8)))

    def test_rejects_overlapping_periods(self):
        code, _, _ = self.run_cli("muestra", "--db", self.db, "--base", self.BASE,
                                  "--actual", self.BASE, "--carpeta", self.tmp / "x")
        self.assertNotEqual(code, 0)


class Statistics(unittest.TestCase):
    # Published worked examples (Newcombe 1998, score intervals without continuity correction).
    def test_wilson(self):
        low, high = medir.wilson(81, 263)
        self.assertAlmostEqual(low, 0.2553, places=4)
        self.assertAlmostEqual(high, 0.3662, places=4)
        self.assertIsNone(medir.wilson(0, 0))

    def test_newcombe(self):
        diff, low, high = medir.newcombe(48, 80, 56, 70)
        self.assertAlmostEqual(diff, 0.2, places=4)
        self.assertAlmostEqual(low, 0.0524, places=4)
        self.assertAlmostEqual(high, 0.3339, places=4)

    def test_change(self):
        self.assertEqual(medir.comparar(20, 100, 60, 100)["cambio"], "sube")
        self.assertEqual(medir.comparar(60, 100, 20, 100)["cambio"], "baja")
        self.assertEqual(medir.comparar(50, 100, 52, 100)["cambio"], "sin cambio claro")
        self.assertEqual(medir.comparar(1, 99, 90, 100)["cambio"], "pocos datos")
        self.assertEqual(medir.comparar(0, 0, 0, 0)["cambio"], "pocos datos")


class Result(Base):
    def setUp(self):
        super().setUp()
        self.folder = self.tmp / "m"
        self.folder.mkdir()
        key = {"m1": {"periodo": "base", "proyecto": "alfa"},
               "m2": {"periodo": "base", "proyecto": "beta"},
               "m3": {"periodo": "actual", "proyecto": "alfa"}}
        (self.folder / "clave.json").write_text(json.dumps(key))
        self.good = [("m1", "consulta_dato"), ("m2", "no_se_puede_saber"), ("m3", "otro")]

    def classify(self, pairs):
        (self.folder / "clasificacion.jsonl").write_text(
            "".join(json.dumps({"id": i, "etiqueta": e}) + "\n" for i, e in pairs))
        return self.run_cli("resultado", "--carpeta", self.folder)

    def test_report(self):
        code, out, err = self.classify(self.good)
        self.assertEqual(code, 0, err)
        data = json.loads(out)
        base = data["periodos"]["base"]
        self.assertEqual((base["total"], base["usables"], base["no_se_puede_saber"]["n"]), (2, 1, 1))
        self.assertEqual(base["etiquetas"]["consulta_dato"]["porcentaje"], 100.0)
        self.assertEqual(len(base["etiquetas"]["consulta_dato"]["ic95"]), 2)
        self.assertNotIn("no_se_puede_saber", base["etiquetas"])
        self.assertEqual(data["proyectos"]["beta"]["base"]["usables"], 0)
        self.assertIsNone(data["proyectos"]["beta"]["base"]["etiquetas"]["otro"]["porcentaje"])
        self.assertEqual(data["cambios"]["otro"]["cambio"], "pocos datos")

    def test_rejects_bad_classifications(self):
        bad = {
            "unknown label": [("m1", "inventada")] + self.good[1:],
            "missing": self.good[:2],
            "duplicate": self.good + [("m1", "otro")],
            "unknown id": self.good + [("m9", "otro")],
        }
        for name, pairs in bad.items():
            code, out, err = self.classify(pairs)
            self.assertNotEqual(code, 0, name)
            self.assertEqual(out, "", name)
            self.assertTrue(err, name)

    def test_rejects_malformed_line(self):
        (self.folder / "clasificacion.jsonl").write_text("no es json\n")
        code, out, _ = self.run_cli("resultado", "--carpeta", self.folder)
        self.assertNotEqual(code, 0)
        self.assertEqual(out, "")


class Log(Base):
    def test_summary(self):
        log = self.tmp / "registro.md"
        log.write_text("# Registro\n\n"
                       "| Fecha | Dormí (h) | Energía (1-5) | Usé la frase | Mejor momento |\n"
                       "|---|---|---|---|---|\n"
                       "| 2026-03-01 | 8 | 4 | si | noche |\n"
                       "| 2026-03-02 | 6 | 2 | no | mañana |\n"
                       "| 2026-03-03 | s/d | s/d | si | s/d |\n"
                       "| 2026-04-09 | 1 | 1 | si | noche |\n")
        data = self.json_cli("registro", "--desde", "2026-03-01", "--hasta", "2026-03-31",
                             "--archivo", log)
        self.assertEqual(data, {"dias_anotados": 3, "sueno_promedio_h": 7.0,
                                "energia_promedio": 3.0,
                                "energia_por_mejor_momento": {"mañana": 2.0, "noche": 4.0},
                                "dias_por_mejor_momento": {"mañana": 1, "noche": 1},
                                "dias_con_frase": 2})

    def test_missing_log(self):
        data = self.json_cli("registro", "--desde", "2026-03-01", "--hasta", "2026-03-31",
                             "--archivo", self.tmp / "nada.md")
        self.assertEqual(data["dias_anotados"], 0)
        self.assertIsNone(data["sueno_promedio_h"])


class BestMomentCountTest(unittest.TestCase):
    def test_counts_days_per_best_moment_even_without_energy(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "registro.md"
            path.write_text("| 2026-01-01 | 7 | 4 | si | noche |\n"
                            "| 2026-01-02 | 7 | s/d | si | noche |\n"
                            "| 2026-01-03 | 7 | 3 | no | s/d |\n", encoding="utf-8")
            data = medir.registro(path, dt.date(2026, 1, 1), dt.date(2026, 1, 3))
        self.assertEqual(data["dias_por_mejor_momento"], {"noche": 2})


if __name__ == "__main__":
    unittest.main()
