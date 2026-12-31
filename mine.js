/* My Skincare: a routine that fits a budget, a shelf with opened dates, and warnings about too many strong products.
   Everything is saved in this browser only. It uses the helpers in explore.js (window.MSX). */
(() => {
  'use strict';
  const MS = window.MS, X = window.MSX, box = document.getElementById('mine');
  if (!MS || !X || !box) return;
  const { esc, S, C, tagsOf, shot, needsCast } = MS;
  const $ = id => document.getElementById(id);
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } };
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const money = n => '$' + n.toFixed(2);
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);
  const say = t => { $('mlive').textContent = t; };

  /* shelf = [{ id, name, step, am, pm, opened, months }]   used = { "2026-12-30": ["am", "pm"] }   past = saved routines */
  let shelf = load('ms_shelf', []), used = load('ms_used', {}), past = load('ms_past', []), plan = load('ms_plan', { budget: 50, count: 3 }), made = null;
  if (!Array.isArray(shelf)) shelf = [];
  if (!Array.isArray(past)) past = [];
  shelf = shelf.filter(p => p && p.id && p.name);
  const saveShelf = () => keep('ms_shelf', shelf);
  const ORDER = ['cleanser', 'toner', 'mist', 'serum', 'treatment', 'eye', 'moisturizer', 'sunscreen', 'makeup', 'body'];
  const has = id => shelf.some(p => p.id === id);
  const night = p => { const x = X.byId(p.id); return x ? X.isRetin(x) : /retin|adapalene/i.test(p.name); };

  function add(id) {
    const x = X.byId(id); if (!x || has(id)) return;
    const n = X.isRetin(x) || /exfoliat/i.test(x.cat || ''), sun = x.step === 'sunscreen';   // retinol and leave-on acids start at night
    shelf.push({ id, name: x.name, step: x.step, am: !n && x.when !== 'pm', pm: n || (!sun && x.when !== 'am'), opened: '', months: 0 });
    saveShelf();
  }
  function toggle(id) { if (has(id)) { shelf = shelf.filter(p => p.id !== id); saveShelf(); } else add(id); draw(); }

  /* ---------- Budget routine ----------
     Steps in order of need. Sunscreen first, then moisturizer and cleanser. Extras come after those. */
  const NEED = ['sunscreen', 'moisturizer', 'cleanser', 'serum', 'toner', 'eye'];
  function build(budget, count) {
    const me = MS.me(), steps = NEED.slice(0, count), pool = {};
    for (const s of steps) {
      pool[s] = X.list().filter(x => x.step === s && X.priceOf(x) && X.priceOf(x).stock !== 'out' && !(X.priceOf(x).note || '').includes('not sold')).map(x => { const f = X.fit(x); return { x, usd: X.priceOf(x).usd, n: f ? f.n : 0 }; }).filter(o => o.n > -9);
    }
    // Tries every mix that fits the budget. More needed steps win first, then the better match, then the lower price.
    let best = { score: -1e9, l: [] };
    const go = (i, l, usd, score) => {
      if (i === steps.length) { const total = score - usd * 0.01; if (total > best.score) best = { score: total, l }; return; }
      for (const o of pool[steps[i]]) if (usd + o.usd <= budget) go(i + 1, [...l, o], usd + o.usd, score + 100 * (steps.length - i) + o.n * 3);
      go(i + 1, l, usd, score);
    };
    go(0, [], 0, 0);
    const got = best.l.map(o => o.x.step), usd = best.l.reduce((a, o) => a + o.usd, 0);
    const missing = steps.filter(s => !got.includes(s)).map(s => { const c = pool[s].sort((a, b) => a.usd - b.usd)[0]; return { s, c }; });
    return { l: best.l, usd, left: budget - usd, missing, me: !!me };
  }
  const WHY = { sunscreen: 'It protects your skin and helps keep dark marks from getting darker.', moisturizer: 'It keeps water in.', cleanser: 'It takes off sunscreen and dirt at night.', serum: 'An extra for your main goal.', toner: 'An extra. Skip it if money is tight.', eye: 'An extra. Skip it if money is tight.' };
  function planHtml() {
    const known = X.list().filter(X.priceOf).length;
    return `<section class="mpart"><h3>Build a routine on a budget</h3><p>We fill the steps you need most first. Three products are enough to start.</p>
      <form id="mform"><label>Most I want to spend<span class="mdollar">$<input id="mbudget" type="number" min="5" max="500" step="1" inputmode="numeric" value="${plan.budget}"></span></label>
      <label>How many products<select id="mcount">${[1, 2, 3, 4, 5, 6].map(n => `<option${n === plan.count ? ' selected' : ''}>${n}</option>`).join('')}</select></label><button class="main">Build it</button></form>
      <div class="xrow mquick">${[15, 25, 50].map(n => `<button type="button" class="xbtn" data-budget="${n}">Under $${n}</button>`).join('')}</div>
      <div id="mplan">${made ? madeHtml() : ''}</div><p class="small">Uses the ${known} products with a price we checked, before tax and shipping. Prices change, so look at the store.</p></section>`;
  }
  function madeHtml() {
    const m = made;
    const miss = m.missing.map(({ s, c }) => `<li>No ${low(S[s]).replace(/s$/, '')} fits. ${c ? `The cheapest one with a checked price is ${esc(c.x.name)}, ${money(c.usd)}.` : 'We have no checked price for one yet.'}</li>`).join('');
    if (!m.l.length) return `<div class="xempty"><h3>Nothing fits ${money(plan.budget)} yet</h3><ul>${miss}</ul><p>Buy one thing at a time. Start with sunscreen.</p></div>`;
    return `<p class="mtotal"><b>${money(m.usd)}</b> for ${m.l.length} ${m.l.length === 1 ? 'product' : 'products'}. You keep ${money(m.left)}.</p>
      <ol class="mlist">${m.l.map(({ x, usd }) => { const f = X.fit(x), alt = X.similar(x).find(r => r.close && X.priceOf(r.y) && X.priceOf(r.y).usd < usd); return `<li><div class="xpic">${shot(x)}</div><div><p class="small">${esc(S[x.step])}. ${WHY[x.step] || ''}</p><button type="button" class="xname" data-mopen="${x.id}">${esc(x.name)}</button><p><b>${money(usd)}</b> at ${esc(X.priceOf(x).store)} ${X.fitTag(f)}</p>${f?.good[0] ? `<p class="small">Why: ${esc(f.good.slice(0, 2).join(' '))}</p>` : ''}${f?.bad.length ? `<p class="small"><b>Watch out:</b> ${esc(f.bad[0])}</p>` : ''}${alt ? `<p class="small">Cheaper and similar: ${esc(alt.y.name)}, ${money(X.priceOf(alt.y).usd)}.</p>` : ''}</div></li>`; }).join('')}</ol>
      ${miss ? `<div class="xwarn"><b>Still missing</b><ul>${miss}</ul></div>` : ''}${m.me ? '' : '<p>Take the skin quiz first for a better fit. Right now we only look at price.</p>'}
      <div class="xrow"><button type="button" class="main" data-useplan>Put these in my routine</button>${m.me ? '' : '<button type="button" data-quiz>Take the quiz</button>'}</div>`;
  }

  /* ---------- Checks: too strong, too many of the same, something missing ---------- */
  function checks() {
    const l = shelf.map(p => ({ p, x: X.byId(p.id) })), out = [], names = a => a.map(o => o.p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const ret = l.filter(o => night(o.p)), acid = l.filter(o => o.x && !['cleanser', 'sunscreen'].includes(o.x.step) && (X.has(o.x, 'salicylic') || /exfoliat/i.test(o.x.cat || ''))), sun = l.filter(o => o.p.step === 'sunscreen');
    const old = l.filter(o => useBy(o.p)?.left < 0); if (old.length) out.push(['stop', `${old.length} ${old.length === 1 ? 'product is' : 'products are'} past the date.`, `Throw out: ${names(old)}. Old sunscreen may not protect you.`]);
    if (ret.length > 1) out.push(['stop', `You have ${ret.length} retinol products.`, `Use only one: ${names(ret)}.`]);
    if (ret.length && acid.length) out.push(['stop', 'Retinol and an exfoliating acid can irritate skin together.', `Use them on different nights: ${names([ret[0], acid[0]])}. Irritation can leave dark marks.`]);
    if (acid.length > 1) out.push(['care', `You have ${acid.length} exfoliating products.`, `Pick one for each night: ${names(acid)}.`]);
    if (l.length && !sun.length) out.push([ret.length ? 'stop' : 'care', 'You have no sunscreen.', ret.length ? 'Retinol makes skin burn more easily. Wear SPF 30 or higher every morning.' : 'It is the most important step. Wear SPF 30 or higher every morning.']);
    const n = {}; l.forEach(o => o.x && X.keysOf(o.x).forEach(k => (n[k.id] = [...(n[k.id] || []), o]))); 
    for (const [id, a] of Object.entries(n)) if (a.length > 2 && !['ha', 'ceramide', 'panthenol', 'retinol', 'tretinoin', 'salicylic'].includes(id)) out.push(['info', `${a.length} products have ${low(X.keysOf(a[0].x).find(k => k.id === id).name)}.`, 'You may not need them all. Finish one before you buy another.']);
    const step = {}; l.forEach(o => (step[o.p.step] = (step[o.p.step] || 0) + 1));
    if (step.serum > 3) out.push(['info', `You have ${step.serum} serums.`, 'Use 2 or 3 a day at most.']);
    const fresh = l.filter(o => o.p.opened && (Date.now() - new Date(o.p.opened + 'T00:00')) / 864e5 < 14);
    if (fresh.length > 1) out.push(['care', `You opened ${fresh.length} products in the last 2 weeks.`, 'Add one new thing at a time. If your skin reacts, you will know which one did it.']);
    const me = MS.me(); if (me?.noret && ret.length) out.push(['stop', 'We leave retinol out for you.', 'Ask a doctor before you use it if you are pregnant, trying to be or breastfeeding.']);
    return out;
  }
  const TITLE = { stop: 'Fix this', care: 'Be careful', info: 'Good to know' };
  const checkHtml = () => { const c = checks(); return !shelf.length ? '' : `<section class="mpart"><h3>Routine check</h3>${c.length ? `<ul class="mchecks">${c.map(([k, a, b]) => `<li class="ck-${k}"><b>${TITLE[k]}: ${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>` : '<p>Nothing to fix. Keep it simple.</p>'}</section>`; };

  /* ---------- The shelf ---------- */
  function useBy(p) {
    if (!p.opened || !p.months) return null;
    const d = new Date(p.opened + 'T00:00'); d.setMonth(d.getMonth() + p.months);
    return { d, left: Math.ceil((d - Date.now()) / 864e5) };
  }
  function shelfHtml() {
    const cost = shelf.map(p => X.byId(p.id)).filter(x => x && X.priceOf(x)), sum = cost.reduce((a, x) => a + X.priceOf(x).usd, 0);
    const sorted = [...shelf].sort((a, b) => (ORDER.indexOf(a.step) + 99) % 99 - (ORDER.indexOf(b.step) + 99) % 99);
    const rows = sorted.map(p => { const x = X.byId(p.id), u = useBy(p), n = night(p);
      return `<li><div class="xpic">${x ? shot(x) : ''}</div><div class="mitem"><p class="small">${esc(S[p.step] || 'My own')}</p>${x ? `<button type="button" class="xname" data-mopen="${esc(p.id)}">${esc(p.name)}</button>` : `<b>${esc(p.name)}</b>`}
        <div class="mrow"><label class="mtick"><input type="checkbox" data-am="${esc(p.id)}"${p.am ? ' checked' : ''}${n ? ' disabled' : ''}> Morning</label><label class="mtick"><input type="checkbox" data-pm="${esc(p.id)}"${p.pm ? ' checked' : ''}${p.step === 'sunscreen' ? ' disabled' : ''}> Night</label>${n ? '<span class="small"><b>Night only</b></span>' : ''}</div>
        <details${p.opened ? ' open' : ''}><summary>${u ? (u.left < 0 ? '<b>Past its date. Throw it out.</b>' : `Use by ${u.d.toLocaleDateString()}${u.left < 31 ? `, <b>${u.left} days left</b>` : ''}`) : 'Track when I opened it'}</summary><div class="mrow"><label>Opened on<input type="date" max="${today()}" data-opened="${esc(p.id)}" value="${esc(p.opened || '')}"></label><label>Good for<select data-months="${esc(p.id)}">${[0, 3, 6, 9, 12, 18, 24, 36].map(m => `<option value="${m}"${m === (p.months || 0) ? ' selected' : ''}>${m ? m + ' months' : 'Pick'}</option>`).join('')}</select></label></div><p class="small">Look for an open jar on the box. "12M" means 12 months. If the box also has a date, use the earlier one.</p></details></div>
        <button type="button" class="xbtn" data-drop="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">Remove</button></li>`; }).join('');
    return `<section class="mpart"><h3>My shelf</h3>${shelf.length ? `<ul class="mlist">${rows}</ul><p>${cost.length ? `<b>${money(sum)}</b> to buy ${cost.length === shelf.length ? 'all of these' : `${cost.length} of ${shelf.length}. We have no checked price for the rest`}.` : 'We have no checked prices for these yet.'}</p>` : '<p>Nothing here yet. Build a routine above, add a product below, or tap "+ My routine" in Explore.</p>'}
      <form id="maddform" class="madd"><label>Add a product<select id="maddsel"><option value="">Pick from Miscu's list</option>${X.list().filter(x => !has(x.id)).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><label>Or type your own<input id="mown" maxlength="80" placeholder="Product name"></label><label>What is it?<select id="mownstep">${ORDER.map(k => `<option value="${k}">${esc(S[k])}</option>`).join('')}</select></label><button>Add</button></form></section>`;
  }

  /* ---------- Morning and night, with a tick for today ---------- */
  function dayHtml() {
    if (!shelf.length) return '';
    const t = today(), did = used[t] || [], col = (k, title) => { const l = shelf.filter(p => p[k]).sort((a, b) => ORDER.indexOf(a.step) - ORDER.indexOf(b.step)); return `<div><h4>${title}</h4>${l.length ? `<ol>${l.map(p => `<li>${esc(p.name)}</li>`).join('')}</ol><button type="button" class="${did.includes(k) ? '' : 'main'}" data-did="${k}" aria-pressed="${did.includes(k)}">${did.includes(k) ? '✓ Done today' : 'I did it'}</button>` : '<p class="small">Nothing yet.</p>'}</div>`; };
    const week = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), u = used[k] || []; return `<li><b>${d.toLocaleDateString('en-US', { weekday: 'short' })}</b><i class="${u.includes('am') ? 'on' : ''}" aria-label="Morning ${u.includes('am') ? 'done' : 'not done'}" role="img"></i><i class="${u.includes('pm') ? 'on' : ''}" aria-label="Night ${u.includes('pm') ? 'done' : 'not done'}" role="img"></i></li>`; }).join('');
    return `<section class="mpart"><h3>My routine today</h3><div class="mday">${col('am', 'Morning')}${col('pm', 'Night')}</div><ul class="mweek" aria-label="Last 7 days">${week}</ul><p class="small">Top dot is morning. Bottom dot is night. Missed one? Start again tomorrow.</p></section>`;
  }
  const pastHtml = () => (!shelf.length && !past.length ? '' : `<section class="mpart"><h3>Saved routines</h3>${shelf.length ? '<button type="button" data-snap>Save this routine</button>' : ''}${past.length ? `<ul class="mpast">${past.map((r, i) => `<li><span><b>${esc(r.date)}</b> ${r.l.length} ${r.l.length === 1 ? 'product' : 'products'}: ${esc(r.l.map(p => p.name).slice(0, 3).join(', '))}${r.l.length > 3 ? ' and more' : ''}</span><button type="button" class="xbtn" data-back="${i}">Use it again</button><button type="button" class="xbtn" data-forget="${i}">Delete</button></li>`).join('')}</ul>` : '<p class="small">Save one before you change things, so you can go back.</p>'}</section>`);

  function draw() {
    if (!X.list().length) return;
    if (!X.ready()) { box.innerHTML = '<div class="xempty"><h3>Prices did not load</h3><p>Refresh the page to try again.</p></div>'; return; }
    box.innerHTML = planHtml() + dayHtml() + checkHtml() + shelfHtml() + pastHtml();
  }
  const again = q => { draw(); box.querySelector(q)?.focus({ preventScroll: true }); };
  const item = id => shelf.find(p => p.id === id);
  const run = () => { made = build(plan.budget, plan.count); keep('ms_plan', plan); again('#mform .main'); $('mplan').scrollIntoView({ block: 'nearest' }); say(made.l.length ? `${made.l.length} products for ${money(made.usd)}.` : 'Nothing fits that budget.'); };

  box.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'mform') { plan = { budget: Math.min(500, Math.max(5, Math.round(+$('mbudget').value) || 50)), count: +$('mcount').value }; return run(); }
    const id = $('maddsel').value, own = $('mown').value.trim(), step = $('mownstep').value;
    if (!id && !own) return say('Pick a product or type a name.');
    if (id) add(id); else { const n = /retin|adapalene/i.test(own) || step === 'treatment'; shelf.push({ id: 'own-' + Date.now(), name: own, step, am: !n, pm: n || step !== 'sunscreen', opened: '', months: 0 }); saveShelf(); }
    say('Added.'); again('#maddsel');
  });
  box.addEventListener('change', e => {
    const d = e.target.dataset, id = d.am || d.pm || d.opened || d.months, p = id && item(id); if (!p) return;
    if (d.am) p.am = e.target.checked && !night(p); else if (d.pm) p.pm = e.target.checked; else if (d.opened) p.opened = e.target.value <= today() ? e.target.value : ''; else p.months = +e.target.value;
    saveShelf(); again(`[data-${Object.keys(d).find(k => d[k] === id)}="${CSS.escape(id)}"]`);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.budget) { plan = { budget: +d.budget, count: +$('mcount').value }; run(); }
    else if (d.mopen) X.open(d.mopen);
    else if ('quiz' in d) MS.go('quiz');
    else if ('useplan' in d) { made.l.forEach(o => add(o.x.id)); say('Added to your routine.'); draw(); }
    else if (d.drop) { const n = item(d.drop)?.name; shelf = shelf.filter(p => p.id !== d.drop); saveShelf(); say(`${n} removed.`); again('#maddsel'); }
    else if (d.did) { const t = today(), l = used[t] || []; used[t] = l.includes(d.did) ? l.filter(k => k !== d.did) : [...l, d.did]; Object.keys(used).sort().slice(0, -60).forEach(k => delete used[k]); keep('ms_used', used); again(`[data-did="${d.did}"]`); }
    else if ('snap' in d) { past = [{ date: today(), l: shelf.map(p => ({ ...p })) }, ...past].slice(0, 10); keep('ms_past', past); say('Saved.'); again('[data-snap]'); }
    else if (d.back) { shelf = past[+d.back].l.map(p => ({ ...p })); saveShelf(); say('This routine is back on your shelf.'); draw(); }
    else if (d.forget) { past.splice(+d.forget, 1); keep('ms_past', past); say('Deleted.'); draw(); }
  });
  window.MINE = { has, toggle, draw, build, checks: () => checks() };
  draw();
})();
