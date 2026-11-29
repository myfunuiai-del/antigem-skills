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

# Comprehensive Bengali Conversational Pronunciation Map
# Appends 'o' (ও-কার) to verbs for natural TTS audio flow; strictly excludes consonant-ending nouns/adjectives.
BENGALI_PRONUNCIATION_MAP = {
    # 1. আদেশ / অনুরোধ / নির্দেশ / কথ্য ক্রিয়ামূল (Imperative / Root Conversational)
    r'\bদেখ\b': 'দেখো', r'\bবল\b': 'বলো', r'\bচল\b': 'চলো', r'\bকর\b': 'করো',
    r'\bশোন\b': 'শোনো', r'\bধর\b': 'ধরো', r'\bনে\b': 'নেও', r'\bদে\b': 'দেও',
    r'\bখা\b': 'খাও', r'\bযা\b': 'যাও', r'\bশো\b': 'শোও', r'\bবোঝ\b': 'বোঝো',
    r'\bভাব\b': 'ভাবো', r'\bখোজ\b': 'খোঁজো', r'\bখোঁজ\b': 'খোঁজো', r'\bমান\b': 'মানো',
    r'\bজান\b': 'জানো', r'\bশেখ\b': 'শেখো', r'\bলেখ\b': 'লেখো', r'\bবস\b': 'বসো',
    r'\bওঠ\b': 'ওঠো', r'\bহ\b': 'হও', r'\bর\b': 'রও', r'\bথাক\b': 'থাকো',
    r'\bডাক\b': 'ডাকো', r'\bভাগ\b': 'ভাগো', r'\bমার\b': 'মারো', r'\bকাট\b': 'কাটো',
    r'\bফেল\b': 'ফেলো', r'\bতোল\b': 'তোলো', r'\bখোল\b': 'খোলো', r'\bবাঁধ\b': 'বাঁধো',
    r'\bছাড়\b': 'ছাড়ো', r'\bরাখ\b': 'রাখো',

    # 2. অতীত নিত্যবৃত্ত / ঘটমান কথ্য রূপ (-ত -> -তো)
    r'\bলাগত\b': 'লাগতো', r'\bকরত\b': 'করতো', r'\bবলত\b': 'বলতো', r'\bশুনত\b': 'শুনতো',
    r'\bচলত\b': 'চলতো', r'\bহত\b': 'হতো', r'\bযেত\b': 'যেতো', r'\bথাকত\b': 'থাকতো',
    r'\bআসত\b': 'আসতো', r'\bদিত\b': 'দিতো', r'\bনিত\b': 'নিতো', r'\bখেলত\b': 'খেলতো',
    r'\bপড়ত\b': 'পড়তো', r'\bলিখত\b': 'লিখতো', r'\bদেখত\b': 'দেখতো', r'\bজানত\b': 'জানতো',
    r'\bমানত\b': 'মানতো', r'\bবুঝত\b': 'বুঝতো', r'\bভাবত\b': 'ভাবতো', r'\bখুঁজত\b': 'খুঁজতো',
    r'\bবসত\b': 'বসতো', r'\bউঠত\b': 'উঠতো', r'\bডাকত\b': 'ডাকতো', r'\bমারত\b': 'মারতো',
    r'\bকাটত\b': 'কাটতো', r'\bফেলত\b': 'ফেলতো', r'\bতুলত\b': 'তুলতো', r'\bখুলত\b': 'খুলতো',
    r'\bরাখত\b': 'রাখতো', r'\bছাড়ত\b': 'ছাড়তো', r'\bপারত\b': 'পারতো', r'\bচাইত\b': 'চাইতো',
    r'\bপৌঁছাত\b': 'পৌঁছাতো', r'\bপাঠাত\b': 'পাঠাতো', r'\bশিখত\b': 'শিখতো',

    # 3. উত্তম পুরুষ ভবিষ্যৎ কথ্য রূপ (-ব -> -বো)
    r'\bকরব\b': 'করবো', r'\bবলব\b': 'বলবো', r'\bচলব\b': 'চলবো', r'\bদেখব\b': 'দেখবো',
    r'\bযাব\b': 'যাবো', r'\bখাব\b': 'খাবো', r'\bনেব\b': 'নেবো', r'\bদেব\b': 'দেবো',
    r'\bথাকব\b': 'থাকবো', r'\bআসব\b': 'আসবো', r'\bশুনব\b': 'শুনবো', r'\bপড়ব\b': 'পড়বো',
    r'\bলিখব\b': 'লিখবো', r'\bখেলব\b': 'খেলবো', r'\bভাবব\b': 'ভাববো', r'\bজানব\b': 'জানবো',
    r'\bপারব\b': 'পারবো', r'\bহব\b': 'হবো', r'\bমারব\b': 'মারবো', r'\bরাখব\b': 'রাখবো',
    r'\bছাড়ব\b': 'ছাড়বো',
}


def normalize_bengali_phonetics(text: str) -> str:
    """Applies Bengali conversational 'o-kar' to verbs while preserving closed-syllable nouns."""
    normalized = text
    for pattern, replacement in BENGALI_PRONUNCIATION_MAP.items():
        normalized = re.sub(pattern, replacement, normalized)
    return normalized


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
