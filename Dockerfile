FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home app && chown app /app
COPY backend/ backend/
COPY --from=ui /ui/dist frontend/dist
USER app
EXPOSE 8000
CMD ["sh","-c","exec python -m uvicorn main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8000}"]
