/**
 * studio-player.js - Compact, User-Friendly WebCodecs Video Player & Exporter
 * - Fullscreen / Expanded Theatre View Mode
 * - Persistence & State Restoration (Active Project, File, Open State across reloads)
 * - Android Double-Back to Home Guard (First back closes player/modal; Double back exits/returns to home)
 */

(function () {
  // Inject CSS
  if (!document.getElementById('studioPlayerCss')) {
    const link = document.createElement('link');
    link.id = 'studioPlayerCss';
    link.rel = 'stylesheet';
    link.href = './studio-player.css?v=' + Date.now();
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
          <div class="sp-header-actions">
            <button id="spExpandBtn" class="sp-icon-btn" title="ফুলস্ক্রিন প্রিভিউ">⛶</button>
            <button id="spCloseBtn" class="sp-icon-btn" title="বন্ধ করুন">✕</button>
          </div>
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
          <div id="spViewportCard" class="sp-viewport-card">
            <div id="spIframeWrap" class="sp-iframe-wrap">
              <div id="spStage" class="sp-stage" title="ফ্রেম দেখতে ডানে-বামে ড্র্যাগ করুন">
                <iframe id="spIframe" sandbox="allow-scripts allow-same-origin"></iframe>
                <video id="spVideo" class="sp-video-player" playsinline style="display: none;"></video>
                <div id="spSafeZone" class="sp-safe-zone">
                  <div class="sp-safe-zone-box">
                    <span class="sp-safe-zone-label">TikTok / Reels Safe Zone (9:16)</span>
                  </div>
                </div>
                <!-- Direct Drag Frame Scrub HUD -->
                <div id="spScrubHud" class="sp-scrub-hud" style="display: none;">
                  <span class="hud-icon">⟷</span>
                  <span id="spScrubHudText">F: 0 (0:00)</span>
                </div>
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

          <!-- Audio Stems & Mix Balance Dock -->
          <div class="sp-audio-dock">
            <div class="sp-audio-dock-header">
              <span class="sp-audio-dock-title">🎧 অডিও ব্যালেন্স ও সোলো:</span>
              <span id="spAudioMixStatus" class="sp-audio-mix-status">মাস্টার মিক্স (সব চালু)</span>
            </div>
            <div class="sp-audio-chips">
              <button id="spToggleVoice" class="sp-audio-chip active" title="ভয়েসওভার অন/অফ">
                <span class="indicator">●</span>
                <span>🎙️ ভয়েস</span>
              </button>
              <button id="spToggleBgm" class="sp-audio-chip active" title="BGM মিউজিক অন/অফ">
                <span class="indicator">●</span>
                <span>🎵 BGM</span>
              </button>
              <button id="spToggleSfx" class="sp-audio-chip active" title="SFX সাউন্ড অন/অফ">
                <span class="indicator">●</span>
                <span>💥 SFX</span>
              </button>
              <button id="spToggleSoloVoice" class="sp-audio-chip solo" title="শুধুমাত্র ভয়েসওভার শুনুন (ব্যালেন্স টেস্ট)">
                <span>⚡ শুধু ভয়েস</span>
              </button>
              <button id="spToggleSoloBgm" class="sp-audio-chip solo" title="শুধুমাত্র BGM শুনুন">
                <span>⚡ শুধু BGM</span>
              </button>
            </div>
          </div>

          <!-- Hidden Stem Audio Elements -->
          <audio id="spAudioVoice" preload="auto" style="display: none;"></audio>
          <audio id="spAudioBgm" preload="auto" style="display: none;"></audio>
          <audio id="spAudioSfx" preload="auto" style="display: none;"></audio>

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
                <option value="24" selected>24 FPS (Cinematic / Storyboard Default)</option>
                <option value="30">30 FPS (Standard)</option>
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

    <!-- Fullscreen Theatre Overlay (Body Root level - No transform clipping!) -->
    <div id="spTheatreOverlay" class="sp-theatre-overlay" style="display: none;">
      <div class="sp-theatre-top-bar">
        <div class="sp-theatre-title-wrap">
          <span class="sp-theatre-badge">🔴 লাইভ ফুলস্ক্রিন</span>
          <div class="sp-theatre-title" id="spTheatreTitle">ভিডিও প্রিভিউ</div>
        </div>
        <button id="spTheatreExitBtn" class="sp-theatre-exit-btn">✕ ছোট করুন</button>
      </div>

      <div id="spTheatreMediaBox" class="sp-theatre-media-box"></div>

      <div id="spTheatreBottomBar" class="sp-theatre-bottom-bar">
        <div class="sp-theatre-scrubber-row">
          <span id="spTheatreTimeCur" class="sp-theatre-time">0:00</span>
          <input type="range" id="spTheatreScrubber" class="sp-theatre-scrubber" min="0" max="100" value="0" step="1">
          <span id="spTheatreTimeTotal" class="sp-theatre-time">0:00</span>
        </div>
        <div class="sp-theatre-actions">
          <div class="sp-theatre-btn-group">
            <button id="spTheatrePlayBtn" class="sp-theatre-btn primary">▶ প্লে</button>
            <button id="spTheatreRestartBtn" class="sp-theatre-btn">⏮ শুরু</button>
            <button id="spTheatreSpeedBtn" class="sp-theatre-btn">1.0x</button>
            <button id="spTheatreMuteBtn" class="sp-theatre-btn">🔊</button>
            <button id="spTheatreSafeZoneBtn" class="sp-theatre-btn">📐 সেফ-জোন</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Toast for Double Back Feedback -->
    <div id="spToast" class="sp-toast">হোমে যেতে আরেকবার ব্যাক চাপুন</div>
  `;
  document.body.appendChild(root);

  // Elements
  const fab = document.getElementById('spFab');
  const modal = document.getElementById('spModal');
  const closeBtn = document.getElementById('spCloseBtn');
  const expandBtn = document.getElementById('spExpandBtn');
  const viewportCard = document.getElementById('spViewportCard');
  const iframeWrap = document.getElementById('spIframeWrap');
  const stage = document.getElementById('spStage');
  const scrubHud = document.getElementById('spScrubHud');
  const scrubHudText = document.getElementById('spScrubHudText');
  const theatreOverlay = document.getElementById('spTheatreOverlay');
  const theatreTitle = document.getElementById('spTheatreTitle');
  const theatreExitBtn = document.getElementById('spTheatreExitBtn');
  const theatreMediaBox = document.getElementById('spTheatreMediaBox');
  const theatreBottomBar = document.getElementById('spTheatreBottomBar');
  const theatrePlayBtn = document.getElementById('spTheatrePlayBtn');
  const theatreRestartBtn = document.getElementById('spTheatreRestartBtn');
  const theatreSpeedBtn = document.getElementById('spTheatreSpeedBtn');
  const theatreMuteBtn = document.getElementById('spTheatreMuteBtn');
  const theatreSafeZoneBtn = document.getElementById('spTheatreSafeZoneBtn');
  const theatreScrubber = document.getElementById('spTheatreScrubber');
  const theatreTimeCur = document.getElementById('spTheatreTimeCur');
  const theatreTimeTotal = document.getElementById('spTheatreTimeTotal');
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
  const toast = document.getElementById('spToast');

  // Audio Stem Elements
  const audioVoice = document.getElementById('spAudioVoice');
  const audioBgm = document.getElementById('spAudioBgm');
  const audioSfx = document.getElementById('spAudioSfx');
  const audioMixStatus = document.getElementById('spAudioMixStatus');
  const toggleVoiceBtn = document.getElementById('spToggleVoice');
  const toggleBgmBtn = document.getElementById('spToggleBgm');
  const toggleSfxBtn = document.getElementById('spToggleSfx');
  const toggleSoloVoiceBtn = document.getElementById('spToggleSoloVoice');
  const toggleSoloBgmBtn = document.getElementById('spToggleSoloBgm');

  // State
  let isPlaying = false;
  let animReq = null;
  let currentFrame = 0;
  let totalFrames = 720;
  let fps = 24;
  let playbackSpeed = 1.0;
  let isMuted = false;
  let lastTime = 0;
  let activeMode = 'html'; // 'html' or 'video'
  let isExpanded = false;

  // Audio Stem Mix State
  let currentAudioStems = {};
  let isVoiceActive = true;
  let isBgmActive = true;
  let isSfxActive = true;
  let activeSoloMode = null; // null, 'voice', 'bgm'

  // Show Toast Helper
  let toastTimer = null;
  function showToast(msg) {
    if (toast) {
      toast.textContent = msg;
      toast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.remove('show');
      }, 2000);
    }
  }

  // --- Persistence Engine (Survives Refresh & Navigation) ---
  const STATE_KEY_OPEN = 'sp_player_open';
  const STATE_KEY_PROJ = 'sp_selected_project';
  const STATE_KEY_FILE = 'sp_selected_file';
  const STATE_KEY_FRAME = 'sp_current_frame';
  const STATE_KEY_FULLSCREEN = 'sp_fullscreen_open';

  function savePlayerState() {
    try {
      localStorage.setItem(STATE_KEY_PROJ, projectSelect.value || '');
      localStorage.setItem(STATE_KEY_FILE, fileSelect.value || '');
      localStorage.setItem(STATE_KEY_FRAME, String(Math.round(currentFrame) || 0));
      if (isExpanded) {
        localStorage.setItem(STATE_KEY_FULLSCREEN, '1');
      } else {
        localStorage.removeItem(STATE_KEY_FULLSCREEN);
      }
    } catch {}
  }

  // Open & Close
  function openPlayer() {
    modal.classList.add('open');
    try { localStorage.setItem(STATE_KEY_OPEN, '1'); } catch {}
    pushHistoryState('player_open');
    setTimeout(scaleIframeToFit, 100);
    return loadProjects();
  }

  function closePlayer() {
    stopPlay();
    if (isExpanded) toggleFullscreen(false);
    modal.classList.remove('open');
    try {
      localStorage.removeItem(STATE_KEY_OPEN);
      localStorage.removeItem(STATE_KEY_FULLSCREEN);
    } catch {}
  }

  fab.addEventListener('click', openPlayer);
  closeBtn.addEventListener('click', closePlayer);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closePlayer();
  });

  // Fullscreen / True Theatre Viewport Toggle (Pure CSS overlay, zero intrusive browser toasts!)
  function toggleFullscreen(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !isExpanded;
    if (next === isExpanded) return;
    isExpanded = next;

    if (isExpanded) {
      // Reparent iframeWrap into body-level theatre media box
      theatreMediaBox.appendChild(iframeWrap);
      const projName = projectSelect.value || 'প্রোজেক্ট';
      const fileName = fileSelect.options[fileSelect.selectedIndex]?.text || '';
      theatreTitle.textContent = `${projName} • ${fileName}`;
      theatreOverlay.style.display = 'flex';
      expandBtn.classList.add('active');
      expandBtn.textContent = '⤓';
      try { localStorage.setItem(STATE_KEY_FULLSCREEN, '1'); } catch {}
      pushHistoryState('player_fullscreen');
    } else {
      // Reparent iframeWrap back into spViewportCard
      viewportCard.insertBefore(iframeWrap, viewportCard.firstChild);
      theatreOverlay.style.display = 'none';
      expandBtn.classList.remove('active');
      expandBtn.textContent = '⛶';
      try { localStorage.removeItem(STATE_KEY_FULLSCREEN); } catch {}
    }
    setTimeout(scaleIframeToFit, 80);
  }

  expandBtn.addEventListener('click', () => toggleFullscreen());
  theatreExitBtn.addEventListener('click', () => toggleFullscreen(false));

  // --- Auto-scale HTML scene iframe to fit 100% of viewport without clipping ---
  function scaleIframeToFit() {
    if (activeMode !== 'html' || !iframe) return;
    try {
      const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
      if (!doc || !doc.body) return;

      const svg = doc.querySelector('svg');
      const canvasEl = doc.querySelector('canvas');
      let baseW = 720;
      let baseH = 1280;

      if (canvasEl && canvasEl.width && canvasEl.height) {
        baseW = canvasEl.width;
        baseH = canvasEl.height;
      } else if (svg) {
        if (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width > 0) {
          baseW = svg.viewBox.baseVal.width;
          baseH = svg.viewBox.baseVal.height;
        } else if (svg.getAttribute('viewBox')) {
          const parts = svg.getAttribute('viewBox').trim().split(/[\s,]+/);
          if (parts.length === 4) {
            baseW = parseFloat(parts[2]) || 720;
            baseH = parseFloat(parts[3]) || 1280;
          }
        } else if (svg.getAttribute('width') && svg.getAttribute('height')) {
          baseW = parseFloat(svg.getAttribute('width')) || 720;
          baseH = parseFloat(svg.getAttribute('height')) || 1280;
        }
      }

      const iframeW = iframe.clientWidth || iframe.offsetWidth;
      const iframeH = iframe.clientHeight || iframe.offsetHeight;

      if (!iframeW || !iframeH) return;

      const scale = Math.min(iframeW / baseW, iframeH / baseH);

      const docEl = doc.documentElement;
      docEl.style.width = '100%';
      docEl.style.height = '100%';
      docEl.style.overflow = 'hidden';
      docEl.style.margin = '0';
      docEl.style.padding = '0';
      docEl.style.display = 'flex';
      docEl.style.alignItems = 'center';
      docEl.style.justifyContent = 'center';

      doc.body.style.width = `${baseW}px`;
      doc.body.style.height = `${baseH}px`;
      doc.body.style.position = 'absolute';
      doc.body.style.top = '50%';
      doc.body.style.left = '50%';
      doc.body.style.transform = `translate(-50%, -50%) scale(${scale})`;
      doc.body.style.transformOrigin = 'center center';
      doc.body.style.margin = '0';
      doc.body.style.padding = '0';
      doc.body.style.overflow = 'hidden';

      if (svg) {
        svg.style.width = `${baseW}px`;
        svg.style.height = `${baseH}px`;
        svg.style.maxWidth = 'none';
        svg.style.maxHeight = 'none';
        svg.style.display = 'block';
      } else if (canvasEl) {
        canvasEl.style.width = `${baseW}px`;
        canvasEl.style.height = `${baseH}px`;
        canvasEl.style.maxWidth = 'none';
        canvasEl.style.maxHeight = 'none';
        canvasEl.style.display = 'block';
      }
    } catch (err) {
      console.warn('scaleIframeToFit error:', err);
    }
  }

  window.addEventListener('resize', () => {
    if (activeMode === 'html') scaleIframeToFit();
  });

  // --- Audio Stem Mixing & Solo Engine ---
  function syncAudioMix() {
    if (!toggleVoiceBtn || !toggleBgmBtn || !toggleSfxBtn) return;

    const hasVoice = Boolean(currentAudioStems.voice || currentAudioStems.videoVoiceOnly);
    const hasBgm = Boolean(currentAudioStems.bgm || currentAudioStems.videoVoiceBgm);
    const hasSfx = Boolean(currentAudioStems.sfx);

    toggleVoiceBtn.style.opacity = hasVoice ? '1' : '0.45';
    toggleBgmBtn.style.opacity = hasBgm ? '1' : '0.45';
    toggleSfxBtn.style.opacity = hasSfx ? '1' : '0.45';

    if (toggleSoloVoiceBtn) toggleSoloVoiceBtn.style.opacity = hasVoice ? '1' : '0.45';
    if (toggleSoloBgmBtn) toggleSoloBgmBtn.style.opacity = hasBgm ? '1' : '0.45';

    const voiceOn = isVoiceActive && activeSoloMode !== 'bgm';
    const bgmOn = isBgmActive && activeSoloMode !== 'voice';
    const sfxOn = isSfxActive && !activeSoloMode;

    toggleVoiceBtn.classList.toggle('active', voiceOn);
    toggleVoiceBtn.classList.toggle('muted', !voiceOn);

    toggleBgmBtn.classList.toggle('active', bgmOn);
    toggleBgmBtn.classList.toggle('muted', !bgmOn);

    toggleSfxBtn.classList.toggle('active', sfxOn);
    toggleSfxBtn.classList.toggle('muted', !sfxOn);

    if (toggleSoloVoiceBtn) {
      toggleSoloVoiceBtn.classList.toggle('active', activeSoloMode === 'voice');
    }
    if (toggleSoloBgmBtn) {
      toggleSoloBgmBtn.classList.toggle('active', activeSoloMode === 'bgm');
    }

    if (audioMixStatus) {
      if (activeSoloMode === 'voice') {
        audioMixStatus.textContent = 'সোলো: শুধুমাত্র ভয়েসওভার';
      } else if (activeSoloMode === 'bgm') {
        audioMixStatus.textContent = 'সোলো: শুধুমাত্র BGM মিউজিক';
      } else if (!voiceOn && !bgmOn && !sfxOn) {
        audioMixStatus.textContent = 'সব অডিও মিউট';
      } else {
        const parts = [];
        if (voiceOn) parts.push('ভয়েস');
        if (bgmOn) parts.push('BGM');
        if (sfxOn) parts.push('SFX');
        audioMixStatus.textContent = `মিক্স: ${parts.join(' + ') || 'নিস্তব্ধ'}`;
      }
    }

    // Audio elements volume / mute (prevent clipping when stems are mixed)
    if (audioVoice) {
      audioVoice.muted = isMuted || !voiceOn;
      audioVoice.volume = 1.0;
    }
    if (audioBgm) {
      audioBgm.muted = isMuted || !bgmOn;
      audioBgm.volume = (activeSoloMode === 'bgm' || !voiceOn) ? 1.0 : 0.60;
    }
    if (audioSfx) {
      audioSfx.muted = isMuted || !sfxOn;
      audioSfx.volume = 0.95;
    }

    // For Video Playback Mode:
    if (activeMode === 'video' && video) {
      const cur = video.currentTime;
      let targetSrc = null;

      if (activeSoloMode === 'voice') {
        targetSrc = currentAudioStems.videoVoiceOnly || null;
      } else if (activeSoloMode === 'bgm') {
        video.muted = true;
        if (audioBgm && audioBgm.src) {
          audioBgm.muted = isMuted;
          audioBgm.currentTime = cur;
          if (isPlaying && audioBgm.paused) audioBgm.play().catch(() => {});
        }
        return;
      } else {
        if (!voiceOn && !bgmOn && !sfxOn) {
          video.muted = true;
          return;
        } else {
          video.muted = isMuted;
        }

        if (isVoiceActive && isBgmActive && isSfxActive && currentAudioStems.videoFull) {
          targetSrc = currentAudioStems.videoFull;
        } else if (isVoiceActive && isBgmActive && !isSfxActive && currentAudioStems.videoVoiceBgm) {
          targetSrc = currentAudioStems.videoVoiceBgm;
        } else if (isVoiceActive && !isBgmActive && !isSfxActive && currentAudioStems.videoVoiceOnly) {
          targetSrc = currentAudioStems.videoVoiceOnly;
        } else if (!isVoiceActive && currentAudioStems.videoSilent) {
          targetSrc = currentAudioStems.videoSilent;
        }
      }

      if (targetSrc && !video.src.endsWith(targetSrc)) {
        const wasPlaying = isPlaying;
        video.src = targetSrc;
        video.currentTime = cur;
        if (wasPlaying) video.play().catch(() => {});
      }
    }
  }

  // Audio Buttons Listeners
  if (toggleVoiceBtn) {
    toggleVoiceBtn.addEventListener('click', () => {
      activeSoloMode = null;
      isVoiceActive = !isVoiceActive;
      syncAudioMix();
    });
  }
  if (toggleBgmBtn) {
    toggleBgmBtn.addEventListener('click', () => {
      activeSoloMode = null;
      isBgmActive = !isBgmActive;
      syncAudioMix();
    });
  }
  if (toggleSfxBtn) {
    toggleSfxBtn.addEventListener('click', () => {
      activeSoloMode = null;
      isSfxActive = !isSfxActive;
      syncAudioMix();
    });
  }
  if (toggleSoloVoiceBtn) {
    toggleSoloVoiceBtn.addEventListener('click', () => {
      if (activeSoloMode === 'voice') {
        activeSoloMode = null;
      } else {
        activeSoloMode = 'voice';
        isVoiceActive = true;
      }
      syncAudioMix();
    });
  }
  if (toggleSoloBgmBtn) {
    toggleSoloBgmBtn.addEventListener('click', () => {
      if (activeSoloMode === 'bgm') {
        activeSoloMode = null;
      } else {
        activeSoloMode = 'bgm';
        isBgmActive = true;
      }
      syncAudioMix();
    });
  }

  if (audioVoice) {
    audioVoice.onloadedmetadata = () => {
      if (activeMode === 'html' && audioVoice.duration && Number.isFinite(audioVoice.duration)) {
        totalFrames = Math.max(totalFrames, Math.round(audioVoice.duration * fps));
        scrubber.max = totalFrames;
        if (theatreScrubber) theatreScrubber.max = totalFrames;
        updateTimeDisplay(currentFrame, totalFrames);
      }
    };
  }

  // --- Android Double Back to Home / Back Button Handling ---
  let lastBackPressTime = 0;
  function pushHistoryState(stateName) {
    if (window.history && window.history.pushState) {
      window.history.pushState({ appState: stateName }, '');
    }
  }

  window.addEventListener('popstate', (e) => {
    // 1. If currently in fullscreen mode, first back exits fullscreen only!
    if (isExpanded) {
      toggleFullscreen(false);
      return;
    }

    // 2. If player modal is open, first back closes the player modal and returns to Home!
    if (modal.classList.contains('open')) {
      closePlayer();
      return;
    }

    // 3. If dependency modal is open, back closes it
    const depModal = document.getElementById('depModal');
    if (depModal && depModal.classList.contains('open')) {
      depModal.classList.remove('open');
      try { sessionStorage.removeItem('dep_modal_open'); } catch {}
      return;
    }

    // 4. Double Back Guard on Home
    const now = Date.now();
    if (now - lastBackPressTime < 2200) {
      window.location.href = '/video-workflow-mindmap.html';
    } else {
      lastBackPressTime = now;
      pushHistoryState('home_guard');
    }
  });

  // Ensure initial history state is primed
  pushHistoryState('app_ready');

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

      // Restore saved project from URL query, localStorage or dependency-modal
      const urlParams = new URLSearchParams(window.location.search);
      const queryProj = urlParams.get('project');
      const savedProj = queryProj || localStorage.getItem(STATE_KEY_PROJ);
      const depInput = document.getElementById('depFolderPath')?.value.trim();
      if (savedProj && folders.some(f => f.name === savedProj)) {
        projectSelect.value = savedProj;
      } else if (depInput) {
        const match = folders.find(f => depInput.includes(f.name));
        if (match) projectSelect.value = match.name;
      }

      await loadProjectFiles();

      // Auto-restore fullscreen if user was in fullscreen before reload
      try {
        if (localStorage.getItem(STATE_KEY_FULLSCREEN) === '1' && !isExpanded) {
          toggleFullscreen(true);
        }
      } catch {}
    } catch (err) {
      projectSelect.innerHTML = `<option value="">ত্রুটি (${err.message})</option>`;
    }
  }

  // Load playable files for selected project
  async function loadProjectFiles() {
    const projName = projectSelect.value;
    if (!projName) return;

    savePlayerState();
    fileSelect.innerHTML = '<option value="">ফাইল স্ক্যান হচ্ছে...</option>';
    try {
      const res = await fetch(`/api/project-playable-files?project=${encodeURIComponent(projName)}`);
      if (!res.ok) throw new Error('Files fetch failed');
      const data = await res.json();

      fileSelect.innerHTML = '';
      const { htmlScenes, renderedVideos, audioStems } = data;

      // Store Audio Stems for mix balancing & soloing
      currentAudioStems = audioStems || {};
      if (audioVoice) audioVoice.src = currentAudioStems.voice ? `${currentAudioStems.voice}?t=${Date.now()}` : '';
      if (audioBgm) audioBgm.src = currentAudioStems.bgm ? `${currentAudioStems.bgm}?t=${Date.now()}` : '';
      if (audioSfx) audioSfx.src = currentAudioStems.sfx ? `${currentAudioStems.sfx}?t=${Date.now()}` : '';

      syncAudioMix();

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

      // Restore saved file or auto-select first
      const savedFile = localStorage.getItem(STATE_KEY_FILE);
      if (savedFile && Array.from(fileSelect.options).some(o => o.value === savedFile)) {
        fileSelect.value = savedFile;
      } else {
        fileSelect.selectedIndex = 0;
      }

      switchActiveFile();
    } catch (err) {
      fileSelect.innerHTML = `<option value="">ত্রুটি (${err.message})</option>`;
    }
  }

  projectSelect.addEventListener('change', loadProjectFiles);
  fileSelect.addEventListener('change', () => {
    savePlayerState();
    switchActiveFile();
  });
  refreshBtn.addEventListener('click', loadProjects);

  // Switch Active File
  function switchActiveFile() {
    stopPlay();
    const val = fileSelect.value;
    if (!val) return;

    savePlayerState();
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
        if (theatreScrubber) theatreScrubber.max = totalFrames;

        // Adapt stage aspect-ratio to match the real video dimensions
        if (video.videoWidth && video.videoHeight && stage) {
          stage.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
        }
        if (stage) stage.classList.remove('is-html');
        
        // Restore saved frame if available
        const savedF = parseInt(localStorage.getItem(STATE_KEY_FRAME) || '0', 10);
        if (savedF > 0 && savedF < totalFrames) {
          seekFrame(savedF);
        } else {
          updateTimeDisplay(0, totalFrames);
        }
      };

      video.ontimeupdate = () => {
        if (activeMode === 'video') {
          const f = Math.round(video.currentTime * fps);
          scrubber.value = f;
          if (theatreScrubber) theatreScrubber.value = f;
          currentFrame = f;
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

      if (stage) {
        stage.style.aspectRatio = '9 / 16';
        stage.classList.add('is-html');
      }

      totalFrames = 720;
      scrubber.max = totalFrames;
      if (theatreScrubber) theatreScrubber.max = totalFrames;
      updateTimeDisplay(0, totalFrames);

      iframe.onload = () => {
        try {
          scaleIframeToFit();
          const win = iframe.contentWindow;
          if (win) {
            if (win.FPS) {
              fps = win.FPS;
              if (fpsSelect) fpsSelect.value = String(fps);
            }
            if (win.TOTAL_FRAMES) {
              totalFrames = win.TOTAL_FRAMES;
              scrubber.max = totalFrames;
              if (theatreScrubber) theatreScrubber.max = totalFrames;
            }
          }
          const savedF = parseInt(localStorage.getItem(STATE_KEY_FRAME) || '0', 10);
          if (win && win.setFrame) {
            win.setFrame(savedF || 0);
          }
        } catch {}
      };
    }

    if (theatreTitle) {
      theatreTitle.textContent = `${projectSelect.value || 'প্রোজেক্ট'} • ${fileSelect.options[fileSelect.selectedIndex]?.text || ''}`;
    }

    if (exportBtn) {
      if (activeMode === 'video') {
        exportBtn.innerHTML = '⚡ MP4 ডাউনলোড / সেভ';
      } else {
        exportBtn.innerHTML = '⚡ MP4 রেন্ডার (GPU)';
      }
    }

    syncAudioMix();
  }

  // Play / Pause Logic
  function startPlay() {
    isPlaying = true;
    playBtn.textContent = '⏸ পজ';
    playBtn.classList.remove('primary');
    playBtn.classList.add('cyan');
    if (theatrePlayBtn) theatrePlayBtn.textContent = '⏸ পজ';

    if (activeMode === 'video') {
      video.playbackRate = playbackSpeed;
      video.play().catch(e => {
        console.warn('Playback error / Autoplay blocked:', e);
      });
      if (activeSoloMode === 'bgm' && audioBgm && audioBgm.src) {
        audioBgm.currentTime = video.currentTime;
        audioBgm.playbackRate = playbackSpeed;
        audioBgm.play().catch(() => {});
      }
      return;
    }

    // HTML Scene Mode: Synchronize audio stems with animation loop
    syncAudioMix();
    const timeSec = currentFrame / fps;
    const voiceOn = isVoiceActive && activeSoloMode !== 'bgm';
    const bgmOn = isBgmActive && activeSoloMode !== 'voice';
    const sfxOn = isSfxActive && !activeSoloMode;

    if (audioVoice && audioVoice.src && voiceOn) {
      audioVoice.currentTime = timeSec;
      audioVoice.playbackRate = playbackSpeed;
      audioVoice.play().catch(e => console.warn('Voice play blocked/error:', e));
    }
    if (audioBgm && audioBgm.src && bgmOn) {
      audioBgm.currentTime = timeSec;
      audioBgm.playbackRate = playbackSpeed;
      audioBgm.play().catch(e => console.warn('BGM play blocked/error:', e));
    }
    if (audioSfx && audioSfx.src && sfxOn) {
      audioSfx.currentTime = timeSec;
      audioSfx.playbackRate = playbackSpeed;
      audioSfx.play().catch(e => console.warn('SFX play blocked/error:', e));
    }

    lastTime = performance.now();
    function loop(now) {
      if (!isPlaying) return;
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;

      // Master clock is audioVoice if available and playing, else wall clock
      if (audioVoice && !audioVoice.paused && audioVoice.currentTime > 0) {
        currentFrame = audioVoice.currentTime * fps;
      } else {
        currentFrame += deltaSec * fps * playbackSpeed;
      }

      if (currentFrame >= totalFrames) {
        currentFrame = 0;
        if (audioVoice) audioVoice.currentTime = 0;
        if (audioBgm) audioBgm.currentTime = 0;
        if (audioSfx) audioSfx.currentTime = 0;
      }
      seekFrame(Math.round(currentFrame), false);
      animReq = requestAnimationFrame(loop);
    }
    animReq = requestAnimationFrame(loop);
  }

  function stopPlay() {
    isPlaying = false;
    playBtn.textContent = '▶ প্লে';
    playBtn.classList.add('primary');
    playBtn.classList.remove('cyan');
    if (theatrePlayBtn) theatrePlayBtn.textContent = '▶ প্লে';
    if (animReq) cancelAnimationFrame(animReq);
    if (video) video.pause();
    if (audioVoice) audioVoice.pause();
    if (audioBgm) audioBgm.pause();
    if (audioSfx) audioSfx.pause();
  }

  function togglePlay() {
    if (isPlaying) stopPlay();
    else startPlay();
  }

  playBtn.addEventListener('click', togglePlay);
  if (theatrePlayBtn) theatrePlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePlay();
  });

  function restart() {
    seekFrame(0, true);
  }
  restartBtn.addEventListener('click', restart);
  if (theatreRestartBtn) theatreRestartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    restart();
  });

  // Mute / Unmute
  function toggleMute() {
    isMuted = !isMuted;
    if (video) video.muted = isMuted;
    if (audioVoice) audioVoice.muted = isMuted || !isVoiceActive || activeSoloMode === 'bgm';
    if (audioBgm) audioBgm.muted = isMuted || !isBgmActive || activeSoloMode === 'voice';
    if (audioSfx) audioSfx.muted = isMuted || !isSfxActive || Boolean(activeSoloMode);

    const icon = isMuted ? '🔇' : '🔊';
    muteBtn.textContent = icon;
    muteBtn.classList.toggle('active-pill', isMuted);
    if (theatreMuteBtn) theatreMuteBtn.textContent = icon;
  }
  muteBtn.addEventListener('click', toggleMute);
  if (theatreMuteBtn) theatreMuteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMute();
  });

  // Playback speed
  const speeds = [0.5, 1.0, 1.5, 2.0];
  let speedIdx = 1;
  function cycleSpeed() {
    speedIdx = (speedIdx + 1) % speeds.length;
    playbackSpeed = speeds[speedIdx];
    const text = `${playbackSpeed.toFixed(1)}x`;
    speedBtn.textContent = text;
    if (theatreSpeedBtn) theatreSpeedBtn.textContent = text;
    if (activeMode === 'video' && video) video.playbackRate = playbackSpeed;
    if (audioVoice) audioVoice.playbackRate = playbackSpeed;
    if (audioBgm) audioBgm.playbackRate = playbackSpeed;
    if (audioSfx) audioSfx.playbackRate = playbackSpeed;
  }
  speedBtn.addEventListener('click', cycleSpeed);
  if (theatreSpeedBtn) theatreSpeedBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleSpeed();
  });

  // Safe zone toggle
  function toggleSafeZone() {
    safeZone.classList.toggle('active');
    const isActive = safeZone.classList.contains('active');
    safeZoneBtn.classList.toggle('active-pill', isActive);
    if (theatreSafeZoneBtn) theatreSafeZoneBtn.classList.toggle('active', isActive);
  }
  safeZoneBtn.addEventListener('click', toggleSafeZone);
  if (theatreSafeZoneBtn) theatreSafeZoneBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSafeZone();
  });

  // Frame Seeker (syncAudio: true on manual scrub/restart, false on playback loop)
  function seekFrame(f, syncAudio = true) {
    f = Math.max(0, Math.min(totalFrames, f));
    currentFrame = f;
    scrubber.value = f;
    if (theatreScrubber) theatreScrubber.value = f;
    updateTimeDisplay(f, totalFrames);
    savePlayerState();

    if (activeMode === 'video') {
      if (syncAudio) {
        video.currentTime = f / fps;
        if (activeSoloMode === 'bgm' && audioBgm && audioBgm.src) {
          audioBgm.currentTime = f / fps;
        }
      }
    } else {
      const timeSec = f / fps;
      if (syncAudio) {
        if (audioVoice && audioVoice.src) audioVoice.currentTime = timeSec;
        if (audioBgm && audioBgm.src) audioBgm.currentTime = timeSec;
        if (audioSfx && audioSfx.src) audioSfx.currentTime = timeSec;
      } else {
        // Drift check during active playback (only sync BGM and SFX to master timeSec)
        const DRIFT_LIMIT = 0.25;
        if (audioBgm && audioBgm.src && Math.abs(audioBgm.currentTime - timeSec) > DRIFT_LIMIT) {
          audioBgm.currentTime = timeSec;
        }
        if (audioSfx && audioSfx.src && Math.abs(audioSfx.currentTime - timeSec) > DRIFT_LIMIT) {
          audioSfx.currentTime = timeSec;
        }
      }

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
    seekFrame(f, true);
  });
  if (theatreScrubber) theatreScrubber.addEventListener('input', () => {
    const f = parseInt(theatreScrubber.value, 10);
    seekFrame(f, true);
  });

  // --- Direct Touch / Mouse Drag Scrubbing (Slow Frame-by-Frame Precision Inspection) ---
  let isDraggingStage = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartFrame = 0;
  let dragWasPlaying = false;
  let hudTimer = null;

  function onStagePointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, input, select')) return;

    isDraggingStage = false;
    dragStartX = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    dragStartY = e.clientY ?? (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
    dragStartFrame = currentFrame;
    dragWasPlaying = isPlaying;

    window.addEventListener('pointermove', onStagePointerMove, { passive: false });
    window.addEventListener('pointerup', onStagePointerUp);
    window.addEventListener('pointercancel', onStagePointerUp);
  }

  function onStagePointerMove(e) {
    const curX = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    const curY = e.clientY ?? (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
    const dx = curX - dragStartX;
    const dy = curY - dragStartY;

    if (!isDraggingStage) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        isDraggingStage = true;
        if (isPlaying) stopPlay();
        if (hudTimer) clearTimeout(hudTimer);
        if (scrubHud) scrubHud.style.display = 'flex';
      }
    }

    if (isDraggingStage) {
      if (e.cancelable) e.preventDefault();

      // Slow, high-precision scrubbing: ~7.5px horizontal movement moves 1 video frame
      const frameDelta = Math.round(dx / 7.5);
      const targetF = Math.max(0, Math.min(totalFrames, dragStartFrame + frameDelta));
      seekFrame(targetF);

      if (scrubHudText) {
        const sign = frameDelta >= 0 ? '+' : '';
        scrubHudText.textContent = `F: ${targetF} • ${timeCur.textContent} (${sign}${frameDelta}f)`;
      }
    }
  }

  function onStagePointerUp(e) {
    window.removeEventListener('pointermove', onStagePointerMove);
    window.removeEventListener('pointerup', onStagePointerUp);
    window.removeEventListener('pointercancel', onStagePointerUp);

    if (isDraggingStage) {
      if (hudTimer) clearTimeout(hudTimer);
      hudTimer = setTimeout(() => {
        if (scrubHud) scrubHud.style.display = 'none';
      }, 500);
      isDraggingStage = false;
      return; // Drag completed; do not toggle play/pause!
    }

    // Single Tap / Click -> Toggle Play/Pause
    if (dragWasPlaying) {
      startPlay();
    } else {
      togglePlay();
    }
  }

  if (stage) {
    stage.addEventListener('pointerdown', onStagePointerDown);
  }

  // Tap on full screen theatre background outside stage
  if (theatreMediaBox) {
    theatreMediaBox.addEventListener('click', (e) => {
      // Don't trigger if user clicked inside controls or stage
      if (e.target.closest('.sp-theatre-top-bar') || e.target.closest('.sp-theatre-bottom-bar') || e.target.closest('#spStage')) return;
      togglePlay();
    });
  }

  function updateTimeDisplay(curF, totF) {
    const curSec = Math.floor(curF / fps);
    const totSec = Math.floor(totF / fps);
    const pad = n => String(n).padStart(2, '0');
    const curStr = `${Math.floor(curSec / 60)}:${pad(curSec % 60)}`;
    const totStr = `${Math.floor(totSec / 60)}:${pad(totSec % 60)}`;
    timeCur.textContent = curStr;
    timeTotal.textContent = `${totStr} (F:${Math.round(curF)})`;
    if (theatreTimeCur) theatreTimeCur.textContent = curStr;
    if (theatreTimeTotal) theatreTimeTotal.textContent = totStr;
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
        const srcCanvas = doc.querySelector('canvas');
        const svg = doc.querySelector('svg');
        if (srcCanvas) {
          ctx.drawImage(srcCanvas, 0, 0, w, h);
        } else if (svg) {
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

  // WebCodecs Ultra-Fast 1-Click MP4 Export & Direct Video Downloader
  exportBtn.addEventListener('click', async () => {
    stopPlay();
    exportBtn.disabled = true;
    progressWrap.style.display = 'flex';
    progressBar.style.width = '0%';

    // CASE 1: Video Mode (An already rendered high-quality MP4 is selected, e.g. bonduk-juddho.mp4)
    if (activeMode === 'video' && video && video.src) {
      logText.textContent = 'MP4 ফাইল প্রস্তুত হচ্ছে...';
      progressBar.style.width = '100%';
      const projName = projectSelect.value || 'video';
      const cleanFileName = fileSelect.options[fileSelect.selectedIndex]?.text?.replace(/^[▶🎬🌐\s]+/, '') || `${projName}.mp4`;

      try {
        const a = document.createElement('a');
        a.href = video.src;
        a.download = cleanFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        logText.textContent = `✓ ডাউনলোড শুরু হয়েছে! ফোনের "Download" ফোল্ডারে ${cleanFileName} সেভ হচ্ছে।`;
      } catch (err) {
        logText.textContent = `ডাউনলোড ত্রুটি: ${err.message}`;
      } finally {
        exportBtn.disabled = false;
      }
      return;
    }

    // CASE 2: Live HTML Scene Mode (Encode HTML/SVG animation to MP4 using WebCodecs)
    logText.textContent = 'WebCodecs H.264 GPU ইঞ্জিন শুরু হচ্ছে...';
    const [w, h] = formatSelect.value.split('x').map(Number);
    const chosenFps = parseInt(fpsSelect.value, 10);
    const renderFrames = totalFrames || 300;

    try {
      const { Muxer, ArrayBufferTarget } = await import('https://esm.sh/mp4-muxer@4.3.2');

      // Test candidate codecs for mobile GPU compatibility
      let chosenCodec = 'avc1.4d002a'; // H.264 Main Profile Level 4.2 (supports 720p/1080p vertical shorts)
      const candidateCodecs = [
        'avc1.4d002a',
        'avc1.64002a',
        'avc1.42e01f',
        'avc1.42001f',
        'vp8',
        'vp09.00.10.08'
      ];
      if (typeof VideoEncoder !== 'undefined' && VideoEncoder.isConfigSupported) {
        for (const c of candidateCodecs) {
          try {
            const support = await VideoEncoder.isConfigSupported({
              codec: c,
              width: w,
              height: h,
              bitrate: 4_000_000,
              framerate: chosenFps
            });
            if (support.supported) {
              chosenCodec = c;
              break;
            }
          } catch {}
        }
      }

      const durationSec = renderFrames / chosenFps;
      const sampleRate = 44100;
      const voiceOn = !isMuted && isVoiceActive && activeSoloMode !== 'bgm' && audioVoice && audioVoice.src;
      const bgmOn = !isMuted && isBgmActive && activeSoloMode !== 'voice' && audioBgm && audioBgm.src;
      const sfxOn = !isMuted && isSfxActive && !activeSoloMode && audioSfx && audioSfx.src;

      let audioBufferMixed = null;
      let audioSupported = false;

      if ((voiceOn || bgmOn || sfxOn) && typeof AudioEncoder !== 'undefined') {
        try {
          const aacSupport = await AudioEncoder.isConfigSupported({
            codec: 'mp4a.40.2',
            numberOfChannels: 2,
            sampleRate,
            bitrate: 128_000
          });
          audioSupported = !!aacSupport.supported;
        } catch {}
      }

      if (audioSupported) {
        logText.textContent = 'অডিও স্টেম মিক্স করা হচ্ছে...';
        try {
          const offlineCtx = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate);
          const stemsToMix = [];
          if (voiceOn) stemsToMix.push({ url: audioVoice.src, gain: 0.9 });
          if (bgmOn) stemsToMix.push({ url: audioBgm.src, gain: (activeSoloMode === 'bgm' || !voiceOn) ? 0.85 : 0.25 });
          if (sfxOn) stemsToMix.push({ url: audioSfx.src, gain: 0.65 });

          await Promise.all(stemsToMix.map(async (stem) => {
            const resp = await fetch(stem.url);
            const arrBuf = await resp.arrayBuffer();
            const decoded = await offlineCtx.decodeAudioData(arrBuf);
            const srcNode = offlineCtx.createBufferSource();
            srcNode.buffer = decoded;
            const gainNode = offlineCtx.createGain();
            gainNode.gain.value = stem.gain;
            srcNode.connect(gainNode);
            gainNode.connect(offlineCtx.destination);
            srcNode.start(0);
          }));

          audioBufferMixed = await offlineCtx.startRendering();
        } catch (audioErr) {
          console.warn('Audio mix skipped:', audioErr);
          audioSupported = false;
        }
      }

      const muxerConfig = {
        target: new ArrayBufferTarget(),
        video: {
          codec: chosenCodec.startsWith('vp') ? 'vp9' : 'avc',
          width: w,
          height: h,
        },
        fastStart: 'in-memory'
      };
      if (audioSupported && audioBufferMixed) {
        muxerConfig.audio = {
          codec: 'aac',
          numberOfChannels: 2,
          sampleRate
        };
      }
      const muxer = new Muxer(muxerConfig);

      let audioEncoder = null;
      if (audioSupported && audioBufferMixed) {
        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (e) => console.error('AudioEncoder error:', e)
        });
        audioEncoder.configure({
          codec: 'mp4a.40.2',
          numberOfChannels: 2,
          sampleRate,
          bitrate: 128_000
        });
      }

      let videoEncoder = null;
      let encoderError = null;
      let encodedChunksCount = 0;

      if (typeof VideoEncoder !== 'undefined') {
        videoEncoder = new VideoEncoder({
          output: (chunk, meta) => {
            encodedChunksCount++;
            const safeMeta = meta ? { ...meta } : {};
            if (!safeMeta.decoderConfig) {
              safeMeta.decoderConfig = {
                codec: chosenCodec,
                colorSpace: {
                  primaries: 'bt709',
                  transfer: 'bt709',
                  matrix: 'bt709',
                  fullRange: false
                }
              };
            } else {
              safeMeta.decoderConfig = {
                ...safeMeta.decoderConfig,
                colorSpace: safeMeta.decoderConfig.colorSpace || {
                  primaries: 'bt709',
                  transfer: 'bt709',
                  matrix: 'bt709',
                  fullRange: false
                }
              };
            }
            muxer.addVideoChunk(chunk, safeMeta);
          },
          error: (e) => {
            encoderError = e;
            console.error('VideoEncoder error:', e);
          }
        });

        videoEncoder.configure({
          codec: chosenCodec,
          width: w,
          height: h,
          bitrate: 4_000_000,
          framerate: chosenFps
        });
      } else {
        throw new Error('এই ব্রাউজারে WebCodecs VideoEncoder সাপোর্ট নেই।');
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

        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const canvases = doc ? Array.from(doc.querySelectorAll('canvas')).filter(c => c.width > 0 && c.height > 0) : [];
        const svg = doc ? doc.querySelector('svg') : null;
        if (canvases.length > 0) {
          for (const c of canvases) {
            ctx.drawImage(c, 0, 0, w, h);
          }
        } else if (svg) {
          const svgData = new XMLSerializer().serializeToString(svg);
          const img = new Image();
          await new Promise((res) => {
            img.onload = res;
            img.onerror = res;
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
          });
          ctx.drawImage(img, 0, 0, w, h);

          // Subtitle / Caption drawing support on rendered frames
          const captionEl = doc ? doc.querySelector('#caption') : null;
          if (captionEl && captionEl.style.opacity !== '0' && captionEl.textContent.trim()) {
            const words = Array.from(captionEl.querySelectorAll('.caption-word'));
            const fullText = words.map(w => w.textContent.trim()).join(' ') || captionEl.textContent.trim();
            if (fullText) {
              ctx.save();
              ctx.font = 'bold 42px HindSiliguriFixed, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const capX = w / 2;
              const capY = 896;

              // Stroke
              ctx.lineWidth = 10;
              ctx.strokeStyle = '#2a1f1c';
              ctx.lineJoin = 'round';
              ctx.strokeText(fullText, capX, capY);

              // Fill
              ctx.fillStyle = '#f2b234';
              ctx.fillText(fullText, capX, capY);
              ctx.restore();
            }
          }
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '28px sans-serif';
          ctx.fillText(`Frame: ${i}`, 40, 80);
        }

        const timestampMicros = Math.round(i * (1_000_000 / chosenFps));
        const frame = new VideoFrame(canvas, { timestamp: timestampMicros });
        videoEncoder.encode(frame, { keyFrame: i % chosenFps === 0 });
        frame.close();

        // Control encoder backpressure
        if (videoEncoder.encodeQueueSize > 6) {
          await new Promise(r => setTimeout(r, 10));
        }

        const pct = Math.round(((i + 1) / renderFrames) * 100);
        progressBar.style.width = `${pct}%`;
        logText.textContent = `GPU এনকোডিং: ${pct}% (${i + 1}/${renderFrames})`;
      }

      logText.textContent = 'MP4 কন্টেইনারে প্যাক করা হচ্ছে...';
      await videoEncoder.flush();

      if (audioEncoder && audioBufferMixed) {
        logText.textContent = 'অডিও এনকোড ও প্যাক করা হচ্ছে...';
        const ch0 = audioBufferMixed.getChannelData(0);
        const ch1 = audioBufferMixed.numberOfChannels > 1 ? audioBufferMixed.getChannelData(1) : ch0;
        const totalSamples = audioBufferMixed.length;
        const chunkSamples = 4096;
        for (let offset = 0; offset < totalSamples; offset += chunkSamples) {
          const count = Math.min(chunkSamples, totalSamples - offset);
          const planar = new Float32Array(count * 2);
          planar.set(ch0.subarray(offset, offset + count), 0);
          planar.set(ch1.subarray(offset, offset + count), count);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: count,
            numberOfChannels: 2,
            timestamp: Math.round((offset / sampleRate) * 1_000_000),
            data: planar
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
        await audioEncoder.flush();
      }

      if (encodedChunksCount === 0) {
        throw new Error('ব্রাউজার GPU ফ্রেম এনকোড করতে পারেনি।');
      }

      muxer.finalize();
      const buffer = muxer.target.buffer;
      const finalBlob = new Blob([buffer], { type: 'video/mp4' });

      const renderSec = ((performance.now() - t0) / 1000).toFixed(2);
      const sizeMb = (finalBlob.size / (1024 * 1024)).toFixed(2);

      const projName = projectSelect.value || 'studio';
      const exportName = `${projName}-export-${Date.now()}.mp4`;

      // Trigger download to mobile Download folder
      const url = URL.createObjectURL(finalBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      logText.textContent = `✓ সফল! ${sizeMb} MB রেন্ডার হয়েছে। ফোনের "Download" ফোল্ডারে ${exportName} সেভ হচ্ছে!`;

    } catch (err) {
      console.error('Render error:', err);
      const stackLine = (err.stack || '').split('\n')[1]?.trim() || '';
      logText.textContent = `ত্রুটি: ${err.message}${stackLine ? ' [' + stackLine + ']' : ''}`;
      console.error(err);
    } finally {
      exportBtn.disabled = false;
    }
  });

  // Auto-restore open state on reload or launch via URL parameter (e.g. ?project=name&openPlayer=1)
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const paramProj = urlParams.get('project');
    const paramFile = urlParams.get('file');
    const paramFullscreen = urlParams.get('fullscreen');
    const shouldOpen = urlParams.get('openPlayer') === '1' || urlParams.has('player') || Boolean(paramProj) || localStorage.getItem(STATE_KEY_OPEN) === '1';

    if (paramProj) {
      localStorage.setItem(STATE_KEY_PROJ, paramProj);
    }
    if (paramFile) {
      localStorage.setItem(STATE_KEY_FILE, paramFile);
    }
    if (paramFullscreen === '1') {
      localStorage.setItem(STATE_KEY_FULLSCREEN, '1');
    }

    if (shouldOpen) {
      openPlayer();
    }
  } catch {}

})();
