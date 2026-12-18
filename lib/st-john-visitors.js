const ORIGINS = new Set(['https://bamswebsitebuilder.com', 'https://www.bamswebsitebuilder.com', 'https://bamswebsitebuilder.vercel.app']);
const HOSTS = new Set(['bamswebsitebuilder.com', 'www.bamswebsitebuilder.com', 'bamswebsitebuilder.vercel.app']);
const RECIPIENT = 'sjPBc@tampabay.rr.com';
const text = (value, max) => typeof value === 'string' && value.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : null;
const email = value => typeof value === 'string' && value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
const escapeHtml = value => value.replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));

export function visitorDetails(body) {
  if (!body || Array.isArray(body) || JSON.stringify(body).length > 12000) return null;
  const name = text(body.name, 100), address = text(body.email, 254), phone = text(body.phone ?? '', 40);
  const visitDate = text(body.visitDate ?? '', 10);
  const rawNotes = body.visitNotes === undefined ? '' : body.visitNotes;
  if (typeof rawNotes !== 'string' || rawNotes.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(rawNotes)) return null;
  const visitNotes = rawNotes.replace(/\r\n?/g, '\n').trim();
  if (!name || !email(address) || phone === null || visitDate === null || body.consent !== true) return null;
  if (!['planning', 'visited'].includes(body.visitType) || !['1', '2', '3', '4', '5', '6', '7+'].includes(body.guests)) return null;
  if (visitDate && (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || !Number.isFinite(Date.parse(visitDate)) || new Date(visitDate).toISOString().slice(0, 10) !== visitDate)) return null;
  return { name, email: address, phone, visitDate, visitType: body.visitType, guests: body.guests, visitNotes };
}

export function createVisitorHandler({fetchFn = fetch, env = process.env, now = Date.now} = {}) {
  async function sender() {
    let response;
    try {
      response = await fetchFn('https://api.brevo.com/v3/senders', {
        headers: {'api-key': env.BREVO_API_KEY.trim(), accept: 'application/json'}, signal: AbortSignal.timeout(8000)
      });
    } catch { throw new Error('Email sender connection unavailable'); }
    if (!response.ok) throw new Error(`Email sender API status ${response.status}`);
    const data = await response.json();
    // Reuse the website's verified business sender; never use an arbitrary account sender.
    const verified = data.senders?.find(item => item.active === true && Number.isInteger(item.id) &&
      (item.email?.toLowerCase() === 'bamswebsitebuilder@gmail.com' || /^[^@]+@bamswebsitebuilder\.com$/i.test(item.email || '') ||
        /^bam(?:['’]s)? website (?:builder|design)$/i.test(item.name || '')));
    if (!verified) throw new Error('Verified website sender unavailable');
    return {id: verified.id};
  }

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!['GET', 'POST'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({error: 'method_not_allowed'});
    }
    if (!env.BREVO_API_KEY || !env.RECAPTCHA_SECRET_KEY) return res.status(503).json({error: 'temporarily_unavailable'});
    if (req.method === 'GET') {
      try { await sender(); return res.status(200).json({ready: true}); }
      catch (error) {
        // Only our own diagnostic messages are logged; never credentials or visitor data.
        console.error('Saint John visitor signup readiness:', error.message);
        return res.status(503).json({ready: false});
      }
    }
    if (!ORIGINS.has(req.headers.origin)) return res.status(403).json({error: 'origin_not_allowed'});
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).json({error: 'invalid_content_type'});
    let body = req.body;
    try {
      if (typeof body === 'string') { if (body.length > 12000) throw new Error(); body = JSON.parse(body); }
      if (!body || JSON.stringify(body).length > 12000) throw new Error();
    } catch { return res.status(400).json({error: 'invalid_request'}); }
    if (body.companyWebsite) return res.status(202).json({ok: true});
    const details = visitorDetails(body);
    if (!details || typeof body.token !== 'string' || !body.token || body.token.length > 10000) return res.status(400).json({error: 'invalid_request'});
    try {
      const verification = await fetchFn('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST', body: new URLSearchParams({secret: env.RECAPTCHA_SECRET_KEY, response: body.token}), signal: AbortSignal.timeout(8000)
      });
      if (!verification.ok) throw new Error('Verification unavailable');
      const captcha = await verification.json(), age = now() - Date.parse(captcha.challenge_ts);
      if (!captcha.success || captcha.action !== 'st_john_visitor' || !HOSTS.has(captcha.hostname) ||
          !Number.isFinite(captcha.score) || captcha.score < 0.5 || !Number.isFinite(age) || age < -30000 || age > 120000) {
        return res.status(403).json({error: 'verification_failed'});
      }
      const from = await sender();
      const content = [
        'First-time visitor signup — Saint John Primitive Baptist Church', '',
        `Name: ${details.name}`, `Email: ${details.email}`, `Phone: ${details.phone || 'Not provided'}`,
        `Visit: ${details.visitType === 'planning' ? 'Planning a first visit' : 'Recently visited for the first time'}`,
        `Visit date: ${details.visitDate || 'Not selected'}`, `Number attending: ${details.guests}`, '',
        ...(details.visitNotes ? ['Tell us about your visit:', details.visitNotes, ''] : []),
        'The visitor agreed that Saint John may contact them about their visit using these details.',
        'Submitted through the Saint John website hosted by BAM’s Website Builder. Reply to contact the visitor.',
        'This signup does not add the visitor to a marketing mailing list.'
      ].join('\n');
      const delivery = await fetchFn('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: {'api-key': env.BREVO_API_KEY.trim(), 'Content-Type': 'application/json', accept: 'application/json'},
        body: JSON.stringify({sender: from, to: [{email: RECIPIENT, name: 'Saint John Primitive Baptist Church'}],
          replyTo: {email: details.email, name: details.name}, subject: 'Saint John — First-time visitor signup', textContent: content,
          htmlContent: `<html><body><pre style="font:16px/1.6 Arial,sans-serif;white-space:pre-wrap">${escapeHtml(content)}</pre></body></html>`, tags: ['st-john-visitor']}),
        signal: AbortSignal.timeout(12000)
      });
      if (delivery.status !== 201 || typeof (await delivery.json()).messageId !== 'string') throw new Error('Delivery not accepted');
      return res.status(201).json({ok: true});
    } catch {
      console.error('Saint John visitor signup could not complete');
      return res.status(503).json({error: 'temporarily_unavailable'});
    }
  };
}
