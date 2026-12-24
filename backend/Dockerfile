FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt .
# Connexion instable : on recommence, et le cache garde ce qui est déjà téléchargé.
RUN --mount=type=cache,target=/root/.cache/pip \
    for essai in 1 2 3 4 5; do \
      pip install --retries 10 -r requirements.txt && exit 0; \
      echo "Téléchargement interrompu, reprise ($essai/5)"; sleep 5; \
    done; exit 1
COPY . .
# Le service ne tourne pas en root.
RUN useradd --system --create-home agri && mkdir -p media && chown agri media
USER agri
EXPOSE 8000
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "4", "--timeout", "60"]
