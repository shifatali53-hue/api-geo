const PRIVATE_OR_LOCAL_IP =
  /^(::1|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fc00:|fd00:|fe80:)/i;

function extractClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp =
    req.headers['x-real-ip'] ||
    req.headers['cf-connecting-ip'] ||
    req.socket?.remoteAddress ||
    '';
  return String(realIp).replace(/^::ffff:/, '').trim();
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(JSON.parse(req.body));
    } catch {
      return Promise.resolve(null);
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 256) {
        resolve(null);
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

async function fetchGeoFromIpApi(ip) {
  const isLocal = !ip || PRIVATE_OR_LOCAL_IP.test(ip);
  const target = isLocal ? '' : `/${encodeURIComponent(ip)}`;
  const fields =
    'status,message,country,regionName,city,zip,lat,lon,timezone,isp,org,as,query';
  const url = `http://ip-api.com/json${target}?fields=${fields}`;

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Upstream geo HTTP ${response.status}`);
  }

  const data = await response.json();
  if (data.status !== 'success') {
    throw new Error(data.message || 'Geo lookup failed');
  }

  return {
    ip: data.query || ip || 'unavailable',
    country: data.country || 'unavailable',
    region: data.regionName || 'unavailable',
    city: data.city || 'unavailable',
    zip: data.zip || 'unavailable',
    latitude: typeof data.lat === 'number' ? data.lat : 'unavailable',
    longitude: typeof data.lon === 'number' ? data.lon : 'unavailable',
    timezone: data.timezone || 'unavailable',
    isp: data.isp || 'unavailable',
    organisation: data.org || 'unavailable',
    asNumber: data.as || 'unavailable',
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'POST') {
    const payload = await readJsonBody(req);
    const clientIp = extractClientIp(req);
    console.log(
      JSON.stringify({
        event: 'device_info_log',
        loggedAt: new Date().toISOString(),
        clientIp: clientIp || 'unknown',
        payload,
      })
    );
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = extractClientIp(req);

  try {
    const geo = await fetchGeoFromIpApi(clientIp);
    return res.status(200).json(geo);
  } catch (err) {
    console.error('Geo lookup error:', err?.message || err);
    return res.status(200).json({
      ip: clientIp || 'unavailable',
      country: 'unavailable',
      region: 'unavailable',
      city: 'unavailable',
      zip: 'unavailable',
      latitude: 'unavailable',
      longitude: 'unavailable',
      timezone: 'unavailable',
      isp: 'unavailable',
      organisation: 'unavailable',
      asNumber: 'unavailable',
      error: 'Geo service unavailable',
    });
  }
};
