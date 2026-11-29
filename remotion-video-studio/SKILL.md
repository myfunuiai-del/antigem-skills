---
name: remotion-video-studio
description: Render high-quality programmatic MP4 videos on Android/Termux using native @remotion/renderer + @remotion/cli (via glibc ld-linux wrapper, no proot) or the lightweight HTML/Puppeteer pipeline.
---

# Remotion Video Studio (Android / Termux)

Use this skill when the user wants to create or render programmatic videos using **Remotion (`@remotion/renderer`, `@remotion/cli`, React, CSS, SVG, Three.js)** on Android/Termux.

## Mandatory Feasibility Gate (Read First!)
Before writing any code or starting any scene:
1. **Verify exact feasibility:** Check whether the user's *exact* requirement (visual fidelity, characters, custom architecture, platform/hardware limits, or available `.glb` assets in `glb-list.json` / Poly Pizza) is genuinely achievable.
2. **Stop if impossible:** If the exact request cannot be achieved (e.g., recreating a detailed human illustration 1:1 with Three.js primitives), **STOP immediately** before writing any code. Never generate fake, placeholder, or low-fidelity approximations.
3. **Explain & Propose Real Alternatives:** Directly state what cannot be done and why, then offer the realistic alternative(s) that actually achieve their goal (e.g., 2.5D parallax/layer animation from their image, or sourcing real `.glb` models).

## Architecture (Native `@remotion/renderer` on Android — No PRoot!)
By default, `@remotion/renderer` throws `Error: Unsupported OS: android, architecture: arm64` because it tries to auto-resolve a compositor npm package and download Linux `chrome-headless-shell`.
This setup bypasses both cleanly and runs **real `@remotion/renderer` natively with parallel rendering**:
- **Workspace:** `$HOME/remotion-studio` (avoids `/storage/emulated/0` FUSE symlink errors)
- **Compositor Binaries:** `@remotion/compositor-linux-arm64-gnu` unpacked to `$HOME/remotion-studio/binaries-gnu/`, wrapped in `$HOME/remotion-studio/binaries/{remotion,ffmpeg,ffprobe}` via Termux's `glibc-runner` dynamic linker (`ld-linux-aarch64.so.1` with `unset LD_PRELOAD` and quoted `"$@"`).
- **Remotion Config (`remotion.config.ts`):**
  - `Config.setBrowserExecutable('$PREFIX/bin/chromium-browser')`
  - `Config.setChromeMode('chrome-for-testing')` (uses `--headless=new` for modern Chromium)
  - `Config.setBinariesDirectory('$HOME/remotion-studio/binaries')`
  - `Config.setChromiumOpenGlRenderer('swangle')`
  - **Termux Speed Tuning:** `imageFormat: 'jpeg'` (`quality: 90`), `x264Preset: 'veryfast'`, `concurrency: 4`, `devtool: false`, and `TermuxWebpackCacheFixPlugin` (fixes Android `/data/user/0` `EACCES` snapshot error so Webpack persistent cache works and halves warm bundle time; use `remotion bundle src/index.ts --out-dir=build` + `remotion render build ...` for 0s bundling on repeat/data-only renders).

## One-Command Setup (If Not Installed)
```bash
curl -fsSL https://raw.githubusercontent.com/myfunuiai-del/antigem-skills/main/remotion-video-studio/install.sh | bash
```
Or locally:
```bash
bash /data/user/0/ai.antigem/files/home/.gemini/config/skills/remotion-video-studio/install.sh
```

## Rendering Videos

### Mode 1 (Recommended): Official `@remotion/renderer` & Remotion CLI
1. Edit React/TSX compositions in `$HOME/remotion-studio/src/` (`index.ts`, `Root.tsx`, `TestVideo.tsx`).
2. Render with Remotion CLI (zero extra flags needed thanks to `remotion.config.ts`):
```bash
cd "$HOME/remotion-studio"
./node_modules/.bin/remotion compositions src/index.ts
./node_modules/.bin/remotion render src/index.ts TestVideo out/output.mp4
```
3. Or render programmatically using `@remotion/renderer` + `@remotion/bundler`:
```bash
cd "$HOME/remotion-studio" && node render-remotion.mjs TestVideo out/output.mp4
```

### Mode 2 (Lightweight Fallback): Direct HTML + Puppeteer + FFmpeg
1. Edit `$HOME/remotion-studio/src/scene.html` (frame-pure via `window.setFrame(frame)`, and always expose `window.TOTAL_FRAMES` & `window.FPS`, no CSS `@keyframes`/`transition`).
   - **Bangla Font (Offline Pre-Installed):** Use `HindSiliguriFixed-{Light,Regular,Medium,SemiBold,Bold}.ttf` from `../fonts/` (also in `~/.local/share/fonts/`) and `await document.fonts.ready`.
2. Run:
```bash
cd "$HOME/remotion-studio" && node render.mjs
```

## Core Motion Logic & Kinetic Modules (Zero-Dependency & Context-Aware)
Located at `animation-assets/modules/` (deployed directly to `$HOME/remotion-studio/animation-assets/modules/`):
- **`bm-typography.js`:** Kinetic bracket parser. In scripts, write `[গুরুত্বপূর্ণ শব্দ]` — the engine automatically renders spring scale pops, accent colors, soft glow, and dynamic SVG hand-drawn scribbles/underlines without writing raw CSS animations.
- **`camera-shake.js`:** Physics-based spring-dampened oscillation matrix ($D(t) = A \cdot e^{-\lambda t} \cos(\omega t)$). Triggers on sound hits / beat drops for realistic impact feedback.
- **`device-mockup.js`:** CSS 3D hardware bezels (Phone / Laptop / Browser) with 3D tilt, internal auto-scroll, and 3D card lift (`crop & lift`).
- **Context Filtering Rule:** Only trigger kinetic text/camera shake when the narrative context demands it (action/impact/promo). Keep calm in emotional/nature scenes.
- **Interactive Visualizer:** Accessible live via `http://127.0.0.1:4173/modules-preview.html`.


## Project Workspace & Asset Container Rule (Mandatory Standard)
Whenever creating or processing a video project, ALWAYS isolate everything into a dedicated project folder:
- **Project Path:** `$HOME/remotion-studio/projects/<project-slug>/`
- **Standard Folder Hierarchy:**
  - `SKILL.md`: Mandatory local copy of this execution protocol.
  - `project/`: `style-bible.json`, `script.md`, `storyboard.json`, `assets-map.json`, `handoff.json`.
  - `assets/`: `audio/` (voiceover, srt, bgm, sfx), `chars/` (bone-rigged SVGs), `scenes/` (`scene1.svg`..`sceneN.svg`), `maps/`.
  - `src/`: `scene.html`, `config.js`, `captions.js`, `animation_logic.js`.
  - `qc/`: `still_1_hook.png`, `still_2_mid.png`, `still_3_caption.png`, `still_4_end.png`.
  - `export/`: `output_final.mp4`, `publish_pack.md`, `chunks/`.
- **System Sync:** Files required by studio runtime (`src/scene.html`, `rigs/`, `animation-assets/`) will be copied automatically as per execution rules.
- **Completion Output:** At the end of every workflow, ALWAYS provide clickable markdown links (`file://`) to both the project container directory and the exported `.mp4` file.

## Strict Execution Protocol & 4-Phase Stop-Gates (MANDATORY FOR ALL AGENTS)

> [!CAUTION]
> **NEGATIVE CONSTRAINTS (ZERO SHORTCUT TOLERANCE):**
> 1. The Executive Director is strictly FORBIDDEN from generating SVG art, writing full animation code, or rendering video inside its own main context. Doing so causes token exhaustion, truncated code, and visual bugs.
> 2. The Director MUST delegate work to the 4 specialized Subagents and their micro-workers.
> 3. Each phase has a HARD STOP-GATE. The agent MUST NOT proceed to the next phase without verifying physical disk persistence via `orchestrator.py`.
> 4. Rendering `output.mp4` without first showing 4 QC stills (`qc/still_*.png`) to the user is a CRITICAL VIOLATION.

### Phase 1: Script, Audio & Rhythm Lead (Lead Producer)
- **Worker 1A (REA Blueprint):** Extracts narrative pacing, tension curve, and camera rhythm into `project/style-bible.json`. (STRICT: If user specifies another visual style, REA is for pacing ONLY; do not copy visuals!).
- **Worker 1B (Viral Script):** Runs `yt-viral` (swipe.py) on YouTube for 2x+ outliers. If topic is broad, presents 2-3 data-driven angle options. Scores hooks via `hookscore.py` (21 hook formulas) and saves `project/script.md`. **Bengali Phonetics Mandate:** Conversational verbs MUST use final 'ো' (ও-কার) e.g., দেখো, বলো, চলো, করতো, যেতো, হতো, লাগতো, করবো, যাবো, ভাববো; nouns/adjectives (e.g., শেষ, কাজ, দেশ, রাত, পথ) strictly preserved without ও-কার.
- **Worker 1C (Voice & SRT - Pre-SRT Mandate):** If synthesizing voice via Edge-TTS, Worker 1C MUST generate and phonetically normalize `assets/audio/subtitles.srt` FIRST before synthesizing `assets/audio/voiceover.mp3`. The TTS engine consumes the pre-validated SRT/text directly (`python3 ~/remotion-studio/scripts/voice_engine.py --from-srt assets/audio/subtitles.srt --output assets/audio/voiceover.mp3`), ensuring zero audio/subtitle desync and 100% natural conversational Bengali cadence.
- **Worker 1D (Beat-Sync Storyboard):** Uses `deadair.py` + BPM alignment to generate frame-pure `project/storyboard.json`.
- **STOP-GATE 1:** Confirm `script.md` and `storyboard.json` are saved to disk. Present summary to user. Wait for confirmation before Phase 2.

### Phase 2: Art & Asset Coordinator (Zero Missing Scenes)
- Subagent 2 reads `project/storyboard.json`.
- **Worker 2A (Characters):** Spawns dedicated subagent per main character (`Subagent 2A-1` for Lead, `2A-2` for Supporting) -> saves animatable SVGs with bone groups (`<g id="...">`) and mouth phonemes to `assets/chars/`.
- **Worker 2B (Scenes):** Spawns a dedicated subagent for EVERY scene in `storyboard.json` (`Subagent 2B-S1` for Scene 1, `2B-S2` for Scene 2... `2B-SN` for Scene N) -> saves high-detail 3-layer SVGs (`<g id="bg">`, `<g id="mid">`, `<g id="fg">`) to `assets/scenes/scene[ID].svg`.
- **Worker 2C (Maps):** Real GeoJSON/Wikimedia SVG paths to `assets/maps/` (no AI hallucinations).
- **Disk Registration:** Subagent 2 registers each asset via `python3 ~/remotion-studio/scripts/orchestrator.py register-asset <project-dir> --type <type> --id <id> --path <rel_path>`.
- **STOP-GATE 2:** Run `python3 ~/remotion-studio/scripts/orchestrator.py verify-disk <project-dir>`. If any scene is missing or 0 bytes, HALT and fix.

### Phase 3: 3D Three.js PBR & Template Reuse (No 4-Point PNG Still Loop)
- **Single-Chat Execution:** Do NOT spawn per-scene or per-character subagents. Execute cleanly in one chat.
- **Story Refinement Gate:** Refine/polish the story hook & pacing first and show to user for approval BEFORE generating voiceover or scenes.
- **3D & Template Priority:** Prefer **Three.js PBR** (GLSL sky, lighting, shadows, color grading) and reuse pre-built assets from `~/remotion-studio/animation-assets/threejs-templates/`, `ricks-clip/`, and `remotion-templates/templates/` (bundled via `node ~/remotion-studio/scripts/tsx-to-html.mjs <input.tsx> <output.html>`).
- **Live Player QC:** Skip slow 4-point PNG still rendering—wire `src/scene.html` with `HindSiliguriFixed` and `window.setFrame(frame)` so the user inspects directly in the Live Studio Player.

### Phase 4: Audio Stems, Viral Pack & Live Studio Player Hand-off (STRICT ZERO AUTO-RENDER)
- **STRICT ZERO-AUTO-RENDER RULE:** Do NOT automatically render full MP4 video files during agent execution! Rendering consumes heavy compute and overheats Android devices. Video rendering is strictly triggered by the user from the Live Studio Player or explicit command.
- **Worker 4A (Live Player Hand-off):** Prepares audio stems and verifies `src/scene.html` runs smoothly at full 60fps for live web playback.
- **Worker 4B (Audio Stems & SFX Master):** Uses `real-sfx` with `--voice-safe --duck --snap-beats --target-lufs -14` to master audio stems (`project/voice_master.mp3`, `project/bgm.mp3`, `result/*_sfx_track.wav`) for real-time mix balancing & solo toggling in the player.
- **Worker 4C (Viral Packaging):** Generates `export/publish_pack.md` (Shorts seamless loop & viral hook, or 16:9 title/thumb pairs + chapters).
- **Final Verification & Live Player Link:** Runs `python3 ~/remotion-studio/scripts/orchestrator.py verify-disk <project-dir>`. Delivers direct clickable Live Studio Player inspection link: `http://127.0.0.1:4173/?project=<project-slug>&openPlayer=1` along with clickable `file://` links to artifacts. Explicitly instructs the user to review audio balance, safe zones, and frame scrubbing before rendering.
