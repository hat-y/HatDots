"""Unit tests for common/bin/habito (temporary log and database, no real notifications)."""
import contextlib
import datetime as dt
import importlib.machinery
import importlib.util
import io
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parents[1] / "habito"


def load():
    loader = importlib.machinery.SourceFileLoader("habito", str(SCRIPT))
    spec = importlib.util.spec_from_loader("habito", loader)
    module = importlib.util.module_from_spec(spec)
    sys.modules["habito"] = module
    loader.exec_module(module)
    return module


NOW = dt.datetime(2026, 3, 10, 3, 30, tzinfo=dt.timezone.utc)
TODAY = dt.date(2026, 3, 10)
HEADER = "| Fecha | Dormí (h) | Energía (1-5) | Usé la frase | Mejor momento |"


class Base(unittest.TestCase):
    def setUp(self):
        self.hb = load()
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.log = self.tmp / "4-Projs" / "Habitos" / "registro.md"
        self.db = self.tmp / "engram.db"
        env = mock.patch.dict(os.environ, {"HATNOTES_PATH": str(self.tmp),
                                           "ENGRAM_DB": str(self.db)})
        env.start()
        self.addCleanup(env.stop)
        self.sent = []

    def run_cli(self, *args):
        err = io.StringIO()
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(err):
            try:
                return self.hb.main(list(args), today=TODAY, now=NOW,
                                    notify=lambda *a: self.sent.append(a))
            except SystemExit as exc:
                return exc.code

    def rows(self):
        return [x for x in self.log.read_text().splitlines() if x.startswith("| 2")]


class Logging(Base):
    def test_yesterday_by_default(self):
        self.assertEqual(self.run_cli("7,5", "4", "si", "manana"), 0)
        self.assertEqual(self.rows(), ["| 2026-03-09 | 7.5 | 4 | si | mañana |"])
        self.assertIn(HEADER, self.log.read_text())

    def test_unknown_values(self):
        self.assertEqual(self.run_cli("s/d", "s/d", "no"), 0)
        self.assertEqual(self.rows(), ["| 2026-03-09 | s/d | s/d | no | s/d |"])

    def test_replaces_row_and_keeps_rest(self):
        self.log.parent.mkdir(parents=True)
        before = (f"---\ntags: x\n---\n\n# Registro\n\n{HEADER}\n|---|---|---|---|---|\n"
                  "| 2026-03-01 | 8 | 3 | no | tarde |\n"
                  "| 2026-03-05 | 6 | 2 | no | noche |\n"
                  "\nNota final.\n| otra | tabla |\n")
        self.log.write_text(before)
        self.assertEqual(self.run_cli("7", "5", "si", "--fecha", "2026-03-05"), 0)
        self.assertEqual(self.run_cli("5", "1", "no", "--fecha", "2026-03-03"), 0)
        self.assertEqual(self.log.read_text(), before.replace(
            "| 2026-03-05 | 6 | 2 | no | noche |\n",
            "| 2026-03-03 | 5 | 1 | no | s/d |\n| 2026-03-05 | 7 | 5 | si | s/d |\n"))
        self.assertEqual(list(self.log.parent.iterdir()), [self.log])  # no temp files left

    def test_rejects_invalid_input(self):
        for args in [("25", "3", "si"), ("-1", "3", "si"), ("nan", "3", "si"),
                     ("7", "0", "si"), ("7", "6", "si"), ("7", "2.5", "si"),
                     ("7", "3", "quizas"), ("7", "3", "si", "siesta"),
                     ("7", "3", "si", "--fecha", "ayer"), ("7", "3")]:
            self.assertNotEqual(self.run_cli(*args), 0, args)
        self.assertFalse(self.log.exists())


class Reminders(Base):
    def add(self, content, minutes_ago):
        con = sqlite3.connect(self.db)
        con.execute("create table if not exists user_prompts (id integer primary key,"
                    " content text, created_at text)")
        at = (NOW - dt.timedelta(minutes=minutes_ago)).strftime("%Y-%m-%d %H:%M:%S")
        con.execute("insert into user_prompts (content, created_at) values (?,?)", (content, at))
        con.commit()
        con.close()

    def test_morning(self):
        self.assertEqual(self.run_cli("aviso-manana"), 0)
        body = " ".join(self.sent[0])
        self.assertIn("habito 7 4 si noche", body)
        self.assertIn("Creo X, porque Y. Estaría equivocado si Z.", body)

    def test_night_active(self):
        self.add("sigo con esto", 10)
        self.assertEqual(self.run_cli("aviso-noche"), 0)
        self.assertIn("Dejá escrito el próximo paso", " ".join(self.sent[0]))

    def test_night_inactive(self):
        self.add("viejo", 46)
        self.add("<system-reminder>x</system-reminder>", 5)
        self.add("<task>automatico</task>", 5)
        self.assertEqual(self.run_cli("aviso-noche"), 0)
        self.assertEqual(self.sent, [])

    def test_night_without_database(self):
        self.assertEqual(self.run_cli("aviso-noche"), 0)
        self.assertEqual(self.sent, [])
        self.assertFalse(self.db.exists())


if __name__ == "__main__":
    unittest.main()
