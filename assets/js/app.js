/* ============================================================
   ShortSafe — safe zone & hook previewer
   Vanilla JS, no dependencies, 100% client-side.
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------
     Platform reference data (px on a 1080×1920 frame)
     Margins are the published 9:16 ad safe zones; Naver is a
     conservative guide measured from the Clip player.
     ------------------------------------------------------------ */
  const PLATFORMS = {
    youtube: {
      label: 'YouTube Shorts',
      color: '#ff2d46',
      insets: { top: 288, right: 192, bottom: 672, left: 48 },
      slug: 'youtube-shorts'
    },
    tiktok: {
      label: 'TikTok',
      color: '#25f4ee',
      insets: { top: 240, right: 120, bottom: 660, left: 120 },
      slug: 'tiktok'
    },
    reels: {
      label: 'Instagram Reels',
      color: '#f2618c',
      insets: { top: 269, right: 65, bottom: 672, left: 65 },
      slug: 'instagram-reels'
    },
    naver: {
      label: 'Naver Clip',
      color: '#03c75a',
      insets: { top: 240, right: 180, bottom: 600, left: 80 },
      slug: 'naver-clip'
    }
  };

  /* Replace with your Gumroad product URL once the kit is live. */
  const KIT_URL = 'https://7118239603124.gumroad.com/l/shortsafe-kit';

  const STORE_KEY = 'shortsafe.v1';

  const SAMPLE_HOOKS = [
    '3 mistakes killing your reach',
    'Stop doing this if you want 10K views',
    'I tested 5 AI tools so you don’t have to',
    'Nobody talks about this 3-second rule',
    'Save this before your next upload'
  ];
  let sampleHookIdx = 0;

  const defaultState = () => ({
    platform: 'youtube',
    showUI: true,
    showZones: true,
    showGrid: false,
    fit: 'cover',
    hook: '3 mistakes killing your reach',
    caption: 'Save this before your next shoot',
    fontSize: 100,
    style: 'pill',
    align: 'left',
    hookY: 356,
    captionY: 1112,
    exportTint: true,
    insets: Object.fromEntries(
      Object.entries(PLATFORMS).map(([k, p]) => [k, { ...p.insets }])
    )
  });

  let state = defaultState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      state = {
        ...state,
        ...saved,
        insets: { ...state.insets, ...(saved.insets || {}) }
      };
      // Guard against corrupt inset values
      Object.keys(PLATFORMS).forEach((k) => {
        const i = state.insets[k] || {};
        state.insets[k] = {
          top: clamp(Number(i.top) || 0, 0, 1200),
          right: clamp(Number(i.right) || 0, 0, 900),
          bottom: clamp(Number(i.bottom) || 0, 0, 1500),
          left: clamp(Number(i.left) || 0, 0, 900)
        };
      });
    } catch (_) { /* fresh start */ }

    const params = new URLSearchParams(window.location.search);
    const paramPlatform = params.get('platform');
    if (paramPlatform && PLATFORMS[paramPlatform]) {
      state.platform = paramPlatform;
    } else if (window.SHORTSAFE_DEFAULT_PLATFORM && PLATFORMS[window.SHORTSAFE_DEFAULT_PLATFORM]) {
      state.platform = window.SHORTSAFE_DEFAULT_PLATFORM;
    }
  }

  let saveTimer = 0;
  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (_) {}
    }, 220);
  }

  /* ------------------------------------------------------------
     Elements
     ------------------------------------------------------------ */
  const stage = $('#stage');
  const stageWrap = $('#stageWrap');
  const canvas = $('#preview');
  const uiLayer = $('#uiLayer');
  const zoneSvg = $('#zoneSvg');
  const gridSvg = $('#gridSvg');
  const zoneChips = $('#zoneChips');
  const textLayer = $('#textLayer');
  const hookBox = $('#hookBox');
  const hookEl = $('#hookEl');
  const captionBox = $('#captionBox');
  const captionEl = $('#captionEl');
  const stageEmpty = $('#stageEmpty');
  const videoBar = $('#videoBar');
  const toastEl = $('#toast');

  const hookInput = $('#hookInput');
  const captionInput = $('#captionInput');
  const fontRange = $('#fontRange');
  const styleSelect = $('#styleSelect');
  const alignSeg = $('#alignSeg');
  const hookStatus = $('#hookStatus');
  const captionStatus = $('#captionStatus');

  const U = (n) => `calc(${n} * var(--u))`;

  /* ------------------------------------------------------------
     Icons (24×24 viewBox)
     ------------------------------------------------------------ */
  const ICONS = {
    heart: '<path d="M12 21.1 10.6 20C5.4 15.5 2 12.6 2 9.1 2 6.2 4.2 4 7 4c1.7 0 3.3.8 4.3 2.1l.7.9.7-.9C13.7 4.8 15.3 4 17 4c2.8 0 5 2.2 5 5.1 0 3.5-3.4 6.4-8.6 10.9L12 21.1Z"/>',
    comment: '<path d="M12 2.8c-5.5 0-10 3.9-10 8.7 0 2.7 1.4 5.1 3.6 6.7v3.4c0 .5.6.8 1 .5l3.5-2.2c.6.1 1.3.2 1.9.2 5.5 0 10-3.9 10-8.7s-4.5-8.6-10-8.6Z"/>',
    share: '<path d="M3.4 20.4 21 12 3.4 3.6l.1 6.3L15 12 3.5 14.1l-.1 6.3Z"/>',
    bookmark: '<path d="M6 3h12a1 1 0 0 1 1 1v17.2c0 .5-.6.8-1 .5L12 18l-6 3.7c-.4.3-1 0-1-.5V4a1 1 0 0 1 1-1Z"/>',
    dislike: '<path d="M17 3h1.8A2.2 2.2 0 0 1 21 5.2v5.6a2.2 2.2 0 0 1-2.2 2.2H17V3ZM15 3v9.3l-3.1 6.4a1.7 1.7 0 0 1-3.1-.9l.4-4.1H5.1a1.8 1.8 0 0 1-1.8-2.2l1.1-5.2A2.2 2.2 0 0 1 6.6 3H15Z"/>',
    music: '<path d="M9 18.3a3.3 3.3 0 1 1-2.2-3.1V5.6c0-.5.3-.9.8-1l11-2c.6-.1 1.2.4 1.2 1v12.6a3.3 3.3 0 1 1-2.2-3.1V6.2L9 7.9v10.4Z"/>',
    remix: '<path d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M4.6 3.5v5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
    back: '<path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    search: '<circle cx="11" cy="11" r="6.4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m16 16 4.6 4.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    camera: '<rect x="3" y="6.2" width="18" height="13.4" rx="3.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.6 6.2 9.9 3.6h4.2l1.3 2.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
    home: '<path d="M3 10.6 12 3l9 7.6V21h-6.2v-6.2H9.2V21H3V10.6Z"/>',
    compass: '<path d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8Zm3.9 5.5-2.2 5.6-5.6 2.2 2.2-5.6 5.6-2.2Z"/>',
    plusSquare: '<rect x="3" y="3" width="18" height="18" rx="5.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    inbox: '<path d="M4 3.5h16a1 1 0 0 1 1 1V17a1 1 0 0 1-1 1h-8.6L6 21.4V18H4a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"/>',
    person: '<circle cx="12" cy="7.6" r="4"/><path d="M4 21c0-4.1 3.6-6.7 8-6.7s8 2.6 8 6.7H4Z"/>',
    shop: '<path d="M4.6 8h14.8l-1.2 12.4H5.8L4.6 8Z"/><path d="M8.8 8a3.2 3.2 0 0 1 6.4 0" fill="none" stroke="currentColor" stroke-width="2"/>'
  };

  const icon = (name, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" ${extra}>${ICONS[name] || ''}</svg>`;

  /* ------------------------------------------------------------
     Platform UI overlay (representation of the native player)
     ------------------------------------------------------------ */
  const act = (x, y, name, label, size = 74) => `
    <div class="ui-act" style="left:${U(x)};top:${U(y)}">
      <span class="ui-icon" style="width:${U(size)};height:${U(size)}">${icon(name)}</span>
      ${label ? `<span class="ui-label">${label}</span>` : ''}
    </div>`;

  const navItem = (name, label, active = false) => `
    <div class="nav-item ${active ? 'is-active' : ''}">
      <span class="ui-icon">${icon(name)}</span>
      <span>${label}</span>
    </div>`;

  const scrims = '<div class="ui-scrim-top"></div><div class="ui-scrim-bottom"></div>';

  const OVERLAYS = {
    youtube() {
      const railX = 982;
      return `${scrims}
        <div class="ui-el" style="left:${U(34)};top:${U(58)}">
          <span class="ui-icon" style="width:${U(50)};height:${U(50)}">${icon('back')}</span>
        </div>
        <div class="ui-el" style="left:${U(100)};top:${U(64)};gap:${U(10)}">
          <span class="ui-icon" style="width:${U(36)};height:${U(36)}">${icon('play')}</span>
          <span class="ui-top-title" style="font-size:${U(38)}">Shorts</span>
        </div>
        <div class="ui-el" style="right:${U(34)};top:${U(66)};gap:${U(28)}">
          <span class="ui-icon" style="width:${U(44)};height:${U(44)}">${icon('search')}</span>
          <span class="ui-icon" style="width:${U(44)};height:${U(44)}">${icon('camera')}</span>
        </div>
        ${act(railX, 1032, 'heart', '128K')}
        ${act(railX, 1160, 'dislike', '')}
        ${act(railX, 1276, 'comment', '2.1K')}
        ${act(railX, 1392, 'share', 'Share')}
        ${act(railX, 1508, 'remix', 'Remix')}
        <div class="ui-abs" style="left:${U(44)};top:${U(1548)};display:flex;gap:${U(18)};align-items:center;z-index:2">
          <span class="ui-avatar" style="width:${U(98)};height:${U(98)}">K</span>
          <div style="display:flex;flex-direction:column;gap:${U(12)};align-items:flex-start">
            <span class="ui-name" style="font-size:${U(34)}">@kai.cooks</span>
            <span class="ui-pill">Subscribe</span>
          </div>
        </div>
        <div class="ui-abs" style="left:${U(44)};right:${U(196)};top:${U(1700)};font-size:${U(32)};line-height:1.32;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.6);z-index:2">
          The 3-minute dinner that broke my algorithm
        </div>
        <div class="ui-el" style="left:${U(44)};bottom:${U(52)};gap:${U(12)};z-index:2">
          <span class="ui-icon" style="width:${U(32)};height:${U(32)}">${icon('music')}</span>
          <span style="font-size:${U(26)};text-shadow:0 1px 6px rgba(0,0,0,.6)">original sound · kai.cooks</span>
        </div>
        <div class="ui-progress"><span></span></div>`;
    },

    tiktok() {
      const railX = 1004;
      return `${scrims}
        <div class="ui-el" style="top:${U(82)};left:50%;transform:translateX(-50%)">
          <div class="ui-tabs">
            <span>Following</span><span class="active">For You</span>
          </div>
        </div>
        <div class="ui-el" style="right:${U(38)};top:${U(82)}">
          <span class="ui-icon" style="width:${U(46)};height:${U(46)}">${icon('search')}</span>
        </div>
        <div class="ui-act" style="left:${U(railX)};top:${U(742)}">
          <span class="ui-avatar" style="width:${U(118)};height:${U(118)}">K<span class="ui-badge" style="left:50%;bottom:${U(-10)};transform:translateX(-50%)">+</span></span>
        </div>
        ${act(railX, 996, 'heart', '12.4K')}
        ${act(railX, 1118, 'comment', '842')}
        ${act(railX, 1240, 'bookmark', '3.1K')}
        ${act(railX, 1362, 'share', 'Share')}
        <div class="ui-abs" style="left:${U(40)};right:${U(200)};top:${U(1450)};z-index:2">
          <div class="ui-name" style="font-size:${U(38)}">@kai.cooks</div>
          <div class="ui-caption" style="margin-top:${U(14)};font-size:${U(30)}">The 3-minute dinner that broke my algorithm — full recipe in the comments #dinner #easyrecipes</div>
        </div>
        <div class="ui-el" style="left:${U(40)};top:${U(1678)};gap:${U(12)};z-index:2">
          <span class="ui-icon" style="width:${U(34)};height:${U(34)}">${icon('music')}</span>
          <span style="font-size:${U(27)};text-shadow:0 1px 6px rgba(0,0,0,.6)">original sound · kai.cooks</span>
        </div>
        <div class="ui-bottom-nav" style="z-index:2">
          ${navItem('home', 'Home', true)}
          ${navItem('compass', 'Discover')}
          <div class="nav-item"><span class="ui-plus"></span></div>
          ${navItem('inbox', 'Inbox')}
          ${navItem('person', 'Profile')}
        </div>`;
    },

    reels() {
      const railX = 1006;
      return `${scrims}
        <div class="ui-el" style="top:${U(76)};left:50%;transform:translateX(-50%)">
          <span class="ui-top-title" style="font-size:${U(40)}">Reels</span>
        </div>
        <div class="ui-el" style="right:${U(38)};top:${U(78)}">
          <span class="ui-icon" style="width:${U(46)};height:${U(46)}">${icon('camera')}</span>
        </div>
        ${act(railX, 1108, 'heart', '24.1K')}
        ${act(railX, 1204, 'comment', '318')}
        ${act(railX, 1300, 'share', 'Share')}
        ${act(railX, 1396, 'bookmark', '')}
        ${act(railX, 1492, 'more', '')}
        <div class="ui-disc" style="right:${U(44)};top:${U(1568)};width:${U(104)};height:${U(104)}">
          <span class="ui-icon">${icon('music')}</span>
        </div>
        <div class="ui-abs" style="left:${U(52)};right:${U(170)};top:${U(1552)};display:flex;gap:${U(16)};align-items:center;z-index:2">
          <span class="ui-avatar" style="width:${U(64)};height:${U(64)}">K</span>
          <span class="ui-name" style="font-size:${U(30)}">kai.cooks</span>
          <span class="ui-follow">Follow</span>
        </div>
        <div class="ui-abs" style="left:${U(52)};right:${U(178)};top:${U(1636)};z-index:2">
          <div class="ui-caption" style="font-size:${U(27)};line-height:1.38">The 3-minute dinner that broke my algorithm #easyrecipes #dinner</div>
        </div>
        <div class="ui-el" style="left:${U(52)};top:${U(1744)};gap:${U(10)};z-index:2">
          <span class="ui-icon" style="width:${U(26)};height:${U(26)}">${icon('music')}</span>
          <span style="font-size:${U(24)};text-shadow:0 1px 6px rgba(0,0,0,.6)">kai.cooks · Original audio</span>
        </div>
        <div class="ui-bottom-nav" style="z-index:2">
          ${navItem('home', 'Home')}
          ${navItem('search', 'Search')}
          ${navItem('play', 'Reels', true)}
          ${navItem('plusSquare', 'Create')}
          ${navItem('person', 'Profile')}
        </div>`;
    },

    naver() {
      const railX = 1000;
      return `${scrims}
        <div class="ui-el" style="left:${U(34)};top:${U(58)}">
          <span class="ui-icon" style="width:${U(48)};height:${U(48)}">${icon('back')}</span>
        </div>
        <div class="ui-el" style="left:${U(100)};top:${U(62)};gap:${U(10)}">
          <span class="ui-top-title" style="font-size:${U(36)}">클립</span>
        </div>
        <div class="ui-el" style="right:${U(36)};top:${U(64)};gap:${U(26)}">
          <span class="ui-icon" style="width:${U(42)};height:${U(42)}">${icon('search')}</span>
          <span class="ui-icon" style="width:${U(42)};height:${U(42)}">${icon('more')}</span>
        </div>
        ${act(railX, 1036, 'heart', '1.2K')}
        ${act(railX, 1152, 'comment', '98')}
        ${act(railX, 1268, 'share', '공유')}
        ${act(railX, 1384, 'more', '')}
        <div class="ui-abs" style="left:${U(44)};top:${U(1478)};display:flex;gap:${U(16)};align-items:center;z-index:2">
          <span class="ui-avatar" style="width:${U(82)};height:${U(82)}">K</span>
          <span class="ui-name" style="font-size:${U(30)}">@kai.cooks</span>
        </div>
        <div class="ui-abs" style="left:${U(44)};right:${U(196)};top:${U(1592)};z-index:2">
          <div class="ui-caption" style="font-size:${U(28)};line-height:1.4">3분 저녁, 이거 하나면 끝 #요리 #레시피</div>
          <span class="ui-pill" style="margin-top:${U(18)};font-size:${U(24)};padding:${U(8)} ${U(18)}">
            <span class="ui-icon" style="width:${U(26)};height:${U(26)};margin-right:${U(6)}">${icon('shop')}</span>쇼핑
          </span>
        </div>
        <div class="ui-el" style="left:${U(44)};bottom:${U(44)};gap:${U(10)};z-index:2">
          <span class="ui-icon" style="width:${U(28)};height:${U(28)}">${icon('music')}</span>
          <span style="font-size:${U(24)};text-shadow:0 1px 6px rgba(0,0,0,.6)">원본 오디오 · kai.cooks</span>
        </div>
        <div class="ui-progress"><span style="width:62%"></span></div>`;
    }
  };

  function renderOverlay() {
    uiLayer.innerHTML = OVERLAYS[state.platform]();
  }

  /* ------------------------------------------------------------
     Zones, chips, grid
     ------------------------------------------------------------ */
  function insets() {
    const i = state.insets[state.platform] || PLATFORMS[state.platform].insets;
    const top = clamp(Number(i.top) || 0, 0, 1400);
    const right = clamp(Number(i.right) || 0, 0, 900);
    const bottom = clamp(Number(i.bottom) || 0, 0, 1500);
    const left = clamp(Number(i.left) || 0, 0, 900);
    return {
      top, right, bottom, left,
      x: left,
      y: top,
      w: Math.max(60, 1080 - left - right),
      h: Math.max(60, 1920 - top - bottom)
    };
  }

  function renderZones() {
    const { top, bottom, left, right, x, y, w, h } = insets();
    const c = 56; // corner length
    const corners = [
      `M${x} ${y + c}V${y}H${x + c}`,
      `M${x + w - c} ${y}H${x + w}V${y + c}`,
      `M${x + w} ${y + h - c}V${y + h}H${x + w - c}`,
      `M${x + c} ${y + h}H${x}V${y + h - c}`
    ].map(d => `<path class="zone-corner" d="${d}"/>`).join('');

    zoneSvg.innerHTML = `
      <rect class="zone-danger" x="0" y="0" width="1080" height="${top}"/>
      <rect class="zone-danger" x="0" y="${1920 - bottom}" width="1080" height="${bottom}"/>
      <rect class="zone-danger" x="0" y="${top}" width="${left}" height="${h}"/>
      <rect class="zone-danger" x="${1080 - right}" y="${top}" width="${right}" height="${h}"/>
      <rect class="zone-safe-fill" x="${x}" y="${y}" width="${w}" height="${h}"/>
      <rect class="zone-safe-line" x="${x}" y="${y}" width="${w}" height="${h}"/>
      ${corners}
    `;

    // Edge dimension chips
    const small = stage.clientWidth < 360;
    const chip = (style, text, extra = '') =>
      `<span class="chip-px ${extra}" style="${style}">${text}</span>`;

    let html = '';
    if (top > 26) {
      html += chip(`left:50%;top:${((y - 14) / 1920) * 100}%;transform:translate(-50%,-50%)`, `${top} px`);
    }
    if (bottom > 26) {
      html += chip(`left:50%;top:${((y + h + 14) / 1920) * 100}%;transform:translate(-50%,-50%)`, `${bottom} px`);
    }
    const sideY = ((y + 62) / 1920) * 100;
    if (!small && left > 18) {
      html += chip(`left:${(left / 2 / 1080) * 100}%;top:${sideY}%;transform:translate(-50%,-50%) rotate(-90deg)`, `${left}`, 'safe');
    }
    if (!small && right > 18) {
      html += chip(`left:${((1080 - right / 2) / 1080) * 100}%;top:${sideY}%;transform:translate(-50%,-50%) rotate(90deg)`, `${right}`, 'safe');
    }
    zoneChips.innerHTML = html;
    updateStageNote();
  }

  function updateStageNote() {
    const s = insets();
    const el = $('#stageBadgeText');
    if (el) el.textContent = `1080 × 1920 · safe ${s.w} × ${s.h}`;
  }

  function renderGrid() {
    gridSvg.innerHTML = `
      <path class="zone-tick" d="M360 0V1920M720 0V1920M0 640H1080M0 1280H1080"/>
    `;
  }

  /* ------------------------------------------------------------
     Stage sizing & canvas
     ------------------------------------------------------------ */
  const ctx = canvas.getContext('2d');
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  function fitStage() {
    const wrapW = stageWrap.clientWidth || 400;
    const maxH = Math.min(window.innerHeight * 0.76, 820);
    const w = Math.max(200, Math.floor(Math.min(wrapW, maxH * (9 / 16))));
    stage.style.width = `${w}px`;
    stage.style.height = `${Math.floor(w * (16 / 9))}px`;
    stage.style.setProperty('--u', `${w / 1080}px`);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderZones();
    layoutText();
    measureAll();
    drawFrame();
  }

  let media = { kind: 'sample', img: null, name: 'Sample — Creator', width: 1080, height: 1920 };
  let videoEl = null;
  let currentUrl = null;

  const makeVideoEl = () => {
    const v = document.createElement('video');
    v.playsInline = true;
    v.muted = true;
    v.loop = true;
    v.preload = 'auto';
    v.style.position = 'absolute';
    v.style.width = '1px';
    v.style.height = '1px';
    v.style.opacity = '0';
    v.style.pointerEvents = 'none';
    stage.appendChild(v);
    return v;
  };

  function drawFrame() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    const isVideo = media.kind === 'video' && videoEl;
    const src = isVideo ? videoEl : media.img;
    const sw = isVideo ? videoEl.videoWidth : (media.img ? media.img.width : 0);
    const sh = isVideo ? videoEl.videoHeight : (media.img ? media.img.height : 0);

    if (!src || !sw || !sh) {
      ctx.fillStyle = '#0b0e14';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (isVideo && videoEl.readyState < 2) return;

    const cover = state.fit !== 'contain';
    const scale = cover ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  let rafId = 0;
  function tick() {
    if (media.kind === 'video' && videoEl && !videoEl.paused && !videoEl.ended) drawFrame();
    rafId = requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------
     Text layer
     ------------------------------------------------------------ */
  function layoutText() {
    const { top, bottom, left, right } = insets();
    const padX = 16;

    textLayer.style.setProperty('--tx-scale', String(state.fontSize / 100));
    textLayer.classList.toggle('tx-align-center', state.align === 'center');
    textLayer.className = `text-layer tx-style-${state.style}${state.align === 'center' ? ' tx-align-center' : ''}`;

    hookBox.style.left = U(left + padX);
    hookBox.style.right = U(right + padX);
    hookBox.style.top = U(clamp(state.hookY, 0, 1860));
    hookBox.style.justifyContent = state.align === 'center' ? 'center' : 'flex-start';

    captionBox.style.left = U(left + padX);
    captionBox.style.right = U(right + padX);
    captionBox.style.top = U(clamp(state.captionY, 0, 1860));
    captionBox.style.justifyContent = state.align === 'center' ? 'center' : 'flex-start';

    hookEl.textContent = state.hook || '';
    captionEl.textContent = state.caption || '';
    hookBox.hidden = !state.hook.trim();
    captionBox.hidden = !state.caption.trim();
    hookBox.tabIndex = state.hook.trim() ? 0 : -1;
    captionBox.tabIndex = state.caption.trim() ? 0 : -1;

    // keep inside stage vertically
    if (state.hookY > 1920 - 40) state.hookY = 1920 - 40;
    if (state.captionY > 1920 - 40) state.captionY = 1920 - 40;
  }

  const STATUS_ICON = {
    ok: '<svg class="s-ico" viewBox="0 0 24 24" fill="none"><path d="M20 6 9 17l-5-5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg class="s-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3 2.5 20h19L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v5M12 17.2v.1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
  };

  function setStatus(el, type, text) {
    el.className = `status ${type}`;
    el.innerHTML = `${STATUS_ICON[type]}<span>${text}</span>`;
  }

  function measureBox(el) {
    const sr = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = 1080 / sr.width;
    return {
      left: (r.left - sr.left) * k,
      right: (r.right - sr.left) * k,
      top: (r.top - sr.top) * k,
      bottom: (r.bottom - sr.top) * k,
      truncated: el.scrollHeight - el.clientHeight > 2
    };
  }

  function checkText(el, statusEl, kind) {
    if (!el.textContent.trim()) {
      statusEl.className = 'status';
      statusEl.innerHTML = '';
      return { ok: true, empty: true };
    }
    const s = insets();
    const box = measureBox(el);
    const eps = 2;
    let msg = '';
    let type = 'ok';

    if (box.truncated) {
      type = 'warn';
      msg = kind === 'hook'
        ? 'Cut off after 3 lines — shorten the hook or lower the text size.'
        : 'Cut off after 4 lines — shorten the caption or lower the text size.';
    } else if (box.top < s.top - eps) {
      type = 'warn';
      msg = `Covered by the top bar — ${Math.round(s.top - box.top)} px above the safe area.`;
    } else if (box.bottom > s.y + s.h + eps) {
      type = 'warn';
      msg = `Under the bottom UI — ${Math.round(box.bottom - (s.y + s.h))} px below the safe area.`;
    } else if (box.right > s.x + s.w + eps) {
      type = 'warn';
      msg = `Under the action rail — ${Math.round(box.right - (s.x + s.w))} px past the safe width.`;
    } else if (box.left < s.x - eps) {
      type = 'warn';
      msg = `Clipped on the left — ${Math.round(s.x - box.left)} px outside the safe area.`;
    } else if (kind === 'hook' && state.caption.trim()) {
      const cap = measureBox(captionEl);
      if (box.bottom > cap.top) {
        type = 'warn';
        msg = 'The hook runs into the caption — move one of them.';
      }
    }

    if (type === 'ok') {
      const room = Math.round(s.y + s.h - box.bottom);
      msg = `Fits inside the ${s.w} × ${s.h} px safe area · ${room} px of room below.`;
    }
    setStatus(statusEl, type, msg);
    return { ok: type === 'ok', box };
  }

  let measureRaf = 0;
  function measureAll() {
    cancelAnimationFrame(measureRaf);
    measureRaf = requestAnimationFrame(() => {
      checkText(hookEl, hookStatus, 'hook');
      checkText(captionEl, captionStatus, 'caption');
    });
  }

  /* ------------------------------------------------------------
     Media handling
     ------------------------------------------------------------ */
  function setMedia(name, el, kind, url) {
    if (currentUrl && currentUrl !== url) URL.revokeObjectURL(currentUrl);
    currentUrl = url || null;
    media = { kind, img: kind === 'image' ? el : null, name, width: 0, height: 0 };
    if (kind === 'video') {
      if (!videoEl) videoEl = makeVideoEl();
      videoEl.pause();
      videoEl.src = url;
      videoEl.load();
      videoEl.play().catch(() => {});
      videoBar.classList.remove('is-hidden');
    } else {
      if (videoEl) videoEl.pause();
      videoBar.classList.add('is-hidden');
    }
    $('#mediaMeta').hidden = false;
    $('#mediaName').textContent = name;
    $('#mediaDims').textContent = '';
    stageEmpty.hidden = true;
    stageEmpty.setAttribute('aria-hidden', 'true');
    updateMediaDims();
    setTimeout(drawFrame, 60);
  }

  function updateMediaDims() {
    if (media.kind === 'video' && videoEl) {
      if (videoEl.videoWidth) {
        media.width = videoEl.videoWidth;
        media.height = videoEl.videoHeight;
      }
    } else if (media.img) {
      media.width = media.img.width;
      media.height = media.img.height;
    }
    if (media.width) {
      $('#mediaDims').textContent = `${media.width}×${media.height}`;
    }
  }

  function loadImageSample(path, name) {
    const img = new Image();
    img.onload = () => {
      setMedia(name, img, 'image');
      drawFrame();
      updateMediaDims();
    };
    img.onerror = () => toast('Could not load that sample image.');
    img.src = path;
  }

  function gradientSample() {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1920;
    const g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 1080, 1920);
    lin.addColorStop(0, '#101a33');
    lin.addColorStop(0.45, '#2a1c4d');
    lin.addColorStop(1, '#3a1730');
    g.fillStyle = lin;
    g.fillRect(0, 0, 1080, 1920);

    const blobs = [
      [260, 420, 620, 'rgba(79,216,255,0.42)'],
      [880, 700, 520, 'rgba(124,108,255,0.42)'],
      [520, 1500, 760, 'rgba(255,61,107,0.28)'],
      [180, 1750, 520, 'rgba(61,220,132,0.22)']
    ];
    blobs.forEach(([x, y, r, color]) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 1080, 1920);
    });

    // Soft silhouette so the preview reads as a real frame
    g.fillStyle = 'rgba(8,10,16,0.55)';
    g.beginPath();
    g.ellipse(540, 1180, 300, 520, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(540, 720, 190, 0, Math.PI * 2);
    g.fill();

    return c;
  }

  function handleFile(file) {
    if (!file) return;
    const isVideo = file.type.startsWith('video');
    const isImage = file.type.startsWith('image');
    if (!isVideo && !isImage) {
      toast('Use a PNG, JPG, WEBP, MP4 or WebM file.');
      return;
    }
    const url = URL.createObjectURL(file);

    if (isImage) {
      const img = new Image();
      img.onload = () => {
        setMedia(file.name, img, 'image', url);
        drawFrame();
        markSamples(null);
      };
      img.onerror = () => toast('That image could not be decoded.');
      img.src = url;
    } else {
      setMedia(file.name, null, 'video', url);
      markSamples(null);
    }
  }

  function markSamples(active) {
    $$('.sample').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === active)));
  }

  /* Video events */
  function bindVideo() {
    videoEl = makeVideoEl();

    videoEl.addEventListener('loadedmetadata', () => {
      updateMediaDims();
      const d = isFinite(videoEl.duration) ? videoEl.duration : 0;
      $('#timeRange').max = String(d || 0);
      $('#timeLabel').textContent = `0:00 / ${fmtTime(d)}`;
      drawFrame();
    });
    videoEl.addEventListener('play', () => setPlayIcon(true));
    videoEl.addEventListener('pause', () => setPlayIcon(false));
    videoEl.addEventListener('ended', () => setPlayIcon(false));
    videoEl.addEventListener('timeupdate', () => {
      const d = isFinite(videoEl.duration) ? videoEl.duration : 0;
      $('#timeRange').value = String(videoEl.currentTime || 0);
      $('#timeLabel').textContent = `${fmtTime(videoEl.currentTime)} / ${fmtTime(d)}`;
    });
    videoEl.addEventListener('error', () => {
      toast('This video format can’t be decoded here — try MP4 (H.264) or WebM.');
    });
  }

  const fmtTime = (s) => {
    if (!s || !isFinite(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  function setPlayIcon(playing) {
    $('#playIcon').innerHTML = playing
      ? '<path d="M6 4h4.2v16H6zM13.8 4H18v16h-4.2z"/>'
      : '<path d="M7 4.5v15l13-7.5L7 4.5Z"/>';
    $('#playBtn').setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
  }

  /* ------------------------------------------------------------
     Export
     ------------------------------------------------------------ */
  function drawGuide(g, s, opts) {
    const { top, right, bottom, left, x, y, w, h } = s;
    const W = 1080, H = 1920;

    if (opts.tint) {
      g.fillStyle = 'rgba(255,45,85,0.20)';
      g.fillRect(0, 0, W, top);
      g.fillRect(0, H - bottom, W, bottom);
      g.fillRect(0, top, left, h);
      g.fillRect(W - right, top, right, h);
    }

    g.fillStyle = 'rgba(61,220,132,0.055)';
    g.fillRect(x, y, w, h);

    g.strokeStyle = '#3ddc84';
    g.lineWidth = 4;
    g.setLineDash([22, 16]);
    g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    g.setLineDash([]);

    // corner brackets
    const c = 60;
    g.lineWidth = 8;
    g.strokeStyle = '#3ddc84';
    [
      [x, y, 1, 1], [x + w, y, -1, 1],
      [x, y + h, 1, -1], [x + w, y + h, -1, -1]
    ].forEach(([px, py, sx, sy]) => {
      g.beginPath();
      g.moveTo(px, py + c * sy);
      g.lineTo(px, py);
      g.lineTo(px + c * sx, py);
      g.stroke();
    });

    // labels
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = '600 26px Inter, Arial, sans-serif';
    if (top > 40) g.fillText(`TOP ${top} px`, W / 2, top / 2);
    if (bottom > 40) g.fillText(`BOTTOM ${bottom} px`, W / 2, H - bottom / 2);

    g.save();
    g.translate(left / 2, H / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(`LEFT ${left} px`, 0, 0);
    g.restore();

    g.save();
    g.translate(W - right / 2, H / 2);
    g.rotate(Math.PI / 2);
    g.fillText(`RIGHT ${right} px`, 0, 0);
    g.restore();

    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#3ddc84';
    g.font = '700 34px Inter, Arial, sans-serif';
    g.fillText(`SAFE ${w} × ${h}`, x + 28, y + 52);

    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '500 24px Inter, Arial, sans-serif';
    g.fillText(`x ${x}–${x + w}  ·  y ${y}–${y + h}`, x + 28, y + 90);

    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = '700 30px Inter, Arial, sans-serif';
    g.textAlign = 'right';
    g.fillText(opts.label.toUpperCase(), W - 30, 60);

    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.font = '600 22px Inter, Arial, sans-serif';
    g.fillText('SHORTSAFE · 1080 × 1920 · 9:16', 30, H - 34);
  }

  function exportGuide() {
    const s = insets();
    const p = PLATFORMS[state.platform];
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1920;
    const g = c.getContext('2d');
    drawGuide(g, s, { tint: state.exportTint, label: p.label });

    c.toBlob((blob) => {
      if (!blob) { toast('Export failed — try another browser.'); return; }
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `shortsafe-${p.slug}-safe-zone-1080x1920.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast(`${p.label} guide exported — 1080×1920 PNG`);
    }, 'image/png');
  }

  function specText() {
    const s = insets();
    const p = PLATFORMS[state.platform];
    return `${p.label} safe zone (1080×1920)
Top ${s.top} px · Right ${s.right} px · Bottom ${s.bottom} px · Left ${s.left} px
Safe area ${s.w} × ${s.h} px  (x ${s.x}–${s.x + s.w}, y ${s.y}–${s.y + s.h})
Generated with ShortSafe — https://jwrkh0943-ctrl.github.io/shortsafe/`;
  }

  async function copySpecs() {
    const text = specText();
    try {
      await navigator.clipboard.writeText(text);
      toast('Safe-zone specs copied.');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Safe-zone specs copied.'); }
      catch (e) { toast('Copy failed — select the numbers in the panel instead.'); }
      ta.remove();
    }
  }

  /* ------------------------------------------------------------
     UI sync
     ------------------------------------------------------------ */
  const insetInputs = {
    top: $('#insetTop'), right: $('#insetRight'),
    bottom: $('#insetBottom'), left: $('#insetLeft')
  };

  function syncUI() {
    $$('.pf-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.platform === state.platform)));

    $('#toggleUI').setAttribute('aria-checked', String(state.showUI));
    $('#toggleZones').setAttribute('aria-checked', String(state.showZones));
    $('#toggleGrid').setAttribute('aria-checked', String(state.showGrid));
    stage.classList.toggle('hide-ui', !state.showUI);
    stage.classList.toggle('hide-zones', !state.showZones);
    stage.classList.toggle('hide-grid', !state.showGrid);

    hookInput.value = state.hook;
    captionInput.value = state.caption;
    fontRange.value = String(state.fontSize);
    $('#fontVal').textContent = `${state.fontSize}%`;
    styleSelect.value = state.style;
    $('#exportTint').checked = state.exportTint;
    $('#fitSelect').value = state.fit;

    $$('#alignSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.align === state.align)));

    const s = insets();
    Object.entries(insetInputs).forEach(([k, input]) => { input.value = String(s[k]); });
    $('#hookCount').textContent = `${state.hook.length}/80`;
    $('#captionCount').textContent = `${state.caption.length}/200`;
    updateStageNote();
  }

  function renderAll() {
    renderOverlay();
    renderZones();
    layoutText();
    syncUI();
    measureAll();
    drawFrame();
  }

  /* ------------------------------------------------------------
     Events
     ------------------------------------------------------------ */
  function bindUI() {
    // Platform tabs
    $$('.pf-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        if (state.platform === tab.dataset.platform) return;
        state.platform = tab.dataset.platform;
        renderOverlay();
        renderZones();
        layoutText();
        syncUI();
        measureAll();
        saveState();
      });
    });

    // Toggles
    const bindSwitch = (id, key, after) => {
      const el = $(id);
      el.addEventListener('click', () => {
        state[key] = !state[key];
        el.setAttribute('aria-checked', String(state[key]));
        if (after) after();
        saveState();
      });
    };
    bindSwitch('#toggleUI', 'showUI', () => stage.classList.toggle('hide-ui', !state.showUI));
    bindSwitch('#toggleZones', 'showZones', () => stage.classList.toggle('hide-zones', !state.showZones));
    bindSwitch('#toggleGrid', 'showGrid', () => stage.classList.toggle('hide-grid', !state.showGrid));

    // Insets
    Object.entries(insetInputs).forEach(([k, input]) => {
      input.addEventListener('input', () => {
        const v = clamp(Number(input.value) || 0, 0, 1400);
        state.insets[state.platform][k] = v;
        renderZones();
        layoutText();
        measureAll();
        saveState();
      });
      input.addEventListener('blur', () => { syncUI(); });
    });
    $('#resetInsets').addEventListener('click', () => {
      state.insets[state.platform] = { ...PLATFORMS[state.platform].insets };
      renderAll();
      saveState();
      toast(`${PLATFORMS[state.platform].label} margins reset to official values.`);
    });

    // Text
    hookInput.addEventListener('input', () => {
      state.hook = hookInput.value;
      $('#hookCount').textContent = `${state.hook.length}/80`;
      layoutText();
      measureAll();
      saveState();
    });
    captionInput.addEventListener('input', () => {
      state.caption = captionInput.value;
      $('#captionCount').textContent = `${state.caption.length}/200`;
      layoutText();
      measureAll();
      saveState();
    });
    fontRange.addEventListener('input', () => {
      state.fontSize = Number(fontRange.value);
      $('#fontVal').textContent = `${state.fontSize}%`;
      layoutText();
      measureAll();
      saveState();
    });
    styleSelect.addEventListener('change', () => {
      state.style = styleSelect.value;
      layoutText();
      measureAll();
      saveState();
    });
    $$('#alignSeg button').forEach((b) => {
      b.addEventListener('click', () => {
        state.align = b.dataset.align;
        syncUI();
        layoutText();
        measureAll();
        saveState();
      });
    });

    // Snap text into the safe area
    const snap = document.createElement('button');
    snap.type = 'button';
    snap.className = 'linkbtn';
    snap.textContent = 'Snap text into safe area';
    snap.style.marginTop = '10px';
    const card = hookInput.closest('.card');
    card.appendChild(snap);
    snap.addEventListener('click', () => {
      const s = insets();
      state.hookY = s.top + 32;
      const ch = captionEl.getBoundingClientRect().height;
      const chDesign = stage.clientHeight ? (ch / stage.clientHeight) * 1920 : 140;
      state.captionY = Math.max(s.top + 64, s.y + s.h - 32 - chDesign);
      layoutText();
      measureAll();
      saveState();
      toast('Text snapped inside the safe zone.');
    });

    // Drag text vertically
    bindDrag(hookBox, 'hookY');
    bindDrag(captionBox, 'captionY');

    // Sample hook button
    const sampleHookBtn = $('#sampleHookBtn');
    if (sampleHookBtn) {
      sampleHookBtn.addEventListener('click', () => {
        sampleHookIdx = (sampleHookIdx + 1) % SAMPLE_HOOKS.length;
        state.hook = SAMPLE_HOOKS[sampleHookIdx];
        hookInput.value = state.hook;
        $('#hookCount').textContent = `${state.hook.length}/80`;
        layoutText();
        measureAll();
        saveState();
        toast('Sample hook applied! Get 120 more in the kit.');
      });
    }

    // Export
    $('#exportBtn').addEventListener('click', () => {
      exportGuide();
      const nudge = $('#exportNudge');
      if (nudge) nudge.hidden = false;
    });
    $('#copySpecs').addEventListener('click', copySpecs);
    $('#exportTint').addEventListener('change', (e) => {
      state.exportTint = e.target.checked;
      saveState();
    });
    $('#resetAll').addEventListener('click', () => {
      const platform = state.platform;
      state = defaultState();
      state.platform = platform;
      renderAll();
      saveState();
      toast('Tool reset.');
    });

    // Media
    const fileInput = $('#fileInput');
    const dz = $('#dropzone');
    dz.addEventListener('click', () => fileInput.click());
    dz.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    fileInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleFile(f);
      fileInput.value = '';
    });

    ['dragenter', 'dragover'].forEach((ev) => {
      stage.addEventListener(ev, (e) => {
        e.preventDefault();
        stage.classList.add('is-drag');
      });
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      stage.addEventListener(ev, () => stage.classList.remove('is-drag'));
      dz.addEventListener(ev, () => dz.classList.remove('is-drag'));
    });
    stage.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) { handleFile(f); toast('Image pasted from clipboard.'); }
          break;
        }
      }
    });

    $$('.sample').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.sample;
        markSamples(kind);
        if (videoEl) videoEl.pause();
        videoBar.classList.add('is-hidden');
        if (kind === 'kitchen') loadImageSample('assets/sample-kitchen.jpg', 'Sample — Creator');
        else if (kind === 'product') loadImageSample('assets/sample-product.jpg', 'Sample — Product');
        else {
          const c = gradientSample();
          setMedia('Sample — Gradient', c, 'image');
          drawFrame();
          updateMediaDims();
        }
      });
    });

    $('#removeMedia').addEventListener('click', () => {
      if (videoEl) { videoEl.pause(); videoEl.removeAttribute('src'); }
      if (currentUrl) { URL.revokeObjectURL(currentUrl); currentUrl = null; }
      media = { kind: 'none', img: null, name: '', width: 0, height: 0 };
      videoBar.classList.add('is-hidden');
      $('#mediaMeta').hidden = true;
      stageEmpty.hidden = false;
      stageEmpty.setAttribute('aria-hidden', 'false');
      markSamples(null);
      drawFrame();
    });

    // Video bar
    $('#playBtn').addEventListener('click', () => {
      if (!videoEl || !videoEl.src) return;
      if (videoEl.paused) videoEl.play().catch(() => {}); else videoEl.pause();
    });
    $('#timeRange').addEventListener('input', (e) => {
      if (videoEl && isFinite(videoEl.duration)) videoEl.currentTime = Number(e.target.value);
    });
    $('#muteBtn').addEventListener('click', () => {
      if (!videoEl) return;
      videoEl.muted = !videoEl.muted;
      $('#muteBtn').classList.toggle('is-on', !videoEl.muted);
      $('#muteBtn').setAttribute('aria-label', videoEl.muted ? 'Unmute video' : 'Mute video');
      $('#muteIcon').innerHTML = videoEl.muted
        ? '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
        : '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z" fill="currentColor"/><path d="M16 9.2 21 14.8M21 9.2 16 14.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
    });
    $('#loopBtn').addEventListener('click', () => {
      if (!videoEl) return;
      videoEl.loop = !videoEl.loop;
      $('#loopBtn').classList.toggle('is-on', videoEl.loop);
      $('#loopBtn').setAttribute('aria-pressed', String(videoEl.loop));
    });
    $('#fitSelect').addEventListener('change', (e) => {
      state.fit = e.target.value;
      drawFrame();
      saveState();
    });
    $('#fsBtn').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        (stage.requestFullscreen ? stage.requestFullscreen() : Promise.reject()).catch(() =>
          toast('Fullscreen is not available in this browser.')
        );
      } else {
        document.exitFullscreen();
      }
    });

    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === stage) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = Math.min(vw, vh * 9 / 16);
        const h = w * 16 / 9;
        stage.style.width = `${w}px`;
        stage.style.height = `${h}px`;
        stage.style.setProperty('--u', `${w / 1080}px`);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderZones(); layoutText(); measureAll(); drawFrame();
      } else {
        fitStage();
      }
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
      if (e.code === 'Space') {
        if (!videoBar.classList.contains('is-hidden') && videoEl && videoEl.src) {
          e.preventDefault();
          if (videoEl.paused) videoEl.play().catch(() => {}); else videoEl.pause();
        }
      }
    });

    // Resize
    let rz = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { if (!document.fullscreenElement) fitStage(); }, 120);
    });
    if (window.ResizeObserver) {
      new ResizeObserver(() => { if (!document.fullscreenElement) fitStage(); }).observe(stageWrap);
    }
  }

  function bindDrag(box, key) {
    let startY = 0;
    let startTop = 0;
    let active = false;

    box.addEventListener('pointerdown', (e) => {
      if (box.hidden || !box.textContent.trim()) return;
      active = true;
      startY = e.clientY;
      startTop = state[key];
      box.classList.add('dragging');
      try { box.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });

    box.addEventListener('pointermove', (e) => {
      if (!active) return;
      const h = stage.getBoundingClientRect().height || 1;
      const dy = ((e.clientY - startY) / h) * 1920;
      state[key] = clamp(Math.round(startTop + dy), 0, 1880);
      layoutText();
      measureAll();
    });

    const end = (e) => {
      if (!active) return;
      active = false;
      box.classList.remove('dragging');
      try { box.releasePointerCapture(e.pointerId); } catch (_) {}
      saveState();
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);

    box.addEventListener('keydown', (e) => {
      if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      state[key] = clamp(state[key] + (e.key === 'ArrowDown' ? 12 : -12), 0, 1880);
      layoutText();
      measureAll();
      saveState();
    });
  }

  /* ------------------------------------------------------------
     Toast + misc
     ------------------------------------------------------------ */
  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  function bindKit() {
    const btn = $('#kitBtn');
    const note = $('#kitNote');
    if (KIT_URL) {
      btn.href = KIT_URL;
      btn.target = '_blank';
      btn.rel = 'noopener';
    } else {
      btn.textContent = 'Kit launching soon';
      btn.setAttribute('aria-disabled', 'true');
      btn.style.opacity = '0.65';
      btn.style.pointerEvents = 'none';
      note.textContent = 'Launching soon · $15 launch price';
    }
  }

  /* ------------------------------------------------------------
     Init
     ------------------------------------------------------------ */
  function init() {
    loadState();
    bindVideo();
    bindUI();
    bindKit();
    syncUI();
    renderGrid();
    fitStage();
    renderOverlay();
    renderZones();
    layoutText();
    measureAll();

    // Built-in sample so the tool does something useful immediately
    loadImageSample('assets/sample-kitchen.jpg', 'Sample — Creator');
    markSamples('kitchen');

    document.documentElement.classList.add('js-ready');
    document.documentElement.dataset.ready = 'true';
    window.__shortSafeReady = true;
    requestAnimationFrame(tick);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { layoutText(); measureAll(); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
