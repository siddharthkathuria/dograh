"""A small OpenAI-compatible speech server that runs on a laptop's CPU.

Whisper turns the caller's speech into text and Kokoro speaks the reply. Both
models are downloaded once and run on this machine: no key, no account, and
nothing is sent to anyone. It serves the app's "speaches" provider.
"""

import io
import os
import threading
import wave
from contextlib import asynccontextmanager
from typing import Annotated

import numpy as np
from fastapi import FastAPI, Form, HTTPException, Response, UploadFile
from faster_whisper import WhisperModel
from huggingface_hub import snapshot_download
from kokoro_onnx import Kokoro
from pydantic import BaseModel, Field

WHISPER_REPO = os.getenv("WHISPER_REPO", "Systran/faster-whisper-base")
KOKORO_REPO = os.getenv("KOKORO_REPO", "speaches-ai/Kokoro-82M-v1.0-ONNX")
WHISPER_RATE = 16000
# Kokoro names its voices by language: af_heart is American English, hf_alpha
# is Hindi. Japanese and Chinese need a pronunciation model not shipped here.
VOICE_LANGUAGES = {
    "a": "en-us",
    "b": "en-gb",
    "e": "es",
    "f": "fr-fr",
    "h": "hi",
    "i": "it",
    "p": "pt-br",
}

models: dict = {}
# One CPU serves one tester. Taking turns is faster than competing for cores.
turn = threading.Lock()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    kokoro = snapshot_download(KOKORO_REPO, allow_patterns=["*.onnx", "*.bin"])
    models["tts"] = Kokoro(f"{kokoro}/model.onnx", f"{kokoro}/voices.bin")
    models["stt"] = WhisperModel(
        snapshot_download(WHISPER_REPO), device="cpu", compute_type="int8"
    )
    yield


app = FastAPI(title="Free speech server", lifespan=lifespan)


def read_wav(data: bytes) -> np.ndarray:
    """Mono float samples at Whisper's rate."""
    try:
        with wave.open(io.BytesIO(data)) as wav:
            if wav.getsampwidth() != 2:
                raise HTTPException(400, "Send 16-bit WAV audio")
            rate, channels = wav.getframerate(), wav.getnchannels()
            samples = np.frombuffer(wav.readframes(wav.getnframes()), np.int16)
    except (wave.Error, EOFError) as exc:
        raise HTTPException(400, "Send WAV audio") from exc
    audio = samples.astype(np.float32).reshape(-1, channels).mean(axis=1) / 32768
    if rate == WHISPER_RATE or not len(audio):
        return audio
    length = round(len(audio) * WHISPER_RATE / rate)
    positions = np.linspace(0, len(audio) - 1, length)
    return np.interp(positions, np.arange(len(audio)), audio).astype(np.float32)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/v1/audio/transcriptions")
def transcribe(
    file: UploadFile, language: Annotated[str | None, Form()] = None
) -> dict:
    audio = read_wav(file.file.read())
    if not len(audio):
        return {"text": ""}
    with turn:
        try:
            segments, _ = models["stt"].transcribe(
                audio,
                language=language or None,
                beam_size=1,
                # Whisper invents words for silence and line noise.
                vad_filter=True,
                condition_on_previous_text=False,
            )
            text = " ".join(segment.text.strip() for segment in segments)
        except ValueError as exc:
            raise HTTPException(400, "Unsupported language") from exc
    return {"text": text}


class Speech(BaseModel):
    input: str = Field(min_length=1, max_length=4000)
    voice: str = "af_heart"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    response_format: str = "pcm"


@app.post("/v1/audio/speech")
def speak(request: Speech) -> Response:
    if request.response_format != "pcm":
        raise HTTPException(400, "Only pcm is supported")
    language = VOICE_LANGUAGES.get(request.voice[:1])
    if language is None or request.voice not in models["tts"].get_voices():
        raise HTTPException(400, f"Unknown voice {request.voice}")
    with turn:
        samples, _ = models["tts"].create(
            request.input, voice=request.voice, speed=request.speed, lang=language
        )
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes()
    # 24 kHz, mono, 16-bit: what the app expects from this provider.
    return Response(pcm, media_type="audio/pcm")
