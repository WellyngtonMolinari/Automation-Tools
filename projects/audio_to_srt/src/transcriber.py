import whisper

def load_model(model_size: str = "base"):
    """
    Loads a Whisper model.

    Args:
        model_size (str): Model size to load. Options: tiny, base, small, medium, large.

    Returns:
        whisper.model.Whisper: The loaded model.
    """
    print(f"[INFO] Loading Whisper model: {model_size}")
    model = whisper.load_model(model_size)
    return model


def transcribe_audio(model, audio_path: str) -> dict:
    """
    Transcribes audio using Whisper and returns the full result.

    Args:
        model: Whisper model instance.
        audio_path (str): Path to the .wav audio file.

    Returns:
        dict: Transcription result including 'segments' and 'language'.
    """
    print(f"[INFO] Transcribing audio: {audio_path}")
    result = model.transcribe(audio_path)
    return result


def transcribe_audio_with_progress(model, audio_path: str, progress_callback=None) -> dict:
    """
    Transcribes audio with simulated progress feedback.

    Args:
        model: Whisper model instance.
        audio_path (str): Path to the .wav audio file.
        progress_callback (callable): Optional callback for progress updates: (current_step, total_steps).

    Returns:
        dict: Transcription result including 'segments' and 'language'.
    """
    print(f"[INFO] Transcribing audio with progress: {audio_path}")
    result = model.transcribe(audio_path, verbose=False)

    segments = result.get("segments", [])
    total = len(segments)

    if progress_callback:
        for i, _ in enumerate(segments):
            progress_callback(i + 1, total)

    result["segments"] = segments
    return result

def split_long_segments(segments, max_duration=4.0):
    """
    Split long segments into shorter ones with max duration.

    Args:
        segments (list): Original list of segments with 'start', 'end', 'text'.
        max_duration (float): Maximum duration (in seconds) of each subtitle segment.

    Returns:
        list: A new list of segments, each not exceeding max_duration.
    """
    new_segments = []

    for seg in segments:
        start = seg['start']
        end = seg['end']
        text = seg['text'].strip()

        duration = end - start
        if duration <= max_duration:
            new_segments.append(seg)
            continue

        # If longer than max_duration, split it
        words = text.split()
        total_words = len(words)
        chunks = int(duration // max_duration) + 1
        words_per_chunk = max(1, total_words // chunks)

        for i in range(chunks):
            chunk_words = words[i * words_per_chunk:(i + 1) * words_per_chunk]
            if not chunk_words:
                continue

            chunk_text = " ".join(chunk_words)
            chunk_start = start + i * max_duration
            chunk_end = min(chunk_start + max_duration, end)

            new_segments.append({
                "start": round(chunk_start, 3),
                "end": round(chunk_end, 3),
                "text": chunk_text
            })

    return new_segments
