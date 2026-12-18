export const quoteEmailAddress = value => typeof value === 'string' && value.length <= 254 &&
  /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value.trim()) ? value.trim() : '';

export function quoteEmail(quote, {attachment=false}={}) {
  const to = quoteEmailAddress(quote?.clientEmail);
  const number = quote?.quoteNumber;
  if (!to || typeof number !== 'string' || !/^\d{1,20}$/.test(number)) return null;
  const es = quote.language === 'es';
  const link = 'https://www.bamswebsitebuilder.com' + (es ? '/es' : '') + '/client-portal#billing';
  const subject = es ? `Inicia sesión para ver tu cotización de BAM’s Website Builder (#${number})` : `Sign in to view your BAM’s Website Builder quote (#${number})`;
  const intro = attachment ? (es ? 'Adjuntamos la cotización y los términos en PDF. ' : 'Your quote and project terms are attached as a PDF. ') : '';
  const text = es
    ? `Hola,\n\nTu cotización #${number} está lista. ${intro}Inicia sesión y abre «Cotizaciones y comprobantes» en Facturación para revisarla.\n\n${link}\n\nGracias,\nBAM’s Website Builder`
    : `Hello,\n\nYour quote #${number} is ready. ${intro}Sign in and open “Existing quotes and receipts” under Billing to review it.\n\n${link}\n\nThank you,\nBAM’s Website Builder`;
  return {to, subject, text, link};
}

export const quoteEmailDraftUrl = ({to, subject, text}) => 'mailto:' + encodeURIComponent(to).replace('%40','@') +
  '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
