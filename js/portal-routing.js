const adminPaths = new Set(['/admin-dashboard', '/admin-dashboard.html', '/es/admin-dashboard', '/es/admin-dashboard.html']);
const clientPaths = new Set(['/client-portal', '/client-portal.html', '/es/client-portal', '/es/client-portal.html']);

export function portalLoginUrl(location) {
  const next = `${location.pathname}${location.search}${location.hash}`;
  const login = location.pathname.startsWith('/es/') ? '/es/login' : '/login';
  return `${login}?next=${encodeURIComponent(next)}`;
}

// Only return to our checkout and its known, non-sensitive parameters.
export function checkoutReturn(requestedPage, origin) {
  if (!requestedPage) return null;
  try {
    const url = new URL(requestedPage, origin);
    if (url.origin !== origin || !['/checkout','/checkout.html'].includes(url.pathname)) return null;
    const params = new URLSearchParams();
    const quote = url.searchParams.get('quote');
    if (quote && /^[a-f0-9]{64}$/.test(quote)) params.set('quote',quote);
    const pack = url.searchParams.get('package');
    if (['starter','business','premium'].includes(pack)) params.set('package',pack);
    const payment = url.searchParams.get('payment');
    if (['full','deposit','monthly'].includes(payment)) params.set('payment',payment);
    if (url.searchParams.get('lang') === 'es') params.set('lang','es');
    return '/checkout' + (params.size ? '?' + params : '');
  } catch { return null; }
}

export function loginDestination({ origin, requestedPage, role, spanish }) {
  const checkout = checkoutReturn(requestedPage, origin);
  if (checkout) return checkout;
  if (requestedPage) {
    try {
      const requested = new URL(requestedPage, origin);
      if (requested.origin === origin && (clientPaths.has(requested.pathname) || (role === 'admin' && adminPaths.has(requested.pathname)))) {
        return `${requested.pathname}${requested.search}${requested.hash}`;
      }
    } catch {}
  }
  return `${spanish ? '/es' : ''}/${role === 'admin' ? 'admin-dashboard' : 'client-portal'}`;
}
