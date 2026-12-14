"""Local, deterministic evidence matching. Never send uploads to an AI service."""

import re, io, zipfile
from pathlib import Path
import pymupdf
from docx import Document
from fastapi import HTTPException
from sklearn.feature_extraction.text import TfidfVectorizer, ENGLISH_STOP_WORDS

SKILLS = """Python|Java|JavaScript|TypeScript|C++|C#|Go|Kotlin|Rust|Swift|PHP|Ruby|R|Scala|React|Angular|Vue|Next.js|Node.js|Express|HTML|CSS|Tailwind CSS|Spring Boot|Spring|Django|Flask|FastAPI|.NET|SQL|MySQL|PostgreSQL|MongoDB|Redis|Oracle|SQLite|Docker|Kubernetes|AWS|Azure|GCP|Git|GitHub Actions|Jenkins|CI/CD|Linux|REST API|GraphQL|Microservices|Kafka|Terraform|Spark|Hadoop|Excel|Tableau|Power BI|Pandas|NumPy|Machine Learning|Deep Learning|TensorFlow|PyTorch|NLP|Figma|UX|UI|Photoshop|Salesforce|SAP|SEO|Google Analytics|Project Management|Agile|Scrum|Communication|Leadership|Data Analysis|Financial Modeling|Accounting|Budgeting|Recruitment|Customer Service|Sales|Marketing|Testing|Jest|Selenium|JUnit|Jira|PowerPoint|Research|Data Structures|Algorithms""".split(
    "|"
)
ALIASES = {
    "JavaScript": "javascript|js",
    "TypeScript": "typescript|ts",
    "React": r"react(?:\.?js)?",
    "Node.js": r"node\.?js",
    "PostgreSQL": "postgres(?:ql)?",
    "REST API": r"rest(?:ful)?[ -]?apis?",
    "AWS": "aws|amazon web services",
    "GCP": "gcp|google cloud(?: platform)?",
    "CI/CD": r"ci[ /-]cd",
    "Machine Learning": "machine learning|ml",
    "NLP": "nlp|natural language processing",
    "Tailwind CSS": "tailwind(?: css)?",
    "Spring Boot": r"spring[ -]?boot",
    "Java": r"java(?!script)",
    "Go": "golang|(?-i:Go)",
}


def skills(text):
    return {
        s
        for s in SKILLS
        if re.search(
            r"(?<![\w])(?:" + ALIASES.get(s, re.escape(s)) + r")(?![\w])",
            text,
            0 if s == "R" else re.I,
        )
    }


def extract(name, data):
    if len(data) > 5 * 1024**2:
        raise HTTPException(413, "File exceeds 5 MB.")
    ext = Path(name).suffix.lower()
    try:
        if ext == ".pdf" and data.startswith(b"%PDF"):
            with pymupdf.open(stream=data, filetype="pdf") as doc:
                if doc.needs_pass or len(doc) > 25:
                    raise ValueError()
                text = "\n".join(page.get_text() for page in doc)
        elif ext == ".docx":
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if (
                    sum(i.file_size for i in z.infolist()) > 32000000
                    or len(z.infolist()) > 1200
                ):
                    raise ValueError()
            doc = Document(io.BytesIO(data))
            lines = [p.text for p in doc.paragraphs]
            lines.extend(
                c.text for t in doc.tables for row in t.rows for c in row.cells
            )
            text = "\n".join(lines)
        else:
            raise ValueError()
    except Exception:
        raise HTTPException(
            422, "Use a readable PDF (up to 25 pages) or DOCX file without a password."
        )
    if len(text.split()) < 6:
        raise HTTPException(
            422,
            "Too little selectable text. Run OCR on scanned pages or paste your resume.",
        )
    if len(text.strip()) > 60000:
        raise HTTPException(
            422, "Resume exceeds 60,000 characters. Paste a shorter version."
        )
    return text.strip()


def years(t):
    return max(
        [
            int(x)
            for x in re.findall(
                r"\b(\d{1,2})(?:\s*[-–]\s*\d+)?\+?\s*(?:years?|yrs?)\b", t, re.I
            )
        ]
        + [0]
    )


def degree(t):
    for i, pattern in enumerate(
        [
            r"ph\.?d|doctorate",
            r"master(?:'s|s)?|m\.?tech|m\.?sc|mba|ms",
            r"bachelor(?:'s|s)?|b\.?tech|b\.?sc|bs|b\.e|degree",
        ],
        1,
    ):
        if re.search(r"\b(?:" + pattern + r")\b", t, re.I):
            return 4 - i
    return 0


def analyze(resume, job):
    required = skills(job)
    found = skills(resume)
    missing = sorted(required - found)
    matched = sorted(required & found)
    parts = []

    def add(label, weight, value, note):
        parts.append(
            dict(label=label, weight=weight, score=round(value * 100), note=note)
        )

    if required:
        add(
            "Skills",
            35,
            len(matched) / len(required),
            f"{len(matched)} of {len(required)} recognized skills found.",
        )
    vocab = TfidfVectorizer(
        stop_words=sorted(
            set(ENGLISH_STOP_WORDS)
            | set(
                "looking candidate job work required skills experience years team role company responsibilities strong join ability preferred knowledge".split()
            )
        ),
        token_pattern=r"(?u)\b[a-zA-Z][\w+#]{1,}\b",
        sublinear_tf=True,
    )
    try:
        matrix = vocab.fit_transform([job, resume])
        a, b = matrix.toarray()
        keywords = [
            str(vocab.get_feature_names_out()[i])
            for i in a.argsort()[::-1]
            if a[i] and not b[i]
        ][:10]
        if a.any():
            coverage = a[b > 0].sum() / a.sum()
            cosine = (matrix[0] @ matrix[1].T).toarray()[0, 0]
            add(
                "Keywords",
                25,
                0.8 * coverage + 0.2 * cosine,
                "80% weighted term coverage and 20% TF-IDF cosine similarity.",
            )
    except ValueError:
        keywords = []
    if years(job):
        add(
            "Experience",
            15,
            min(1, years(resume) / years(job)),
            f"{years(resume)} of {years(job)} years explicitly stated. Dates are not inferred.",
        )
    if degree(job):
        add(
            "Education",
            10,
            int(degree(resume) >= degree(job)),
            "Checks degree level only. Verify subject and alternatives manually.",
        )
    checks = [
        (bool(re.search(r"\S+@\S+\.\S+", resume)), "Include a readable email address."),
        (len(resume.splitlines()) >= 4, "Separate sections with line breaks."),
        (
            not re.search(r"�|\x00|\S{100}", resume),
            "Check text extraction for broken characters or long strings.",
        ),
    ]
    warnings = [msg for ok, msg in checks if not ok]
    add(
        "Formatting",
        10,
        1 - len(warnings) / len(checks),
        "Basic text checks for contact details, line breaks and extraction issues.",
    )
    absent = [
        name
        for name, p in [
            ("Skills", "skills|technologies|competencies"),
            ("Education", "education|qualifications"),
            ("Experience or projects", "experience|employment|projects|internships?"),
        ]
        if not re.search(r"\b(?:" + p + r")\b", resume, re.I)
    ]
    add(
        "Sections",
        5,
        1 - len(absent) / 3,
        "Missing labels — " + ", ".join(absent)
        if absent
        else "All three core section labels found.",
    )
    tips = warnings + ["Add a clear heading for " + s + "." for s in absent]
    if missing:
        tips.append(
            "If you have used "
            + ", ".join(missing[:4])
            + ", describe a relevant project and your contribution."
        )
    if years(job) > years(resume):
        tips.append(
            "State your actual years of relevant experience explicitly. Include dates for each role."
        )
    if not re.search(r"\d+\s*%|\d+\s+(users|clients|hours|requests)", resume):
        tips.append(
            "Quantify one achievement with a verified result, such as users served or hours saved."
        )
    tips.append(
        "Lead each project bullet with an action, then explain the method and outcome."
    )
    total = sum(x["weight"] for x in parts)
    return dict(
        score=round(sum(x["score"] * x["weight"] for x in parts) / total),
        parts=parts,
        matched=matched,
        missing=missing,
        keywords=keywords,
        tips=tips,
    )
