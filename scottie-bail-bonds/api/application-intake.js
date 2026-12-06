const productionOrigin = 'https://scottiebondingagency.org';
const productionWwwOrigin = 'https://www.scottiebondingagency.org';
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export default async function applicationIntake(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const apiKey = process.env.SCOTTIE_RESEND_API_KEY;
  const from = process.env.SCOTTIE_APPLICATION_FROM;
  const to = process.env.SCOTTIE_APPLICATION_TO;
  const enabled = Boolean(apiKey && from && to);

  if (req.method === 'GET') return res.status(200).json({ enabled });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ message: 'Method not allowed.' });
  }
  if (!enabled) return res.status(503).json({ message: 'Online intake is unavailable.' });

  const origins = [productionOrigin, productionWwwOrigin];
  if (process.env.VERCEL_ENV === 'preview') {
    for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
      if (host) origins.push(`https://${host}`);
    }
  }
  if (!origins.includes(req.headers.origin)) {
    return res.status(403).json({ message: 'Open the form on the agency website.' });
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return res.status(415).json({ message: 'Unsupported submission format.' });
  }

  const { name: rawName, phone: rawPhone, website, requestId } = req.body ?? {};
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  const phone = typeof rawPhone === 'string' ? rawPhone.trim() : '';
  const digits = phone.replace(/\D/g, '');
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name) ||
      phone.length > 30 || !/^\+?[0-9 ().-]+$/.test(phone) ||
      digits.length < 10 || digits.length > 15 ||
      typeof requestId !== 'string' || !uuidPattern.test(requestId)) {
    return res.status(400).json({ message: 'Enter your name and a valid callback number.' });
  }

  if (website !== '') return res.status(400).json({ message: 'Please try the form again.' });

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `scottie-intake/${requestId}`,
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: 'New callback request from Scottie’s website',
        text: `A visitor requested a callback about starting an application.\n\nName: ${name}\nCallback number: ${phone}\n`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return res.status(202).json({ received: true });
    console.error('Scottie intake email rejected by provider', response.status);
  } catch {
    console.error('Scottie intake email request failed');
  }

  return res.status(502).json({ message: 'Unable to send the callback request.' });
}
