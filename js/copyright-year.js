// Updates display text only. Existing notices, owners, and range start dates stay intact.
(() => {
  let rolloverTimer;

  function refreshCopyright() {
    const now = new Date();
    const year = String(now.getFullYear());
    for (const field of document.querySelectorAll('[data-current-year], [data-copyright-year], .current-year')) {
      field.textContent = year;
    }

    const selector = 'footer, [role="contentinfo"], .site-footer, .footer';
    for (const footer of document.querySelectorAll(selector)) {
      if (footer.parentElement?.closest(selector)) continue;
      const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
      const parts = [];
      let text = '';
      for (let node; (node = walker.nextNode());) {
        if (node.parentElement?.closest('script, style, template, noscript, textarea')) continue;
        parts.push({ node, start: text.length, end: text.length + node.length });
        text += node.data;
      }

      // Normalize only BAM's own visible footer branding, including existing marks.
      // Do this after updating the year offsets below.
      // Accept the year even if the symbol and date are in separate elements.
      // A range keeps its first year, e.g. © 2024–2026 becomes © 2024–2027.
      const notices = [...text.matchAll(/(?:©|\bcopyright\s*(?:©\s*)?)\s*((?:19|20)\d{2})(?:\s*[-–—]\s*((?:19|20)\d{2}))?(?!\d)/gi)];
      for (const notice of notices.reverse()) {
        const previous = notice[2] || notice[1];
        if (Number(previous) >= Number(year)) continue;
        const start = notice.index + notice[0].length - previous.length;
        const part = parts.find(part => part.start <= start && part.end >= start + 4);
        if (part) part.node.replaceData(start - part.start, 4, year);
      }
      for (const { node } of parts) {
        const updated = node.data.replace(/\bBam(?:['’])s\s+Website\s+Builder(?:\s*™)*/gi, 'Bam’s Website Builder™');
        if (updated !== node.data) node.replaceData(0, node.data.length, updated);
      }
    }
  }

  function checkYear() {
    clearTimeout(rolloverTimer);
    refreshCopyright();
    const now = new Date();
    const nextYear = new Date(now.getFullYear() + 1, 0, 1);
    // Recheck daily if the page stays open, and right after local midnight at New Year.
    rolloverTimer = setTimeout(checkYear, Math.max(250, Math.min(86400000, nextYear - now + 100)));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkYear, { once: true });
  } else {
    checkYear();
  }
  window.addEventListener('pageshow', checkYear);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkYear();
  });
})();
