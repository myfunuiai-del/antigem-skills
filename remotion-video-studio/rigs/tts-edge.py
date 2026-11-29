#!/usr/bin/env python3
"""
Edge-TTS IPv4 Helper for Termux/Android

Forces IPv4 (socket.AF_INET) in aiohttp so edge-tts connects reliably to
speech.platform.bing.com without mobile IPv6 ConnectionResetError [Errno 104].

Usage:
  python3 tts-edge.py --text "হ্যালো বন্ধুরা!" --out voice.mp3 [--voice bn-BD-NabanitaNeural] [--rate +0%] [--pitch +0Hz]
"""
import argparse
import asyncio
import json
import os
import socket
import subprocess
import sys

import aiohttp
import edge_tts
import re

# Bengali Conversational Phonetics Normalization Maps
# Handles standard 'তুমি' conversational flow (append 'o-kar' to verbs)
# Context-Aware: In intimate 'তুই/তোরা' or dialect clauses (e.g. "এই শোন, তোর ওই পিরিত আমাগো লাগব না"),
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
    chunks = re.split(r'([।!?\n]+)', text)
    result = []

    def replace_word(match, is_tu):
        word = match.group(0)
        if word in PAST_HABITUAL_MAP:
            return PAST_HABITUAL_MAP[word]
        if is_tu:
            return word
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


# Force IPv4 on Termux/mobile networks where Bing WSS IPv6 resets connections
_orig_tcp_init = aiohttp.TCPConnector.__init__


def _ipv4_tcp_init(self, *args, **kwargs):
    kwargs.setdefault("family", socket.AF_INET)
    return _orig_tcp_init(self, *args, **kwargs)


aiohttp.TCPConnector.__init__ = _ipv4_tcp_init


async def synthesize(text: str, out_path: str, voice: str, rate: str, pitch: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    clean_text = normalize_bengali_phonetics(text)
    comm = edge_tts.Communicate(text=clean_text, voice=voice, rate=rate, pitch=pitch)
    await comm.save(out_path)


def probe_duration(path: str):
    try:
        out = subprocess.check_output(
            [
                "ffprobe", "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                path,
            ],
            text=True,
        ).strip()
        return round(float(out), 3)
    except Exception:
        return None


def main():
    p = argparse.ArgumentParser(description="Termux IPv4-safe Edge-TTS voice generator")
    p.add_argument("--text", required=True, help="Text to synthesize")
    p.add_argument("--out", required=True, help="Output audio path (.mp3)")
    p.add_argument("--voice", default="bn-BD-NabanitaNeural", help="Edge TTS voice name")
    p.add_argument("--rate", default="+0%", help="Speaking rate, e.g. +10%% or -5%%")
    p.add_argument("--pitch", default="+0Hz", help="Voice pitch offset, e.g. +2Hz")
    args = p.parse_args()

    asyncio.run(synthesize(args.text, args.out, args.voice, args.rate, args.pitch))
    size_bytes = os.path.getsize(args.out)
    duration = probe_duration(args.out)
    print(json.dumps({
        "ok": True,
        "out": os.path.abspath(args.out),
        "voice": args.voice,
        "duration": duration,
        "sizeBytes": size_bytes,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
