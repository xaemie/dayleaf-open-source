#!/usr/bin/env python3
"""Optional offline transcription fallback; learner explicitly selects local files.
Requires Python 3, the private/local vosk package (0.3.45 tested), and FFmpeg
for non-WAV formats. No server or API key. Never writes over an existing file.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import wave

MAX_EXPANDED = 180 * 1024 * 1024
MAX_MEDIA = 64 * 1024 * 1024
MAX_SECONDS = 600


def model_folder(source: Path, temp: Path) -> Path:
    if source.is_dir():
        if not (source / "am" / "final.mdl").is_file():
            raise ValueError("Choose a Vosk model directory containing am/final.mdl.")
        return source
    if not source.is_file() or source.stat().st_size > 85 * 1024 * 1024:
        raise ValueError("Choose a small Vosk model folder or .tar.gz archive under 85 MB.")
    root = temp / "model"
    root.mkdir()
    count, size, folders = 0, 0, set()
    with tarfile.open(source, "r:gz") as archive:
        for member in archive:
            count += 1
            if count > 2000:
                raise ValueError("Too many archive entries.")
            parts = Path(member.name.replace("\\", "/")).parts
            if (not parts or Path(member.name).is_absolute() or ":" in member.name
                    or ".." in parts or any(part in (".", "") for part in parts)):
                raise ValueError("Unsafe model archive path.")
            folders.add(parts[0])
            target = root.joinpath(*parts)
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif member.isfile():
                size += member.size
                if size > MAX_EXPANDED:
                    raise ValueError("Expanded model exceeds 180 MB.")
                target.parent.mkdir(parents=True, exist_ok=True)
                stream = archive.extractfile(member)
                if stream is None:
                    raise ValueError("Model archive entry could not be read.")
                with stream, target.open("xb") as writer:
                    shutil.copyfileobj(stream, writer, 64 * 1024)
            else:
                raise ValueError("Model archive must contain ordinary files and directories only.")
    if len(folders) != 1:
        raise ValueError("Model archive needs one top-level directory.")
    result = root / next(iter(folders))
    if not (result / "am" / "final.mdl").is_file():
        raise ValueError("Model archive is missing its speech model.")
    return result


def readable_wav(source: Path) -> bool:
    try:
        with wave.open(str(source), "rb") as recording:
            return (recording.getnchannels() == 1
                    and recording.getsampwidth() == 2
                    and recording.getframerate() == 16000
                    and recording.getcomptype() == "NONE")
    except (wave.Error, EOFError):
        return False


def prepare_wav(source: Path, temp: Path) -> Path:
    if source.suffix.lower() == ".wav" and readable_wav(source):
        return source
    command = shutil.which("ffmpeg")
    if not command:
        raise ValueError("For this media format install FFmpeg or use PCM mono 16 kHz WAV.")
    dest = temp / "audio.wav"
    # Refuse external protocols; both input and output are local paths.
    subprocess.run([command, "-nostdin", "-loglevel", "error", "-protocol_whitelist",
                    "file,pipe", "-i", str(source), "-t", str(MAX_SECONDS + 1),
                    "-vn", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le",
                    str(dest)], check=True, timeout=180)
    return dest


def clock(seconds: float) -> str:
    millis = round(seconds * 1000)
    h, millis = divmod(millis, 3_600_000)
    m, millis = divmod(millis, 60_000)
    s, millis = divmod(millis, 1000)
    return f"{h:02}:{m:02}:{s:02}.{millis:03}"


def render_vtt(results: list) -> str:
    lines = ["WEBVTT", ""]
    found = 0
    for result in results:
        words = [x for x in result.get("result", [])
                 if isinstance(x.get("word"), str)
                 and isinstance(x.get("start"), (int, float))
                 and isinstance(x.get("end"), (int, float))
                 and 0 <= x["start"] < x["end"] <= 86400]
        groups = []
        for word in words:
            if not groups or word["end"] - groups[-1][0]["start"] > 30:
                groups.append([])
            groups[-1].append(word)
        for group in groups:
            body = " ".join(w["word"].replace("<", "").replace(">", "")
                            .replace("\n", " ").replace("\r", " ") for w in group)
            if not body.strip():
                continue
            lines.extend([clock(group[0]["start"]) + " --> " + clock(group[-1]["end"]),
                          body, ""])
            found += 1
    if not found:
        raise ValueError("No timed speech was recognised; no transcript was saved.")
    text = "\n".join(lines)
    if len(text.encode("utf-8")) > 2_000_000:
        raise ValueError("Transcript exceeds 2 MB; try a shorter recording.")
    return text


def transcribe(source: Path, model: Path, output: Path) -> None:
    from vosk import Model, KaldiRecognizer, SetLogLevel
    if not source.is_file() or source.stat().st_size > MAX_MEDIA:
        raise ValueError("Choose a local recording under 64 MB.")
    if output.suffix.lower() != ".vtt" or output.exists():
        raise ValueError("Choose a new .vtt output file; existing files are not overwritten.")
    with tempfile.TemporaryDirectory(prefix="dayleaf-speech-") as folder:
        temp = Path(folder)
        speech_model = model_folder(model, temp)
        audio = prepare_wav(source, temp)
        SetLogLevel(-1)
        recognizer = KaldiRecognizer(Model(str(speech_model)), 16000)
        recognizer.SetWords(True)
        results = []
        with wave.open(str(audio), "rb") as recording:
            duration = recording.getnframes() / recording.getframerate()
            if duration <= 0 or duration > MAX_SECONDS:
                raise ValueError("Choose a recording of ten minutes or less.")
            while True:
                chunk = recording.readframes(8000)
                if not chunk:
                    break
                if recognizer.AcceptWaveform(chunk):
                    results.append(json.loads(recognizer.Result()))
        results.append(json.loads(recognizer.FinalResult()))
        text = render_vtt(results)
        with output.open("x", encoding="utf-8", newline="\n") as writer:
            writer.write(text)
    print("Local transcript saved. Review recognition mistakes before importing.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    options = parser.parse_args()
    try:
        transcribe(options.input.expanduser().resolve(),
                   options.model.expanduser().resolve(),
                   options.output.expanduser().resolve())
    except (ImportError, ValueError, OSError, RuntimeError, subprocess.SubprocessError,
            tarfile.TarError) as exc:
        parser.exit(1, f"Could not transcribe: {exc}\n")
