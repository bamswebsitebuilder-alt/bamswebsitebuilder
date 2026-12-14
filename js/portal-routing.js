import { adminPanelPath, adminRoute } from "./admin-routing.js?v=1";
const clientPaths = new Set(['/client-portal', '/client-portal.html', '/es/client-portal', '/es/client-portal.html']);

export function portalLoginUrl(location) {
  const admin = adminRoute(location);
  const next = admin ? `${admin.path}${location.search}` : `${location.pathname}${location.search}${location.hash}`;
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
      if (requested.origin === origin) {
        if (clientPaths.has(requested.pathname)) return `${requested.pathname}${requested.search}${requested.hash}`;
        const admin = role === 'admin' && adminRoute(requested);
        if (admin) return `${admin.path}${requested.search}`;
      }
    } catch {}
  }
  return role === 'admin' ? adminPanelPath('overview', spanish) : `${spanish ? '/es' : ''}/client-portal`;
}
