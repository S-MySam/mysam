/* Atelier Marcel — site et réservation. Aucune dépendance. */
(() => {
  'use strict';
  const C = window.BW;
  const DEMO = !C.API_URL;
  const TZ = 'Europe/Paris';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* rien */ } }
  };

  /* ---------- dates, heure de Paris ---------- */
  const DAYS_S = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const DAYS_L = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const MONTHS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function parisNow() {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const g = (t) => p.find((x) => x.type === t).value;
    const date = `${g('year')}-${g('month')}-${g('day')}`;
    return { date, min: +g('hour') * 60 + +g('minute'), dow: dowOf(date) };
  }
  function dowOf(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
  function addDays(iso, n) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
  const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const toHM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const hFr = (hm) => { const [h, m] = hm.split(':'); return `${+h}h${m === '00' ? '' : m}`; };
  const dayLong = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${DAYS_L[dowOf(iso)]} ${d === 1 ? '1er' : d} ${MONTHS_L[m - 1]}`; };
  const dayShort = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${DAYS_S[dowOf(iso)]} ${d} ${MONTHS_S[m - 1]}`; };

  /* ---------- téléphone ---------- */
  function normPhone(v) {
    let d = String(v || '').replace(/[\s.\-()]/g, '');
    if (d.startsWith('0033')) d = '+33' + d.slice(4);
    if (/^0[67]\d{8}$/.test(d)) d = '+33' + d.slice(1);
    return /^\+33[67]\d{8}$/.test(d) ? d : null;
  }
  const fmtPhone = (e) => ('0' + e.slice(3)).replace(/(\d{2})(?=\d)/g, '$1 ');
  const maskPhone = (e) => { const n = fmtPhone(e); return `${n.slice(0, 2)} •• •• ${n.slice(-5)}`; };

  /* ---------- données ---------- */
  const SVC = Object.fromEntries(C.SERVICES.map((s) => [s.id, s]));
  const BAR = Object.fromEntries(C.BARBERS.map((b) => [b.id, b]));
  const barberName = (id) => (BAR[id] ? BAR[id].name : 'Le premier libre');

  /* ---------- API (Google Apps Script) ou démo ---------- */
  async function api(action, params = {}, method = 'GET') {
    if (DEMO) { await new Promise((r) => setTimeout(r, 450)); return demo[action](params); }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      let res;
      if (method === 'GET') {
        const u = new URL(C.API_URL);
        u.searchParams.set('action', action);
        Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
        res = await fetch(u, { signal: ctrl.signal });
      } else {
        // text/plain : pas de requête préalable CORS avec Apps Script
        res = await fetch(C.API_URL, { method: 'POST', body: JSON.stringify({ action, ...params }), signal: ctrl.signal });
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: 'network' };
    } finally { clearTimeout(timer); }
  }

  const demo = (() => {
    const bookings = [];
    let pending = null;
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100; };
    const busy = (d, b, m, dur) => {
      for (let t = m; t < m + dur; t += 15) if (hash(`${d}|${b}|${Math.floor(t / 30)}`) < 36) return true;
      return bookings.some((x) => x.date === d && x.barber === b && toMin(x.time) < m + dur && m < toMin(x.time) + SVC[x.service].dur);
    };
    return {
      slots({ service, barber }) {
        const s = SVC[service]; const now = parisNow(); const days = {};
        for (let i = 0; i < C.MAX_DAYS; i++) {
          const d = addDays(now.date, i); const h = C.HOURS[dowOf(d)]; if (!h) continue;
          const list = [];
          for (let m = toMin(h[0]); m + s.dur <= toMin(h[1]); m += C.SLOT_STEP) {
            if (d === now.date && m < now.min + C.MIN_NOTICE_MIN) continue;
            const free = C.BARBERS.filter((b) => (barber === 'any' || barber === b.id) && !busy(d, b.id, m, s.dur)).map((b) => b.id);
            if (free.length) list.push({ t: toHM(m), b: free });
          }
          days[d] = list;
        }
        return { ok: true, days };
      },
      requestCode(p) {
        pending = { ...p, code: String(100000 + Math.floor(Math.random() * 900000)) };
        return { ok: true, codeId: 'demo', masked: maskPhone(p.phone), demoCode: pending.code };
      },
      confirm({ code }) {
        if (!pending) return { ok: false, error: 'expired' };
        if (code !== pending.code) return { ok: false, error: 'bad_code', left: 4 };
        const barber = pending.barber === 'any' ? pending.slotBarbers[0] : pending.barber;
        const b = { token: 'demo' + Date.now().toString(36), service: pending.service, date: pending.date, time: pending.time, barber, name: pending.name, status: 'confirmé' };
        bookings.push(b); pending = null;
        return { ok: true, booking: b };
      },
      booking({ token }) {
        const b = bookings.find((x) => x.token === token);
        return b ? { ok: true, booking: { ...b, canCancel: true } } : { ok: false, error: 'not_found' };
      },
      cancel({ token }) {
        const b = bookings.find((x) => x.token === token); if (b) b.status = 'annulé';
        return { ok: true };
      }
    };
  })();

  const ERR = {
    network: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
    slot_taken: 'Ce créneau vient d\'être pris. Choisissez-en un autre.',
    rate: 'Trop de demandes de code pour ce numéro. Réessayez dans 30 minutes ou appelez le salon.',
    busy: 'Le salon reçoit beaucoup de demandes. Réessayez dans quelques minutes.',
    invalid: 'Une information n\'est pas valide. Vérifiez le formulaire.',
    too_many: 'Ce numéro a déjà 2 rendez-vous à venir. Pour en ajouter, appelez le salon.',
    bad_code: 'Ce code ne correspond pas.',
    expired: 'Ce code a expiré. Demandez-en un nouveau.',
    locked: 'Trop d\'essais. Demandez un nouveau code.',
    not_found: 'Rendez-vous introuvable. Le lien est peut-être incomplet.',
    too_late: 'Il est trop tard pour annuler en ligne. Appelez le salon au ' + C.PHONE + '.',
    sms_failed: 'Le SMS n\'a pas pu partir. Réessayez dans un instant ou appelez le salon.'
  };
  const errText = (r) => ERR[r && r.error] || 'Une erreur est survenue. Réessayez ou appelez le salon au ' + C.PHONE + '.';

  /* ---------- état ---------- */
  const S = { step: 'service', service: null, barber: null, date: null, time: null, slotBarbers: null, days: null, daysKey: '', daysAt: 0, codeId: null, phone: '', name: '', email: '', booking: null, resendAt: 0 };
  const stepsEl = $('#steps');
  const trailEl = $('#trail');
  const bookEl = $('#book');
  const STEP_NO = { service: 1, barber: 2, slot: 3, details: 4, code: 4, done: 4, manage: 0 };

  const icon = {
    arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    edit: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
    check: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  function svcRow(s) {
    return `<button type="button" class="svc" data-svc="${esc(s.id)}"><span class="n">${esc(s.name)}</span>${s.desc ? `<span class="d">${esc(s.desc)}</span>` : ''}<span class="p"><b>${s.price}&nbsp;€</b><small>${s.dur}&nbsp;min</small></span></button>`;
  }
  function svcListHTML() {
    return C.GROUPS.map((g) => `<p class="group-label">${esc(g.name)}</p>` + C.SERVICES.filter((s) => s.g === g.id).map(svcRow).join('')).join('');
  }

  function setProgress() {
    const n = STEP_NO[S.step];
    $$('.progress i', bookEl).forEach((el, i) => el.classList.toggle('on', i < n || S.step === 'done'));
    $('#step-no').textContent = S.step === 'done' ? 'Confirmé' : S.step === 'manage' ? 'Votre rendez-vous' : `Étape ${n} sur 4`;
    const chips = [];
    if (S.step !== 'manage' && S.step !== 'done') {
      if (S.service && S.step !== 'service') chips.push(`<button type="button" class="chip" data-go="service">${icon.edit}${esc(SVC[S.service].name)}</button>`);
      if (S.barber && S.step !== 'barber' && S.step !== 'service') chips.push(`<button type="button" class="chip" data-go="barber">${icon.edit}${esc(barberName(S.barber))}</button>`);
      else if (S.barber && S.step === 'service') chips.push(`<button type="button" class="chip" data-go="barber-clear">${esc(barberName(S.barber))} · changer</button>`);
      if (S.time && (S.step === 'details' || S.step === 'code')) chips.push(`<button type="button" class="chip" data-go="slot">${icon.edit}${esc(dayShort(S.date))}, ${esc(hFr(S.time))}</button>`);
    }
    trailEl.innerHTML = chips.join('');
  }

  function show(step, opts = {}) {
    S.step = step;
    setProgress();
    const html = VIEWS[step]();
    stepsEl.innerHTML = `<div class="step" data-step="${step}">${html}</div>`;
    if (AFTER[step]) AFTER[step]();
    if (opts.focus !== false) {
      const t = $('.step-title, h3', stepsEl);
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      const top = bookEl.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) bookEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  }

  const VIEWS = {
    service: () => `<h3 class="step-title">Choisissez votre prestation</h3><div id="svc-list">${svcListHTML()}</div>`,

    barber: () => {
      const opts = C.BARBERS.map((b) => `<button type="button" class="opt" data-barber="${esc(b.id)}"><span class="mono" aria-hidden="true">${esc(b.name[0])}</span><span><b>${esc(b.name)}</b><small>Barbier</small></span><span class="go">${icon.next}</span></button>`).join('');
      return `<h3 class="step-title">Avec qui&nbsp;?</h3>${opts}
        <button type="button" class="opt" data-barber="any"><span class="mono any" aria-hidden="true">${C.BARBERS.map((b) => esc(b.name[0])).join('')}</span><span><b>Peu importe</b><small>Le premier créneau libre, avec ${C.BARBERS.map((b) => esc(b.name)).join(' ou ')}</small></span><span class="go">${icon.next}</span></button>`;
    },

    slot: () => `<h3 class="step-title">Quel jour, quelle heure&nbsp;?</h3>
      <div class="days-row">
        <button type="button" class="arrow-btn" data-scroll="-1" aria-label="Jours précédents">${icon.back}</button>
        <div class="days" id="days" role="group" aria-label="Choisir un jour"></div>
        <button type="button" class="arrow-btn" data-scroll="1" aria-label="Jours suivants">${icon.next}</button>
      </div>
      <div id="slot-area"><div class="skeleton" aria-label="Chargement des créneaux">${'<i></i>'.repeat(12)}</div></div>`,

    details: () => {
      const s = SVC[S.service];
      const saved = store.get('bw_client') || {};
      return `<h3 class="step-title">Vos coordonnées</h3>
        <div class="recap"><b>${esc(s.name)}</b><span class="when">${esc(dayLong(S.date))} à ${esc(hFr(S.time))} · ${esc(barberName(S.barber))}</span><span class="price">${s.price}&nbsp;€</span></div>
        <div id="form-alert"></div>
        <form id="details-form" novalidate>
          <div class="field"><label for="f-name">Prénom et nom</label><input id="f-name" name="name" autocomplete="name" maxlength="60" required value="${esc(S.name || saved.name || '')}" aria-describedby="e-name"><span class="err" id="e-name"></span></div>
          <div class="field"><label for="f-phone">Téléphone mobile</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required placeholder="06 12 34 56 78" value="${esc(S.phone ? fmtPhone(S.phone) : (saved.phone ? fmtPhone(saved.phone) : ''))}" aria-describedby="h-phone e-phone"><span class="help" id="h-phone">Un mobile français (06 ou 07). Vous y recevez le code, la confirmation et le rappel.</span><span class="err" id="e-phone"></span></div>
          <div class="field"><label for="f-email">E-mail <span class="opt-tag">(facultatif)</span></label><input id="f-email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(S.email || saved.email || '')}" aria-describedby="h-email e-email"><span class="help" id="h-email">Seulement pour vous demander votre avis après le rendez-vous. Rien d'autre.</span><span class="err" id="e-email"></span></div>
          <div class="hp" aria-hidden="true"><label for="f-web">Ne pas remplir</label><input id="f-web" name="website" tabindex="-1" autocomplete="off"></div>
          <label class="check"><input type="checkbox" id="f-remember" ${saved.name ? 'checked' : ''}><span>Se souvenir de mes coordonnées sur cet appareil</span></label>
          <button class="btn block" type="submit" id="send-code">Recevoir le code par SMS</button>
          <p class="fine">En réservant, vous acceptez les <a href="info.html">conditions de réservation</a>. Vos coordonnées servent uniquement à gérer ce rendez-vous (<a href="info.html">confidentialité</a>).</p>
        </form>`;
    },

    code: () => `<h3 class="step-title">Le code reçu par SMS</h3>
      <p style="margin-bottom:16px">Code envoyé au <b class="num">${esc(maskPhone(S.phone))}</b>. Il confirme que vous êtes bien la personne qui réserve.</p>
      ${S.demoCode ? `<p class="alert info demo-note">Mode démo : aucun SMS n'est envoyé. Votre code est <b class="num">${esc(S.demoCode)}</b>.</p>` : ''}
      <div id="code-alert"></div>
      <form id="code-form" novalidate>
        <div class="field"><label for="f-code">Code à 6 chiffres</label><input id="f-code" class="code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" required aria-describedby="e-code"><span class="err" id="e-code"></span></div>
        <button class="btn block" type="submit" id="confirm-btn">Confirmer le rendez-vous</button>
      </form>
      <div class="row-links"><button type="button" class="text-btn" id="resend">Renvoyer le code</button><button type="button" class="text-btn" data-go="details">Modifier le numéro</button></div>`,

    done: () => {
      const b = S.booking; const s = SVC[b.service];
      return `<div class="done-mark">${icon.check}</div>
        <h3 class="step-title" style="font-family:var(--fd);font-size:36px;font-weight:400">C'est réservé.</h3>
        <p>${DEMO ? 'Mode démo : en ligne, un SMS de confirmation part' : 'Un SMS de confirmation part'} vers le <b class="num">${esc(maskPhone(S.phone))}</b>. Vous recevrez un rappel la veille.</p>
        ${ticketHTML(b)}
        <div class="actions"><button type="button" class="btn" id="ics">Ajouter à mon agenda</button><a class="btn ghost" href="${esc(C.MAPS_URL)}" rel="noopener">Itinéraire</a></div>
        <div class="row-links"><button type="button" class="text-btn" data-go="restart">Réserver un autre rendez-vous</button></div>`;
    },

    manage: () => `<h3 class="step-title">Votre rendez-vous</h3><div id="manage-area"><div class="skeleton">${'<i></i>'.repeat(4)}</div></div>`
  };

  function ticketHTML(b) {
    const s = SVC[b.service] || { name: b.serviceName || 'Prestation', price: b.price || '' };
    return `<dl class="ticket">
      <div><dt>Prestation</dt><dd>${esc(s.name)}</dd></div>
      <div><dt>Date</dt><dd>${esc(dayLong(b.date))}</dd></div>
      <div><dt>Heure</dt><dd class="num">${esc(hFr(b.time))}</dd></div>
      <div><dt>Barbier</dt><dd>${esc(barberName(b.barber))}</dd></div>
      <div><dt>Prix</dt><dd>${esc(s.price)}&nbsp;€, à régler au salon</dd></div>
      <div><dt>Adresse</dt><dd>${esc(C.ADDRESS)}</dd></div>
    </dl>`;
  }

  /* ---------- comportements par étape ---------- */
  const AFTER = {
    slot: loadSlots,
    details: () => {
      const f = $('#details-form');
      f.addEventListener('submit', onDetails);
      f.addEventListener('input', (e) => { const n = e.target.name; if (n && $('#e-' + n) && e.target.getAttribute('aria-invalid') === 'true') { e.target.setAttribute('aria-invalid', 'false'); $('#e-' + n).textContent = ''; } });
    },
    code: () => {
      $('#code-form').addEventListener('submit', onCode);
      const inp = $('#f-code');
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) $('#code-form').requestSubmit(); });
      setTimeout(() => inp.focus(), 50);
      tickResend();
    },
    done: () => { $('#ics').addEventListener('click', downloadICS); },
    manage: loadManage
  };

  async function loadSlots() {
    const key = `${S.service}|${S.barber}`;
    if (!S.days || S.daysKey !== key || Date.now() - S.daysAt > 120000) {
      const r = await api('slots', { service: S.service, barber: S.barber });
      if (S.step !== 'slot') return;
      if (!r.ok) { $('#slot-area').innerHTML = `<div class="empty"><p>${esc(errText(r))}</p><button type="button" class="btn ghost" data-retry>Réessayer</button></div>`; return; }
      S.days = r.days; S.daysKey = key; S.daysAt = Date.now();
    }
    const dates = Object.keys(S.days).sort();
    if (!S.date || !S.days[S.date] || !S.days[S.date].length) S.date = dates.find((d) => S.days[d].length) || dates[0];
    $('#days').innerHTML = dates.map((d) => {
      const [, m, day] = d.split('-').map(Number); const n = S.days[d].length;
      return `<button type="button" class="day" data-date="${d}" aria-pressed="${d === S.date}" ${n ? '' : 'disabled'} aria-label="${esc(dayLong(d))}${n ? '' : ', complet'}"><small>${DAYS_S[dowOf(d)]}</small><b>${day}</b><small>${n ? MONTHS_S[m - 1] : 'complet'}</small></button>`;
    }).join('');
    const cur = $(`.day[data-date="${S.date}"]`);
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    renderSlots();
  }

  function renderSlots() {
    const list = (S.days && S.days[S.date]) || [];
    const area = $('#slot-area');
    if (!list.length) {
      const next = Object.keys(S.days || {}).sort().find((d) => d > S.date && S.days[d].length);
      area.innerHTML = `<div class="empty"><p>Plus de créneau libre ${esc(dayLong(S.date))}.</p>${next ? `<button type="button" class="btn ghost" data-date-jump="${next}">Voir ${esc(dayLong(next))}</button>` : `<p>Appelez le salon au ${esc(C.PHONE)}.</p>`}</div>`;
      return;
    }
    const groups = [['Matin', (m) => m < 720], ['Après-midi', (m) => m >= 720 && m < 1020], ['Fin de journée', (m) => m >= 1020]];
    area.innerHTML = groups.map(([label, f]) => {
      const items = list.filter((x) => f(toMin(x.t)));
      if (!items.length) return '';
      return `<div class="slot-group"><h4>${label}</h4><div class="slots">${items.map((x) => `<button type="button" class="slot" data-time="${x.t}" aria-label="${esc(hFr(x.t))}, ${esc(dayLong(S.date))}">${x.t.replace(':', 'h')}</button>`).join('')}</div></div>`;
    }).join('');
  }

  function validate(form) {
    const name = form.name.value.trim().replace(/\s+/g, ' ');
    const phone = normPhone(form.phone.value);
    const email = form.email.value.trim();
    const errs = {};
    if (name.length < 2 || name.length > 60 || !/[A-Za-zÀ-ÿ]/.test(name)) errs.name = 'Indiquez votre prénom et votre nom.';
    if (!phone) errs.phone = form.phone.value.trim() ? 'Ce numéro n\'est pas un mobile français valide (06 ou 07).' : 'Indiquez votre numéro de mobile.';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errs.email = 'Cette adresse e-mail n\'est pas valide.';
    ['name', 'phone', 'email'].forEach((k) => {
      $('#e-' + k).textContent = errs[k] || '';
      form[k].setAttribute('aria-invalid', errs[k] ? 'true' : 'false');
    });
    const first = Object.keys(errs)[0];
    if (first) { form[first].focus(); return null; }
    return { name, phone, email };
  }

  function busyBtn(btn, on, label) {
    if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(label)}`; }
    else { btn.disabled = false; btn.textContent = btn.dataset.label || btn.textContent; }
  }

  async function onDetails(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = validate(form); if (!v) return;
    if (form.website.value) return; // robot
    Object.assign(S, v);
    if ($('#f-remember').checked) store.set('bw_client', { name: v.name, phone: v.phone, email: v.email }); else store.del('bw_client');
    const btn = $('#send-code'); busyBtn(btn, true, 'Envoi du code…');
    const r = await api('requestCode', { service: S.service, barber: S.barber, date: S.date, time: S.time, slotBarbers: S.slotBarbers, name: v.name, phone: v.phone, email: v.email, website: form.website.value, elapsed: Date.now() - (S.t0 || Date.now()) }, 'POST');
    if (S.step !== 'details') return;
    busyBtn(btn, false);
    if (!r.ok) {
      if (r.error === 'slot_taken') { S.days = null; S.time = null; show('slot'); setTimeout(() => { const a = $('#slot-area'); if (a) a.insertAdjacentHTML('beforebegin', `<p class="alert err" role="alert">${esc(ERR.slot_taken)}</p>`); }, 0); return; }
      $('#form-alert').innerHTML = `<p class="alert err" role="alert">${esc(errText(r))}</p>`;
      return;
    }
    S.codeId = r.codeId; S.demoCode = r.demoCode || null; S.resendAt = Date.now() + 30000;
    show('code');
  }

  async function onCode(e) {
    e.preventDefault();
    const inp = $('#f-code'); const code = inp.value.trim();
    if (!/^\d{6}$/.test(code)) { $('#e-code').textContent = 'Entrez les 6 chiffres reçus par SMS.'; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    const btn = $('#confirm-btn'); if (btn.disabled) return;
    busyBtn(btn, true, 'Vérification…');
    const r = await api('confirm', { codeId: S.codeId, code }, 'POST');
    if (S.step !== 'code') return;
    busyBtn(btn, false);
    if (!r.ok) {
      if (r.error === 'slot_taken') { S.days = null; S.time = null; show('slot'); return; }
      $('#e-code').textContent = errText(r) + (r.error === 'bad_code' && r.left != null ? ` Encore ${r.left} essai${r.left > 1 ? 's' : ''}.` : '');
      inp.setAttribute('aria-invalid', 'true'); inp.select();
      return;
    }
    S.booking = r.booking; S.days = null;
    show('done');
  }

  function tickResend() {
    const b = $('#resend'); if (!b) return;
    const left = Math.ceil((S.resendAt - Date.now()) / 1000);
    if (left > 0) { b.disabled = true; b.textContent = `Renvoyer le code (${left} s)`; setTimeout(tickResend, 1000); }
    else { b.disabled = false; b.textContent = 'Renvoyer le code'; }
  }
  async function resend() {
    const b = $('#resend'); b.disabled = true;
    const r = await api('requestCode', { service: S.service, barber: S.barber, date: S.date, time: S.time, slotBarbers: S.slotBarbers, name: S.name, phone: S.phone, email: S.email, website: '', elapsed: Date.now() - (S.t0 || Date.now()) }, 'POST');
    if (S.step !== 'code') return;
    if (!r.ok) { $('#code-alert').innerHTML = `<p class="alert err" role="alert">${esc(errText(r))}</p>`; b.disabled = false; return; }
    S.codeId = r.codeId; S.demoCode = r.demoCode || null; S.resendAt = Date.now() + 30000;
    $('#code-alert').innerHTML = '<p class="alert info" role="status">Nouveau code envoyé.</p>';
    if (S.demoCode) { const n = $('.demo-note b'); if (n) n.textContent = S.demoCode; }
    tickResend();
  }

  function downloadICS() {
    const b = S.booking; const s = SVC[b.service];
    const d = b.date.replace(/-/g, ''); const st = b.time.replace(':', '') + '00'; const en = toHM(toMin(b.time) + s.dur).replace(':', '') + '00';
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const link = C.SITE_URL + '/?a=' + b.token;
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atelier Marcel//Reservation//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${b.token}@atelier-marcel`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Europe/Paris:${d}T${st}`, `DTEND;TZID=Europe/Paris:${d}T${en}`,
      `SUMMARY:Atelier Marcel · ${s.name}`, `LOCATION:${C.ADDRESS.replace(/,/g, '\\,')}`, `DESCRIPTION:Avec ${barberName(b.barber)}. Annuler : ${link}`,
      'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Atelier Marcel', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'rdv-barber-w.ics'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- gérer / annuler (lien du SMS : ?a=jeton) ---------- */
  let manageToken = null;
  async function loadManage() {
    const area = $('#manage-area');
    const r = await api('booking', { token: manageToken });
    if (!r.ok) { area.innerHTML = `<p class="alert err">${esc(errText(r))}</p><button type="button" class="btn" data-go="restart">Prendre un rendez-vous</button>`; return; }
    const b = r.booking;
    if (b.status === 'annulé') { area.innerHTML = `<p class="alert info">Ce rendez-vous est annulé.</p>${ticketHTML(b)}<div class="actions"><button type="button" class="btn" data-go="restart">Reprendre un rendez-vous</button></div>`; return; }
    area.innerHTML = `${ticketHTML(b)}<div id="cancel-zone" class="actions">${b.canCancel
      ? '<button type="button" class="btn ghost" id="cancel-ask">Annuler ce rendez-vous</button>'
      : `<p class="alert info">${esc(ERR.too_late)}</p>`}<a class="btn" href="${esc(C.MAPS_URL)}" rel="noopener">Itinéraire</a></div>`;
    const ask = $('#cancel-ask');
    if (ask) ask.addEventListener('click', () => {
      $('#cancel-zone').innerHTML = '<p style="grid-column:1/-1"><b>Annuler pour de bon&nbsp;?</b> Le créneau sera proposé à quelqu\'un d\'autre.</p><button type="button" class="btn" id="cancel-yes">Oui, annuler</button><button type="button" class="btn ghost" id="cancel-no">Garder mon rendez-vous</button>';
      $('#cancel-no').addEventListener('click', loadManage);
      $('#cancel-yes').addEventListener('click', async (e) => {
        busyBtn(e.currentTarget, true, 'Annulation…');
        const c = await api('cancel', { token: manageToken }, 'POST');
        if (!c.ok) { $('#cancel-zone').innerHTML = `<p class="alert err" role="alert">${esc(errText(c))}</p>`; return; }
        area.innerHTML = `<p class="alert info" role="status">Rendez-vous annulé. Un SMS de confirmation vous est envoyé.</p><div class="actions"><button type="button" class="btn" data-go="restart">Reprendre un rendez-vous</button></div>`;
      });
    });
  }

  /* ---------- clics dans le module ---------- */
  bookEl.addEventListener('click', (e) => {
    const t = e.target.closest('button, a'); if (!t) return;
    if (t.dataset.svc) {
      S.service = t.dataset.svc; S.time = null; S.days = null;
      S.t0 = S.t0 || Date.now();
      show(S.barber ? 'slot' : 'barber'); return;
    }
    if (t.dataset.barber) { S.barber = t.dataset.barber; S.time = null; show('slot'); return; }
    if (t.dataset.date) { S.date = t.dataset.date; $$('.day', bookEl).forEach((d) => d.setAttribute('aria-pressed', String(d === t))); renderSlots(); return; }
    if (t.dataset.dateJump) { S.date = t.dataset.dateJump; loadSlots(); return; }
    if (t.dataset.scroll) { $('#days').scrollBy({ left: +t.dataset.scroll * 280, behavior: 'smooth' }); return; }
    if (t.dataset.time) {
      S.time = t.dataset.time;
      const slot = (S.days[S.date] || []).find((x) => x.t === S.time);
      S.slotBarbers = slot ? slot.b : null;
      show('details'); return;
    }
    if (t.hasAttribute('data-retry')) { S.days = null; loadSlots(); return; }
    if (t.id === 'resend') { resend(); return; }
    const go = t.dataset.go;
    if (go === 'restart') { if (manageToken) { manageToken = null; history.replaceState(null, '', location.pathname); } Object.assign(S, { service: null, barber: null, date: null, time: null, booking: null, codeId: null, demoCode: null }); show('service'); return; }
    if (go === 'barber-clear') { S.barber = null; setProgress(); return; }
    if (go) { show(go); }
  });

  // « Réserver avec Marcel / Léo »
  $$('[data-pick-barber]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    S.barber = a.dataset.pickBarber; S.time = null;
    show(S.service ? 'slot' : 'service');
  }));

  /* ---------- statut ouvert / fermé, horaires du jour ---------- */
  function status() {
    const now = parisNow(); const h = C.HOURS[now.dow]; const el = $('#status');
    let txt; let open = false;
    if (h && now.min < toMin(h[0])) txt = `Ouvre aujourd'hui à ${hFr(h[0])}`;
    else if (h && now.min < toMin(h[1])) { txt = `Ouvert, jusqu'à ${hFr(h[1])}`; open = true; }
    else {
      let i = 1; while (i < 8 && !C.HOURS[(now.dow + i) % 7]) i++;
      const nh = C.HOURS[(now.dow + i) % 7];
      txt = `Fermé · ouvre ${i === 1 ? 'demain' : DAYS_L[(now.dow + i) % 7]} à ${hFr(nh[0])}`;
    }
    el.classList.toggle('open', open);
    $('span', el).textContent = txt;
    $$('#hours tr').forEach((tr) => tr.classList.toggle('today', +tr.dataset.d === now.dow));
  }
  status(); setInterval(status, 60000);

  /* ---------- en-tête, menu, barre mobile ---------- */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 4);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const mb = $('.menu-btn'); const sheet = $('#sheet');
  const setMenu = (open) => { mb.setAttribute('aria-expanded', String(open)); sheet.hidden = !open; document.body.style.overflow = open ? 'hidden' : ''; };
  mb.addEventListener('click', () => setMenu(mb.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); mb.focus(); } });

  const bar = $('#actionbar');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([en]) => {
      const show = !en.isIntersecting;
      bar.classList.toggle('show', show);
      bar.setAttribute('aria-hidden', String(!show));
      $$('a', bar).forEach((a) => a.tabIndex = show ? 0 : -1);
    }, { threshold: 0 });
    io.observe(bookEl);
  }

  /* ---------- avis Google, mesure d'audience ---------- */
  if (C.REVIEW_URL) { const r = $('#review-link'); r.href = C.REVIEW_URL; r.rel = 'noopener'; r.hidden = false; }
  if (C.CF_ANALYTICS_TOKEN) {
    const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: C.CF_ANALYTICS_TOKEN })); document.head.appendChild(s);
  }

  /* ---------- démarrage ---------- */
  const params = new URLSearchParams(location.search);
  manageToken = params.get('a');
  if (manageToken && /^[A-Za-z0-9_-]{6,40}$/.test(manageToken)) show('manage', { focus: true });
  else { manageToken = null; S.step = 'service'; setProgress(); $('#svc-list').innerHTML = svcListHTML(); }
})();
