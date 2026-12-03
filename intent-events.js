/* PostHog intent events for the lead funnel.
   Loaded on every page. Does not initialize PostHog and never reads
   field values. Calls are ignored when posthog.capture is unavailable
   (preview and local hosts never call posthog.init). */
(function () {
  'use strict';

  var EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

  function redact(value) {
    return String(value == null ? '' : value).replace(EMAIL_RE, '[redacted]');
  }

  function capture(eventName, properties) {
    try {
      var ph = window.posthog;
      if (!ph || typeof ph.capture !== 'function') return;
      ph.capture(eventName, properties);
    } catch (err) {
      /* Analytics must not break the page. */
    }
  }

  function ctaText(el) {
    var raw = '';
    try {
      raw = el.innerText || el.textContent || '';
    } catch (err) {
      raw = '';
    }
    if (!String(raw).replace(/\s+/g, '')) {
      raw = el.getAttribute('aria-label') || '';
    }
    return redact(String(raw).replace(/\s+/g, ' ').trim()).slice(0, 120);
  }

  function ctaHref(el) {
    var raw = el.getAttribute('href') || '';
    if (/^mailto:/i.test(raw)) return 'mailto:';
    var href = raw;
    if (!href) {
      try { href = el.href || ''; } catch (err) { href = ''; }
    }
    href = href.split('?')[0];
    return redact(href).slice(0, 300);
  }

  function pageArea(pathname) {
    var path = String(pathname || '/');
    var rest = path.replace(/^\/(?:en|es|pt|zh)(?=\/|$)/i, '') || '/';
    var clean = rest.replace(/\/+$/, '') || '/';
    if (clean === '/') return 'home';
    var parts = clean.split('/').filter(Boolean);
    var head = parts[0].toLowerCase();
    var slug = '';
    if (parts.length > 1) {
      try { slug = decodeURIComponent(parts[1]); } catch (err) { slug = parts[1]; }
      slug = redact(slug).replace(/[\s#?&]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).toLowerCase();
    }
    if (head === 'blog' || head === 'articles' || head === 'news') return 'blog';
    if (head === 'demo' || head === 'demos') return 'demo';
    if (head === 'case' || head === 'cases' || head === 'case-study' || head === 'case-studies' || head === 'casos' || head === 'work') {
      return slug ? 'case:' + slug : 'home';
    }
    if (head === 'service' || head === 'services' || head === 'servicios') {
      return slug ? 'service:' + slug : 'home';
    }
    return 'home';
  }

  function isMarkedCta(el) {
    return !!(el.classList && (el.classList.contains('nav-cta') || el.classList.contains('cta-mail')));
  }

  function isLeadHref(raw) {
    var href = String(raw || '').trim();
    if (!href) return false;
    if (/^mailto:/i.test(href) || /^tel:/i.test(href)) return true;
    if (/wa\.me|api\.whatsapp\.com|whatsapp\.com\/send|^whatsapp:/i.test(href)) return true;
    if (/calendly\.com|cal\.com|calendar\.app\.google|meet\.ataraxydigital\.com/i.test(href)) return true;
    var tail = href;
    try {
      if (/^https?:/i.test(href)) {
        var url = new URL(href, 'https://qa.ataraxydigital.com');
        tail = url.pathname + url.hash;
      }
    } catch (err) {
      tail = href;
    }
    if (/(?:^|[#/])contact(?:[/?#]|$)/i.test(tail)) return true;
    if (/(?:^|\/)(?:book|booking|demo|demos)(?:[/?#]|$)/i.test(tail)) return true;
    if (/(?:^|\/)(?:case-studies|case-study|cases)\/[^/?#]+/i.test(tail)) return true;
    return false;
  }

  function isLeadText(text) {
    var label = String(text || '').replace(/\s+/g, ' ').trim();
    if (!label || label.length > 80) return false;
    if (/^(contact|contacto|contato|联系|联系我们|get in touch|hablemos|talk to us|let's talk|lets talk)$/i.test(label)) return true;
    if (/\b(book(\s+a)?\s+(call|demo|meeting)|request a demo|get a demo|see the demo|watch (a |the )?demo|schedule a (call|demo))\b/i.test(label)) return true;
    if (/agend/i.test(label) || /预约/.test(label)) return true;
    if (/\b(case study|case studies|read the case|view (the )?case study)\b/i.test(label)) return true;
    if (/(estudio de caso|estudo de caso|ver el caso|ver o caso)/i.test(label)) return true;
    return false;
  }

  function onClick(event) {
    try {
      var node = event.target;
      if (!node) return;
      if (node.nodeType !== 1) node = node.parentElement;
      if (!node || !node.closest) return;
      var el = node.closest('a, button');
      if (!el) return;
      var raw = el.getAttribute('href') || '';
      var text = ctaText(el);
      if (!isMarkedCta(el) && !isLeadHref(raw) && !isLeadText(text)) return;
      capture('cta_click', {
        cta_text: text,
        cta_href: ctaHref(el),
        page_area: pageArea(location.pathname),
        page_path: location.pathname || '/'
      });
    } catch (err) {
      /* A bad click target must not break navigation. */
    }
  }

  document.addEventListener('click', onClick, true);
})();
