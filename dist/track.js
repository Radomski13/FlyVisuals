/* ---- Lead tracking: GA4 events + lead source on every form ---- */
(function () {
  var W = window, D = document;
  function ga(name, params) { try { if (typeof W.gtag === 'function') W.gtag('event', name, params || {}); } catch (e) {} }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  // 1. Work out where this visitor came from (first visit wins for 90 days; a new ad click replaces it)
  var q = new URLSearchParams(location.search), ref = D.referrer || '', refHost = '';
  try { refHost = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) {}
  var own = refHost && refHost.indexOf(location.hostname.replace(/^www\./, '')) > -1;
  var touch = null;
  if (q.get('utm_source') || q.get('gclid') || q.get('fbclid') || q.get('gbraid') || q.get('wbraid') || (refHost && !own)) {
    var src = q.get('utm_source'), med = q.get('utm_medium');
    if (!src) {
      if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) { src = 'google'; med = 'cpc'; }
      else if (q.get('fbclid')) { src = 'facebook'; med = 'social'; }
      else if (/google\./.test(refHost)) { src = 'google'; med = /maps/.test(ref) ? 'maps' : 'organic'; }
      else if (/bing\.|yahoo\.|duckduckgo\.|ecosia\./.test(refHost)) { src = refHost.split('.')[0]; med = 'organic'; }
      else if (/facebook\.|instagram\.|fb\.|t\.co|twitter\.|x\.com|linkedin\.|tiktok\.|youtube\./.test(refHost)) { src = refHost; med = 'social'; }
      else if (/yelp\.|bbb\.|mapquest\.|nextdoor\.|alignable\./.test(refHost)) { src = refHost; med = 'directory'; }
      else { src = refHost; med = 'referral'; }
    }
    touch = { source: src || '', medium: med || '', campaign: q.get('utm_campaign') || '', term: q.get('utm_term') || '', content: q.get('utm_content') || '',
      gclid: q.get('gclid') || q.get('gbraid') || q.get('wbraid') || '', fbclid: q.get('fbclid') || '', referrer: ref, landing: location.pathname + location.search, t: Date.now() };
  }
  var saved = store('fv_src');
  if (saved && Date.now() - (saved.t || 0) > 90 * 864e5) saved = null;
  if (touch && (!saved || touch.gclid || touch.fbclid || touch.campaign)) { saved = touch; store('fv_src', saved); }
  if (!saved) { saved = { source: '(direct)', medium: '(none)', campaign: '', term: '', content: '', gclid: '', fbclid: '', referrer: '', landing: location.pathname + location.search, t: Date.now() }; store('fv_src', saved); }

  // 2. Put the source on every Netlify form when it is sent
  var FIELDS = { lead_source: 'source', lead_medium: 'medium', lead_campaign: 'campaign', lead_term: 'term', lead_content: 'content', gclid: 'gclid', fbclid: 'fbclid', referrer: 'referrer', landing_page: 'landing' };
  function fill(form) {
    var s = store('fv_src') || saved, all = {};
    Object.keys(FIELDS).forEach(function (k) { all[k] = s[FIELDS[k]] || ''; });
    all.page_url = location.pathname;
    Object.keys(all).forEach(function (k) {
      var el = form.querySelector('input[name="' + k + '"]');
      if (!el) { el = D.createElement('input'); el.type = 'hidden'; el.name = k; form.appendChild(el); }
      el.value = all[k];
    });
  }
  D.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.tagName !== 'FORM') return;
    var name = f.getAttribute('name') || (f.querySelector('input[name="form-name"]') || {}).value || 'form';
    if (f.hasAttribute('data-netlify') || f.querySelector('input[name="form-name"]')) fill(f);
    var s = store('fv_src') || saved;
    ga(name === 'newsletter' ? 'sign_up' : 'generate_lead', { form_name: name, lead_source: s.source, lead_medium: s.medium, page_path: location.pathname });
  }, true);

  // 3. Click tracking: calls, email, directions, quote buttons
  D.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '', label = (a.textContent || '').trim().slice(0, 60), base = { link_text: label, page_path: location.pathname };
    if (/^tel:/i.test(h)) ga('phone_call_click', Object.assign({ phone_number: h.slice(4) }, base));
    else if (/^mailto:/i.test(h)) ga('email_click', base);
    else if (/google\.[^/]+\/maps|maps\.google\.|maps\.apple\.|\/maps\/dir/i.test(h)) ga('get_directions', Object.assign({ location: /Northdale|tampa/i.test(h) ? 'Tampa' : 'Port Richey' }, base));
    else if (/\/contact\/|Quote\.dc\.html/i.test(h)) ga('quote_click', base);
  }, true);

  // 4. Shop checkout started (Order button calls the shop-checkout function)
  if (W.fetch) { var f0 = W.fetch; W.fetch = function (u) { try { if (String(u).indexOf('shop-checkout') > -1) ga('begin_checkout', { page_path: location.pathname }); } catch (e) {} return f0.apply(this, arguments); }; }
  // 5. Order paid (Stripe sends buyers to /order-complete/)
  if (/^\/order-complete\/?$/.test(location.pathname)) ga('order_complete', { order: q.get('order') || '' });
})();
