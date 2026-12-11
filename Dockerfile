# Prospera: imagem para hospedar num servidor (veja HOSPEDAGEM.md)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 TZ=America/Sao_Paulo \
    CARTEIRA_PRODUCAO=1 CARTEIRA_DB=/dados/carteira.db PORT=5000

RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 1000 prospera && mkdir /dados && chown prospera /dados

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=prospera . .

USER prospera
VOLUME ["/dados"]
EXPOSE 5000
CMD ["python", "app.py"]
