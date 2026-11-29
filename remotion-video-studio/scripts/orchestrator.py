#!/usr/bin/env python3
"""
orchestrator.py - Deterministic Multi-Tier Subagent Pipeline Orchestrator for Remotion Studio
Combines Method 1 (prompts-playbook.json) + Method 2 (Deterministic Python Execution & Disk Verification)
Zero dependencies (standard library only).
"""

import os
import sys
import json
import shutil
import argparse
from pathlib import Path

DEFAULT_PLAYBOOK = Path(__file__).resolve().parent.parent / "prompts-playbook.json"
if not DEFAULT_PLAYBOOK.exists():
    DEFAULT_PLAYBOOK = Path.home() / "remotion-studio" / "prompts-playbook.json"

STANDARD_DIRS = [
    "project",
    "assets/audio",
    "assets/audio/sfx_stems",
    "assets/chars",
    "assets/scenes",
    "assets/maps",
    "src",
    "qc",
    "export",
    "export/chunks"
]

def init_project(project_dir: Path):
    """Creates standard directory skeleton, initial assets-map.json, and ensures project-level SKILL.md."""
    project_dir = project_dir.expanduser().resolve()
    for rel in STANDARD_DIRS:
        (project_dir / rel).mkdir(parents=True, exist_ok=True)
    
    # Ensure project-level SKILL.md is present
    dest_skill = project_dir / "SKILL.md"
    skill_candidates = [
        Path.home() / "remotion-studio" / "SKILL.md",
        Path.home() / "antigem-skills" / "remotion-video-studio" / "SKILL.md",
        Path.home() / ".gemini" / "config" / "skills" / "remotion-video-studio" / "SKILL.md"
    ]
    for cand in skill_candidates:
        if cand.exists():
            shutil.copy2(cand, dest_skill)
            break

    map_file = project_dir / "project" / "assets-map.json"
    if not map_file.exists():
        initial_map = {
            "projectName": project_dir.name,
            "createdAt": "",
            "assets": {
                "audio": {},
                "chars": {},
                "scenes": {},
                "maps": {},
                "src": {},
                "qc": {},
                "export": {}
            },
            "status": "initialized"
        }
        map_file.write_text(json.dumps(initial_map, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"✓ Project initialized with complete directory skeleton and SKILL.md: {project_dir}")

def load_playbook(playbook_path: Path):
    if not playbook_path.exists():
        fallback = Path.home() / "remotion-studio" / "prompts-playbook.json"
        if fallback.exists():
            playbook_path = fallback
    if not playbook_path.exists():
        raise FileNotFoundError(f"Cannot find prompts-playbook.json at {playbook_path}")
    return json.loads(playbook_path.read_text(encoding="utf-8"))

def register_asset(project_dir: Path, asset_type: str, asset_id: str, file_rel_path: str):
    """Registers an asset in project/assets-map.json after verifying physical disk persistence."""
    project_dir = project_dir.resolve()
    full_path = project_dir / file_rel_path
    if not full_path.exists():
        print(f"ERROR: File does not exist on disk: {full_path}", file=sys.stderr)
        sys.exit(1)
    
    file_size = full_path.stat().st_size
    if file_size == 0:
        print(f"ERROR: File exists but is empty (0 bytes): {full_path}", file=sys.stderr)
        sys.exit(1)
    
    map_file = project_dir / "project" / "assets-map.json"
    if map_file.exists():
        data = json.loads(map_file.read_text(encoding="utf-8"))
    else:
        data = {"projectName": project_dir.name, "assets": {}}

    if "assets" not in data:
        data["assets"] = {}
    if asset_type not in data["assets"]:
        data["assets"][asset_type] = {}
        
    data["assets"][asset_type][asset_id] = {
        "path": file_rel_path,
        "size": file_size,
        "verified": True
    }
    
    map_file.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"✓ Registered [{asset_type}] {asset_id} -> {file_rel_path} ({file_size} bytes)")

def get_subagent_prompts(project_dir: Path, playbook_path: Path):
    """Reads storyboard.json and style-bible.json, generates exact prompt for every subagent."""
    project_dir = project_dir.resolve()
    playbook = load_playbook(playbook_path)
    
    storyboard_file = project_dir / "project" / "storyboard.json"
    scenes = []
    if storyboard_file.exists():
        try:
            sb = json.loads(storyboard_file.read_text(encoding="utf-8"))
            scenes = sb.get("scenes", [])
        except Exception:
            pass

    tasks = []

    # Worker 1A
    tasks.append({
        "worker": "Worker 1A (REA Blueprint)",
        "role": "REA & Pacing Blueprint Architect",
        "outputFile": "project/style-bible.json",
        "prompt": playbook.get("w1a_rea_pacing", {}).get("prompt", playbook.get("style", {}).get("prompt", ""))
    })

    # Worker 1B
    tasks.append({
        "worker": "Worker 1B (Viral Script)",
        "role": "Viral Hook & Script Writer",
        "outputFile": "project/script.md",
        "prompt": playbook.get("w1b_viral_script", {}).get("prompt", playbook.get("script", {}).get("prompt", ""))
    })

    # Worker 1C
    tasks.append({
        "worker": "Worker 1C (Voice & SRT)",
        "role": "Voice TTS & Subtitles Synchronizer",
        "outputFile": "assets/audio/voiceover.mp3 & assets/audio/subtitles.srt",
        "prompt": playbook.get("w1c_voice_srt", {}).get("prompt", "")
    })

    # Worker 1D
    tasks.append({
        "worker": "Worker 1D (Beat-Sync Storyboard)",
        "role": "Beat-Sync & DeadAir Architect",
        "outputFile": "project/storyboard.json",
        "prompt": playbook.get("w1d_beat_sync", {}).get("prompt", playbook.get("storyboard", {}).get("prompt", ""))
    })

    # Worker 2A (Characters)
    tasks.append({
        "worker": "Subagent 2A-1 (Lead Character)",
        "role": "Lead Character Bone-Rig Artist",
        "outputFile": "assets/chars/lead_char.svg",
        "prompt": playbook.get("w2a_char_rig", {}).get("prompt", "")
    })

    # Worker 2B (Per-Scene)
    if scenes:
        for idx, sc in enumerate(scenes, 1):
            sc_id = sc.get("sceneId", idx)
            tasks.append({
                "worker": f"Subagent 2B-S{sc_id} (Scene {sc_id})",
                "role": f"Scene {sc_id} Vector Environment Artist",
                "outputFile": f"assets/scenes/scene{sc_id}.svg",
                "sceneDetails": sc,
                "prompt": f"Read project/style-bible.json and create dedicated high-detail vector asset for Scene {sc_id} with 3 distinct depth groups (<g id=\"bg\">, <g id=\"mid\">, <g id=\"fg\">). Save to assets/scenes/scene{sc_id}.svg. Context: {sc.get('captionText', '')} (Frames {sc.get('startFrame', 0)}-{sc.get('endFrame', 0)})."
            })
    else:
        tasks.append({
            "worker": "Subagent 2B (Scene Environments Lead)",
            "role": "Scene Vector Lead",
            "outputFile": "assets/scenes/scene*.svg",
            "prompt": playbook.get("w2b_scene_art", {}).get("prompt", playbook.get("art", {}).get("prompt", ""))
        })

    # Subagent 3 (Motion & QC)
    tasks.append({
        "worker": "Worker 3A (Engine Assembler)",
        "role": "Engine & Scene Assembler",
        "outputFile": "src/scene.html",
        "prompt": playbook.get("w3a_engine_setup", {}).get("prompt", "")
    })
    tasks.append({
        "worker": "Worker 3B (Typography & Captions)",
        "role": "Bangla Typography & SRT Caption Engineer",
        "outputFile": "src/captions.js",
        "prompt": playbook.get("w3b_typography_captions", {}).get("prompt", "")
    })
    tasks.append({
        "worker": "Worker 3C (Frame-Pure Math)",
        "role": "Deterministic Animation Math Specialist",
        "outputFile": "src/animation_logic.js",
        "prompt": playbook.get("w3c_motion_math", {}).get("prompt", playbook.get("motion", {}).get("prompt", ""))
    })
    tasks.append({
        "worker": "Worker 3D (Still QC Inspector)",
        "role": "4-Point Still QC Inspector",
        "outputFile": "qc/still_*.png",
        "prompt": playbook.get("w3d_qc_stills", {}).get("prompt", playbook.get("qc_render", {}).get("prompt", ""))
    })

    # Subagent 4 (Live Player Hand-off & Audio Stems — ZERO AUTO RENDER)
    tasks.append({
        "worker": "Worker 4A (Live Player Hand-off)",
        "role": "Live Studio Player Handoff Lead",
        "outputFile": "http://127.0.0.1:4173/?openPlayer=1",
        "prompt": playbook.get("w4a_chunk_render", {}).get("prompt", "")
    })
    tasks.append({
        "worker": "Worker 4B (Audio Stems & SFX Master)",
        "role": "Sound Design & Stems Master",
        "outputFile": "project/bgm.mp3 & result/*_sfx_track.wav",
        "prompt": playbook.get("w4b_sfx_master", {}).get("prompt", playbook.get("sound", {}).get("prompt", ""))
    })
    tasks.append({
        "worker": "Worker 4C (Publish Pack)",
        "role": "Viral Packaging & CTR Strategist",
        "outputFile": "export/publish_pack.md",
        "prompt": playbook.get("w4c_publish_pack", {}).get("prompt", playbook.get("pack", {}).get("prompt", ""))
    })

    print(json.dumps(tasks, indent=2, ensure_ascii=False))

def verify_disk(project_dir: Path):
    """Verifies that all registered files exist on disk with non-zero size."""
    project_dir = project_dir.resolve()
    map_file = project_dir / "project" / "assets-map.json"
    if not map_file.exists():
        print(f"❌ assets-map.json not found in {project_dir / 'project'}")
        sys.exit(1)
        
    data = json.loads(map_file.read_text(encoding="utf-8"))
    assets = data.get("assets", {})
    all_ok = True
    total_checked = 0

    print(f"\n--- Disk Verification Report for: {project_dir.name} ---")
    for category, items in assets.items():
        if isinstance(items, dict):
            for item_id, item_info in items.items():
                rel_path = item_info.get("path") if isinstance(item_info, dict) else item_info
                full_path = project_dir / rel_path
                total_checked += 1
                if not full_path.exists():
                    print(f"  ❌ MISSING: [{category}] {item_id} -> {rel_path}")
                    all_ok = False
                elif full_path.stat().st_size == 0:
                    print(f"  ⚠️ EMPTY (0 bytes): [{category}] {item_id} -> {rel_path}")
                    all_ok = False
                else:
                    print(f"  ✓ PASS: [{category}] {item_id} -> {rel_path} ({full_path.stat().st_size} bytes)")

    if total_checked == 0:
        print("  (No assets registered yet)")
        return True
    elif all_ok:
        print(f"\n✓ ALL {total_checked} ASSETS VERIFIED ON DISK! Zero file loss.")
        return True
    else:
        print(f"\n❌ DISK VERIFICATION FAILED. Some files are missing or empty.")
        if __name__ == "__main__":
            sys.exit(1)
        return False

def main():
    parser = argparse.ArgumentParser(description="Deterministic Multi-Tier Subagent Orchestrator")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # init
    p_init = subparsers.add_parser("init", help="Initialize project directory skeleton")
    p_init.add_argument("project_dir", type=Path, help="Target project directory")

    # get-prompts
    p_prompts = subparsers.add_parser("get-prompts", help="Get exact prompt for all subagents based on storyboard.json")
    p_prompts.add_argument("project_dir", type=Path, help="Target project directory")
    p_prompts.add_argument("--playbook", type=Path, default=DEFAULT_PLAYBOOK, help="Path to prompts-playbook.json")

    # register-asset
    p_reg = subparsers.add_parser("register-asset", help="Register an asset in assets-map.json")
    p_reg.add_argument("project_dir", type=Path, help="Target project directory")
    p_reg.add_argument("--type", required=True, help="Category (audio, chars, scenes, maps, src, qc, export)")
    p_reg.add_argument("--id", required=True, help="Asset identifier")
    p_reg.add_argument("--path", required=True, help="Relative file path from project root")

    # verify-disk
    p_ver = subparsers.add_parser("verify-disk", help="Check physical existence and non-zero size of all registered assets")
    p_ver.add_argument("project_dir", type=Path, help="Target project directory")

    args = parser.parse_args()

    if args.command == "init":
        init_project(args.project_dir)
    elif args.command == "get-prompts":
        get_subagent_prompts(args.project_dir, args.playbook)
    elif args.command == "register-asset":
        register_asset(args.project_dir, args.type, args.id, args.path)
    elif args.command == "verify-disk":
        verify_disk(args.project_dir)

if __name__ == "__main__":
    main()
