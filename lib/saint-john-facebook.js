import {createHmac} from 'node:crypto';

// Public Page ID verified from the church's official Facebook Page embed.
const PAGE_ID = '329942473756926';
const PAGE_URL = 'https://www.facebook.com/StJohnPrimitiveBaptistChurch';
const numeric = value => typeof value === 'string' && /^\d{5,30}$/.test(value);
const current = item => item.status === 'LIVE';
const recorded = item => ['LIVE_STOPPED', 'VOD'].includes(item.status);

export function selectBroadcast(items) {
  if (!Array.isArray(items)) return null;
  const candidates = items.filter(item => item && numeric(item.video?.id || item.id) && (current(item) || recorded(item)));
  candidates.sort((a, b) => Number(current(b)) - Number(current(a)) || (Date.parse(b.creation_time) || 0) - (Date.parse(a.creation_time) || 0));
  const selected = candidates[0];
  if (!selected) return null;
  const id = selected.video?.id || selected.id;
  const canonical = `${PAGE_URL}/videos/${id}/`;
  let permalink = canonical;
  try {
    const supplied = new URL(selected.video?.permalink_url || selected.permalink_url || canonical);
    if (supplied.protocol === 'https:' && /(^|\.)facebook\.com$/.test(supplied.hostname)) permalink = supplied.href;
  } catch { /* Use the church's canonical public video URL. */ }
  const parameters = new URLSearchParams({href: permalink, show_text: 'false', width: '960', autoplay: 'true', mute: '1'});
  return {id, state: current(selected) ? 'live' : 'replay', title: String(selected.title || (current(selected) ? 'Saint John — Live Worship' : 'Saint John — Latest Facebook Service')).slice(0, 250),
    permalink, embedUrl: `https://www.facebook.com/plugins/video.php?${parameters}`};
}

export function createFacebookLiveHandler({fetchFn = fetch, env = process.env} = {}) {
  return async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).json({error: 'method_not_allowed'});
    }
    const token = env.SAINT_JOHN_FACEBOOK_PAGE_TOKEN?.trim();
    if (!token) return res.status(200).json({connected: false, state: 'not_connected'});
    if (!/^[A-Za-z0-9_-]{20,4096}$/.test(token)) {
      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(503).json({connected: false, state: 'connection_unavailable'});
    }
    async function graph(resource, fields) {
      const url = new URL(`https://graph.facebook.com/v27.0/${resource}`);
      url.searchParams.set('fields', fields);
      if (resource.endsWith('/live_videos')) url.searchParams.set('limit', '25');
      if (env.SAINT_JOHN_FACEBOOK_APP_SECRET) url.searchParams.set('appsecret_proof', createHmac('sha256', env.SAINT_JOHN_FACEBOOK_APP_SECRET).update(token).digest('hex'));
      const response = await fetchFn(url.href, {headers: {Authorization: `Bearer ${token}`, accept: 'application/json'}, signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('Facebook connection unavailable');
      const body = await response.json();
      if (body.error) throw new Error('Facebook connection unavailable');
      return body;
    }
    try {
      // A token for another business must never replace this church's feed.
      const page = await graph('me', 'id,name');
      if (page.id !== PAGE_ID) throw new Error('Wrong Page connection');
      const broadcasts = await graph(`${PAGE_ID}/live_videos`, 'id,status,title,creation_time,permalink_url,video{id,permalink_url}');
      if (!Array.isArray(broadcasts.data)) throw new Error('Invalid broadcast response');
      const video = selectBroadcast(broadcasts.data);
      return res.status(200).json({connected: true, state: video?.state || 'offline', video, pageName: 'Saint John Primitive Baptist Church'});
    } catch {
      console.error('Saint John Facebook connection could not be verified');
      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(503).json({connected: false, state: 'connection_unavailable'});
    }
  };
}
