const origins = new Set(['https://www.bamswebsitebuilder.com','https://bamswebsitebuilder.com']);
const validUid = value => typeof value === 'string' && /^[a-z\d_-]{1,128}$/i.test(value);
const validId = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const validNumber = value => typeof value === 'string' && /^\d{1,20}$/.test(value);
const code = (res, status, result) => res.status(status).json({result});

export function createQuotePdfHandler({verify, read, generate, env = process.env}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return code(res, 405, 'method');
    }
    if (env.VERCEL_ENV !== 'production') return code(res, 503, 'preview');
    if (!origins.has(req.headers.origin) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
      return code(res, 403, 'forbidden');
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !/^Bearer [a-z\d._-]{100,8192}$/i.test(auth)) return code(res, 401, 'sign_in');
    let body = req.body;
    try {
      if (typeof body === 'string') {
        if (body.length > 2000) return code(res, 400, 'invalid');
        body = JSON.parse(body);
      }
    } catch {return code(res, 400, 'invalid');}
    if (!body || Array.isArray(body) || !validUid(body.clientId) || !validId(body.quoteId) ||
      Object.keys(body).some(key => key !== 'clientId' && key !== 'quoteId')) return code(res, 400, 'invalid');
    const token = auth.slice(7);
    let admin;
    try {admin = await verify(token);} catch {return code(res, 401, 'sign_in');}
    if (admin?.email_verified !== true || !validUid(admin.uid)) return code(res, 403, 'forbidden');
    try {
      if ((await read(token, ['users', admin.uid]))?.role !== 'admin') return code(res, 403, 'forbidden');
      const path = ['users', body.clientId, 'agreements', body.quoteId];
      const [quote, acceptance] = await Promise.all([read(token, path), read(token, [...path,'acceptances','client'])]);
      if (!quote || !['issued','withdrawn'].includes(quote.state) || !validNumber(quote.quoteNumber))
        return code(res, 404, 'quote_unavailable');
      if (acceptance && (acceptance.clientUid !== body.clientId || acceptance.quoteId !== body.quoteId ||
        acceptance.termsVersion !== quote.termsVersion || !Number.isFinite(Date.parse(acceptance.acceptedAt)) ||
        typeof acceptance.name !== 'string' || typeof acceptance.email !== 'string' || typeof acceptance.statement !== 'string'))
        return code(res, 409, 'acceptance_unavailable');
      const pdf = await generate(quote, acceptance);
      if (!Buffer.isBuffer(pdf) || !pdf.subarray(0,5).equals(Buffer.from('%PDF-'))) throw new Error('PDF unavailable');
      res.setHeader('Content-Type','application/pdf');
      res.setHeader('Content-Disposition',`attachment; filename="BAM-Quote-${quote.quoteNumber}.pdf"`);
      return res.status(200).send(pdf);
    } catch {return code(res, 503, 'quote_unavailable');}
  };
}
