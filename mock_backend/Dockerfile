FROM python:3.12-slim

WORKDIR /app

RUN pip install --no-cache-dir fastapi uvicorn "paho-mqtt<2"

COPY main.py .

CMD ["uvicorn", "main:launcher_app", "--host", "0.0.0.0", "--port", "8083"]
