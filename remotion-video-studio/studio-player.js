/**
 * studio-player.js - Universal WebCodecs & Interactive Floating Player Dock
 * Features:
 * - Floating bottom-right action button (🎬)
 * - Auto-detects local projects & scenes from ~/remotion-studio/projects
 * - Interactive Play/Pause/Scrubber controller for scene.html and rendered MP4s
 * - 4-Point QC instant snapshot export (PNG)
 * - Ultra-Fast WebCodecs H.264 MP4 Export via mp4-muxer (0s build, GPU-accelerated)
 * - Shorts Safe-Zone Grid & Aspect Ratio Switcher (9:16, 16:9, 1:1)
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
    <!-- Floating Action Button -->
    <div id="spFab" class="studio-player-fab" title="স্টুডিও প্লেয়ার ও WebCodecs এক্সপোর্টার">
      🎬
      <span class="studio-player-badge">GPU</span>
    </div>

    <!-- Player Modal Drawer -->
    <div id="spModal" class="studio-player-modal">
      <div class="studio-player-container">
        <!-- Header -->
        <div class="sp-header">
          <div class="sp-title">
            <span>🎬 স্টুডিও লাইভ প্রিভিউয়ার</span>
            <span class="sp-chip">WebCodecs MP4</span>
          </div>
          <button id="spCloseBtn" class="sp-close" title="বন্ধ করুন">✕</button>
        </div>

        <!-- Body -->
        <div class="sp-body">
          <!-- Project & Source Selector -->
          <div class="sp-source-bar">
            <select id="spProjectSelect" class="sp-select">
              <option value="">📂 প্রোজেক্ট লোড হচ্ছে...</option>
            </select>
            <div style="display: flex; gap: 6px;">
              <select id="spModeSelect" class="sp-select">
                <option value="scene">HTML Scene (লাইভ ফ্রেম)</option>
                <option value="video">রেন্ডার করা MP4</option>
              </select>
              <button id="spRefreshBtn" class="sp-btn" title="রিফ্রেশ">🔄</button>
            </div>
          </div>

          <!-- Viewport Screen -->
          <div class="sp-viewport-card">
            <div id="spIframeWrap" class="sp-iframe-wrap">
              <iframe id="spIframe" sandbox="allow-scripts allow-same-origin"></iframe>
              <video id="spVideo" class="sp-video-player" controls style="display: none;"></video>
              <div id="spSafeZone" class="sp-safe-zone">
                <span class="sp-safe-zone-label">TikTok / Reels Safe Zone</span>
              </div>
            </div>
          </div>

          <!-- Interactive Controls -->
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
                <button id="spSpeedBtn" class="sp-btn" title="প্লেব্যাক স্পিড">1.0x</button>
                <button id="spSafeZoneBtn" class="sp-btn" title="শর্টস সেফ-জোন গ্রিড">📐 সেফ-জোন</button>
              </div>

              <div class="sp-btn-group">
                <button id="spSnapshotBtn" class="sp-btn" title="বর্তমান ফ্রেমের ফুল রেজোলিউশন ছবি সংরক্ষণ">📸 স্টিল QC</button>
              </div>
            </div>
          </div>

          <!-- WebCodecs Fast Export Settings -->
          <div class="sp-export-panel">
            <div class="sp-field">
              <label>ভিডিও সাইজ / ফরম্যাট</label>
              <select id="spFormatSelect" class="sp-select">
                <option value="720x1280">9:16 Shorts (720x1280)</option>
                <option value="1080x1920">9:16 Reels Full HD (1080x1920)</option>
                <option value="1280x720">16:9 Landscape (1280x720)</option>
                <option value="1920x1080">16:9 Cinema Full HD (1920x1080)</option>
                <option value="720x720">1:1 Square (720x720)</option>
              </select>
            </div>

            <div class="sp-field">
              <label>ফ্রেমরেট (FPS)</label>
              <select id="spFpsSelect" class="sp-select">
                <option value="24">24 FPS (Cinematic / Fast)</option>
                <option value="30" selected>30 FPS (Standard)</option>
                <option value="60">60 FPS (Ultra Smooth)</option>
              </select>
            </div>

            <div class="sp-field" style="justify-content: flex-end;">
              <button id="spExportBtn" class="sp-btn cyan" style="height: 38px; width: 100%;">
                ⚡ ১-ক্লিকে MP4 এক্সপোর্ট (GPU)
              </button>
            </div>
          </div>

          <!-- Progress Log -->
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
  const modeSelect = document.getElementById('spModeSelect');
  const refreshBtn = document.getElementById('spRefreshBtn');
  const iframe = document.getElementById('spIframe');
  const video = document.getElementById('spVideo');
  const playBtn = document.getElementById('spPlayBtn');
  const restartBtn = document.getElementById('spRestartBtn');
  const speedBtn = document.getElementById('spSpeedBtn');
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
  let projectsList = [];
  let lastTime = 0;
  let isHtmlScene = true;

  // Toggle Modal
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

  // Load Projects from Server
  async function loadProjects() {
    try {
      projectSelect.innerHTML = '<option value="">লোড হচ্ছে...</option>';
      const res = await fetch('/api/browse?dir=~/remotion-studio/projects');
      if (!res.ok) throw new Error('Failed to load projects');
      const data = await res.json();
      projectsList = data.folders || [];
      projectSelect.innerHTML = '';

      if (projectsList.length === 0) {
        projectSelect.innerHTML = '<option value="">কোনো প্রোজেক্ট ফোল্ডার পাওয়া যায়নি</option>';
        return;
      }

      for (const p of projectsList) {
        const opt = document.createElement('option');
        opt.value = p.path;
        opt.textContent = `📁 ${p.name}`;
        projectSelect.appendChild(opt);
      }

      // Check current project input from dependency-modal if available
      const depInput = document.getElementById('depFolderPath')?.value.trim();
      if (depInput) {
        const match = projectsList.find(p => depInput.includes(p.name));
        if (match) projectSelect.value = match.path;
      }

      switchSource();
    } catch (err) {
      projectSelect.innerHTML = `<option value="">ত্রুটি (${err.message})</option>`;
    }
  }

  refreshBtn.addEventListener('click', loadProjects);

  // Switch between HTML Scene vs MP4 Video
  function switchSource() {
    stopPlay();
    const projPath = projectSelect.value;
    if (!projPath) return;

    const projName = projPath.split('/').filter(Boolean).pop();
    const mode = modeSelect.value;

    if (mode === 'scene') {
      isHtmlScene = true;
      video.style.display = 'none';
      iframe.style.display = 'block';
      iframe.src = `/projects/${projName}/src/scene.html?t=${Date.now()}`;
      
      iframe.onload = () => {
        try {
          const win = iframe.contentWindow;
          // check if setFrame exists
          if (win && win.setFrame) {
            win.setFrame(0);
          }
        } catch {}
      };
      totalFrames = 300; // default initial estimate
      scrubber.max = totalFrames;
      updateTimeDisplay(0, totalFrames);
    } else {
      isHtmlScene = false;
      iframe.style.display = 'none';
      video.style.display = 'block';
      video.src = `/projects/${projName}/export/output_final.mp4`;
      
      video.onerror = () => {
        // try fallback
        video.src = `/projects/${projName}/export/video_with_voice.mp4`;
      };
      
      video.onloadedmetadata = () => {
        totalFrames = Math.round(video.duration * fps);
        scrubber.max = totalFrames;
        updateTimeDisplay(0, totalFrames);
      };
      video.ontimeupdate = () => {
        if (!isHtmlScene) {
          const f = Math.round(video.currentTime * fps);
          scrubber.value = f;
          updateTimeDisplay(f, totalFrames);
        }
      };
    }
  }

  projectSelect.addEventListener('change', switchSource);
  modeSelect.addEventListener('change', switchSource);

  // Play / Pause Logic
  function startPlay() {
    isPlaying = true;
    playBtn.textContent = '⏸ পজ';
    playBtn.classList.remove('primary');
    playBtn.classList.add('cyan');

    if (!isHtmlScene) {
      video.playbackRate = playbackSpeed;
      video.play().catch(() => {});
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

  // Playback speed
  const speeds = [0.5, 1.0, 1.5, 2.0];
  let speedIdx = 1;
  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    playbackSpeed = speeds[speedIdx];
    speedBtn.textContent = `${playbackSpeed.toFixed(1)}x`;
    if (!isHtmlScene && video) video.playbackRate = playbackSpeed;
  });

  // Safe zone toggle
  safeZoneBtn.addEventListener('click', () => {
    safeZone.classList.toggle('active');
    safeZoneBtn.classList.toggle('cyan');
  });

  // Frame Seeker
  function seekFrame(f) {
    f = Math.max(0, Math.min(totalFrames, f));
    currentFrame = f;
    scrubber.value = f;
    updateTimeDisplay(f, totalFrames);

    if (isHtmlScene) {
      try {
        const win = iframe.contentWindow;
        if (win && win.setFrame) {
          win.setFrame(f);
        }
      } catch {}
    } else {
      video.currentTime = f / fps;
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
    snapshotBtn.textContent = 'ক্যাপচার হচ্ছে...';

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const [w, h] = formatSelect.value.split('x').map(Number);
      canvas.width = w;
      canvas.height = h;

      if (!isHtmlScene && video) {
        ctx.drawImage(video, 0, 0, w, h);
      } else {
        // Capture frame from iframe via SVG rendering or element grab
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
          ctx.fillStyle = '#111';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#fff';
          ctx.font = '24px sans-serif';
          ctx.fillText(`Frame: ${Math.round(currentFrame)}`, 40, 60);
        }
      }

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `qc-snapshot-frame-${Math.round(currentFrame)}.png`;
      a.click();
      snapshotBtn.textContent = '✓ সংরক্ষিত!';
    } catch (e) {
      alert('স্টিল ক্যাপচার করা যায়নি: ' + e.message);
      snapshotBtn.textContent = '📸 স্টিল QC';
    } finally {
      setTimeout(() => {
        snapshotBtn.disabled = false;
        snapshotBtn.textContent = '📸 স্টিল QC';
      }, 1500);
    }
  });

  // WebCodecs Ultra-Fast 1-Click MP4 Export
  exportBtn.addEventListener('click', async () => {
    stopPlay();
    exportBtn.disabled = true;
    progressWrap.style.display = 'flex';
    progressBar.style.width = '0%';
    logText.textContent = 'WebCodecs GPU ইঞ্জিন প্রস্তুত হচ্ছে...';

    const [w, h] = formatSelect.value.split('x').map(Number);
    const chosenFps = parseInt(fpsSelect.value, 10);
    const renderFrames = totalFrames || 300;

    try {
      // Dynamic import of mp4-muxer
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
        await new Promise(r => setTimeout(r, 0)); // yield for paint

        // Draw active view to canvas
        if (!isHtmlScene && video) {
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
            ctx.font = '32px sans-serif';
            ctx.fillText(`Frame: ${i}`, 50, 100);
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
        logText.textContent = 'অডিও/ভিডিও ট্র্যাক ফ্ল্যাশ হচ্ছে...';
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
