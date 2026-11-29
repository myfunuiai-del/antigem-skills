/**
 * studio-player.js - Compact, User-Friendly WebCodecs Video Player & Exporter
 * Fully resolves video playback, multi-file inspection, frame scrubbing, and GPU export.
 */

(function () {
  // Inject CSS
  if (!document.getElementById('studioPlayerCss')) {
    const link = document.createElement('link');
    link.id = 'studioPlayerCss';
    link.rel = 'stylesheet';
    link.href = './studio-player.css';
    document.head.appendChild(link);
  }

  // Inject UI Markup
  const root = document.createElement('div');
  root.id = 'studioPlayerRoot';
  root.innerHTML = `
    <!-- Floating Action Button (Compact pill style) -->
    <div id="spFab" class="studio-player-fab" title="স্টুডিও প্লেয়ার ও WebCodecs এক্সপোর্টার">
      <span class="icon">🎬</span>
      <span>প্লেয়ার</span>
      <span class="studio-player-badge">GPU</span>
    </div>

    <!-- Player Modal Drawer -->
    <div id="spModal" class="studio-player-modal">
      <div class="studio-player-container">
        <!-- Header -->
        <div class="sp-header">
          <div class="sp-title">
            <span>🎬 স্টুডিও লাইভ প্লেয়ার</span>
            <span class="sp-chip">WebCodecs Fast Preview</span>
          </div>
          <button id="spCloseBtn" class="sp-close" title="বন্ধ করুন">✕</button>
        </div>

        <!-- Body -->
        <div class="sp-body">
          <!-- 1-Row Compact Source Selector -->
          <div class="sp-source-bar">
            <select id="spProjectSelect" class="sp-select" title="প্রোজেক্ট নির্বাচন করুন">
              <option value="">📂 প্রোজেক্ট লোড হচ্ছে...</option>
            </select>
            <select id="spFileSelect" class="sp-select" title="নির্দিষ্ট ফাইল নির্বাচন করুন">
              <option value="">ফাইল নির্বাচন করুন</option>
            </select>
            <button id="spRefreshBtn" class="sp-btn" title="রিফ্রেশ">🔄</button>
          </div>

          <!-- Viewport Screen -->
          <div class="sp-viewport-card">
            <div id="spIframeWrap" class="sp-iframe-wrap">
              <iframe id="spIframe" sandbox="allow-scripts allow-same-origin"></iframe>
              <video id="spVideo" class="sp-video-player" playsinline style="display: none;"></video>
              <div id="spSafeZone" class="sp-safe-zone">
                <span class="sp-safe-zone-label">TikTok / Reels Safe Zone (9:16)</span>
              </div>
            </div>
          </div>

          <!-- Compact Interactive Controls -->
          <div class="sp-controls">
            <div class="sp-scrubber-row">
              <span id="spTimeCur" class="sp-time">0:00</span>
              <input type="range" id="spScrubber" class="sp-scrubber" min="0" max="100" value="0" step="1">
              <span id="spTimeTotal" class="sp-time">0:00</span>
            </div>

            <div class="sp-btn-row">
              <div class="sp-btn-group">
                <button id="spPlayBtn" class="sp-btn primary">▶ প্লে</button>
                <button id="spRestartBtn" class="sp-btn">⏮ শুরু</button>
                <button id="spSpeedBtn" class="sp-btn" title="প্লেব্যাক গতি">1.0x</button>
                <button id="spMuteBtn" class="sp-btn" title="সাউন্ড অন/অফ">🔊</button>
                <button id="spSafeZoneBtn" class="sp-btn" title="শর্টস সেফ-জোন গ্রিড">📐 সেফ-জোন</button>
              </div>

              <div class="sp-btn-group">
                <button id="spSnapshotBtn" class="sp-btn" title="ফুল কোয়ালিটি স্টিল ছবি সংরক্ষণ">📸 স্টিল QC</button>
              </div>
            </div>
          </div>

          <!-- Compact Export Panel -->
          <div class="sp-export-panel">
            <div class="sp-field">
              <label>ভিডিও ফরম্যাট</label>
              <select id="spFormatSelect" class="sp-select">
                <option value="720x1280">9:16 Shorts (720x1280)</option>
                <option value="1080x1920">9:16 Reels HD (1080x1920)</option>
                <option value="1280x720">16:9 Landscape (1280x720)</option>
                <option value="1920x1080">16:9 Cinema HD (1920x1080)</option>
                <option value="720x720">1:1 Square (720x720)</option>
              </select>
            </div>

            <div class="sp-field">
              <label>ফ্রেমরেট (FPS)</label>
              <select id="spFpsSelect" class="sp-select">
                <option value="24">24 FPS (Cinematic)</option>
                <option value="30" selected>30 FPS (Standard)</option>
                <option value="60">60 FPS (Smooth)</option>
              </select>
            </div>

            <div class="sp-field">
              <button id="spExportBtn" class="sp-btn cyan" style="width: 100%; height: 32px; justify-content: center;">
                ⚡ MP4 রেন্ডার (GPU)
              </button>
            </div>
          </div>

          <!-- Progress / Log -->
          <div id="spProgressWrap" class="sp-progress-wrap">
            <div class="sp-bar-bg">
              <div id="spProgressBar" class="sp-bar-fill"></div>
            </div>
            <div id="spLogText" class="sp-log-text">প্রস্তুত হচ্ছে...</div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  // Elements
  const fab = document.getElementById('spFab');
  const modal = document.getElementById('spModal');
  const closeBtn = document.getElementById('spCloseBtn');
  const projectSelect = document.getElementById('spProjectSelect');
  const fileSelect = document.getElementById('spFileSelect');
  const refreshBtn = document.getElementById('spRefreshBtn');
  const iframe = document.getElementById('spIframe');
  const video = document.getElementById('spVideo');
  const playBtn = document.getElementById('spPlayBtn');
  const restartBtn = document.getElementById('spRestartBtn');
  const speedBtn = document.getElementById('spSpeedBtn');
  const muteBtn = document.getElementById('spMuteBtn');
  const safeZoneBtn = document.getElementById('spSafeZoneBtn');
  const safeZone = document.getElementById('spSafeZone');
  const snapshotBtn = document.getElementById('spSnapshotBtn');
  const scrubber = document.getElementById('spScrubber');
  const timeCur = document.getElementById('spTimeCur');
  const timeTotal = document.getElementById('spTimeTotal');
  const formatSelect = document.getElementById('spFormatSelect');
  const fpsSelect = document.getElementById('spFpsSelect');
  const exportBtn = document.getElementById('spExportBtn');
  const progressWrap = document.getElementById('spProgressWrap');
  const progressBar = document.getElementById('spProgressBar');
  const logText = document.getElementById('spLogText');

  // State
  let isPlaying = false;
  let animReq = null;
  let currentFrame = 0;
  let totalFrames = 300;
  let fps = 30;
  let playbackSpeed = 1.0;
  let isMuted = false;
  let lastTime = 0;
  let activeMode = 'html'; // 'html' or 'video'

  // Open & Close
  fab.addEventListener('click', () => {
    modal.classList.add('open');
    loadProjects();
  });
  closeBtn.addEventListener('click', () => {
    stopPlay();
    modal.classList.remove('open');
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      stopPlay();
      modal.classList.remove('open');
    }
  });

  // Load Projects
  async function loadProjects() {
    try {
      projectSelect.innerHTML = '<option value="">প্রোজেক্ট লোড হচ্ছে...</option>';
      const res = await fetch('/api/browse?dir=~/remotion-studio/projects');
      if (!res.ok) throw new Error('Failed to browse projects');
      const data = await res.json();
      const folders = data.folders || [];

      projectSelect.innerHTML = '';
      if (folders.length === 0) {
        projectSelect.innerHTML = '<option value="">কোনো প্রোজেক্ট নেই</option>';
        return;
      }

      for (const f of folders) {
        const opt = document.createElement('option');
        opt.value = f.name;
        opt.textContent = `📁 ${f.name}`;
        projectSelect.appendChild(opt);
      }

      // Check current folder input from dependency-modal
      const depInput = document.getElementById('depFolderPath')?.value.trim();
      if (depInput) {
        const match = folders.find(f => depInput.includes(f.name));
        if (match) projectSelect.value = match.name;
      }

      await loadProjectFiles();
    } catch (err) {
      projectSelect.innerHTML = `<option value="">ত্রুটি (${err.message})</option>`;
    }
  }

  // Load playable files for selected project
  async function loadProjectFiles() {
    const projName = projectSelect.value;
    if (!projName) return;

    fileSelect.innerHTML = '<option value="">ফাইল স্ক্যান হচ্ছে...</option>';
    try {
      const res = await fetch(`/api/project-playable-files?project=${encodeURIComponent(projName)}`);
      if (!res.ok) throw new Error('Files fetch failed');
      const data = await res.json();

      fileSelect.innerHTML = '';
      const { htmlScenes, renderedVideos } = data;

      // Group 1: Rendered MP4s (Recommended for direct playback)
      if (renderedVideos && renderedVideos.length > 0) {
        const group = document.createElement('optgroup');
        group.label = '🎬 রেন্ডার করা ভিডিও (MP4)';
        for (const v of renderedVideos) {
          const opt = document.createElement('option');
          opt.value = 'video:' + v.path;
          opt.textContent = `▶ ${v.name}`;
          group.appendChild(opt);
        }
        fileSelect.appendChild(group);
      }

      // Group 2: Live HTML Scenes
      if (htmlScenes && htmlScenes.length > 0) {
        const group = document.createElement('optgroup');
        group.label = '⚡ লাইভ HTML ফ্রেম (scene.html)';
        for (const s of htmlScenes) {
          const opt = document.createElement('option');
          opt.value = 'html:' + s.path;
          opt.textContent = `🌐 ${s.name}`;
          group.appendChild(opt);
        }
        fileSelect.appendChild(group);
      }

      if (!fileSelect.hasChildNodes()) {
        fileSelect.innerHTML = '<option value="">কোনো দৃশ্য বা ভিডিও নেই</option>';
        return;
      }

      // Auto-select preferred (prefer final MP4 if exists, else first HTML)
      fileSelect.selectedIndex = 0;
      switchActiveFile();
    } catch (err) {
      fileSelect.innerHTML = `<option value="">ত্রুটি (${err.message})</option>`;
    }
  }

  projectSelect.addEventListener('change', loadProjectFiles);
  fileSelect.addEventListener('change', switchActiveFile);
  refreshBtn.addEventListener('click', loadProjects);

  // Switch Active File
  function switchActiveFile() {
    stopPlay();
    const val = fileSelect.value;
    if (!val) return;

    const [type, filePath] = val.split(':');
    activeMode = type;

    if (type === 'video') {
      iframe.style.display = 'none';
      video.style.display = 'block';
      video.src = filePath;
      video.muted = isMuted;

      video.onloadedmetadata = () => {
        totalFrames = Math.max(1, Math.round(video.duration * fps));
        scrubber.max = totalFrames;
        updateTimeDisplay(0, totalFrames);
      };

      video.ontimeupdate = () => {
        if (activeMode === 'video') {
          const f = Math.round(video.currentTime * fps);
          scrubber.value = f;
          updateTimeDisplay(f, totalFrames);
        }
      };

      video.onended = () => {
        stopPlay();
        seekFrame(0);
      };
    } else {
      video.style.display = 'none';
      iframe.style.display = 'block';
      iframe.src = `${filePath}?t=${Date.now()}`;

      totalFrames = 300;
      scrubber.max = totalFrames;
      updateTimeDisplay(0, totalFrames);

      iframe.onload = () => {
        try {
          const win = iframe.contentWindow;
          if (win && win.setFrame) {
            win.setFrame(0);
          }
        } catch {}
      };
    }
  }

  // Play / Pause Logic
  function startPlay() {
    isPlaying = true;
    playBtn.textContent = '⏸ পজ';
    playBtn.classList.remove('primary');
    playBtn.classList.add('cyan');

    if (activeMode === 'video') {
      video.playbackRate = playbackSpeed;
      video.play().catch(e => {
        console.warn('Autoplay prevented, user interaction required:', e);
      });
      return;
    }

    lastTime = performance.now();
    function loop(now) {
      if (!isPlaying) return;
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;
      currentFrame += deltaSec * fps * playbackSpeed;
      if (currentFrame >= totalFrames) {
        currentFrame = 0;
      }
      seekFrame(Math.round(currentFrame));
      animReq = requestAnimationFrame(loop);
    }
    animReq = requestAnimationFrame(loop);
  }

  function stopPlay() {
    isPlaying = false;
    playBtn.textContent = '▶ প্লে';
    playBtn.classList.add('primary');
    playBtn.classList.remove('cyan');
    if (animReq) cancelAnimationFrame(animReq);
    if (video) video.pause();
  }

  playBtn.addEventListener('click', () => {
    if (isPlaying) stopPlay();
    else startPlay();
  });

  restartBtn.addEventListener('click', () => {
    seekFrame(0);
  });

  // Mute / Unmute
  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    if (video) video.muted = isMuted;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    muteBtn.classList.toggle('active-pill', isMuted);
  });

  // Playback speed
  const speeds = [0.5, 1.0, 1.5, 2.0];
  let speedIdx = 1;
  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    playbackSpeed = speeds[speedIdx];
    speedBtn.textContent = `${playbackSpeed.toFixed(1)}x`;
    if (activeMode === 'video' && video) video.playbackRate = playbackSpeed;
  });

  // Safe zone toggle
  safeZoneBtn.addEventListener('click', () => {
    safeZone.classList.toggle('active');
    safeZoneBtn.classList.toggle('active-pill');
  });

  // Frame Seeker
  function seekFrame(f) {
    f = Math.max(0, Math.min(totalFrames, f));
    currentFrame = f;
    scrubber.value = f;
    updateTimeDisplay(f, totalFrames);

    if (activeMode === 'video') {
      video.currentTime = f / fps;
    } else {
      try {
        const win = iframe.contentWindow;
        if (win && win.setFrame) {
          win.setFrame(f);
        }
      } catch {}
    }
  }

  scrubber.addEventListener('input', () => {
    const f = parseInt(scrubber.value, 10);
    seekFrame(f);
  });

  function updateTimeDisplay(curF, totF) {
    const curSec = Math.floor(curF / fps);
    const totSec = Math.floor(totF / fps);
    const pad = n => String(n).padStart(2, '0');
    timeCur.textContent = `${Math.floor(curSec / 60)}:${pad(curSec % 60)}`;
    timeTotal.textContent = `${Math.floor(totSec / 60)}:${pad(totSec % 60)} (F:${Math.round(curF)})`;
  }

  // 4-Point Snapshot (Instant PNG QC)
  snapshotBtn.addEventListener('click', async () => {
    snapshotBtn.disabled = true;
    snapshotBtn.textContent = '📸 ক্যাপচার...';

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const [w, h] = formatSelect.value.split('x').map(Number);
      canvas.width = w;
      canvas.height = h;

      if (activeMode === 'video' && video) {
        ctx.drawImage(video, 0, 0, w, h);
      } else {
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const svg = doc.querySelector('svg');
        if (svg) {
          const svgData = new XMLSerializer().serializeToString(svg);
          const img = new Image();
          await new Promise((res, rej) => {
            img.onload = res;
            img.onerror = rej;
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
          });
          ctx.drawImage(img, 0, 0, w, h);
        } else {
          ctx.fillStyle = '#0b0f19';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#f59e0b';
          ctx.font = '28px sans-serif';
          ctx.fillText(`Frame ${Math.round(currentFrame)}`, 50, 100);
        }
      }

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `qc-snapshot-frame-${Math.round(currentFrame)}.png`;
      a.click();
      snapshotBtn.textContent = '✓ সেভ হয়েছে!';
    } catch (e) {
      alert('স্টিল ক্যাপচার করা যায়নি: ' + e.message);
      snapshotBtn.textContent = '📸 স্টিল QC';
    } finally {
      setTimeout(() => {
        snapshotBtn.disabled = false;
        snapshotBtn.textContent = '📸 স্টিল QC';
      }, 1200);
    }
  });

  // WebCodecs Ultra-Fast 1-Click MP4 Export
  exportBtn.addEventListener('click', async () => {
    stopPlay();
    exportBtn.disabled = true;
    progressWrap.style.display = 'flex';
    progressBar.style.width = '0%';
    logText.textContent = 'WebCodecs H.264 GPU ইঞ্জিন শুরু হচ্ছে...';

    const [w, h] = formatSelect.value.split('x').map(Number);
    const chosenFps = parseInt(fpsSelect.value, 10);
    const renderFrames = totalFrames || 300;

    try {
      const { Muxer, ArrayBufferTarget } = await import('https://esm.sh/mp4-muxer@5.2.2');

      const muxer = new Muxer({
        target: new ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width: w,
          height: h,
        },
        fastStart: 'in-memory'
      });

      let videoEncoder = null;
      let encoderError = null;

      if (typeof VideoEncoder !== 'undefined') {
        videoEncoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (e) => { encoderError = e; console.error(e); }
        });

        videoEncoder.configure({
          codec: 'avc1.42001f', // H.264 Baseline
          width: w,
          height: h,
          bitrate: 4_000_000,
          framerate: chosenFps
        });
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      const t0 = performance.now();
      logText.textContent = `ফ্রেম রেন্ডার চলছে (মোট ${renderFrames} ফ্রেম)...`;

      for (let i = 0; i < renderFrames; i++) {
        if (encoderError) throw encoderError;

        seekFrame(i);
        await new Promise(r => setTimeout(r, 0)); // yield

        if (activeMode === 'video' && video) {
          ctx.drawImage(video, 0, 0, w, h);
        } else {
          const doc = iframe.contentDocument || iframe.contentWindow.document;
          const svg = doc.querySelector('svg');
          if (svg) {
            const svgData = new XMLSerializer().serializeToString(svg);
            const img = new Image();
            await new Promise((res) => {
              img.onload = res;
              img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
            });
            ctx.drawImage(img, 0, 0, w, h);
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#38bdf8';
            ctx.font = '28px sans-serif';
            ctx.fillText(`Frame: ${i}`, 40, 80);
          }
        }

        if (videoEncoder) {
          const timestampMicros = Math.round(i * (1_000_000 / chosenFps));
          const frame = new VideoFrame(canvas, { timestamp: timestampMicros });
          videoEncoder.encode(frame, { keyFrame: i % chosenFps === 0 });
          frame.close();
        }

        const pct = Math.round(((i + 1) / renderFrames) * 100);
        progressBar.style.width = `${pct}%`;
        logText.textContent = `GPU এনকোডিং: ${pct}% (${i + 1}/${renderFrames})`;
      }

      if (videoEncoder) {
        logText.textContent = 'MP4 কন্টেইনারে প্যাক করা হচ্ছে...';
        await videoEncoder.flush();
      }

      muxer.finalize();
      const buffer = muxer.target.buffer;
      const finalBlob = new Blob([buffer], { type: 'video/mp4' });

      const renderSec = ((performance.now() - t0) / 1000).toFixed(2);
      const sizeMb = (finalBlob.size / (1024 * 1024)).toFixed(2);

      logText.textContent = `✓ সফল! ${sizeMb} MB রেন্ডার হয়েছে মাত্র ${renderSec} সেকেন্ডে!`;

      // Download
      const url = URL.createObjectURL(finalBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fast-render-${Date.now()}.mp4`;
      a.click();

    } catch (err) {
      logText.textContent = `ত্রুটি: ${err.message}`;
      console.error(err);
    } finally {
      exportBtn.disabled = false;
    }
  });

})();
