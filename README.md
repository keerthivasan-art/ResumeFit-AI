# ResumeFit AI

Compare a resume to a specific job description. Review evidence for every score, check another version against the same job and export a PDF. Optional accounts support saved reports, score trends and AI writing assistance.

![Checker](screenshots/checker.png)

## Windows quick start

1. Extract the entire ZIP. Install 64-bit Python 3.12 with the Python launcher.
2. Double-click **Start-Windows.cmd**. The first run downloads dependencies into a local virtual environment. Keep the terminal open.
3. Open http://127.0.0.1:8000 and select **Try example** then **Analyze resume**. Stop with Ctrl+C.
4. To develop with Codex, open the extracted ResumeFit-AI folder in the Codex app or run **Open-Codex.cmd** with Codex CLI installed and on PATH. This opens an interactive session without submitting any instructions.

The ZIP includes a production build of the UI. A fresh Git clone requires Node.js 22.12+ or 24 and npm. The launcher builds missing UI files. After editing React code rebuild with npm run build in frontend. To reinstall changed Python dependencies, rerun pip install with the requirements file.

## Manual setup

Run from the project root with Python 3.12 and Node 24. The activation command below is for Windows Command Prompt. On macOS/Linux use python3 and source .venv/bin/activate.

```shell
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r backend/requirements.txt
cd frontend
npm ci
npm run build
cd ..
python -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

The same process serves the UI and API. Interactive API documentation is at http://127.0.0.1:8000/docs. For hot reload add --reload to uvicorn and run npm run dev in frontend in another terminal. Vite forwards /api to port 8000.

## Storage and configuration

Copy .env.example to .env in the project root to customize settings. Restart the server after changes.

- **SQLite** is the default. The database is resumefit.db in the launch directory. Guest inputs are processed by the server without a database write. Original files are discarded after parsing. Saving includes extracted text, job details and scores. These records are readable by the database operator. Delete a record in History or remove the account from Settings.
- **MySQL** can be used by running database/schema.sql in Workbench, granting the application user access to resumefit_ai and setting DATABASE_URL as in .env.example. URL-encode special characters in credentials. SQLAlchemy uses users and analyses tables with one JSON snapshot per report. Switching databases does not migrate data.
- **Docker Compose** builds both tiers and starts MySQL. Set MYSQL_PASSWORD and JWT_SECRET to separate, random hex strings in .env. Run docker compose up --build and open port 8000 locally. Use docker compose down to stop. A named volume retains the database.
- **Authentication** uses salted scrypt hashes and 12-hour JWTs in session storage. Keep the recovery code shown at registration. Password reset rotates it and invalidates prior sessions. There is no email service. An empty JWT_SECRET generates an ephemeral key on startup. Generate a persistent key with python -c "import secrets; print(secrets.token_hex(32))".
- **Gemini** is optional. Set GEMINI_API_KEY and GEMINI_MODEL to a model available to your key. Sign in and check consent in the report to send resume text, the job and any bullet to Google. Remove private details first. Generated text needs review. Local suggestions and scores require no external AI service.

## How scoring works

| Signal | Weight | Evidence |
| --- | ---: | --- |
| Skills | 35 | Share of recognized skills present in the resume |
| Keywords | 25 | 80% weighted job term coverage plus 20% TF-IDF cosine similarity |
| Experience | 15 | Highest explicit years divided by requested years, capped at 100% |
| Education | 10 | Recognized degree level meets the requested level |
| Formatting | 10 | Email, line breaks and text extraction checks |
| Sections | 5 | Skills, education and project or work labels |

Each applicable percentage is multiplied by its weight. The sum is divided by the total applicable weight and rounded. Criteria without recognized requirements are omitted. A job with no recognized requirements can leave very little evidence, so review the category list. Scores estimate textual alignment, not interview probability or an employer's actual ATS ranking. The English rules can miss synonyms, alternatives and negation. They do not distinguish preferences from requirements, verify skills or reconstruct work timelines. Formatting checks use extracted text only. Check the preview for reading order. PDF reports use standard Latin fonts.

Supported input includes text PDFs up to 25 pages and DOCX files up to 5 MB. Scans require separate OCR. Resume text is capped at 60,000 characters and job text at 25,000.

![Example report](screenshots/results.png)

## Project map and verification

- frontend/src/main.tsx contains the React and TypeScript interface, the SVG mascot in frontend/public and Recharts trends. style.css and bold.css contain the responsive themes.
- backend/main.py contains FastAPI routes, PDF export, SQLAlchemy models, Gemini calls and authentication.
- backend/engine.py contains document extraction, the editable skill vocabulary and deterministic scoring.
- Run python -m unittest discover -s backend/tests -v in the activated environment. Tests use a temporary SQLite database and mocked Gemini responses.
- Browser smoke test sequence — run the example, download the report, sign up, save the result, compare a second version, inspect Analytics and delete the record from History.

## Deployment and GitHub

The Dockerfile builds a single service that listens on PORT (default 8000). For container hosting configure DATABASE_URL for persistent MySQL and set JWT_SECRET in the host's secret manager. Use HTTPS. This is a portfolio app for local evaluation. Before accepting untrusted public uploads add request and rate limits, isolated file processing, AI quotas, retention controls and monitoring. Review dependency licenses including PyMuPDF before redistribution.

Create an empty ResumeFit-AI repository on GitHub. From the extracted project folder run these commands after checking the staged files for personal information.

```shell
git init -b main
git add .
git status
git commit -m "Build ResumeFit AI resume checker"
git remote add origin https://github.com/keerthivasan-art/ResumeFit-AI.git
git push -u origin main
```
