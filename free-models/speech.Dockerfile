FROM python:3.13-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY speech.py .

# Models are downloaded into this volume on the first start.
RUN useradd --system --no-log-init --home-dir /app models \
 && install -d -o models /models
ENV HF_HOME=/models/hf HF_HUB_DISABLE_TELEMETRY=1
USER models

EXPOSE 8880
CMD ["uvicorn", "speech:app", "--host", "0.0.0.0", "--port", "8880"]
