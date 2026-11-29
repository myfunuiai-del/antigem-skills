#!/usr/bin/env python3
"""
voice_engine.py - Edge-TTS Voice Character & Emotion Engine for Remotion Studio
Features:
- Robust IPv4 DNS patch (eliminates Termux Android IPv6 connection resets)
- Character Presets: child, child_female, grandpa, grandma, young_woman, narrator
- Emotion Modulation: excited, sad, suspense, calm, neutral
- Sub-millisecond Word-Level JSON Timing & SRT Exporter for Remotion & Web players
- Zero external dependencies beyond edge-tts & standard library
"""

import sys
import os
import json
import asyncio
import argparse
import socket
import re
from pathlib import Path

# Common Bengali conversational verbs that require 'ো' (ও-কার) for natural TTS pronunciation
# Words with natural consonant stops (like 'শেষ', 'দেশ', 'কাজ', 'রাত') are strictly excluded.
BENGALI_PRONUNCIATION_MAP = {
    # 1. আদেশ / অনুরোধ / নির্দেশ / সাধারণ কথ্য ক্রিয়ামূল (Imperative / Root Conversational)
    r'\bদেখ\b': 'দেখো',
    r'\bবল\b': 'বলো',
    r'\bচল\b': 'চলো',
    r'\bকর\b': 'করো',
    r'\bশোন\b': 'শোনো',
    r'\bধর\b': 'ধরো',
    r'\bনে\b': 'নেও',
    r'\bদে\b': 'দেও',
    r'\bখা\b': 'খাও',
    r'\bযা\b': 'যাও',
    r'\bশো\b': 'শোও',
    r'\bবোঝ\b': 'বোঝো',
    r'\bভাব\b': 'ভাবো',
    r'\bখোজ\b': 'খোঁজো',
    r'\bখোঁজ\b': 'খোঁজো',
    r'\bমান\b': 'মানো',
    r'\bজান\b': 'জানো',
    r'\bশেখ\b': 'শেখো',
    r'\bলেখ\b': 'লেখো',
    r'\bবস\b': 'বসো',
    r'\bওঠ\b': 'ওঠো',
    r'\bহ\b': 'হও',
    r'\bর\b': 'রও',
    r'\bথাক\b': 'থাকো',
    r'\bডাক\b': 'ডাকো',
    r'\bভাগ\b': 'ভাগো',
    r'\bমার\b': 'মারো',
    r'\bকাট\b': 'কাটো',
    r'\bফেল\b': 'ফেলো',
    r'\bতোল\b': 'তোলো',
    r'\bখোল\b': 'খোলো',
    r'\bবাঁধ\b': 'বাঁধো',
    r'\bছাড়\b': 'ছাড়ো',
    r'\bরাখ\b': 'রাখো',

    # 2. অতীত নিত্যবৃত্ত / ঘটমান কথ্য রূপ (-ত -> -তো)
    r'\bলাগত\b': 'লাগতো',
    r'\bকরত\b': 'করতো',
    r'\bবলত\b': 'বলতো',
    r'\bশুনত\b': 'শুনতো',
    r'\bচলত\b': 'চলতো',
    r'\bহত\b': 'হতো',
    r'\bযেত\b': 'যেতো',
    r'\bথাকত\b': 'থাকতো',
    r'\bআসত\b': 'আসতো',
    r'\bদিত\b': 'দিতো',
    r'\bনিত\b': 'নিতো',
    r'\bখেলত\b': 'খেলতো',
    r'\bপড়ত\b': 'পড়তো',
    r'\bলিখত\b': 'লিখতো',
    r'\bদেখত\b': 'দেখতো',
    r'\bজানত\b': 'জানতো',
    r'\bমানত\b': 'মানতো',
    r'\bবুঝত\b': 'বুঝতো',
    r'\bভাবত\b': 'ভাবতো',
    r'\bখুঁজত\b': 'খুঁজতো',
    r'\bবসত\b': 'বসতো',
    r'\bউঠত\b': 'উঠতো',
    r'\bডাকত\b': 'ডাকতো',
    r'\bমারত\b': 'মারতো',
    r'\bকাটত\b': 'কাটতো',
    r'\bফেলত\b': 'ফেলতো',
    r'\bতুলত\b': 'তুলতো',
    r'\bখুলত\b': 'খুলতো',
    r'\bরাখত\b': 'রাখতো',
    r'\bছাড়ত\b': 'ছাড়তো',
    r'\bপারত\b': 'পারতো',
    r'\bচাইত\b': 'চাইতো',
    r'\bপৌঁছাত\b': 'পৌঁছাতো',
    r'\bপাঠাত\b': 'পাঠাতো',
    r'\bশিখত\b': 'শিখতো',

    # 3. উত্তম পুরুষ ভবিষ্যৎ কথ্য রূপ (-ব -> -বো)
    r'\bকরব\b': 'করবো',
    r'\bবলব\b': 'বলবো',
    r'\bচলব\b': 'চলবো',
    r'\bদেখব\b': 'দেখবো',
    r'\bযাব\b': 'যাবো',
    r'\bখাব\b': 'খাবো',
    r'\bনেব\b': 'নেবো',
    r'\bদেব\b': 'দেবো',
    r'\bথাকব\b': 'থাকবো',
    r'\bআসব\b': 'আসবো',
    r'\bশুনব\b': 'শুনবো',
    r'\bপড়ব\b': 'পড়বো',
    r'\bলিখব\b': 'লিখবো',
    r'\bখেলব\b': 'খেলবো',
    r'\bভাবব\b': 'ভাববো',
    r'\bজানব\b': 'জানবো',
    r'\bপারব\b': 'পারবো',
    r'\bহব\b': 'হবো',
    r'\bমারব\b': 'মারবো',
    r'\bরাখব\b': 'রাখবো',
    r'\bছাড়ব\b': 'ছাড়বো',
}

def normalize_bengali_phonetics(text: str) -> str:
    """
    Applies mandatory Bengali 'o-kar' (ও-কার) to conversational verbs for natural TTS pronunciation,
    while strictly avoiding non-verb nouns/adjectives (like 'শেষ', 'কাজ', 'রাত').
    """
    import re
    normalized = text
    for pattern, replacement in BENGALI_PRONUNCIATION_MAP.items():
        normalized = re.sub(pattern, replacement, normalized)
    return normalized
_original_getaddrinfo = socket.getaddrinfo

def _ipv4_getaddrinfo(*args, **kwargs):
    responses = _original_getaddrinfo(*args, **kwargs)
    ipv4_list = [r for r in responses if r[0] == socket.AF_INET]
    return ipv4_list if ipv4_list else responses

socket.getaddrinfo = _ipv4_getaddrinfo

try:
    import edge_tts
except ImportError:
    print("ERROR: edge-tts is not installed. Please install it with 'pip install edge-tts'.", file=sys.stderr)
    sys.exit(1)


# Preset Character Definitions
PERSONAS = {
    # Bengali Personas
    "child": {
        "name": "বাচ্চা ছেলে (Boy Child)",
        "voice": "bn-BD-PradeepNeural",
        "pitch_offset": 32,  # Hz
        "rate_offset": 15,   # %
        "lang": "bn"
    },
    "child_female": {
        "name": "বাচ্চা মেয়ে (Girl Child)",
        "voice": "bn-BD-NabanitaNeural",
        "pitch_offset": 30,  # Hz
        "rate_offset": 15,   # %
        "lang": "bn"
    },
    "grandpa": {
        "name": "দাদা / বৃদ্ধ পুরুষ (Elderly Grandpa)",
        "voice": "bn-BD-PradeepNeural",
        "pitch_offset": -24, # Hz
        "rate_offset": -18,  # %
        "lang": "bn"
    },
    "grandma": {
        "name": "দাদি / বৃদ্ধা নারী (Elderly Grandma)",
        "voice": "bn-BD-NabanitaNeural",
        "pitch_offset": -14, # Hz
        "rate_offset": -16,  # %
        "lang": "bn"
    },
    "young_woman": {
        "name": "তরুণী / নারী (Young Woman)",
        "voice": "bn-BD-NabanitaNeural",
        "pitch_offset": 10,  # Hz
        "rate_offset": 5,    # %
        "lang": "bn"
    },
    "narrator": {
        "name": "প্রফেশনাল পুরুষ ন্যারেটর (Male Narrator)",
        "voice": "bn-BD-PradeepNeural",
        "pitch_offset": 0,   # Hz
        "rate_offset": 0,    # %
        "lang": "bn"
    },
    "in_male": {
        "name": "পশ্চিমবঙ্গ পুরুষ (WB Male)",
        "voice": "bn-IN-BashkarNeural",
        "pitch_offset": 0,
        "rate_offset": 0,
        "lang": "bn"
    },
    "in_female": {
        "name": "পশ্চিমবঙ্গ নারী (WB Female)",
        "voice": "bn-IN-TanishaaNeural",
        "pitch_offset": 0,
        "rate_offset": 0,
        "lang": "bn"
    },
    # English Personas
    "en_child": {
        "name": "English Child (Ana)",
        "voice": "en-US-AnaNeural",
        "pitch_offset": 10,
        "rate_offset": 10,
        "lang": "en"
    },
    "en_narrator": {
        "name": "English Narrator (Christopher)",
        "voice": "en-US-ChristopherNeural",
        "pitch_offset": 0,
        "rate_offset": 0,
        "lang": "en"
    },
    "en_female": {
        "name": "English Female (Jenny)",
        "voice": "en-US-JennyNeural",
        "pitch_offset": 0,
        "rate_offset": 0,
        "lang": "en"
    }
}

# Emotion Modifiers (Combined with Persona Base Settings)
EMOTIONS = {
    "neutral": {
        "pitch_delta": 0,
        "rate_delta": 0,
        "desc": "স্বাভাবিক কথ্য রীতি (Neutral standard)"
    },
    "excited": {
        "pitch_delta": 8,
        "rate_delta": 12,
        "desc": "উত্তেজিত / প্রফুল্ল / দ্রুত (Excited & happy)"
    },
    "sad": {
        "pitch_delta": -10,
        "rate_delta": -14,
        "desc": "বিষাদ / গম্ভীর / শান্ত (Sad or serious)"
    },
    "suspense": {
        "pitch_delta": -6,
        "rate_delta": -10,
        "desc": "রহস্যময় / থ্রিল (Mysterious & suspenseful)"
    },
    "calm": {
        "pitch_delta": -2,
        "rate_delta": -8,
        "desc": "ধীরস্থির / মিষ্টি সুর (Calm & gentle)"
    }
}


def calculate_prosody(persona_key: str, emotion_key: str = "neutral", custom_pitch: int = 0, custom_rate: int = 0):
    """Calculates final pitch and rate parameters combining persona + emotion."""
    persona = PERSONAS.get(persona_key, PERSONAS["narrator"])
    emotion = EMOTIONS.get(emotion_key, EMOTIONS["neutral"])

    total_pitch = persona["pitch_offset"] + emotion["pitch_delta"] + custom_pitch
    total_rate = persona["rate_offset"] + emotion["rate_delta"] + custom_rate

    pitch_str = f"{total_pitch:+d}Hz"
    rate_str = f"{total_rate:+d}%"

    return persona["voice"], pitch_str, rate_str


async def generate_voice(
    text: str,
    output_audio: str | Path,
    persona: str = "narrator",
    emotion: str = "neutral",
    custom_pitch: int = 0,
    custom_rate: int = 0,
    output_srt: str | Path | None = None,
    output_words_json: str | Path | None = None
):
    """
    Renders text to speech with persona and emotion modulation.
    Produces MP3, SRT subtitles, and word-by-word JSON timing data.
    """
    output_audio = Path(output_audio).resolve()
    output_audio.parent.mkdir(parents=True, exist_ok=True)

    # Apply Bengali conversational 'o-kar' phonetic normalization for natural pronunciation
    text = normalize_bengali_phonetics(text)

    voice, pitch_str, rate_str = calculate_prosody(persona, emotion, custom_pitch, custom_rate)

    comm = edge_tts.Communicate(
        text=text,
        voice=voice,
        pitch=pitch_str,
        rate=rate_str,
        boundary="WordBoundary"
    )

    audio_bytes = bytearray()
    words_data = []
    submaker = edge_tts.SubMaker()

    async for chunk in comm.stream():
        chunk_type = chunk.get("type")
        if chunk_type == "audio":
            audio_bytes.extend(chunk.get("data", b""))
        elif chunk_type == "WordBoundary":
            submaker.feed(chunk)
            
            # offset and duration are in 100-nanosecond ticks (10,000,000 ticks = 1 sec)
            offset_ticks = chunk.get("offset", 0)
            duration_ticks = chunk.get("duration", 0)
            word_text = chunk.get("text", "")

            start_sec = offset_ticks / 10_000_000.0
            duration_sec = duration_ticks / 10_000_000.0
            end_sec = start_sec + duration_sec

            words_data.append({
                "index": len(words_data),
                "word": word_text,
                "start_ms": int(round(start_sec * 1000)),
                "end_ms": int(round(end_sec * 1000)),
                "start_sec": round(start_sec, 3),
                "end_sec": round(end_sec, 3),
                "duration_sec": round(duration_sec, 3)
            })

    # Write output MP3 file
    output_audio.write_bytes(audio_bytes)

    total_duration_sec = words_data[-1]["end_sec"] if words_data else 0.0

    # Write SRT if requested or auto-locate next to audio
    if output_srt is None:
        output_srt = output_audio.with_suffix(".srt")
    else:
        output_srt = Path(output_srt).resolve()
    
    output_srt.parent.mkdir(parents=True, exist_ok=True)
    output_srt.write_text(submaker.get_srt(), encoding="utf-8")

    # Group words into sentence clusters based on punctuation
    sentences = []
    current_sentence_words = []
    punctuation_marks = {"।", ".", "?", "!", ";", "\n"}

    for w in words_data:
        current_sentence_words.append(w)
        if any(w["word"].endswith(p) for p in punctuation_marks):
            sentences.append({
                "sentence": " ".join([item["word"] for item in current_sentence_words]),
                "start_sec": current_sentence_words[0]["start_sec"],
                "end_sec": current_sentence_words[-1]["end_sec"],
                "words": list(current_sentence_words)
            })
            current_sentence_words = []

    if current_sentence_words:
        sentences.append({
            "sentence": " ".join([item["word"] for item in current_sentence_words]),
            "start_sec": current_sentence_words[0]["start_sec"],
            "end_sec": current_sentence_words[-1]["end_sec"],
            "words": list(current_sentence_words)
        })

    # Prepare words JSON structure for Remotion
    metadata = {
        "text": text,
        "persona": persona,
        "persona_name": PERSONAS.get(persona, {}).get("name", persona),
        "emotion": emotion,
        "voice": voice,
        "pitch": pitch_str,
        "rate": rate_str,
        "audio_file": str(output_audio),
        "srt_file": str(output_srt),
        "duration_sec": total_duration_sec,
        "word_count": len(words_data),
        "words": words_data,
        "sentences": sentences
    }

    if output_words_json is None:
        output_words_json = output_audio.with_suffix(".words.json")
    else:
        output_words_json = Path(output_words_json).resolve()

    output_words_json.parent.mkdir(parents=True, exist_ok=True)
    output_words_json.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")

    return metadata


def main():
    parser = argparse.ArgumentParser(description="Edge-TTS Character & Emotion Voice Engine for Remotion Studio")
    parser.add_argument("-t", "--text", help="Text to speak")
    parser.add_argument("-f", "--file", help="Text file to read")
    parser.add_argument("-p", "--persona", choices=list(PERSONAS.keys()), default="narrator",
                        help="Character preset (child, grandpa, grandma, young_woman, narrator, etc.)")
    parser.add_argument("-e", "--emotion", choices=list(EMOTIONS.keys()), default="neutral",
                        help="Emotion modifier (neutral, excited, sad, suspense, calm)")
    parser.add_argument("-o", "--output", default="out/voice.mp3", help="Output MP3 path")
    parser.add_argument("--srt", default=None, help="Output SRT subtitle path")
    parser.add_argument("--json", default=None, help="Output word timing JSON path")
    parser.add_argument("--list-personas", action="store_true", help="List all available personas")
    parser.add_argument("--list-emotions", action="store_true", help="List all available emotions")

    args = parser.parse_args()

    if args.list_personas:
        print("\n=== Available Voice Personas ===")
        for key, val in PERSONAS.items():
            print(f"• {key:14} : {val['name']} (Voice: {val['voice']}, Pitch: {val['pitch_offset']:+d}Hz, Rate: {val['rate_offset']:+d}%)")
        print()
        return

    if args.list_emotions:
        print("\n=== Available Emotions ===")
        for key, val in EMOTIONS.items():
            print(f"• {key:10} : {val['desc']} (Pitch: {val['pitch_delta']:+d}Hz, Rate: {val['rate_delta']:+d}%)")
        print()
        return

    text = args.text
    if args.file:
        file_path = Path(args.file)
        if not file_path.exists():
            print(f"ERROR: File not found: {file_path}", file=sys.stderr)
            sys.exit(1)
        text = file_path.read_text(encoding="utf-8").strip()

    if not text:
        parser.print_help()
        sys.exit(1)

    print(f"🎙 Generating voice with Persona: '{args.persona}' | Emotion: '{args.emotion}'...")
    meta = asyncio.run(generate_voice(
        text=text,
        output_audio=args.output,
        persona=args.persona,
        emotion=args.emotion,
        output_srt=args.srt,
        output_words_json=args.json
    ))

    print(f"✓ Audio saved : {meta['audio_file']} ({meta['duration_sec']}s)")
    print(f"✓ SRT Subtitle: {meta['srt_file']}")
    print(f"✓ Words Timing: {meta['audio_file'].replace('.mp3', '.words.json')} ({meta['word_count']} words)")


if __name__ == "__main__":
    main()
