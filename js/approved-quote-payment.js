// Exact one-time schedules use the amounts from the issued quote, not a public cart.
const cents = value => typeof value === 'number' && Number.isFinite(value) &&
  value > 0 && value <= 1000000 && Math.abs(Math.round(value * 100) - value * 100) < .000001
  ? Math.round(value * 100) : null;
const usd = value => new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'}).format(value / 100);
const plain = value => String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const base = {starter: [25000,2083], business:[50000,4167], premium:[85000,7083]};
export const validQuoteId = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function oneTimeSchedule(totalCents, method, es = false) {
  const first = Math.ceil(totalCents / 2);
  if (method === 'full') return es
    ? `${usd(totalCents)} en un solo pago después de aceptar la cotización, antes de iniciar.`
    : `${usd(totalCents)} paid in full after quote acceptance, before work begins.`;
  if (method !== 'deposit') return '';
  return es
    ? `${usd(first)} (50%) tras aceptar, antes de iniciar; ${usd(totalCents-first)} (50%) tras aprobar la vista previa, antes de publicar.`
    : `${usd(first)} (50%) after acceptance, before work begins; ${usd(totalCents-first)} (50%) after preview approval, before launch.`;
}
export function quotedCardPayment(quote, selection, uid, quoteId) {
  const total = cents(quote?.amount);
  if (quote?.state !== 'issued' || total === null) return null;
  if (selection) {
    if (!Object.hasOwn(base, selection.package) || selection.clientUid !== uid || selection.quoteId !== quoteId ||
        selection.termsVersion !== quote.termsVersion ||
        selection.statement !== 'I accept this payment schedule as an amendment to my approved website project quote.' ||
        !/^(none\.?|ninguno\.?|n\/a)?$/i.test(String(quote.variations || '').trim())) return null;
    const [cost, monthly] = base[selection.package];
    if (total !== cost && total !== monthly * 12) return null;
    const {method} = selection;
    const due = method === 'deposit' ? cost / 2 : method === 'full' ? cost : null;
    if (due === null || selection.dueNowCents !== due || selection.totalCents !== cost ||
        selection.billingCycles !== (method === 'deposit' ? 2 : 1)) return null;
    return {method, due, total: cost};
  }
  const schedule = plain(quote.paymentSchedule);
  for (const method of ['full', 'deposit']) {
    const exact = [oneTimeSchedule(total, method), oneTimeSchedule(total, method, true)].map(plain);
    if (method === 'full') exact.push('paid in full', 'paid in full.', 'pago único', 'pago único.');
    if (exact.includes(schedule)) return {method, due: method === 'deposit' ? Math.ceil(total / 2) : total, total};
  }
  return null;
}
export function acceptsQuote(quote, receipt, {uid,email}, quoteId) {
  const timestamp = value => value?.toDate ? value.toDate().getTime() : Date.parse(value);
  const accepted = timestamp(receipt?.acceptedAt), expires = timestamp(quote?.expiresAt);
  return quote?.state === 'issued' && receipt?.clientUid === uid && receipt?.quoteId === quoteId &&
    typeof email === 'string' && receipt?.email === email && typeof quote?.termsVersion === 'string' &&
    receipt.termsVersion === quote.termsVersion &&
    receipt.statement === 'I accept this quote and its attached project terms.' &&
    Number.isFinite(accepted) && Number.isFinite(expires) && accepted < expires;
}
