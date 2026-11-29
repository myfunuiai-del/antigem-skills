/* Video Dependencies Popup & Auto-Skill Compact Prompt Builder (Separate File) */
(function () {
  const STORE_KEY = 'mkprompt_studio_v2';
  const DEFAULT_VIDEO_SKILLS = [
    'rea-video', 'yt-viral', 'yt-script', 'yt-edit', 'beat-sync-editing',
    'svg-generator', 'remotion-video-studio', 'real-sfx', 'yt-package', 'yt-chapters', 'yt-shorts'
  ];

  const depState = {
    serverLive: false,
    folderPath: '',
    savedStoryPath: '',
    audioInfo: null,
    resumeInfo: null,
    files: {
      voice: { label: 'ভয়েসওভার অডিও', hint: 'voice.mp3 / narration.wav', found: false, names: [] },
      srt: { label: 'সাবটাইটেল', hint: 'subtitles.srt / voice.srt', found: false, names: [] },
      bgm: { label: 'ব্যাকগ্রাউন্ড মিউজিক', hint: 'bgm.mp3 / music.mp3', found: false, names: [] },
      leadChar: { label: 'লিড ক্যারেক্টার', hint: 'char.png / hero.svg / puppet.png', found: false, names: [] },
      sceneImgs: { label: 'সংগৃহীত সিন ছবি / SVG', hint: 'scene1.png / bg.svg', found: false, names: [] },
      refVideo: { label: 'রেফারেন্স ভিডিও', hint: 'ref.mp4 / sample.mp4', found: false, names: [] },
      reaStyle: { label: 'REA স্টাইল ও অডিও ব্লুপ্রিন্ট', hint: 'VIDEO.md / audio.md / style.json', found: false, names: [] },
      storyboard: { label: 'স্ক্রিপ্ট ও স্টোরিবোর্ড', hint: 'script.md / storyboard.json', found: false, names: [] }
    },
    installedSkills: [...DEFAULT_VIDEO_SKILLS],
    selectedSkills: new Set(['beat-sync-editing', 'svg-generator', 'remotion-video-studio', 'real-sfx', 'yt-package', 'yt-chapters']),
    storyMode: 'story',
    execMode: 'single',
    opts: {
      map: false,
      realsfx: true,
      banglaFont: true,
      shorts: false
    }
  };

  let currentBrowseDir = '/sdcard/Download';
  let currentBrowseFolders = [];

  function apiBase() {
    return location.protocol.startsWith('http') ? '' : 'http://127.0.0.1:4173';
  }

  function buildModalHTML() {
    const backdrop = document.createElement('div');
    backdrop.className = 'dep-backdrop';
    backdrop.id = 'depBackdrop';
    backdrop.innerHTML = `
      <div class="dep-modal" role="dialog" aria-modal="true" aria-labelledby="depTitle">
        <div class="dep-header">
          <div class="dep-header-left">
            <h2 id="depTitle">ভিডিও ডিপেন্ডেন্সি</h2>
            <span class="dep-status-pill" id="depServerPill">চেক হচ্ছে...</span>
          </div>
          <button class="dep-close" id="depCloseBtn" title="Close">✕</button>
        </div>

        <div class="dep-body">
          <!-- 1. Folder Selection & Merged Compact File List -->
          <div>
            <span class="dep-sec-label">১. প্রজেক্ট ফোল্ডার ও ফাইল তালিকা</span>
            <div class="dep-folder-row">
              <button type="button" class="dep-pick-btn" id="depBrowseBtn" style="padding:7px 11px;font-size:0.78rem;">📁 ফোল্ডার</button>
              <button type="button" class="dep-sc-btn" id="depNewProjToggle" style="padding:7px 9px;font-size:0.76rem;color:var(--accent);border-color:var(--border);">+ নতুন</button>
              <input type="text" id="depFolderPath" class="dep-input" placeholder="/sdcard/Download/MyVideo" />
              <button type="button" class="dep-sc-btn" id="depScanPathBtn" style="padding:7px 11px;font-size:0.78rem;color:var(--text);" title="পুনরায় স্ক্যান">স্ক্যান</button>
            </div>
            <div class="dep-newproj-box" id="depNewProjBox">
              <input type="text" id="depNewProjName" class="dep-input" placeholder="নতুন প্রজেক্টের নাম (যেমন: ChinaJapanHistory)" style="flex:1;" />
              <button type="button" class="dep-select-here" id="depCreateProjBtn">তৈরি করুন</button>
            </div>
            <div class="dep-scan-status" id="depScanStatus">ফোল্ডার সিলেক্ট করলেই ভেতরের সব ফাইল ও ভয়েস ডিউরেশন অটো-স্ক্যান হয়ে যাবে।</div>
            <div class="dep-info-banner" id="depAudioBanner"></div>
            <div class="dep-info-banner resume" id="depResumeBanner"></div>

            <!-- Merged Compact Scrollable Checklist directly inside Section 1 -->
            <div class="dep-checklist" id="depChecklist" style="margin-top:6px;"></div>

            <div class="dep-browser" id="depBrowser">
              <div class="dep-browser-bar">
                <span class="dep-browser-path" id="depBrowserPath">/sdcard/Download</span>
                <button type="button" class="dep-sc-btn" id="depBrowserClose">বন্ধ</button>
              </div>
              <div class="dep-shortcuts" id="depShortcuts"></div>
              <input type="text" id="depFolderSearch" class="dep-input" placeholder="ফোল্ডার খুঁজুন..." style="margin-bottom:7px;padding:6px 10px;font-size:0.76rem;" />
              <div class="dep-folder-list" id="depFolderList"></div>
              <div class="dep-browser-actions">
                <span id="depBrowserFileCount" style="font-size:0.72rem;color:var(--muted);"></span>
                <button type="button" class="dep-select-here" id="depSelectHereBtn">✓ এই ফোল্ডারটি সিলেক্ট করুন</button>
              </div>
            </div>
          </div>

          <!-- Optional Reference URL -->
          <div>
            <span class="dep-sec-label">রেফারেন্স ভিডিও লিংক (YouTube / অনলাইন লিংক — Optional)</span>
            <input type="text" id="depRefUrl" class="dep-input" placeholder="https://youtube.com/watch?v=... (না থাকলে ফাঁকা রাখুন)" />
          </div>

          <!-- 2. Voice+SRT Ready OR Story OR Topic -->
          <div>
            <span class="dep-sec-label">২. গল্পের সোর্স (ভয়েস + SRT থাকলে গল্প পেস্ট করতে হবে না)</span>
            <div class="dep-tabs">
              <button type="button" class="dep-tab active" data-smode="story">গল্প আছে</button>
              <button type="button" class="dep-tab" data-smode="srt_only">ভয়েস + SRT রেডি</button>
              <button type="button" class="dep-tab" data-smode="topic">টপিক দিন</button>
            </div>
            <div id="depStoryPane">
              <textarea id="depStoryText" class="dep-textarea" placeholder="যত বড় গল্পই হোক এখানে পেস্ট করুন — Generate ক্লিক করলেই অটো নাম দিয়ে .txt ফাইল বানিয়ে শুধু ফাইল পাথ প্রম্পটে দেবে..."></textarea>
              <div class="dep-scan-status" id="depStoryStatus"></div>
            </div>
            <div id="depSrtPane" style="display:none;">
              <textarea id="depVisualNotes" class="dep-textarea" style="min-height:66px;" placeholder="(Optional) বিশেষ ভিজ্যুয়াল নোট — যেমন: 0:15 এ চীন→জাপান ম্যাপ, 0:40 এ হিটলারের ছবি দেখাবে। ফাঁকা রাখলে .srt শুনে এজেন্ট নিজেই ভিজ্যুয়াল সাজাবে..."></textarea>
            </div>
            <div id="depTopicPane" style="display:none;">
              <div class="dep-grid-2">
                <select id="depGenre" class="dep-select">
                  <option value="Storytelling / Mystery">স্টোরিটেলিং / রহস্য</option>
                  <option value="Documentary / History">ডকুমেন্টারি / ইতিহাস</option>
                  <option value="Explainer / Case Study">এক্সপ্লেইনার / কেস স্টাডি</option>
                  <option value="Facts / Psychology">ফ্যাক্টস / সাইকোলজি</option>
                  <option value="Motivation / Biography">মোটিভেশন / বায়োগ্রাফি</option>
                </select>
                <input type="text" id="depTopicInput" class="dep-input" placeholder="টপিকের নাম লিখুন (যেমন: চীন কেন জাপান দখল করতে পারেনি)" />
              </div>
            </div>
          </div>

          <!-- 3. Video Format, Style & Output Settings (Clear Separated Box) -->
          <div class="dep-card-section">
            <span style="font-size:0.86rem;font-weight:700;color:#ffd08a;margin-bottom:2px;display:block;">৩. ফরম্যাট, কোয়ালিটি ও স্টাইল সেটিংস</span>

            <!-- Format & Quality Grid -->
            <div class="dep-grid-2">
              <div>
                <span class="dep-sec-label">ফরম্যাট</span>
                <select id="depFormat" class="dep-select">
                  <option value="16:9 YouTube">16:9 YouTube</option>
                  <option value="9:16 Reels/Shorts">9:16 Reels / Shorts</option>
                  <option value="Both 16:9 + 9:16">দুটোই (16:9 + 9:16)</option>
                </select>
              </div>
              <div>
                <span class="dep-sec-label">রেন্ডার কোয়ালিটি প্রিসেট</span>
                <select id="depQuality" class="dep-select">
                  <option value="1080p_24">Cinema 1080p (24 fps • CRF 18 — ফিল্ম লুক)</option>
                  <option value="720p_24" selected>Balanced 720p (24 fps • CRF 20 — ফাস্ট & কুল)</option>
                  <option value="1080p_60">Ultra Smooth 1080p (60 fps • CRF 18 — হাই মোশন)</option>
                  <option value="720p_60">Smooth 720p (60 fps • CRF 20)</option>
                  <option value="draft">Fast Draft (540p • 16 fps • CRF 24 — প্রিভিউ)</option>
                </select>
              </div>
            </div>

            <!-- Language -->
            <div>
              <span class="dep-sec-label">ভিডিওর ভাষা (Script + Caption)</span>
              <select id="depLang" class="dep-select">
                <option value="Bangla (বাংলা)">বাংলা (Bangla)</option>
                <option value="English">English</option>
                <option value="Banglish (বাংলা + English terms)">বাংলিশ (Bangla + English)</option>
              </select>
            </div>

            <!-- Style & Skill -->
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="dep-sec-label" style="margin:0;">অ্যানিমেশন স্টাইল ও অ্যানিমেশন স্কিল</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="dep-sc-btn" id="depAutoDetectBtn" title="গল্প বা টপিকের প্রথম ক্লু দেখে অটো স্টাইল সিলেক্ট করুন" style="padding:4px 9px;font-size:0.74rem;color:#6ee7b7;border-color:rgba(16,185,129,0.45);background:rgba(16,185,129,0.12);">✨ অটো-ডিটেক্ট</button>
                  <button type="button" class="dep-sc-btn" id="depOpenPreviewBtn" style="padding:4px 10px;font-size:0.74rem;color:#fde68a;border-color:rgba(245,185,66,0.45);background:rgba(245,185,66,0.1);">🎬 ১০টি লাইভ প্রিভিউ</button>
                </div>
              </div>
              <div class="dep-grid-2">
                <select id="depStyle" class="dep-select">
                  <option value="">— রেফারেন্স স্টাইল: ফাঁকা (ঐচ্ছিক) —</option>
                  <option value="Follow REA Style File in Folder (VIDEO.md / style-bible.json)">ফোল্ডারের REA স্টাইল ফাইল অনুযায়ী</option>
                  <option value="Match Reference Video Style (via rea-video)">রেফারেন্স ভিডিও অনুযায়ী (rea-video)</option>
                  <option value="Ricks Clip Style (2D Character + 3D World — reuse ~/remotion-studio/animation-assets/ricks-clip/)">Ricks Clip Style (2D Char + 3D World)</option>
                  <option value="Kurzgesagt style (/kurzgesagt — bold flat vector, rich gradients, rim light & glow)">Kurzgesagt Style (/kurzgesagt)</option>
                  <option value="Paper Cut-out (/papercut — torn paper edges, layered drop shadows, pop-up motion)">Paper Cut-out (/papercut)</option>
                  <option value="Claymation (/claymation — plasticine stop-motion, 12fps squash & stretch, warm studio lighting)">Claymation (/claymation)</option>
                  <option value="Anime Watercolor (/anime — dreamy watercolour sky, soft painted clouds, drifting petals)">Anime Watercolor (/anime)</option>
                  <option value="Stickman (/stickman — expressive hand-wobbled ink stick figures on warm paper, snappy timing)">Stickman (/stickman)</option>
                  <option value="Ink Wash (/inkwash — sumi-e ink brush painting on rice paper, misty mountains, red seal)">Ink Wash (/inkwash)</option>
                  <option value="Voxel Art (/voxel — crisp isometric 3D block world, sunlit top faces, playful block builds)">Voxel Art (/voxel)</option>
                  <option value="1930s Cartoon (/cartoon1930 — vintage rubber-hose animation, pie-cut eyes, sepia film flicker)">1930s Cartoon (/cartoon1930)</option>
                  <option value="3D Movie style (/movie3d — Pixar-like glossy 3D lighting, specular rim, Three.js depth)">3D Movie Style (/movie3d)</option>
                  <option value="ASCII Art (/ascii — retro phosphor terminal character art, CRT scanlines, monospace motion)">ASCII Art (/ascii)</option>
                  <option value="Editorial Documentary Collage">ডকুমেন্টারি কোলাজ (Vox/Harris)</option>
                  <option value="Hand-Drawn Painting / Scribble">পেইন্টিং / হ্যান্ড-ড্রন স্কেচ</option>
                  <option value="2D Vector + Three.js Motion">2D ভেক্টর + Three.js</option>
                </select>
                <select id="depAnimSkill" class="dep-select">
                  <option value="">অ্যানিমেশন স্কিল: ডিফল্ট (remotion + svg)</option>
                  <option value="__custom__">কাস্টম স্কিল লিখুন...</option>
                </select>
              </div>
              <input type="text" id="depCustomStyle" class="dep-input" style="margin-top:7px;display:none;" placeholder="কাস্টম অ্যানিমেশন স্কিলের নাম লিখুন (যেমন: puppet-skill, origami-skill)" />
            </div>

            <!-- Extra Feature Toggles -->
            <div>
              <span class="dep-sec-label">অতিরিক্ত ফিচার</span>
              <div class="dep-chips" id="depChips">
                <button type="button" class="dep-chip on" data-opt="realsfx">✓ real-sfx (৭২+৭৮ রিয়েল সাউন্ড)</button>
                <button type="button" class="dep-chip on" data-opt="banglaFont">✓ HindSiliguriFixed বাংলা ফন্ট</button>
                <button type="button" class="dep-chip" data-opt="map">GeoJSON রিয়েল ম্যাপ আছে</button>
                <button type="button" class="dep-chip" data-opt="shorts">লং থেকে yt-shorts কাটবে</button>
              </div>
            </div>
          </div>

          <!-- 5. Execution Mode -->
          <div>
            <span class="dep-sec-label">৪. এক্সিকিউশন মোড (কনটেক্সট আউটপুট ও কোয়ালিটি প্রোটেকশন)</span>
            <div class="dep-modes">
              <button type="button" class="dep-mode active" data-emode="subagent">
                <div class="dep-mode-title">সাব-এজেন্ট টিম (Recommended)</div>
                <div class="dep-mode-sub">ডিরেক্টর + ৪ ফ্রেশ সাব-এজেন্ট — প্রতিটি ভারী কাজ আলাদা ফ্রেশ কনটেক্সটে</div>
              </button>
              <button type="button" class="dep-mode" data-emode="jarvis">
                <div class="dep-mode-title">Jarvis ৪-ফেজ "Next" মোড</div>
                <div class="dep-mode-sub">handoff.json দিয়ে ৪ ফেজে ভাগ — নতুন চ্যাটে "Next" বলে রিজিউম</div>
              </button>
              <button type="button" class="dep-mode" data-emode="single">
                <div class="dep-mode-title">ফাস্ট ১-চ্যাট (৩ চেকপয়েন্ট)</div>
                <div class="dep-mode-sub">ছোট Shorts (৩০-৬০s) — একই চ্যাটে দ্রুত শেষ</div>
              </button>
            </div>
          </div>

          <!-- 6. Generate Button & Output -->
          <button type="button" class="dep-gen-btn" id="depGenBtn">ছোট মাস্টার প্রম্পট জেনারেট করুন</button>

          <div class="dep-output-wrap" id="depOutputWrap">
            <div class="dep-output-top">
              <span class="dep-sec-label" style="margin:0;color:var(--accent);">Ready English Master Prompt (Compact)</span>
              <button type="button" class="copy-btn" id="depCopyBtn">Copy Prompt</button>
            </div>
            <div class="dep-output-text" id="depOutputText"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function saveLocalState() {
    try {
      const data = {
        folderPath: document.getElementById('depFolderPath')?.value || '',
        refUrl: document.getElementById('depRefUrl')?.value || '',
        storyMode: depState.storyMode,
        storyText: document.getElementById('depStoryText')?.value || '',
        visualNotes: document.getElementById('depVisualNotes')?.value || '',
        genre: document.getElementById('depGenre')?.value || '',
        topic: document.getElementById('depTopicInput')?.value || '',
        format: document.getElementById('depFormat')?.value || '',
        quality: document.getElementById('depQuality')?.value || 'master',
        lang: document.getElementById('depLang')?.value || '',
        style: document.getElementById('depStyle')?.value || '',
        animSkill: document.getElementById('depAnimSkill')?.value || '',
        customStyle: document.getElementById('depCustomStyle')?.value || '',
        execMode: depState.execMode,
        opts: depState.opts
      };
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch {}
  }

  function restoreLocalState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.folderPath) document.getElementById('depFolderPath').value = d.folderPath;
      if (d.refUrl) document.getElementById('depRefUrl').value = d.refUrl;
      if (d.storyText) document.getElementById('depStoryText').value = d.storyText;
      if (d.visualNotes) document.getElementById('depVisualNotes').value = d.visualNotes;
      if (d.genre) document.getElementById('depGenre').value = d.genre;
      if (d.topic) document.getElementById('depTopicInput').value = d.topic;
      if (d.format) document.getElementById('depFormat').value = d.format;
      if (d.quality) document.getElementById('depQuality').value = d.quality;
      if (d.lang) document.getElementById('depLang').value = d.lang;
      if (d.style) document.getElementById('depStyle').value = d.style;
      if (d.animSkill) depState.savedAnimSkill = d.animSkill;
      if (d.customStyle) document.getElementById('depCustomStyle').value = d.customStyle;
      if (d.storyMode) {
        setStoryMode(d.storyMode);
      }
      if (d.execMode) {
        depState.execMode = d.execMode;
        document.querySelectorAll('.dep-mode').forEach(m => m.classList.toggle('active', m.dataset.emode === d.execMode));
      }
      if (d.opts) {
        depState.opts = { ...depState.opts, ...d.opts };
        document.querySelectorAll('#depChips .dep-chip').forEach(chip => {
          const k = chip.dataset.opt;
          const on = !!depState.opts[k];
          chip.classList.toggle('on', on);
          const clean = chip.textContent.replace(/^✓\s*/, '');
          chip.textContent = on ? `✓ ${clean}` : clean;
        });
      }
    } catch {}
  }

  function setStoryMode(mode) {
    depState.storyMode = mode;
    document.querySelectorAll('.dep-tab').forEach(t => t.classList.toggle('active', t.dataset.smode === mode));
    document.getElementById('depStoryPane').style.display = mode === 'story' ? 'block' : 'none';
    document.getElementById('depSrtPane').style.display = mode === 'srt_only' ? 'block' : 'none';
    document.getElementById('depTopicPane').style.display = mode === 'topic' ? 'block' : 'none';
  }

  function renderChecklist() {
    const box = document.getElementById('depChecklist');
    box.innerHTML = Object.entries(depState.files).map(([key, item]) => {
      const meta = item.names.length
        ? (item.names.length > 1 ? `${item.names.length}টি ফাইল (${item.names[0]})` : item.names[0])
        : '';
      return `
        <div class="dep-item ${item.found ? 'found' : ''}">
          <span class="tick">${item.found ? '✓' : '•'}</span>
          <span class="dep-item-label">${item.label}</span>
          ${meta 
            ? `<span class="file-meta" title="${item.names.join(', ')}">${meta}</span>` 
            : `<span class="file-hint">${item.hint}</span>`}
        </div>
      `;
    }).join('');
  }

  const NON_ANIM_SKILLS = new Set([
    'chisle-ponytail-efficiency', 'debug-agent', 'fast-android-automation',
    'fast-browser-automation', 'image-organizer', 'project-builder', 'run',
    'verify', 'video-content-analyzer', 'rea-video', 'real-sfx', 'beat-sync-editing',
    'yt-audit', 'yt-chapters', 'yt-comment', 'yt-edit', 'yt-package',
    'yt-plan', 'yt-retention', 'yt-script', 'yt-seo', 'yt-shorts', 'yt-viral'
  ]);

  function syncCustomAnimInput() {
    const sel = document.getElementById('depAnimSkill');
    const customBox = document.getElementById('depCustomStyle');
    if (!sel || !customBox) return;
    customBox.style.display = sel.value === '__custom__' ? 'block' : 'none';
  }

  function renderAnimSkillDropdown() {
    const sel = document.getElementById('depAnimSkill');
    if (!sel) return;
    const prev = sel.value || depState.savedAnimSkill || '';
    const animSkills = depState.installedSkills.filter(s => !NON_ANIM_SKILLS.has(s) && s !== 'remotion-video-studio' && s !== 'svg-generator');
    const opts = [
      `<option value="">অ্যানিমেশন স্কিল: ডিফল্ট (remotion + svg)</option>`,
      ...animSkills.map(s => `<option value="${s}">${s}</option>`),
      `<option value="__custom__">কাস্টম স্কিল লিখুন...</option>`
    ];
    sel.innerHTML = opts.join('');
    if (prev === '__custom__' || (prev && animSkills.includes(prev))) sel.value = prev;
    syncCustomAnimInput();
  }

  async function checkServerAndLoadSkills() {
    const pill = document.getElementById('depServerPill');
    try {
      const res = await fetch(`${apiBase()}/api/health`);
      if (!res.ok) throw new Error('offline');
      depState.serverLive = true;
      pill.textContent = '● Live';
      pill.className = 'dep-status-pill live';

      const sRes = await fetch(`${apiBase()}/api/skills`);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (Array.isArray(sData.skills) && sData.skills.length) {
          depState.installedSkills = sData.skills;
          renderAnimSkillDropdown();
        }
      }
    } catch {
      depState.serverLive = false;
      pill.textContent = '○ Offline (mkprompt চালান)';
      pill.className = 'dep-status-pill offline';
      renderAnimSkillDropdown();
    }
  }

  function renderFolderList(filterText = '') {
    const listEl = document.getElementById('depFolderList');
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? currentBrowseFolders.filter(f => f.name.toLowerCase().includes(q))
      : currentBrowseFolders;

    let html = '';
    if (depState.parentDir) {
      html += `<button type="button" class="dep-folder-entry" data-go="${depState.parentDir}"><span>⬆ .. (আগের ফোল্ডার)</span><span></span></button>`;
    }
    if (!filtered.length) {
      html += `<div style="font-size:0.75rem;color:var(--muted);padding:6px;">${q ? 'কোনো মিল পাওয়া যায়নি।' : 'ভেতরে আর কোনো সাব-ফোল্ডার নেই — নিচের সবুজ বাটনে চাপ দিন।'}</div>`;
    } else {
      filtered.forEach(f => {
        html += `<button type="button" class="dep-folder-entry" data-go="${f.path}"><span>📁 ${f.name}</span><span style="color:var(--muted);font-size:0.7rem;">খুলুন →</span></button>`;
      });
    }
    listEl.innerHTML = html;
    listEl.querySelectorAll('[data-go]').forEach(b =>
      b.addEventListener('click', () => openFolderBrowser(b.dataset.go))
    );
  }

  async function openFolderBrowser(targetDir) {
    const browserEl = document.getElementById('depBrowser');
    const pathEl = document.getElementById('depBrowserPath');
    const listEl = document.getElementById('depFolderList');
    const scEl = document.getElementById('depShortcuts');
    const countEl = document.getElementById('depBrowserFileCount');
    const searchEl = document.getElementById('depFolderSearch');

    browserEl.classList.add('open');
    if (searchEl) searchEl.value = '';
    listEl.innerHTML = '<div style="font-size:0.76rem;color:var(--muted);padding:6px;">লোড হচ্ছে...</div>';

    try {
      const q = targetDir ? `?dir=${encodeURIComponent(targetDir)}` : '';
      const res = await fetch(`${apiBase()}/api/browse${q}`);
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Cannot read folder');

      currentBrowseDir = data.dir;
      depState.parentDir = data.parent;
      currentBrowseFolders = data.folders || [];
      pathEl.textContent = data.dir;
      countEl.textContent = `এই ফোল্ডারে ${data.fileCount}টি ফাইল আছে`;

      scEl.innerHTML = (data.shortcuts || []).map(s =>
        `<button type="button" class="dep-sc-btn" data-go="${s.path}">${s.label}</button>`
      ).join('');
      scEl.querySelectorAll('[data-go]').forEach(b =>
        b.addEventListener('click', () => openFolderBrowser(b.dataset.go))
      );

      renderFolderList('');
    } catch {
      listEl.innerHTML = `<div style="font-size:0.75rem;color:#fca5a5;padding:6px;">সার্ভার কানেক্ট হয়নি। টার্মিনালে <code>mkprompt</code> চালিয়ে http://127.0.0.1:4173 ওপেন করুন।</div>`;
    }
  }

  async function scanFolderViaApi(targetDir) {
    const statusEl = document.getElementById('depScanStatus');
    const dir = (targetDir || '').trim();
    if (!dir) return;

    try {
      const res = await fetch(`${apiBase()}/api/scan?dir=${encodeURIComponent(dir)}`);
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Scan failed');

      document.getElementById('depFolderPath').value = data.dir;
      Object.entries(depState.files).forEach(([key, obj]) => {
        const list = data.files[key] || [];
        obj.found = list.length > 0;
        obj.names = list;
      });

      // Auto-select REA Style File mode if VIDEO.md / style-bible.json detected!
      if (depState.files.reaStyle.found) {
        document.getElementById('depStyle').value = 'Follow REA Style File in Folder (VIDEO.md / style-bible.json)';
        depState.selectedSkills.delete('rea-video');
      } else if (depState.files.refVideo.found) {
        document.getElementById('depStyle').value = 'Match Reference Video Style (via rea-video)';
        depState.selectedSkills.add('rea-video');
      }
      if (depState.files.srt.found) {
        depState.selectedSkills.add('yt-edit');
        if (depState.files.voice.found && !data.storyFile) {
          setStoryMode('srt_only');
        }
      }

      if (data.storyFile) {
        depState.savedStoryPath = data.storyFile;
        const ta = document.getElementById('depStoryText');
        if (ta && !ta.value.trim() && data.storyText) ta.value = data.storyText;
        document.getElementById('depStoryStatus').textContent = `✓ ফোল্ডারে গল্প ফাইল পাওয়া গেছে: ${data.storyFile}`;
      }

      depState.audioInfo = data.audioInfo || null;
      depState.resumeInfo = data.resumeInfo || null;

      const audioBanner = document.getElementById('depAudioBanner');
      if (depState.audioInfo) {
        const a = depState.audioInfo;
        audioBanner.textContent = `⏱ ভয়েস: ${a.formatted} | Master 30fps: ${a.frames30}f • Draft 16fps: ${a.frames16}f | সাজেশন: ${a.chunks30s}টি ৩০s চাঙ্ক, ~${a.suggestedShots} শট`;
        audioBanner.classList.add('show');
      } else {
        audioBanner.classList.remove('show');
      }

      const resumeBanner = document.getElementById('depResumeBanner');
      if (depState.resumeInfo) {
        const r = depState.resumeInfo;
        resumeBanner.textContent = `♻️ অটো-রিজিউম ডিটেক্টেড (${r.source}): Phase ${r.completedPhase} সম্পন্ন — প্রম্পট অটোমেটিক Phase ${r.nextPhase} থেকে শুরু হবে!`;
        resumeBanner.classList.add('show');
      } else {
        resumeBanner.classList.remove('show');
      }

      renderChecklist();
      saveLocalState();
      document.getElementById('depBrowser').classList.remove('open');
      if (statusEl) {
        statusEl.textContent = `✓ ${data.dir} (সাব-ফোল্ডারসহ) থেকে ${data.totalFiles}টি ফাইল অটো-স্ক্যান করা হয়েছে!`;
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = `স্ক্যান করা যায়নি (${err.message}) — mkprompt সার্ভার চালু আছে কিনা দেখুন।`;
    }
  }

  async function generateCompactPrompt() {
    const folderInput = document.getElementById('depFolderPath').value.trim();
    const refUrl = document.getElementById('depRefUrl').value.trim();
    const storyText = document.getElementById('depStoryText')?.value.trim() || '';
    const visualNotes = document.getElementById('depVisualNotes')?.value.trim() || '';
    const topicInput = document.getElementById('depTopicInput')?.value.trim() || '';
    const genreVal = document.getElementById('depGenre')?.value || 'Documentary / History';
    const format = document.getElementById('depFormat').value;
    const quality = document.getElementById('depQuality').value;
    let fps = 24;
    let qualitySpec = 'Balanced 720p (720p, 24fps, CRF 20)';
    if (quality === '1080p_24') {
      fps = 24;
      qualitySpec = 'Cinema 1080p (1080p, 24fps, CRF 18 — cinematic film look)';
    } else if (quality === '720p_24') {
      fps = 24;
      qualitySpec = 'Balanced 720p (720p, 24fps, CRF 20 — fast & zero-heat)';
    } else if (quality === '1080p_60') {
      fps = 60;
      qualitySpec = 'Ultra Smooth 1080p (1080p, 60fps, CRF 18 — high motion)';
    } else if (quality === '720p_60') {
      fps = 60;
      qualitySpec = 'Smooth 720p (720p, 60fps, CRF 20 — smooth 60fps)';
    } else if (quality === 'draft') {
      fps = 16;
      qualitySpec = 'Fast Draft (540p, 16fps, CRF 24 — rapid preview)';
    }
    const lang = document.getElementById('depLang').value;
    const styleSel = document.getElementById('depStyle').value;
    const customStyle = document.getElementById('depCustomStyle').value.trim();
    const f = depState.files;

    // --- Dynamic Contextual Inference Engine (Zero hardcoding - derived from topic, story, srt, audio & genre) ---
    const contextCorpus = [
      storyText,
      topicInput,
      visualNotes,
      (f.srt.names || []).join(' '),
      (f.voice.names || []).join(' '),
      folderInput
    ].filter(Boolean).join(' ');

    const lowerCorpus = contextCorpus.toLowerCase();
    const hasBangla = /[\u0980-\u09FF]/.test(contextCorpus);
    const isShorts = format.includes('Reels') || format.includes('Shorts') || format.includes('9:16');

    // 1. Bengali Phonetic & Meaning-Based ASCII Slugifier
    function toSafeAsciiSlug(text, isShortFormat) {
      if (!text) return '';
      const banglaMap = {
        'বন্দুক': 'gun', 'যুদ্ধ': 'fight', 'চীন': 'china', 'জাপান': 'japan',
        'বাংলাদেশ': 'bangladesh', 'ইতিহাস': 'history', 'টারমাক্স': 'termux',
        'রহস্য': 'mystery', 'টাকা': 'money', 'কোডিং': 'coding', 'গল্প': 'story',
        'রোবট': 'robot', 'একাত্তর': '1971', 'রাজা': 'king', 'খুন': 'crime',
        'পুলিশ': 'police', 'ডাকাত': 'bandit', 'কাউবয়': 'cowboy', 'ছিনতাই': 'chintai',
        'চুরি': 'churi', 'দুর্ঘটনা': 'accident', 'ভূমিকম্প': 'earthquake', 'বিজ্ঞান': 'science'
      };
      let s = text.trim();
      for (const [bn, en] of Object.entries(banglaMap)) {
        s = s.replace(new RegExp(bn, 'gi'), en);
      }
      // Simple character-level phonetic fallback for Bengali characters
      const charMap = {
        'অ':'o','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','ঋ':'ri','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou',
        'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'chh','জ':'j','ঝ':'jh','ঞ':'n',
        'ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n',
        'প':'p','ফ':'ph','ব':'b','ভ':'bh','ম':'m','য':'j','র':'r','ল':'l','শ':'sh','ষ':'sh','স':'s','হ':'h',
        'ড়':'r','ঢ়':'rh','য়':'y','ৎ':'t','ং':'ng','ঃ':'h','ঁ':'n',
        'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ৃ':'ri','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou','্':''
      };
      s = s.replace(/[\u0980-\u09FF]/g, ch => charMap[ch] || '');
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const prefix = isShortFormat ? 'short-' : 'proj-';
      return s || prefix + Math.random().toString(36).substring(2, 7);
    }

    let cleanFolderInput = folderInput;
    if (cleanFolderInput && /[\u0980-\u09FF]/.test(cleanFolderInput)) {
      cleanFolderInput = cleanFolderInput.replace(/[^\/]+$/, (match) => toSafeAsciiSlug(match, isShorts));
    }

    let derivedSlug = '';
    if (topicInput) {
      derivedSlug = toSafeAsciiSlug(topicInput, isShorts);
    } else if (storyText) {
      const firstPhrase = storyText.split(/[\n.!?]/)[0] || '';
      derivedSlug = toSafeAsciiSlug(firstPhrase.slice(0, 30), isShorts);
    } else if (f.srt.names && f.srt.names.length > 0) {
      derivedSlug = toSafeAsciiSlug(f.srt.names[0].replace(/\.[^/.]+$/, ''), isShorts);
    } else if (f.voice.names && f.voice.names.length > 0) {
      derivedSlug = toSafeAsciiSlug(f.voice.names[0].replace(/\.[^/.]+$/, ''), isShorts);
    }

    const folder = cleanFolderInput || (derivedSlug ? `~/remotion-studio/projects/${derivedSlug}` : '~/remotion-studio/projects/<derived-topic-slug>');

    // Automatically ensure SKILL.md and directory structure exist in target folder
    if (depState.serverLive && folder && !folder.includes('<')) {
      fetch(`${apiBase()}/api/ensure-project-skill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir: folder })
      }).catch(() => {});
    }

    // 2. Derive dynamic visual style from narrative content & genre (Zero hardcoded style!)
    let inferredStyle = '';
    const hasHistory = /(ইতিহাস|যুদ্ধ|চীন|জাপান|বাংলাদেশ|একাত্তর|রাজা|সম্রাট|সুলতান|নবাব|history|war|ancient|empire|battle|military|documentary|biography|archive)/i.test(lowerCorpus);
    const hasTech = /(কম্পিউটার|প্রোগ্রামিং|টারমাক্স|কোডিং|এআই|রোবট|বিজ্ঞান|সফটওয়্যার|tech|ai|code|coding|cyber|future|robot|terminal|programming|gadget|software)/i.test(lowerCorpus);
    const hasMystery = /(রহস্য|ভুত|খুন|অপরাধ|ভৌতিক|রহস্যময়|গোয়েন্দা|mystery|dark|horror|crime|murder|thriller|investigation|secret|noir)/i.test(lowerCorpus);
    const hasFinance = /(টাকা|ব্যবসা|সফলতা|আয়|রিচ|মনস্তত্ত্ব|মানি|money|business|finance|rich|success|psychology|growth|habits|wealth)/i.test(lowerCorpus);
    const hasStorybook = /(গল্প|রাজপুত্র|পরীর|গ্রাম|নদী|ছোটবেলা|স্মৃতি|গ্রামের|fairytale|nostalgia|childhood|village|tale)/i.test(lowerCorpus);

    if (hasHistory || genreVal.includes('Documentary')) {
      inferredStyle = 'Editorial Documentary & Archival Collage (Photo cutouts, textured parchment maps, sepia/monochrome tone, Vox/Harris style)';
    } else if (hasTech) {
      inferredStyle = 'Cyber Kinetic Tech UI (Monospace terminal, dark glassmorphism, glowing neon telemetry, 3D device bezels)';
    } else if (hasMystery || genreVal.includes('Mystery')) {
      inferredStyle = 'Dark Cinematic Noir & Atmospheric Shadows (Low-key lighting, moody mist, suspenseful silhouette framing)';
    } else if (hasFinance || genreVal.includes('Facts') || genreVal.includes('Explainer')) {
      inferredStyle = 'Bold Minimalist Kinetic Infographic (Kurzgesagt-inspired bold vector shapes, vibrant accents, smooth data charts)';
    } else if (hasStorybook || genreVal.includes('Storytelling')) {
      inferredStyle = 'Expressive Hand-Drawn Ink & Watercolor Storybook (Soft paper texture, fluid organic strokes, warm nostalgic lighting)';
    } else if (contextCorpus.trim().length > 0) {
      inferredStyle = 'Contextual Narrative Vector (Tailored dynamically to the emotional beats of the narrative)';
    } else {
      inferredStyle = 'Contextual Narrative Vector (Subagent 1 to inspect narrative mood and dynamically lock style in style-bible.json)';
    }

    // 3. Resolve Style Hierarchy
    const animSkillRaw = document.getElementById('depAnimSkill')?.value || '';
    const chosenAnimSkill = animSkillRaw === '__custom__' ? customStyle : animSkillRaw;
    const hasRef = Boolean(f.refVideo.found || refUrl || (styleSel && styleSel.includes('Match Reference Video Style')));
    const isOnlyRefStyle = (styleSel && styleSel.includes('Match Reference Video Style')) && (!chosenAnimSkill || chosenAnimSkill === 'remotion-video-studio');

    let finalStyleLine = '';
    let styleHierarchyRule = '';

    if (hasRef && !isOnlyRefStyle && (chosenAnimSkill || (styleSel && !styleSel.includes('Match Reference Video Style')))) {
      const primaryArtStyle = chosenAnimSkill || styleSel;
      finalStyleLine = `Primary Visual Art: ${primaryArtStyle} | REA Role: Reference Blueprint & Flavor Only (pacing, rhythm, tension, scene flow)`;
      styleHierarchyRule = `Visual Style Hierarchy (STRICT): The Primary Visual Art Style is "${primaryArtStyle}". All visual assets, character art, shaders, colors, and textures MUST strictly follow "${primaryArtStyle}". The reference video (rea-video) is ONLY a blueprint for story pacing, shot transition timing, comedic/dramatic beats, and camera movement flavor. NEVER copy the visual art or 3D style of the reference video over the chosen primary visual style!`;
    } else if (hasRef && isOnlyRefStyle) {
      finalStyleLine = `Match Reference Video Style (Full visual art, 3D/2D look, and narrative blueprint via rea-video)`;
      styleHierarchyRule = `Visual Style: Strictly follow the exact art style, shader look, and aesthetic of the reference video (via rea-video style-bible.json).`;
    } else if (styleSel && styleSel.includes('REA Style File') && f.reaStyle.found) {
      finalStyleLine = `Follow existing REA style file (${f.reaStyle.names.join(', ')})`;
    } else if (chosenAnimSkill) {
      finalStyleLine = `${chosenAnimSkill} (Custom/Chosen Animation Skill)`;
    } else if (styleSel) {
      finalStyleLine = styleSel;
    } else {
      finalStyleLine = inferredStyle;
    }

    // 4. Story / SRT-Only / Topic handling (Dynamically contextualized, zero static strings)
    let contentLine = '';
    const storyStatus = document.getElementById('depStoryStatus');
    if (depState.storyMode === 'srt_only') {
      const notes = visualNotes;
      contentLine = `Story Source (FINAL Voiceover + SRT): DO NOT rewrite the script. Treat the .srt file directly as the story source (fix obvious ASR spelling errors in captions only if needed) and design a 4-pillar visual mix (User Assets + Code Kinetic/Infographic Motion + Maps/Diagrams + only 6-8 missing Z-Depth art scenes) strictly synced to .srt timestamps.${notes ? `\nVisual Direction Notes: ${notes}` : ''}`;
    } else if (depState.storyMode === 'story') {
      const story = storyText;
      if (story) {
        if (depState.serverLive) {
          try {
            const res = await fetch(`${apiBase()}/api/save-story`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ dir: folder, story })
            });
            const saved = await res.json();
            if (res.ok && saved.path) {
              depState.savedStoryPath = saved.path;
              if (storyStatus) storyStatus.textContent = `✓ গল্প অটো-সেভ হয়েছে: ${saved.path}`;
              contentLine = `Story File (read full story from disk): ${saved.path}`;
            } else {
              throw new Error(saved.error || 'save failed');
            }
          } catch {
            contentLine = `Story:\n"""\n${story}\n"""`;
          }
        } else {
          contentLine = `Story:\n"""\n${story}\n"""`;
        }
      } else if (depState.savedStoryPath) {
        contentLine = `Story File: ${depState.savedStoryPath}`;
      } else {
        contentLine = `Story: Read existing script.md or story.txt from project folder (or prompt user for narrative brief).`;
      }
    } else {
      const topic = topicInput || `High-Retention Outlier ${genreVal} (Subagent 1 to swipe recent 2x+ viral outliers via yt-viral based on current channel context)`;
      contentLine = `Topic: "${topic}" | Genre: ${genreVal} (Run live YouTube outlier research via yt-viral swipe.py & score hooks via yt-script hookscore.py before writing script.md).`;
    }

    // Build exact file inventory (including real relative paths so agent never guesses!)
    const present = [];
    if (f.voice.found) present.push(`Voiceover: ${f.voice.names.join(', ')}`);
    if (f.srt.found) present.push(`SRT: ${f.srt.names.join(', ')}`);
    if (f.bgm.found) present.push(`BGM: ${f.bgm.names.join(', ')}`);
    if (f.leadChar.found) present.push(`Lead Character: ${f.leadChar.names.join(', ')}`);
    if (f.sceneImgs.found) present.push(`Scene Images (${f.sceneImgs.names.length}): ${f.sceneImgs.names.slice(0, 6).join(', ')}${f.sceneImgs.names.length > 6 ? '...' : ''}`);
    if (f.refVideo.found) present.push(`Ref Video: ${f.refVideo.names.join(', ')}`);
    if (refUrl) present.push(`Ref URL: ${refUrl}`);
    if (f.reaStyle.found) present.push(`REA Style File: ${f.reaStyle.names.join(', ')}`);
    if (f.storyboard.found) present.push(`Existing State: ${f.storyboard.names.join(', ')}`);
    const hasAudioMd = f.voice.names.some(n => n.toLowerCase() === 'audio.md') || f.srt.names.some(n => n.toLowerCase() === 'audio.md');
    if (hasAudioMd) present.push(`Audio Tone Spec: audio.md`);

    // Active Skills (Format-Aware: Shorts vs 16:9 Long)
    const activeSkills = new Set(['remotion-video-studio', 'svg-generator', 'beat-sync-editing', 'yt-package']);
    if (!isShorts) {
      activeSkills.add('yt-chapters');
    } else {
      activeSkills.add('yt-shorts');
    }
    if (chosenAnimSkill) activeSkills.add(chosenAnimSkill);
    if ((f.refVideo.found || refUrl) && !f.reaStyle.found) activeSkills.add('rea-video');
    if (depState.storyMode === 'topic' || (depState.storyMode === 'story' && !f.storyboard.found)) {
      activeSkills.add('yt-viral');
      activeSkills.add('yt-script');
    }
    if (f.srt.found) activeSkills.add('yt-edit');
    if (depState.opts.realsfx) activeSkills.add('real-sfx');

    // Core Guardrails (Dynamically triggered by actual narrative content!)
    const rules = [];
    if (styleHierarchyRule) {
      rules.push(styleHierarchyRule);
    }
    // 5. Zero-Auto-Render & Direct Live Player Link
    const projBaseName = folder.replace(/^.*[\/\\]/, '') || 'project';
    const playerDirectLink = `http://127.0.0.1:4173/?project=${projBaseName}&openPlayer=1`;

    rules.push(
      `Inspect existing assets in ${folder} first; NEVER replace user's Lead Character or collected photos (blend photos via editorial cutout/shadow/grade).`,
      `Reusable Style Assets & Skill Check (ZERO-TOKEN REUSE): Check ~/remotion-studio/animation-assets/<style>/modules/ (e.g. lighting.js, water.js, foliage.js, camera-drone.js) BEFORE writing raw code from scratch. If an asset module or animation skill is missing, construct/register it modularly into ~/remotion-studio/animation-assets/<style>/modules/<element>.js or the skills directory upon first run so future scenes reuse it with zero duplicate token waste.`,
      `Modular Per-Scene Assets (NO single-file art cramming): For every missing vector scene, create a dedicated high-detail file (${folder}/assets/scenes/scene1.svg..sceneN.svg) or style-specific Canvas/Three.js scene module matching reference style/proportions with depth blur, multi-stop gradients, rim lighting, and nested bone-rigged animatable <g id="..."> parts (torso -> shoulder -> forearm -> curved hand, eyelid mask blink, RMS lip-sync).`,
      `Visual Consistency across Scenes: Core characters, vehicles (e.g. bus, train, car) and props MUST preserve their identity (matching livery/color palette, proportion, and details) across all cut scenes unless a deliberate story change is requested.`,
      `STRICT ZERO-AUTO-RENDER MANDATE: NEVER automatically render any full MP4 video files during workflow execution! Full video rendering consumes heavy CPU/GPU cycles and overheats Android devices. Instead, finalize "${folder}/src/scene.html" with synchronized audio stems ("${folder}/project/voice_master.mp3", "${folder}/project/bgm.mp3", SFX), and deliver a direct clickable Live Studio Player inspection link: "${playerDirectLink}". The user will inspect real-time playback, audio balance toggles (Voice/BGM/SFX solo), and drag frame scrubbing in the player, and will trigger GPU render directly from the player or instruct you to refine/fix scenes.`,
      `Live Preview Performance: Keep SVG and canvas animation logic deterministic and optimized in src/scene.html so it previews smoothly at full 60fps in the browser player without dropped frames.`
    );

    if (isShorts) {
      rules.push(`Shorts Retention Guard: Code seamless start/end audio-visual loop and rapid 0.5s visual hook so viewers rewatch the Short.`);
    }

    const hasMapInText = /(চীন|জাপান|ভারত|পাকিস্তান|আমেরিকা|ঢাকা|লন্ডন|সীমান্ত|নদী|ম্যাপ|রুট|দেশ|map|route|border|country|ocean|sea|pacific)/i.test(lowerCorpus);
    const needBanglaFont = depState.opts.banglaFont || lang.includes('Bangla') || hasBangla;
    const needRealMap = depState.opts.map || hasMapInText;

    if (needBanglaFont) rules.push(`Offline Bangla font: load ~/remotion-studio/fonts/HindSiliguriFixed-{Regular,SemiBold,Bold}.ttf via @font-face and await document.fonts.ready.`);
    if (needRealMap) rules.push(`For real maps/routes: NEVER draw AI-guessed maps—use accurate GeoJSON/Wikimedia SVG paths + animated stroke-dashoffset.`);
    if (depState.opts.realsfx) rules.push(`Audio: use real-sfx (~/.gemini/config/sfx_library, never synthesize) with --voice-safe --duck --snap-beats --target-lufs -14 + critique.py scoreboard (swap/drop mismatches via sheet.py).`);
    if (hasAudioMd) rules.push(`Audio Tone & Voice Blueprint: Strictly follow project/audio.md Voice Name, Speech Rate, Pitch, Mood (calm/energetic/dramatic), and BGM ducking rules before synthesizing voice via tts-edge.py or mixing stems.`);

    const PLAYBOOK = '/data/user/0/ai.antigem/files/home/remotion-studio/prompts-playbook.json';
    const s1Keys = [];
    if ((f.refVideo.found || refUrl) && !f.reaStyle.found) s1Keys.push('style');
    if (depState.storyMode !== 'srt_only') s1Keys.push('script');
    s1Keys.push('storyboard');
    const s2Keys = depState.opts.map ? ['art', 'art_map'] : ['art'];
    const s3Keys = ['motion', 'qc_render'];
    const s4Keys = ['qc_render'];
    if (depState.opts.realsfx) s4Keys.push('sound');
    s4Keys.push('pack');
    if (depState.opts.shorts) s4Keys.push('pack_shorts');

    const packTask = isShorts
      ? `Worker 4C ('w4c_publish_pack') -> export/publish_pack.md (Shorts seamless audio loop, viral hook, CTR title & pinned comment)`
      : `Worker 4C ('w4c_publish_pack') -> export/publish_pack.md (3 title/thumb pairs, chapters.py timestamps, SEO tags)`;

    let execBlock = '';
    if (depState.execMode === 'subagent') {
      execBlock = `Execution Mode (Hybrid Multi-Tier Subagents + Deterministic Disk Orchestrator):
You are ONLY the lightweight Executive Director. DO NOT run heavy work inside your own context.
Step 0: Read "${folder}/SKILL.md" thoroughly and run "python3 ~/remotion-studio/scripts/orchestrator.py init ${folder}" to ensure complete folder skeleton (project, assets/audio, assets/chars, assets/scenes, assets/maps, src, qc, export) and verify SKILL.md.
Step 1 - Subagent 1 (Script, Audio & Rhythm Lead):
  - Worker 1A (playbook 'w1a_rea_pacing') -> project/style-bible.json
  - Worker 1B (playbook 'w1b_viral_script') -> project/script.md
  - Worker 1C (playbook 'w1c_voice_srt') -> assets/audio/voiceover.mp3 & subtitles.srt
  - Worker 1D (playbook 'w1d_beat_sync') -> project/storyboard.json
Step 2 - Subagent 2 (Art & Asset Director — Zero Missing Scenes):
  - Worker 2A (Characters): Spawns dedicated subagent per main character (Subagent 2A-1 for Lead Character, 2A-2 for Supporting Char, etc. via playbook 'w2a_char_rig') -> saves to assets/chars/
  - Worker 2B (Scenes): Spawns a dedicated subagent for EVERY scene in storyboard.json (Subagent 2B-S1 for Scene 1, 2B-S2 for Scene 2... 2B-SN for Scene N via playbook 'w2b_scene_art') -> saves to assets/scenes/scene[ID].svg
  - Worker 2C: Cartography (playbook 'w2c_map_route') -> saves to assets/maps/
  - Subagent 2 registers each asset via "python3 ~/remotion-studio/scripts/orchestrator.py register-asset ${folder} --type <type> --id <id> --path <rel_path>".
Step 3 - Subagent 3 (Motion & Still QC Lead):
  - Worker 3A (playbook 'w3a_engine_setup') + 3B ('w3b_typography_captions') + 3C ('w3c_motion_math') -> src/scene.html
  - Worker 3D (playbook 'w3d_qc_stills') -> renders 4 PNGs (Hook, Mid, Bangla Caption, End) to qc/ for visual inspection.
Step 4 - Subagent 4 (Audio Stems, Viral Pack & Live Player Hand-off — ZERO AUTO RENDER):
  - Worker 4A ('w4a_chunk_render'): STRICT ZERO AUTO RENDER. DO NOT render full MP4 video! Ensure src/scene.html and all audio stems are ready for live web playback.
  - Worker 4B ('w4b_sfx_master'): Master audio stems & real-sfx tracks for live player mixing.
  - ${packTask}
  - Runs "python3 ~/remotion-studio/scripts/orchestrator.py verify-disk ${folder}" to guarantee 100% disk persistence!
  - DELIVER DIRECT CLICKABLE LIVE PLAYER LINK:
    👉 [🎬 স্টুডিও লাইভ প্লেয়ারে প্রিভিউ দেখুন](${playerDirectLink})
    Deliver clickable file:// links to artifacts and instruct the user to review audio balance, safe zones, and frame scrubbing before rendering.`;
    } else if (depState.execMode === 'jarvis') {
      execBlock = `Execution Mode (Jarvis / Pre-Split 4-Phase "Next" Pipeline — Zero Context Rot):
Execute ONE phase at a time. At the start of each phase, read its full Mind-Map Master Prompts from ${PLAYBOOK}, save all outputs + ${folder}/project/handoff.json, then STOP and report "PHASE_X_DONE — reply 'Next'":
- Phase 1 (Plan & Script): Follow playbook [${s1Keys.join(', ')}] -> save style-bible.json, script.md, storyboard.json, assets-map.json & handoff.json -> STOP.
- Phase 2 (Assets & Maps): Follow playbook [${s2Keys.join(', ')}] -> build MISSING layers -> update assets-map.json & handoff.json -> STOP.
- Phase 3 (Motion & Still QC): Follow playbook [${s3Keys.join(', ')}] -> code src/scene.html & render 4 PNG stills for QC -> save handoff.json -> STOP.
- Phase 4 (Audio Stems, Viral Pack & Live Player Hand-off): Follow playbook [${s4Keys.join(', ')}] -> prepare audio stems + publish pack -> DO NOT render video! Deliver clickable Live Studio Player URL "${playerDirectLink}" -> STOP.`;
    } else {
      execBlock = `Execution Mode (Low-Token Single-Chat Phased Pipeline — ZERO Subagent Explosion):
DO NOT spawn per-scene or per-character subagents (avoid 36x context overhead). Execute all 4 phases cleanly in THIS single chat:
- Phase 1 (Plan & Script): Lock style-bible.json, script.md, voiceover + .srt, and storyboard.json -> save to ${folder}/project/.
- Phase 2 (Template-First Assets): Reuse ready assets from ~/remotion-studio/animation-assets/ricks-clip/ (characters, sets, rig, camera grammar) and ~/remotion-studio/animation-assets/remotion-templates/templates/ (.tsx) instead of drawing 14 giant SVGs from scratch.
- Phase 3 (Motion & Scene): Build ${folder}/src/scene.html (using tsx-to-html.mjs for .tsx templates or modular SVG) synced to .srt timestamps.
- Phase 4 (Audio Stems, Viral Pack & Live Player Hand-off — ZERO AUTO RENDER): Prepare audio stems + publish_pack.md -> DO NOT render MP4! Deliver clickable Live Studio Player URL "${playerDirectLink}" for user inspection.`;
    }

    const audioMetricLine = depState.audioInfo
      ? `Audio Metrics (ffprobe verified): ${depState.audioInfo.seconds}s (${depState.audioInfo.formatted}) -> EXACT TOTAL_FRAMES = ${isDraft ? depState.audioInfo.frames16 : depState.audioInfo.frames30} @ ${fps}fps | Recommended: ${depState.audioInfo.chunks30s} x 30s chunks, ~${depState.audioInfo.suggestedShots} shots.`
      : '';
    const resumeLine = depState.resumeInfo
      ? `AUTO-RESUME ACTIVE (${depState.resumeInfo.source}): Phase ${depState.resumeInfo.completedPhase} is ALREADY DONE. Skip completed phases and START directly from Phase ${depState.resumeInfo.nextPhase} reading existing JSONs in ${folder}/project/.`
      : '';

    // Extract Primary Narrative Signal (First Clue that establishes core topic & mood)
    let primaryClue = '';
    if (topicInput) {
      primaryClue = `Topic: "${topicInput}"`;
    } else if (storyText) {
      const firstLines = storyText.split('\n').filter(l => l.trim().length > 0).slice(0, 2).join(' ') || storyText.slice(0, 120);
      primaryClue = `Story Opening Hook: "${firstLines.slice(0, 140)}..."`;
    } else if (visualNotes) {
      primaryClue = `Visual Direction / SRT Clue: "${visualNotes.slice(0, 120)}..."`;
    } else if (f.srt.names && f.srt.names.length > 0) {
      primaryClue = `SRT Subtitle File: "${f.srt.names[0]}"`;
    } else if (f.voice.names && f.voice.names.length > 0) {
      primaryClue = `Voiceover File: "${f.voice.names[0]}"`;
    } else {
      primaryClue = `Genre / Folder Context: "${genreVal}" (${folder})`;
    }

    const isBroadTopic = Boolean(topicInput && !storyText && topicInput.trim().split(/\s+/).length <= 3);
    const broadTopicWarning = isBroadTopic
      ? `\nTopic Clarification Guard: Topic "${topicInput}" is broad. Subagent 1/Director MUST run live yt-viral outlier research on "${topicInput}", present 2-3 top data-driven narrative angle options based on YouTube outlier performance & reference context, and lock user choice before drafting script.md.`
      : '';

    saveLocalState();

    const sections = [];
    const headerLines = [];
    headerLines.push(`Project Folder: ${folder}`);
    headerLines.push(`Project Protocol: ${folder}/SKILL.md (Strict 4-Phase Stop-Gate Execution Contract)`);
    headerLines.push(`Protocol Mandate: STRICT COMPLIANCE REQUIRED. Read and follow ${folder}/SKILL.md before any action. Subagents must obey the 4-phase stop-gates, dedicated character/scene asset subagents, and physical disk verification.`);
    headerLines.push(`Format: ${format} | Render Preset: ${qualitySpec} | Language: ${lang} | Style: ${finalStyleLine}`);
    headerLines.push(`Primary Signal (First Clue): ${primaryClue}`);
    headerLines.push(`Jarvis / Model Verification: Inspect this primary signal first to verify & lock: (1) Core Topic, (2) Visual Art Style, and (3) Emotional Tone in project/style-bible.json before spawning subagents.${broadTopicWarning}`);
    if (present.length > 0) {
      headerLines.push(`Existing Assets (✓): ${present.join(' | ')}`);
    }
    if (activeSkills.size > 0) {
      headerLines.push(`Active Skills: ${Array.from(activeSkills).join(', ')}`);
    }
    if (audioMetricLine) headerLines.push(audioMetricLine);
    if (resumeLine) headerLines.push(resumeLine);
    sections.push(headerLines.join('\n'));

    if (contentLine) {
      sections.push(contentLine);
    }

    if (rules.length > 0) {
      rules.unshift(`MANDATORY ZERO-AUTO-RENDER PROTOCOL (${folder}/SKILL.md): Read ${folder}/SKILL.md first. You are bound by the 4-Phase Stop-Gates. You are strictly forbidden from automatically rendering full MP4 video files during agent execution. Always deliver the Live Studio Player link (${playerDirectLink}) so the user can test playback, safe zones, and audio balance first.`);
      sections.push(`Core Guardrails:\n- ${rules.join('\n- ')}`);
    }

    if (execBlock) {
      sections.push(execBlock);
    }

    return sections.join('\n\n');
  }

  function init() {
    const backdrop = buildModalHTML();
    renderChecklist();
    restoreLocalState();
    renderAnimSkillDropdown();
    checkServerAndLoadSkills();

    const openBtn = document.getElementById('openDepModalBtn');
    const closeBtn = document.getElementById('depCloseBtn');
    const browseBtn = document.getElementById('depBrowseBtn');
    const newProjToggle = document.getElementById('depNewProjToggle');
    const createProjBtn = document.getElementById('depCreateProjBtn');
    const scanPathBtn = document.getElementById('depScanPathBtn');
    const browserCloseBtn = document.getElementById('depBrowserClose');
    const selectHereBtn = document.getElementById('depSelectHereBtn');
    const searchInput = document.getElementById('depFolderSearch');
    const genBtn = document.getElementById('depGenBtn');
    const copyBtn = document.getElementById('depCopyBtn');
    const openPreviewBtn = document.getElementById('depOpenPreviewBtn');
    const autoDetectBtn = document.getElementById('depAutoDetectBtn');

    if (autoDetectBtn) {
      autoDetectBtn.addEventListener('click', () => {
        const storyVal = document.getElementById('depStoryText')?.value.trim() || '';
        const topicVal = document.getElementById('depTopicInput')?.value.trim() || '';
        const notesVal = document.getElementById('depVisualNotes')?.value.trim() || '';
        const genreVal = document.getElementById('depGenre')?.value || '';
        const styleSel = document.getElementById('depStyle');
        const animSel = document.getElementById('depAnimSkill');
        
        const corpus = [topicVal, storyVal, notesVal, genreVal].filter(Boolean).join(' ').toLowerCase();
        
        let targetVal = '';
        let targetSkill = 'animation-styles';
        if (/(ইতিহাস|যুদ্ধ|চীন|জাপান|বাংলাদেশ|একাত্তর|রাজা|সম্রাট|সুলতান|নবাব|history|war|ancient|empire|battle|military|documentary|biography)/i.test(corpus) || genreVal.includes('Documentary')) {
          targetVal = 'Editorial Documentary Collage';
          targetSkill = '';
        } else if (/(কম্পিউটার|প্রোগ্রামিং|টারমাক্স|কোডিং|এআই|রোবট|বিজ্ঞান|সফটওয়্যার|tech|ai|code|coding|cyber|future|robot|terminal)/i.test(corpus)) {
          targetVal = '2D Vector + Three.js Motion';
          targetSkill = '';
        } else if (/(টাকা|ব্যবসা|সফলতা|আয়|মনস্তত্ত্ব|মানি|money|business|finance|rich|success|psychology|facts|growth)/i.test(corpus) || genreVal.includes('Facts') || genreVal.includes('Explainer')) {
          targetVal = 'Kurzgesagt style (/kurzgesagt — bold flat vector, rich gradients, rim light & glow)';
        } else if (/(গল্প|রাজপুত্র|পরীর|গ্রাম|নদী|স্মৃতি|গ্রামের|fairytale|nostalgia|childhood|village|tale)/i.test(corpus) || genreVal.includes('Storytelling')) {
          targetVal = 'Anime Watercolor (/anime — dreamy watercolour sky, soft painted clouds, drifting petals)';
        } else if (/(মাটি|ক্লে|পুতুল|clay|claymation)/i.test(corpus)) {
          targetVal = 'Claymation (/claymation — plasticine stop-motion, 12fps squash & stretch, warm studio lighting)';
        } else if (/(কাগজ|পেপার|কাটআউট|paper|papercut)/i.test(corpus)) {
          targetVal = 'Paper Cut-out (/papercut — torn paper edges, layered drop shadows, pop-up motion)';
        } else {
          targetVal = 'Kurzgesagt style (/kurzgesagt — bold flat vector, rich gradients, rim light & glow)';
        }

        if (styleSel && targetVal) {
          styleSel.value = targetVal;
          if (targetSkill && animSel) {
            animSel.value = targetSkill;
            syncCustomAnimInput();
          }
          autoDetectBtn.textContent = '✓ অটো-সিলেক্টেড!';
          autoDetectBtn.style.color = '#34d399';
          setTimeout(() => {
            autoDetectBtn.textContent = '✨ অটো-ডিটেক্ট';
            autoDetectBtn.style.color = '#6ee7b7';
          }, 2000);
        }
      });
    }

    // Live 10-Style Animation Preview Drawer Overlay
    const previewOverlay = document.createElement('div');
    previewOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(4,7,11,0.92);z-index:2000;display:none;flex-direction:column;padding:12px;';
    previewOverlay.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="color:#fde68a;font-size:0.95rem;">🎬 ১০টি অ্যানিমেশন স্টাইল — লাইভ প্রিভিউ</strong>
        <button type="button" id="depClosePreviewBtn" style="background:#1f2937;color:#fff;border:1px solid rgba(255,255,255,0.16);border-radius:8px;padding:6px 12px;cursor:pointer;font-weight:700;">✕ বন্ধ করুন</button>
      </div>
      <iframe id="depPreviewFrame" style="flex:1;width:100%;border:1px solid rgba(255,255,255,0.12);border-radius:14px;background:#0b0f14;"></iframe>
    `;
    document.body.appendChild(previewOverlay);

    function applyPickedStyle(st) {
      if (!st || !st.value) return;
      const styleSel = document.getElementById('depStyle');
      const animSel = document.getElementById('depAnimSkill');
      if (styleSel) styleSel.value = st.value;
      if (animSel) {
        if (!Array.from(animSel.options).some(o => o.value === 'animation-styles')) {
          const opt = document.createElement('option');
          opt.value = 'animation-styles';
          opt.textContent = 'animation-styles';
          animSel.insertBefore(opt, animSel.lastElementChild);
        }
        animSel.value = 'animation-styles';
        syncCustomAnimInput();
      }
      saveLocalState();
      previewOverlay.style.display = 'none';
    }

    if (openPreviewBtn) {
      openPreviewBtn.addEventListener('click', () => {
        const frame = document.getElementById('depPreviewFrame');
        if (!frame.src) frame.src = `${apiBase()}/style-preview.html`;
        previewOverlay.style.display = 'flex';
      });
    }
    document.getElementById('depClosePreviewBtn').addEventListener('click', () => {
      previewOverlay.style.display = 'none';
    });
    window.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'SELECT_ANIM_STYLE') {
        applyPickedStyle(ev.data.style);
      }
    });
    try {
      const pickedRaw = localStorage.getItem('mkprompt_picked_style');
      if (pickedRaw && new URLSearchParams(location.search).has('pickedStyle')) {
        localStorage.removeItem('mkprompt_picked_style');
        backdrop.classList.add('open');
        setTimeout(() => applyPickedStyle(JSON.parse(pickedRaw)), 120);
      }
    } catch {}

    if (openBtn) {
      openBtn.addEventListener('click', () => {
        backdrop.classList.add('open');
        try { sessionStorage.setItem('dep_modal_open', '1'); } catch {}
        checkServerAndLoadSkills();
      });
    }
    const closeModal = () => {
      backdrop.classList.remove('open');
      try { sessionStorage.removeItem('dep_modal_open'); } catch {}
    };
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    // Auto-restore modal state on page refresh!
    try {
      if (sessionStorage.getItem('dep_modal_open') === '1') {
        backdrop.classList.add('open');
        checkServerAndLoadSkills();
      }
    } catch {}

    browseBtn.addEventListener('click', () => {
      const typed = document.getElementById('depFolderPath').value.trim();
      openFolderBrowser(typed || currentBrowseDir);
    });
    newProjToggle.addEventListener('click', () => {
      const box = document.getElementById('depNewProjBox');
      box.classList.toggle('open');
      if (box.classList.contains('open')) document.getElementById('depNewProjName').focus();
    });
    createProjBtn.addEventListener('click', async () => {
      const nameEl = document.getElementById('depNewProjName');
      const statusEl = document.getElementById('depScanStatus');
      const name = nameEl.value.trim();
      if (!name) return;
      try {
        const res = await fetch(`${apiBase()}/api/new-project`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parentDir: currentBrowseDir, name })
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || 'Create failed');
        nameEl.value = '';
        document.getElementById('depNewProjBox').classList.remove('open');
        await scanFolderViaApi(data.dir);
        if (statusEl) statusEl.textContent = `✓ নতুন প্রজেক্ট তৈরি হয়েছে: ${data.dir} (audio, images, characters, project)`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `প্রজেক্ট তৈরি করা যায়নি: ${err.message}`;
      }
    });
    browserCloseBtn.addEventListener('click', () => document.getElementById('depBrowser').classList.remove('open'));
    selectHereBtn.addEventListener('click', () => scanFolderViaApi(currentBrowseDir));
    scanPathBtn.addEventListener('click', () => {
      const typed = document.getElementById('depFolderPath').value.trim();
      if (typed) scanFolderViaApi(typed);
    });
    if (searchInput) {
      searchInput.addEventListener('input', (e) => renderFolderList(e.target.value));
    }

    backdrop.querySelectorAll('.dep-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        setStoryMode(tab.dataset.smode);
        saveLocalState();
      });
    });

    backdrop.querySelectorAll('#depChips .dep-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const k = chip.dataset.opt;
        depState.opts[k] = !depState.opts[k];
        chip.classList.toggle('on', depState.opts[k]);
        const clean = chip.textContent.replace(/^✓\s*/, '');
        chip.textContent = depState.opts[k] ? `✓ ${clean}` : clean;
        saveLocalState();
      });
    });

    backdrop.querySelectorAll('.dep-mode').forEach(btn => {
      btn.addEventListener('click', () => {
        backdrop.querySelectorAll('.dep-mode').forEach(m => m.classList.remove('active'));
        btn.classList.add('active');
        depState.execMode = btn.dataset.emode;
        saveLocalState();
      });
    });

    ['depFolderPath', 'depRefUrl', 'depStoryText', 'depVisualNotes', 'depGenre', 'depTopicInput', 'depFormat', 'depQuality', 'depLang', 'depStyle', 'depAnimSkill', 'depCustomStyle'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        if (id === 'depAnimSkill') syncCustomAnimInput();
        saveLocalState();
      });
    });

    genBtn.addEventListener('click', async () => {
      genBtn.textContent = 'জেনারেট হচ্ছে...';
      const prompt = await generateCompactPrompt();
      genBtn.textContent = 'ছোট মাস্টার প্রম্পট জেনারেট করুন';
      document.getElementById('depOutputText').textContent = prompt;
      const wrap = document.getElementById('depOutputWrap');
      wrap.classList.add('show');
      wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    copyBtn.addEventListener('click', () => {
      const text = document.getElementById('depOutputText').textContent;
      navigator.clipboard.writeText(text).then(() => {
        copyBtn.textContent = 'Copied ✓';
        setTimeout(() => { copyBtn.textContent = 'Copy Prompt'; }, 1500);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
