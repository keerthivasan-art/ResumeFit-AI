import io, os, unittest, tempfile, sys
from pathlib import Path
from unittest.mock import patch
from docx import Document
from reportlab.pdfgen.canvas import Canvas
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(tmp.name) / "test.db").as_posix()
os.environ["GEMINI_API_KEY"] = ""
from main import app, engine
from engine import analyze


def tearDownModule():
    engine.dispose()
    tmp.cleanup()


data = {
    "resume": "Contact a@example.org\nSkills Java Spring Boot Git\nExperience 2 years developing services\nEducation Bachelor degree",
    "job": "Java Spring Boot and Docker required for developing services with 2 years of experience.",
}


class TestApp(unittest.TestCase):
    def setUp(self):
        self.c = TestClient(app)

    def register(self, name):
        creds = {
            "name": name,
            "email": name + "@example.org",
            "password": "mock-pass-123",
        }
        res = self.c.post("/api/auth/register", json=creds).json()
        return creds, {"Authorization": "Bearer " + res["token"]}, res["code"]

    def test_files(self):
        for ext in ["docx", "pdf"]:
            buf = io.BytesIO()
            if ext == "pdf":
                c = Canvas(buf)
                c.drawString(30, 600, "Java developer with five years of experience")
                c.save()
            else:
                doc = Document()
                doc.add_paragraph(data["resume"])
                doc.save(buf)
            r = self.c.post(
                "/api/upload", files={"file": ("cv." + ext, buf.getvalue())}
            )
            self.assertIn("Java", r.json()["text"])

    def test_invalid(self):
        for name, payload, status in [
            ("a.pdf", b"broken", 422),
            ("b.docx", b"x" * 5242881, 413),
            ("a.exe", b"abc", 422),
        ]:
            self.assertEqual(
                self.c.post("/api/upload", files={"file": (name, payload)}).status_code,
                status,
            )
        self.assertEqual(
            self.c.post("/api/analyze", json={"resume": "", "job": ""}).status_code, 422
        )

    def test_score(self):
        out = analyze(**data)
        self.assertEqual(out["missing"], ["Docker"])
        self.assertNotIn("Education", [x["label"] for x in out["parts"]])
        self.assertGreater(
            analyze(data["resume"] + " Docker", data["job"])["score"], out["score"]
        )
        self.assertNotIn("Java", analyze("JavaScript", "Java")["matched"])

    def test_guest(self):
        self.assertTrue(
            self.c.post("/api/report", json=data).content.startswith(b"%PDF")
        )
        self.assertEqual(
            self.c.post("/api/analyze", json=dict(data, save=True)).status_code, 401
        )
        self.assertEqual(self.c.get("/api/history").status_code, 401)

    def test_isolation(self):
        creds, alice, _ = self.register("alice")
        _, other, _ = self.register("other")
        key = self.c.post(
            "/api/analyze", json=dict(data, save=True), headers=alice
        ).json()["id"]
        self.assertEqual(self.c.get("/api/history", headers=other).json(), [])
        self.assertEqual(
            self.c.delete("/api/history/" + str(key), headers=other).status_code, 404
        )
        self.assertEqual(len(self.c.get("/api/history", headers=alice).json()), 1)
        self.assertEqual(
            self.c.post("/api/account/delete", headers=alice, json=creds).status_code,
            200,
        )
        self.assertEqual(self.c.get("/api/history", headers=alice).status_code, 401)

    def test_recovery(self):
        creds, h, code = self.register("bob")
        creds.update(password="another-password", code=code)
        self.assertEqual(self.c.post("/api/auth/reset", json=creds).status_code, 200)
        self.assertEqual(self.c.post("/api/auth/reset", json=creds).status_code, 400)
        self.assertEqual(self.c.get("/api/me", headers=h).status_code, 401)
        self.assertEqual(self.c.post("/api/auth/login", json=creds).status_code, 200)

    def test_ai(self):
        _, h, _ = self.register("chris")
        body = dict(data, task="Review")
        self.assertEqual(
            self.c.post("/api/advice", headers=h, json=body).status_code, 400
        )
        body["consent"] = True
        self.assertEqual(
            self.c.post("/api/advice", headers=h, json=body).status_code, 503
        )
        with (
            patch.dict(os.environ, GEMINI_API_KEY="mock"),
            patch("main.httpx.post") as post,
        ):
            post.return_value.json.return_value = {
                "candidates": [{"content": {"parts": [{"text": "sample review"}]}}]
            }
            self.assertEqual(
                self.c.post("/api/advice", headers=h, json=body).json()["text"],
                "sample review",
            )
