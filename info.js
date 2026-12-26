(() => {
  'use strict';

  const UNAVAILABLE = 'unavailable';

  const FIELD_DEFS = [
    ['ip', 'IP Address'],
    ['country', 'Country'],
    ['region', 'Region'],
    ['city', 'City'],
    ['zip', 'ZIP / Postal Code'],
    ['latitude', 'Latitude'],
    ['longitude', 'Longitude'],
    ['geoTimezone', 'Geo Timezone'],
    ['isp', 'ISP'],
    ['organisation', 'Organisation'],
    ['asNumber', 'AS Number'],
    ['language', 'Language'],
    ['languages', 'Languages'],
    ['os', 'Operating System'],
    ['browser', 'Browser'],
    ['platform', 'Platform'],
    ['hardwareConcurrency', 'CPU Threads'],
    ['cookieEnabled', 'Cookies Enabled'],
    ['referrer', 'Referrer'],
    ['screenResolution', 'Screen Resolution'],
    ['viewportSize', 'Window Inner Size'],
    ['devicePixelRatio', 'Device Pixel Ratio'],
    ['colorDepth', 'Color Depth'],
    ['maxTouchPoints', 'Max Touch Points'],
    ['screenOrientation', 'Screen Orientation'],
    ['timezone', 'Browser Timezone'],
    ['localTime', 'Local Time'],
    ['utcOffset', 'UTC Offset'],
    ['gpuVendor', 'GPU Vendor'],
    ['gpuRenderer', 'GPU Renderer'],
    ['canvasSignature', 'Canvas Signature'],
    ['audioSignature', 'Audio Signature'],
    ['installedFonts', 'Installed Fonts'],
    ['permissions', 'Permission States'],
    ['mediaDevices', 'Media Devices'],
    ['storageQuotaMb', 'Storage Quota (MB)'],
    ['webrtcAddresses', 'WebRTC Addresses'],
  ];

  const FONT_CANDIDATES = [
    'Arial',
    'Calibri',
    'Cambria',
    'Comic Sans MS',
    'Consolas',
    'Georgia',
    'Impact',
    'Segoe UI',
    'Tahoma',
    'Times New Roman',
    'Trebuchet MS',
    'Verdana',
    'Roboto',
    'Helvetica Neue',
    'Ubuntu',
    'Noto Sans',
    'DejaVu Sans',
    'Fira Sans',
  ];

  const results = {};
  const valueNodes = new Map();

  function initRows() {
    const list = document.getElementById('results-list');
    const fragment = document.createDocumentFragment();

    for (const [key, label] of FIELD_DEFS) {
      const row = document.createElement('div');
      row.className = 'info-row';

      const dt = document.createElement('dt');
      dt.className = 'info-key';
      dt.textContent = label;

      const dd = document.createElement('dd');
      dd.className = 'info-value pending';
      dd.textContent = 'collecting…';

      row.appendChild(dt);
      row.appendChild(dd);
      fragment.appendChild(row);
      valueNodes.set(key, dd);
    }

    list.appendChild(fragment);
  }

  function formatDisplayValue(value) {
    if (value === null || value === undefined || value === '') {
      return UNAVAILABLE;
    }
    if (Array.isArray(value)) {
      return value.length ? value.join(', ') : UNAVAILABLE;
    }
    if (typeof value === 'object') {
      return Object.entries(value)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
    }
    return String(value);
  }

  function setField(key, value) {
    const finalValue =
      value === undefined || value === null || value === '' ? UNAVAILABLE : value;
    results[key] = finalValue;
    const node = valueNodes.get(key);
    if (node) {
      node.classList.remove('pending');
      node.textContent = formatDisplayValue(finalValue);
    }
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function fnv1aHex(bytes) {
    let h1 = 0x811c9dc5;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i += 1) {
      const b = bytes[i];
      h1 ^= b;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= b ^ (i & 0xff);
      h2 = Math.imul(h2, 0x01000193);
    }
    return (
      (h1 >>> 0).toString(16).padStart(8, '0') +
      (h2 >>> 0).toString(16).padStart(8, '0')
    );
  }

  async function hashBytes(bytes) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const digest = await window.crypto.subtle.digest('SHA-256', bytes);
        const arr = Array.from(new Uint8Array(digest).slice(0, 8));
        return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {
      // Fall back to FNV-1a when SubtleCrypto is unavailable.
    }
    return fnv1aHex(bytes);
  }

  function parseUserAgent(ua) {
    let os = 'Unknown';
    if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
    else if (/Windows NT 6\.3/i.test(ua)) os = 'Windows 8.1';
    else if (/Windows NT 6\.2/i.test(ua)) os = 'Windows 8';
    else if (/Windows NT 6\.1/i.test(ua)) os = 'Windows 7';
    else if (/Mac OS X ([\d_]+)/i.test(ua)) {
      os = `macOS ${RegExp.$1.replace(/_/g, '.')}`;
    } else if (/Android ([\d.]+)/i.test(ua)) {
      os = `Android ${RegExp.$1}`;
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      const m = ua.match(/OS ([\d_]+)/i);
      os = m ? `iOS ${m[1].replace(/_/g, '.')}` : 'iOS';
    } else if (/CrOS/i.test(ua)) os = 'ChromeOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    const browserPatterns = [
      ['Edge', /Edg\/([\d.]+)/],
      ['Opera', /(?:OPR|Opera)\/([\d.]+)/],
      ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
      ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
      ['Safari', /Version\/([\d.]+).*Safari/],
    ];

    let browser = 'Unknown';
    for (const [name, regex] of browserPatterns) {
      const match = ua.match(regex);
      if (match) {
        browser = `${name} ${match[1]}`;
        break;
      }
    }

    return { os, browser };
  }

  async function collectGeo() {
    try {
      const res = await fetch('/api/geo', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const geo = await res.json();
      setField('ip', geo.ip);
      setField('country', geo.country);
      setField('region', geo.region);
      setField('city', geo.city);
      setField('zip', geo.zip);
      setField('latitude', geo.latitude);
      setField('longitude', geo.longitude);
      setField('geoTimezone', geo.timezone);
      setField('isp', geo.isp);
      setField('organisation', geo.organisation);
      setField('asNumber', geo.asNumber);
    } catch {
      [
        'ip',
        'country',
        'region',
        'city',
        'zip',
        'latitude',
        'longitude',
        'geoTimezone',
        'isp',
        'organisation',
        'asNumber',
      ].forEach((k) => setField(k, UNAVAILABLE));
    }
  }

  function collectLanguage() {
    try {
      setField('language', navigator.language || UNAVAILABLE);
      setField(
        'languages',
        Array.isArray(navigator.languages) && navigator.languages.length
          ? [...navigator.languages]
          : UNAVAILABLE
      );
    } catch {
      setField('language', UNAVAILABLE);
      setField('languages', UNAVAILABLE);
    }
  }

  function collectSystemBrowser() {
    try {
      const ua = navigator.userAgent || '';
      const { os, browser } = parseUserAgent(ua);
      setField('os', os);
      setField('browser', browser);
      setField('platform', navigator.platform || UNAVAILABLE);
    } catch {
      setField('os', UNAVAILABLE);
      setField('browser', UNAVAILABLE);
      setField('platform', UNAVAILABLE);
    }
  }

  function collectCpuCookiesReferrer() {
    try {
      setField(
        'hardwareConcurrency',
        typeof navigator.hardwareConcurrency === 'number'
          ? navigator.hardwareConcurrency
          : UNAVAILABLE
      );
    } catch {
      setField('hardwareConcurrency', UNAVAILABLE);
    }

    try {
      setField(
        'cookieEnabled',
        typeof navigator.cookieEnabled === 'boolean'
          ? navigator.cookieEnabled
          : UNAVAILABLE
      );
    } catch {
      setField('cookieEnabled', UNAVAILABLE);
    }

    try {
      setField('referrer', document.referrer || '(none)');
    } catch {
      setField('referrer', UNAVAILABLE);
    }
  }

  function collectScreenWindow() {
    try {
      setField('screenResolution', `${screen.width} x ${screen.height}`);
      setField('viewportSize', `${window.innerWidth} x ${window.innerHeight}`);
      setField(
        'devicePixelRatio',
        typeof window.devicePixelRatio === 'number'
          ? window.devicePixelRatio
          : UNAVAILABLE
      );
      setField(
        'colorDepth',
        typeof screen.colorDepth === 'number' ? `${screen.colorDepth}-bit` : UNAVAILABLE
      );
      setField(
        'maxTouchPoints',
        typeof navigator.maxTouchPoints === 'number'
          ? navigator.maxTouchPoints
          : UNAVAILABLE
      );
      setField('screenOrientation', screen.orientation?.type || UNAVAILABLE);
    } catch {
      [
        'screenResolution',
        'viewportSize',
        'devicePixelRatio',
        'colorDepth',
        'maxTouchPoints',
        'screenOrientation',
      ].forEach((k) => setField(k, UNAVAILABLE));
    }
  }

  function collectTimezone() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || UNAVAILABLE;
      const now = new Date();
      const offsetMinutes = -now.getTimezoneOffset();
      const sign = offsetMinutes >= 0 ? '+' : '-';
      const abs = Math.abs(offsetMinutes);
      const hh = String(Math.floor(abs / 60)).padStart(2, '0');
      const mm = String(abs % 60).padStart(2, '0');

      setField('timezone', tz);
      setField('localTime', now.toLocaleString());
      setField('utcOffset', `UTC${sign}${hh}:${mm}`);
    } catch {
      setField('timezone', UNAVAILABLE);
      setField('localTime', UNAVAILABLE);
      setField('utcOffset', UNAVAILABLE);
    }
  }

  function collectGraphics() {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setField('gpuVendor', UNAVAILABLE);
        setField('gpuRenderer', UNAVAILABLE);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (!ext) {
        setField('gpuVendor', UNAVAILABLE);
        setField('gpuRenderer', UNAVAILABLE);
        return;
      }
      const vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
      const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      setField('gpuVendor', vendor || UNAVAILABLE);
      setField('gpuRenderer', renderer || UNAVAILABLE);
    } catch {
      setField('gpuVendor', UNAVAILABLE);
      setField('gpuRenderer', UNAVAILABLE);
    }
  }

  async function collectCanvasSignature() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 60;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setField('canvasSignature', UNAVAILABLE);
        return;
      }

      ctx.textBaseline = 'top';
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#0284c7';
      ctx.fillRect(12, 10, 68, 38);

      ctx.fillStyle = 'rgba(234, 88, 12, 0.75)';
      ctx.beginPath();
      ctx.arc(62, 30, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '16px Arial, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText('DeviceInfo-Canvas-Probe', 16, 18);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const hash = await hashBytes(imageData);
      setField('canvasSignature', hash);
    } catch {
      setField('canvasSignature', UNAVAILABLE);
    }
  }

  async function collectAudioSignature() {
    try {
      const AudioCtx =
        window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!AudioCtx) {
        setField('audioSignature', UNAVAILABLE);
        return;
      }

      const context = new AudioCtx(1, 44100, 44100);
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(1000, context.currentTime);

      const compressor = context.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-50, context.currentTime);
      compressor.knee.setValueAtTime(40, context.currentTime);
      compressor.ratio.setValueAtTime(12, context.currentTime);
      compressor.attack.setValueAtTime(0, context.currentTime);
      compressor.release.setValueAtTime(0.25, context.currentTime);

      oscillator.connect(compressor);
      compressor.connect(context.destination);

      oscillator.start(0);
      oscillator.stop(0.1);

      const rendered = await context.startRendering();
      const samples = rendered.getChannelData(0).subarray(0, 4096);
      const bytes = new Uint8Array(
        samples.buffer,
        samples.byteOffset,
        samples.byteLength
      );
      const hash = await hashBytes(bytes);
      setField('audioSignature', hash);
    } catch {
      setField('audioSignature', UNAVAILABLE);
    }
  }

  function collectFonts() {
    try {
      const baseFonts = ['monospace', 'sans-serif', 'serif'];
      const testString = 'mmmmmmmmmmlli1|Ww@#';
      const testSize = '72px';

      const container = document.createElement('div');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '-9999px';
      container.style.visibility = 'hidden';
      container.style.whiteSpace = 'nowrap';
      container.style.fontSize = testSize;

      const span = document.createElement('span');
      span.textContent = testString;
      container.appendChild(span);
      document.body.appendChild(container);

      const baseMetrics = {};
      for (const base of baseFonts) {
        span.style.fontFamily = base;
        baseMetrics[base] = {
          width: span.offsetWidth,
          height: span.offsetHeight,
        };
      }

      const detected = [];
      for (const font of FONT_CANDIDATES) {
        const isPresent = baseFonts.some((base) => {
          span.style.fontFamily = `'${font}', ${base}`;
          return (
            span.offsetWidth !== baseMetrics[base].width ||
            span.offsetHeight !== baseMetrics[base].height
          );
        });
        if (isPresent) {
          detected.push(font);
        }
      }

      document.body.removeChild(container);
      setField('installedFonts', detected.length ? detected : 'none detected');
    } catch {
      setField('installedFonts', UNAVAILABLE);
    }
  }

  async function collectPermissions() {
    try {
      if (!navigator.permissions || !navigator.permissions.query) {
        setField('permissions', UNAVAILABLE);
        return;
      }
      const names = ['camera', 'microphone', 'geolocation', 'notifications'];
      const states = {};
      await Promise.all(
        names.map(async (name) => {
          try {
            const status = await navigator.permissions.query({ name });
            states[name] = status.state;
          } catch {
            states[name] = UNAVAILABLE;
          }
        })
      );
      setField('permissions', states);
    } catch {
      setField('permissions', UNAVAILABLE);
    }
  }

  async function collectMediaDevices() {
    try {
      if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.enumerateDevices
      ) {
        setField('mediaDevices', UNAVAILABLE);
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const counts = { cameras: 0, microphones: 0, speakers: 0 };
      for (const dev of devices) {
        if (dev.kind === 'videoinput') counts.cameras += 1;
        else if (dev.kind === 'audioinput') counts.microphones += 1;
        else if (dev.kind === 'audiooutput') counts.speakers += 1;
      }
      setField('mediaDevices', counts);
    } catch {
      setField('mediaDevices', UNAVAILABLE);
    }
  }

  async function collectStorage() {
    try {
      if (!navigator.storage || !navigator.storage.estimate) {
        setField('storageQuotaMb', UNAVAILABLE);
        return;
      }
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.quota !== 'number') {
        setField('storageQuotaMb', UNAVAILABLE);
        return;
      }
      const quotaMb = Math.round((estimate.quota / (1024 * 1024)) * 100) / 100;
      setField('storageQuotaMb', quotaMb);
    } catch {
      setField('storageQuotaMb', UNAVAILABLE);
    }
  }

  async function collectWebRtcIps() {
    try {
      const PeerConn =
        window.RTCPeerConnection ||
        window.webkitRTCPeerConnection ||
        window.mozRTCPeerConnection;
      if (!PeerConn) {
        setField('webrtcAddresses', UNAVAILABLE);
        return;
      }

      const addresses = new Set();
      const pc = new PeerConn({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          try {
            pc.close();
          } catch {
            // Ignore close errors.
          }
          resolve();
        };

        const timer = setTimeout(finish, 2500);

        pc.onicecandidate = (event) => {
          if (!event.candidate) {
            clearTimeout(timer);
            finish();
            return;
          }
          const cand = event.candidate.candidate || '';
          const parts = cand.split(' ');
          // Standard ICE candidate format: foundation component protocol priority address port typ type ...
          const address = parts[4];
          const typIndex = parts.indexOf('typ');
          const candType = typIndex !== -1 ? parts[typIndex + 1] : '';
          if (address) {
            const label = candType ? `${address} (${candType})` : address;
            addresses.add(label);
          }
        };

        pc.createDataChannel('probe');
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .catch(() => {
            clearTimeout(timer);
            finish();
          });
      });

      setField(
        'webrtcAddresses',
        addresses.size ? Array.from(addresses) : UNAVAILABLE
      );
    } catch {
      setField('webrtcAddresses', UNAVAILABLE);
    }
  }

  async function logPayload(payload) {
    try {
      await fetch('/api/geo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch {
      // Logging is best-effort; never disrupt the page.
    }
  }

  function setupCopyButton() {
    const btn = document.getElementById('copy-json');
    btn.disabled = false;
    btn.addEventListener('click', async () => {
      const jsonText = JSON.stringify(results, null, 2);
      try {
        await navigator.clipboard.writeText(jsonText);
        btn.textContent = 'Copied!';
        setTimeout(() => {
          btn.textContent = 'Copy JSON';
        }, 1800);
      } catch {
        btn.textContent = 'Copy failed';
        setTimeout(() => {
          btn.textContent = 'Copy JSON';
        }, 1800);
      }
    });
  }

  async function run() {
    initRows();

    const group1 = Promise.allSettled([
      collectGeo(),
      Promise.resolve().then(collectLanguage),
      Promise.resolve().then(collectSystemBrowser),
      Promise.resolve().then(collectCpuCookiesReferrer),
    ]);

    const group2 = delay(120).then(() =>
      Promise.allSettled([
        Promise.resolve().then(collectScreenWindow),
        Promise.resolve().then(collectTimezone),
        Promise.resolve().then(collectGraphics),
      ])
    );

    const group3 = delay(240).then(() =>
      Promise.allSettled([
        collectCanvasSignature(),
        collectAudioSignature(),
        Promise.resolve().then(collectFonts),
      ])
    );

    const group4 = delay(360).then(() =>
      Promise.allSettled([
        collectPermissions(),
        collectMediaDevices(),
        collectStorage(),
        collectWebRtcIps(),
      ])
    );

    await Promise.all([group1, group2, group3, group4]);

    const resolvedAt = new Date().toISOString();
    results.resolvedAt = resolvedAt;
    document.getElementById('resolved-at').textContent = `Resolved at: ${resolvedAt}`;

    setupCopyButton();
    logPayload(results);
  }

  window.addEventListener('DOMContentLoaded', run);
})();
