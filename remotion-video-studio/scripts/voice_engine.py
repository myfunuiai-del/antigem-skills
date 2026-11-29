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

# Bengali Conversational Phonetics Normalization Maps
# Handles standard 'তুমি' conversational flow (append 'o-kar' to verbs)
# Context-Aware: In intimate 'তুই/তোরা' or dialect clauses (e.g. "এই শোন, তোর লাগব না"),
# root verbs like 'শোন', 'দেখ', 'বল' remain unmodified to preserve realistic raw slang!

IMPERATIVES_MAP = {
    'দেখ': 'দেখো', 'বল': 'বলো', 'চল': 'চলো', 'কর': 'করো',
    'শোন': 'শোনো', 'ধর': 'ধরো', 'খা': 'খাও', 'যা': 'যাও', 'শো': 'শোও',
    'নে': 'নেও', 'দে': 'দেও', 'বোঝ': 'বোঝো', 'ভাব': 'ভাবো',
    'খোজ': 'খোঁজো', 'খোঁজ': 'খোঁজো', 'মান': 'মানো', 'জান': 'জানো',
    'শেখ': 'শেখো', 'লেখ': 'লেখো', 'বস': 'বসো', 'ওঠ': 'ওঠো',
    'থাক': 'থাকো', 'ডাক': 'ডাকো', 'ভাগ': 'ভাগো', 'মার': 'মারো',
    'কাট': 'কাটো', 'ফেল': 'ফেলো', 'তোল': 'তোলো', 'খোল': 'খোলো',
    'বাঁধ': 'বাঁধো', 'ছাড়': 'ছাড়ো', 'রাখ': 'রাখো',
}

PAST_HABITUAL_MAP = {
    'লাগত': 'লাগতো', 'করত': 'করতো', 'বলত': 'বলতো', 'শুনত': 'শুনতো',
    'চলত': 'চলতো', 'হত': 'হতো', 'যেত': 'যেতো', 'থাকত': 'থাকতো',
    'আসত': 'আসতো', 'দিত': 'দিতো', 'নিত': 'নিতো', 'খেলত': 'খেলতো',
    'পড়ত': 'পড়তো', 'লিখত': 'লিখতো', 'দেখত': 'দেখতো', 'জানত': 'জানতো',
    'মানত': 'মানতো', 'বুঝত': 'বুঝতো', 'ভাবত': 'ভাবতো', 'খুঁজত': 'খুঁজতো',
    'বসত': 'বসতো', 'উঠত': 'উঠতো', 'ডাকত': 'ডাকতো', 'মারত': 'মারতো',
    'কাটত': 'কাটতো', 'ফেলত': 'ফেলতো', 'তুলত': 'তুলতো', 'খুলত': 'খুলতো',
    'রাখত': 'রাখতো', 'ছাড়ত': 'ছাড়তো', 'পারত': 'পারতো', 'চাইত': 'চাইতো',
    'পৌঁছাত': 'পৌঁছাতো', 'পাঠাত': 'পাঠাতো', 'শিখত': 'শিখতো',
}

FUTURE_MAP = {
    'করব': 'করবো', 'বলব': 'বলবো', 'চলব': 'চলবো', 'দেখব': 'দেখবো',
    'যাব': 'যাবো', 'খাব': 'খাবো', 'নেব': 'নেবো', 'দেব': 'দেবো',
    'থাকব': 'থাকবো', 'আসব': 'আসবো', 'শুনব': 'শুনবো', 'পড়ব': 'পড়বো',
    'লিখব': 'লিখবো', 'খেলব': 'খেলবো', 'ভাবব': 'ভাববো', 'জানব': 'জানবো',
    'পারব': 'পারবো', 'হব': 'হবো', 'মারব': 'মারবো', 'রাখব': 'রাখবো',
    'ছাড়ব': 'ছাড়বো',
}

TU_TOKARI_MARKERS = {
    'তুই', 'তোর', 'তোরে', 'তোকে', 'তোরা', 'তোদের',
    'আমাগো', 'তোগো', 'তারগো', 'আমারে', 'আমগো',
    'মামা', 'দোস্ত', 'শালা', 'হারামি', 'বেটা', 'শালার'
}

def normalize_bengali_phonetics(text: str) -> str:
    """
    Context-aware Bengali phonetics normalizer:
    1. Sentence-level split: Detects 'তুই / তোরা / আঞ্চলিক' (intimate/slang) context.
    2. In 'তুই' or dialect sentences (e.g. 'এই শোন, তোর ওই পিরিত আমাগো লাগব না'):
       - Preserves root verbs ('শোন', 'দেখ', 'বল', 'লাগব') for natural street tone.
       - Still applies universal past habitual ('করত' -> 'করতো').
    3. In standard narrative / 'তুমি' sentences:
       - Appends 'o-kar' to conversational imperatives and future forms.
    4. Closed-syllable nouns/adjectives ('শেষ', 'কাজ', 'দেশ', 'রাত') are 100% preserved.
    """
    import re
    chunks = re.split(r'([।!?\n]+)', text)
    result = []

    def replace_word(match, is_tu):
        word = match.group(0)
        # 1. Past habitual universal conversion
        if word in PAST_HABITUAL_MAP:
            return PAST_HABITUAL_MAP[word]
        # 2. In intimate tu-tokari or dialect mode, preserve raw roots and colloquial future
        if is_tu:
            return word
        # 3. Standard conversational conversions
        if word in IMPERATIVES_MAP:
            return IMPERATIVES_MAP[word]
        if word in FUTURE_MAP:
            return FUTURE_MAP[word]
        return word

    for chunk in chunks:
        words_in_chunk = set(re.findall(r'[\u0980-\u09FF]+', chunk))
        is_tu = bool(words_in_chunk & TU_TOKARI_MARKERS)
        chunk = re.sub(r'[\u0980-\u09FF]+', lambda m: replace_word(m, is_tu), chunk)
        result.append(chunk)

    return ''.join(result)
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


def fix_srt_phonetics(srt_path: str | Path, out_path: str | Path | None = None) -> str:
    """
    Reads an existing SRT file, applies Bengali conversational 'o-kar' phonetic rules
    to the subtitle text lines while keeping timestamps and sequence indices 100% untouched.
    """
    srt_path = Path(srt_path).resolve()
    if not srt_path.exists():
        raise FileNotFoundError(f"SRT file not found: {srt_path}")

    content = srt_path.read_text(encoding="utf-8")
    blocks = content.strip().split("\n\n")
    fixed_blocks = []
    extracted_texts = []

    for b in blocks:
        lines = b.strip().split("\n")
        if len(lines) >= 3:
            seq = lines[0]
            timing = lines[1]
            text_part = "\n".join(lines[2:])
            normalized_text = normalize_bengali_phonetics(text_part)
            fixed_blocks.append(f"{seq}\n{timing}\n{normalized_text}")
            extracted_texts.append(normalized_text)
        else:
            fixed_blocks.append(b)

    fixed_srt = "\n\n".join(fixed_blocks) + "\n"
    target_out = Path(out_path).resolve() if out_path else srt_path
    target_out.parent.mkdir(parents=True, exist_ok=True)
    target_out.write_text(fixed_srt, encoding="utf-8")
    return " ".join(extracted_texts)


def main():
    parser = argparse.ArgumentParser(description="Edge-TTS Character & Emotion Voice Engine for Remotion Studio")
    parser.add_argument("-t", "--text", help="Text to speak")
    parser.add_argument("-f", "--file", help="Text file to read")
    parser.add_argument("--from-srt", help="Read dialogue directly from an existing .srt file (fixes phonetics & synthesizes voice)")
    parser.add_argument("--fix-srt-only", help="Fix phonetics in an existing SRT file without generating audio")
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

    if args.fix_srt_only:
        print(f"🔧 Normalizing Bengali phonetics in SRT: {args.fix_srt_only}...")
        fix_srt_phonetics(args.fix_srt_only, args.srt or args.fix_srt_only)
        print(f"✓ Fixed SRT saved: {args.srt or args.fix_srt_only}")
        return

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
    if args.from_srt:
        srt_p = Path(args.from_srt)
        print(f"📄 Reading and normalizing script from SRT: {srt_p}...")
        text = fix_srt_phonetics(srt_p, args.srt or srt_p)
    elif args.file:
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
