/* Skincare Explorer: search, product profiles, comparison and the ingredient library.
   It uses the products and helpers in the main page (window.MS), plus two files:
   facts.json       = checked facts about each product. null means nobody has checked it yet.
   ingredients.json = what each ingredient does, and how strong the evidence is. */
(() => {
  'use strict';
  const MS = window.MS;
  if (!MS) return;
  const { esc, C, S, items, brandOf, tagsOf, shot, castBadge, castWarn, needsCast, rec, buy } = MS;
  const $ = id => document.getElementById(id);
  const root = $('explorebox');
  let facts = {}, ingr = {}, failed = false;

  /* ---------- Evidence labels. One list for the whole site. ---------- */
  const EV = {
    research: ['Research', 'Published studies or a panel of experts.'],
    doctor: ['Doctor advice', 'A medical group, such as the American Academy of Dermatology.'],
    brand: ['Brand says', 'The brand or a store wrote it. Nobody tested it for this site.'],
    people: ['People report', 'Reviews, comments and personal tests. They do not speak for everyone.'],
    miscu: ['Miscu says', 'Her own experience. It is not proof.'],
    ai: ['AI made', 'Written or sorted by AI. It can be wrong.'],
    none: ['Not checked', 'We do not have enough information yet.'],
  };
  const tag = k => `<span class="ev ev-${k}">${EV[k][0]}</span>`;
  const LEVEL = {
    agree: ['Dermatologists agree', 'research', 4], guide: ['Doctor advice', 'doctor', 3], some: ['Some studies', 'research', 2],
    early: ['Little proof on skin', 'research', 1], none: ['Not reviewed yet', 'none', 0],
  };

  /* ---------- Saved products. They stay in this browser. ---------- */
  const store = {
    get(k) { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } },
  };
  let saved = store.get('ms_saved'), picks = [], view = 'find';
  const MAX = 4;

  /* ---------- Reading a product ---------- */
  const list = () => items().filter(x => x.step && rec(x));
  const byId = id => list().find(x => x.id === id);
  const factOf = x => { const f = facts[x.id]; return f && f.name === x.name ? f : {}; };   // a renamed product loses its old facts
  // When the robot has the full list from the store, every ingredient we know is found in it.
  const inList = (x, id) => { const t = ' ' + String(factOf(x).ingredients || '').toLowerCase() + ' ', i = ingr[id]; return !!i && [...i.inci.split(/,| or | and /), i.name.replace(/ \(.*/, ''), ...i.also].map(n => n.toLowerCase().replace(/\(.*?\)/g, '').trim()).filter(n => n.length > 3 && !/other forms|many kinds|prescription|extract$/.test(n)).some(n => t.includes(n)) || (id === 'centella' && t.includes('centella asiatica')) || (id === 'greentea' && t.includes('camellia sinensis')); };
  const keysOf = x => (factOf(x).key || []).map(k => { const [id, much] = k.split(':'); return { id, much, ...(ingr[id] || { name: id, helps: [], level: 'none' }) }; });
  const has = (x, id) => keysOf(x).some(k => k.id === id) || inList(x, id);
  // Leaving one out also leaves out its close relatives. Acerola is a fruit with vitamin C.
  const KIN = { vitc: ['acerola'], retinol: ['tretinoin'], tretinoin: ['retinol'], zincoxide: [] };
  const hasKin = (x, id) => [id, ...(KIN[id] || [])].some(k => has(x, k));
  const listScent = x => { const t = factOf(x).ingredients; return !t ? '' : /fragrance|parfum/i.test(t) ? 'yes' : 'no'; };
  const scentOf = x => listScent(x) === 'yes' ? 'yes' : factOf(x).scent?.[0] || listScent(x);
  const scentFrom = x => (listScent(x) === scentOf(x) ? ['', 'the full ingredient list', factOf(x).ingredientsFrom?.[1]] : factOf(x).scent) || [];
  const priceOf = x => (typeof factOf(x).price?.usd === 'number' ? factOf(x).price : null);
  const anyPrice = () => list().some(priceOf);
  const unit = x => { const p = priceOf(x), s = factOf(x).size; return p && s?.amount > 0 ? `$${(p.usd / s.amount).toFixed(2)} per ${s.unit}` : ''; };
  const known = x => { const f = factOf(x); return [f.key?.length, scentOf(x), f.price, f.size, f.ingredients, x.cast, x.src].filter(Boolean).length; };
  const and = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);

  /* ---------- Plain language search ----------
     "Korean serum for dark spots without vitamin c" becomes filters. The words we did not understand search the names and notes. */
  const blank = () => ({ step: '', concern: '', brand: '', from: '', has: [], not: [], scent: false, cast: false, saved: false, max: 0, words: '' });
  let filter = blank(), sort = 'match', typed = '';
  const STEPWORDS = { eye: /\beye (creams?|gels?|serums?)\b/, cleanser: /\b(cleansers?|face wash|foam)\b/, toner: /\b(toners?|toner pads?|essences?)\b/, serum: /\b(serums?|ampoules?)\b/, moisturizer: /\b(moisturi[sz]ers?|creams?|lotions?)\b/, sunscreen: /\b(sunscreens?|sun ?blocks?|spf ?\d*)\b/, treatment: /\b(retinoids?|treatments?)\b/, mist: /\b(mists?|sprays?)\b/ };
  const CONCERNWORDS = { dark: /dark (spots?|marks?)|hyperpigmentation|discoloration|melasma/, acne: /acne|breakouts?|pimples?|blemish(es)?/, dry: /\b(dry|dryness|dehydrated)( skin)?\b/, oily: /\boily( skin)?\b|\bshin[ey]\b/, red: /\bredness\b|\brosacea\b/, sensitive: /\bsensitive( skin)?\b|irritated skin/, lines: /wrinkles?|fine lines/, dull: /\bdull(ness)?\b|\bglow(ing)?\b/, pores: /\bpores?\b|blackheads?/, texture: /\btexture\b|\bbump(s|y)\b|rough skin/, eyes: /dark circles|puffy eyes|puffiness/ };
  const names = i => [i.name.replace(/ \(.*/, ''), ...(i.also || [])].map(s => s.toLowerCase());
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function understand(text) {
    const f = blank(); let t = ' ' + text.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}$.'% -]+/gu, ' ') + ' ';
    const take = re => { if (!re.test(t)) return false; t = t.replace(re, ' '); return true; };
    const money = t.match(/(?:under|below|less than|max|up to) ?\$? ?(\d+)|\$ ?(\d+) (?:or less|max)/);
    if (money) { f.max = +(money[1] || money[2]); t = t.replace(money[0], ' '); }
    if (take(/(fragrance|scent|perfume)[- ]?free|unscented|(without|no) (fragrance|scent|perfume)/)) f.scent = true;
    if (take(/(no|without( a)?|zero|wont leave( a)?) white ?cast|(for )?(deep|dark|black|brown) skin( tones?)?/)) f.cast = true;
    if (take(/\b(korean|k-?beauty)\b/)) f.from = 'South Korea';
    if (take(/\bmy saved|saved products?\b/)) f.saved = true;
    for (const [id, i] of Object.entries(ingr)) for (const n of names(i)) {
      if (take(new RegExp(`\\b(?:without|no|avoid|not|minus|free of|exclude) (?:any )?${rx(n)}\\b`)) || take(new RegExp(`\\b${rx(n)}[- ]free\\b`))) { f.not.push(id); break; }
    }
    for (const [id, i] of Object.entries(ingr)) if (!f.not.includes(id)) for (const n of names(i)) if (take(new RegExp(`\\b(?:with |has )?${rx(n)}\\b`))) { f.has.push(id); break; }
    for (const b of [...new Set(list().map(brandOf))].sort((a, z) => z.length - a.length)) if (take(new RegExp(`(?<=\\s)${rx(b.toLowerCase().replace(/['’]/g, ''))}(?=\\s)`))) { f.brand = b; break; }
    for (const [k, re] of Object.entries(CONCERNWORDS)) if (take(re)) { f.concern = k; break; }
    for (const [k, re] of Object.entries(STEPWORDS)) if (take(re)) { f.step = k; break; }
    f.words = t.replace(/\b(a|an|the|for|with|and|or|my|me|i|im|i'm|need|want|find|show|best|good|great|product|products|something|that|is|are|to|of|in|skin|helps?|cheap|affordable|please|under|have|has|what|which|use|can|face|on|it|not|no|without)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return f;
  }

  /* ---------- Matching. Each match keeps its reasons, so the card can say why. ---------- */
  function match(x, f) {
    const why = [], tags = tagsOf(x), key = keysOf(x);
    if (f.step && x.step !== f.step) return null;
    if (f.brand && brandOf(x) !== f.brand) return null;
    if (f.from && factOf(x).brandFrom !== f.from) return null;
    if (f.saved && !saved.includes(x.id)) return null;
    if (f.scent && scentOf(x) !== 'no') return null;
    if (f.max && anyPrice() && !(priceOf(x)?.usd <= f.max)) return null;
    if (f.cast && !(x.cast?.level === 'low')) return null;
    if (f.not.some(id => hasKin(x, id)) || !f.has.every(id => has(x, id))) return null;
    let score = 0;
    if (f.concern) {
      const by = key.filter(k => k.helps.includes(f.concern)).sort((a, b) => LEVEL[b.level][2] - LEVEL[a.level][2]);
      if (!tags.includes(f.concern) && !by.length) return null;
      if (tags.includes(f.concern)) { score += 5; why.push(`Picked for ${low(C[f.concern][0])}.`); }
      if (by.length) { score += LEVEL[by[0].level][2]; why.push(`Has ${low(by[0].name)}. ${LEVEL[by[0].level][0]}${by[0].level === 'none' ? '' : ' on this ingredient, not on this product'}.`); }
    }
    if (f.has.length) { score += 3; why.push(`Has ${and(f.has.map(id => low(ingr[id].name)))}.`); }
    if (f.scent) why.push(`No added scent, from ${scentFrom(x)[1]}.`);
    if (f.cast) why.push(castWarn(x) ? 'Little white cast reported, but not on every skin tone. Read the details.' : 'Little white cast reported.');
    if (f.max && priceOf(x)) why.push(`$${priceOf(x).usd.toFixed(2)}.`);
    if (f.words) {
      const hay = `${x.name} ${x.about || ''} ${x.note || ''} ${x.cat || ''} ${key.map(k => k.name + ' ' + (k.also || []).join(' ')).join(' ')}`.toLowerCase(), w = f.words.split(' '), hit = w.filter(q => hay.includes(q));
      if (hit.length < Math.ceil(w.length * 0.6)) return null;
      score += hit.length;
      if (x.name.toLowerCase().includes(f.words)) score += 6;
    }
    return { x, score, why };
  }
  const SORT = {
    match: ['Best match', (a, b) => b.score - a.score || (fit(b.x)?.n || 0) - (fit(a.x)?.n || 0) || known(b.x) - known(a.x)],
    you: ['Best for me', (a, b) => (fit(b.x)?.n || 0) - (fit(a.x)?.n || 0)],
    name: ['Name, A to Z', (a, b) => a.x.name.localeCompare(b.x.name)],
    info: ['Most facts checked', (a, b) => known(b.x) - known(a.x)],
    low: ['Lowest price', (a, b) => (priceOf(a.x)?.usd ?? 1e9) - (priceOf(b.x)?.usd ?? 1e9)],
  };

  /* ---------- Your match. It uses the quiz and the skin check, and every point has a reason. ---------- */
  const STRONG = { retinol: 'retinol', tretinoin: 'tretinoin', salicylic: 'salicylic acid', vitc: 'vitamin C', azelaic: 'azelaic acid' };
  const isRetin = x => /retin/i.test(x.name) || keysOf(x).some(k => k.id === 'retinol' || k.id === 'tretinoin');
  function fit(x) {
    const me = MS.me(); if (!me) return null;
    const good = [], bad = []; let n = 0, stop = false;
    const tags = tagsOf(x), goals = me.goals.filter(g => C[g]);
    goals.forEach((g, i) => { if (tags.includes(g)) { n += 3 - Math.min(i, 2); good.push(`Helps with ${low(C[g][0])}${i ? '' : ', your main goal'}.`); } else { const k = keysOf(x).find(a => a.level === 'agree' && a.helps.includes(g)); if (k) { n += 1; good.push(`Has ${low(k.name)}, which dermatologists agree on for ${low(C[g][0])}.`); } } });
    if (me.base === 'dry' && tags.includes('dry') && !goals.includes('dry')) { n += 3; good.push('Made for dry skin.'); }
    if (me.base === 'oily' && tags.includes('oily') && !goals.includes('oily')) { n += 3; good.push('Made for oily skin.'); }
    if (me.sens) {
      if (tags.includes('sensitive')) { n += 1; good.push('Made for sensitive skin.'); }
      if (scentOf(x) === 'no') { n += 1; good.push('No added scent, and your skin reacts easily.'); }
      if (scentOf(x) === 'yes') { n -= 2; bad.push('It has scent, and your skin reacts easily.'); }
      const s = keysOf(x).find(k => STRONG[k.id]); if (s && x.step !== 'cleanser' && x.step !== 'sunscreen') { n -= 1; bad.push(`${s.name} can be strong for skin that reacts easily. Start slow.`); }
    }
    if (needsCast(x)) {
      n += 3; good.push('You need sunscreen every day.');
      const deep = ['brown', 'deep'].includes(me.tone), w = castWarn(x);
      if (MS.notFor(x).includes(me.tone)) { stop = true; bad.push('White cast reported on skin like yours.'); } else if (deep && w) { n -= 1; bad.push(w); } else if (deep && x.cast?.level === 'low') { n += 2; good.push('Little white cast reported.'); }
    }
    if (me.noret && isRetin(x)) { stop = true; bad.push('We leave out retinol unless you told the quiz you are not pregnant, trying to be or breastfeeding.'); }
    if (!good.length && !bad.length && ['cleanser', 'moisturizer'].includes(x.step)) { n += 2; good.push('A basic step for any skin type.'); }
    const label = stop ? 'Not for you' : n >= 3 && !bad.length ? 'Good match' : n >= 2 ? 'Could work' : 'Not for your goals';
    return { n: stop ? -9 : n, label, good, bad, cls: stop ? 'no' : label === 'Good match' ? 'yes' : 'ok' };
  }
  const fitTag = f => (f ? `<span class="fit fit-${f.cls}">${f.label}</span>` : '');
  const fitHtml = x => { const f = fit(x); return f ? `<section class="pf"><h3>Your match ${fitTag(f)}</h3><ul class="pm">${f.good.map(t => `<li class="plus">${esc(t)}</li>`).join('')}${f.bad.map(t => `<li class="minus">${esc(t)}</li>`).join('')}${f.good.length + f.bad.length ? '' : '<li>It does not match a goal you picked.</li>'}</ul><p class="small">This comes from your quiz answers. It is not medical advice.</p></section>` : '<section class="pf"><h3>Your match</h3><p>Take the skin quiz, and we show if this fits you and why.</p><div class="xrow"><button type="button" data-goquiz>Take the quiz</button></div></section>'; };

  /* ---------- Product cards from TikTok ---------- */
  const plainW = t => (String(t || '').toLowerCase().normalize('NFKD').replace(/['’]/g, '').match(/[a-z0-9]+/g) || []).filter(w => !['the', 'and', 'with', 'of', 'for', 'a', 'spf', 'spf50', 'korean'].includes(w));
  // A name from a video counts as our product only when the brand is there and almost every other word is in our product's name.
  function whichProduct(name) {
    const w = plainW(name), joined = w.join(''); let best = null;
    for (const x of list()) {
      const b = plainW(brandOf(x)); if (!joined.includes(b.join(''))) continue;
      const rest = w.filter(q => !b.includes(q)), mine = plainW(x.name).filter(q => !b.includes(q)), hit = rest.filter(q => mine.some(m => m === q || (q.length > 4 && (m.startsWith(q) || q.startsWith(m) && m.length > 4))));
      if (hit.length >= 2 && hit.length / rest.length >= 0.75 && (!best || hit.length / mine.length > best.s)) best = { x, s: hit.length / mine.length };
    }
    return best?.x || null;
  }
  let cardList = null;
  const cards = () => (cardList ||= MS.clips().flatMap(v => (Array.isArray(v.cards) ? v.cards : []).map(c => ({ ...c, who: v.who, url: v.url, x: whichProduct(c.product) }))));
  const cardHtml = (c, name) => `<div class="tcard">${name ? `<b>${c.x ? `<button type="button" class="xname" data-open="${c.x.id}">${esc(c.product)}</button>` : esc(c.product)}</b>` : `<b><a target="_blank" rel="noopener nofollow" href="${esc(c.url)}">${esc(c.who)}</a></b>`}<dl class="facts">${[['For', c.for], ['How', c.how], ['Result', c.result], ['Their skin', c.tone || 'Not said'], ['White cast', { none: 'Says no', cast: 'Says yes' }[c.cast]], ['Feeling', { liked: 'Liked it', mixed: 'Mixed', disliked: 'Did not like it' }[c.feeling]]].filter(r => r[1]).map(([k, t]) => `<div><dt>${k}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl></div>`;
  function tiktokHtml(x) {
    const l = cards().filter(c => c.x?.id === x.id); if (!l.length) return '';
    const by = new Map(); l.forEach(c => by.set(c.who, { ...by.get(c.who), ...c })); const u = [...by.values()], n = k => u.filter(k).length;
    const sum = u.length >= 3 ? `<div class="xbars">${[[u.length, 'creators'], [n(c => c.feeling === 'liked'), 'liked it'], [n(c => c.feeling === 'mixed'), 'had mixed feelings'], [n(c => c.feeling === 'disliked'), 'did not like it'], [n(c => c.cast === 'none'), 'saw no white cast'], [n(c => c.cast === 'cast'), 'saw a white cast']].filter(r => r[0]).map(([k, t]) => `<div><b>${k}</b> ${t}</div>`).join('')}</div>` : `<p>Only ${u.length} ${u.length === 1 ? 'creator' : 'creators'} so far. That is not enough to count. Here is what they say.</p>`;
    return row('people', 'What creators say', `${sum}<div class="tcards">${u.slice(0, 6).map(c => cardHtml(c)).join('')}</div><p class="small">AI pulled this from what they say in the video. Watch it to be sure. ${tag('ai')}</p>`);
  }

  /* ---------- Similar products ---------- */
  function similar(x) {
    const mine = keysOf(x), t = tagsOf(x);
    return list().filter(y => y.id !== x.id && y.step === x.step && !/prescription/i.test(y.name)).map(y => {
      const k = keysOf(y).filter(a => mine.some(b => b.id === a.id)), c = tagsOf(y).filter(a => t.includes(a) && a !== 'sun');
      const p = priceOf(x), q = priceOf(y), cheaper = p && q && q.usd < p.usd;
      return { y, close: k.length > 0 && c.length > 0, s: k.length * 2 + c.length + (cheaper ? 1 : 0), why: [k.length ? `Both have ${and(k.map(a => low(a.name)))}.` : '', c.length ? `Both are for ${and(c.map(a => low(C[a][0])))}.` : '', cheaper ? `It costs $${(p.usd - q.usd).toFixed(2)} less.` : ''].filter(Boolean).join(' ') };
    }).filter(r => r.s >= 2).sort((a, b) => b.s - a.s).slice(0, 3);
  }

  /* ---------- Pieces of the page ---------- */
  const chip = k => `<button type="button" class="ing" data-ing="${k.id}">${esc(k.name)}${k.much ? ` <small>${esc(k.much)}</small>` : ''}</button>`;
  const heart = x => { const on = saved.includes(x.id); return `<button type="button" class="xbtn" data-save="${x.id}" aria-pressed="${on}">${on ? '♥ Saved' : '♡ Save'}</button>`; };
  const cmpBtn = x => { const on = picks.includes(x.id); return `<button type="button" class="xbtn" data-cmp="${x.id}" aria-pressed="${on}">${on ? '✓ Comparing' : '+ Compare'}</button>`; };
  const addBtn = x => (window.MINE ? `<button type="button" class="xbtn" data-add="${x.id}" aria-pressed="${MINE.has(x.id)}">${MINE.has(x.id) ? '✓ In my routine' : '+ My routine'}</button>` : '');
  const cardOf = ({ x, why }) => `<article class="xcard"><div class="xpic">${shot(x)}</div><div class="xbody"><p class="small">${esc(brandOf(x))}. ${esc(S[x.step] || '')}</p>
    <h3><button type="button" class="xname" data-open="${x.id}">${esc(x.name)}</button></h3>
    ${fitTag(fit(x))}
    ${why.length ? `<p class="xwhy"><b>Why it fits:</b> ${esc(why.join(' '))}</p>` : `<p>${esc((x.about || '').split(/(?<=[.!?]) /)[0])}</p>`}
    ${castWarn(x) ? castBadge(x) : ''}
    <div class="xrow"><button type="button" class="main" data-open="${x.id}" aria-label="Details for ${esc(x.name)}">Details</button>${heart(x)}${cmpBtn(x)}${addBtn(x)}</div></div></article>`;

  const opt = (v, t, on) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(t)}</option>`;
  const uniq = l => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  function frame() {
    const l = list(), used = Object.keys(ingr).filter(id => l.some(x => has(x, id))).sort((a, b) => ingr[a].name.localeCompare(ingr[b].name)), prices = l.some(priceOf);
    $('xviews').innerHTML = [['find', 'Search'], ['compare', `Compare${picks.length ? ` (${picks.length})` : ''}`], ['ingredients', 'Ingredients'], ['saved', `Saved${saved.length ? ` (${saved.length})` : ''}`]].map(([k, t]) => `<button type="button" data-xv="${k}" aria-pressed="${k === view}">${t}</button>`).join('');
    $('xfilters').innerHTML = `
      <label>Kind<select data-f="step">${opt('', 'Any', filter.step)}${uniq(l.map(x => x.step)).map(k => opt(k, S[k] || k, filter.step)).join('')}</select></label>
      <label>Helps with<select data-f="concern">${opt('', 'Anything', filter.concern)}${Object.keys(C).filter(k => l.some(x => tagsOf(x).includes(k))).map(k => opt(k, C[k][0], filter.concern)).join('')}</select></label>
      <label>Brand<select data-f="brand">${opt('', 'Any', filter.brand)}${uniq(l.map(brandOf)).map(b => opt(b, b, filter.brand)).join('')}</select></label>
      <label>Brand comes from<select data-f="from">${opt('', 'Anywhere', filter.from)}${uniq(l.map(x => factOf(x).brandFrom)).map(b => opt(b, b, filter.from)).join('')}</select></label>
      <label>Must have<select data-f="has">${opt('', 'Pick an ingredient', '')}${used.filter(i => !filter.has.includes(i)).map(i => opt(i, ingr[i].name, '')).join('')}</select></label>
      <label>Leave out<select data-f="not">${opt('', 'Pick an ingredient', '')}${used.filter(i => !filter.not.includes(i)).map(i => opt(i, ingr[i].name, '')).join('')}</select></label>
      ${prices ? `<label>Most I want to pay<select data-f="max">${['0', '10', '15', '20', '25', '40'].map(n => opt(n, n === '0' ? 'Any price' : '$' + n, String(filter.max))).join('')}</select></label>` : ''}
      <label>Sort by<select data-f="sort">${Object.entries(SORT).filter(([k]) => k !== 'low' || prices).map(([k, v]) => opt(k, v[0], sort)).join('')}</select></label>
      <div class="xchecks"><label><input type="checkbox" data-f="scent"${filter.scent ? ' checked' : ''}> No added scent</label><label><input type="checkbox" data-f="cast"${filter.cast ? ' checked' : ''}> Little white cast reported</label></div>${prices ? '' : '<p class="small">Price filters turn on when prices are checked.</p>'}`;
  }
  const on = () => [
    filter.step && ['step', S[filter.step]], filter.concern && ['concern', C[filter.concern][0]], filter.brand && ['brand', filter.brand], filter.from && ['from', 'Brand from ' + filter.from],
    ...filter.has.map(i => ['has', 'Has ' + low(ingr[i].name), i]), ...filter.not.map(i => ['not', 'No ' + low(ingr[i].name), i]),
    filter.scent && ['scent', 'No added scent'], filter.cast && ['cast', 'Little white cast'], filter.max && ['max', 'Up to $' + filter.max], filter.saved && ['saved', 'Saved'], filter.words && ['words', `"${filter.words}"`],
  ].filter(Boolean);
  function results() {
    const r = list().map(x => match(x, filter)).filter(Boolean).sort(SORT[sort][1]), l = on();
    $('xchips').innerHTML = l.map(([k, t, i]) => `<button type="button" class="xchip" data-off="${k}" data-i="${esc(i || '')}" aria-label="Remove ${esc(t)}">${esc(t)} ×</button>`).join('') + (l.length > 1 ? '<button type="button" class="xchip clear" data-off="all">Clear all</button>' : '');
    $('xcount').textContent = `${r.length} ${r.length === 1 ? 'product' : 'products'}`;
    const notes = [filter.not.length ? 'We only know the main ingredients each brand names. If you have an allergy, read the full list on the box.' : '', filter.scent ? 'We hide products when we do not know if they have scent.' : '', filter.cast ? 'We hide products when nobody has reported on white cast. Test on your jaw in daylight.' : '', filter.max && !anyPrice() ? 'We have no checked prices yet, so we could not use your price limit.' : ''].filter(Boolean);
    $('xnote').innerHTML = notes.map(n => `<p class="small">${n}</p>`).join('');
    $('xlist').innerHTML = r.length ? r.map(cardOf).join('') : `<div class="xempty"><h3>Nothing fits all of that</h3><p>Remove a filter above, or try "serum for dark spots".</p>${typed ? '<button type="button" id="xmean">Search by meaning</button><p class="small">This downloads a free AI model to your browser. It can take a minute the first time.</p>' : ''}</div>`;
  }

  /* ---------- Product profile ---------- */
  const row = (k, h, body) => `<section class="pf"><h3>${h} ${tag(k)}</h3>${body}</section>`;
  const src = (l, t) => (l ? `<p class="small">Source: <a target="_blank" rel="noopener" href="${esc(l)}">${esc(t)}</a></p>` : '');
  function castHtml(x) {
    if (!needsCast(x)) return '';
    const c = x.cast;
    if (!c) return row('none', 'White cast', `<p>${x.said === 'none' ? 'Miscu saw no white cast on her skin. ' : ''}We have not checked other reports yet. Test it on your jaw in daylight.</p>`);
    return row('people', 'White cast', `${castBadge(x)}<p>${esc(c.summary || '')}</p>
      <div class="xbars"><div><b>${+c.none || 0}</b> saw no cast</div><div><b>${+c.heavy || 0}</b> saw a cast</div><div><b>${+c.deep || 0}</b> said they have dark or deep skin</div></div>
      <p class="small">This is a small number of reports. It is not a lab test.${(c.sources || []).length ? ' Read them: ' + c.sources.map(s => `<a target="_blank" rel="noopener" href="${esc(s.url)}">${esc(s.title)}</a>`).join(', ') + '.' : ''}</p>`);
  }
  function talkHtml(x) {
    const t = MS.talk(brandOf(x)).filter(c => MS.TOPIC[c.topic] && !['unsure', 'new'].includes(c.topic)), n = {};
    t.forEach(c => (n[c.topic] = (n[c.topic] || 0) + 1));
    if (!t.length) return row('none', 'What people say on TikTok', `<p>We have no comments about ${esc(brandOf(x))} yet. The robot adds a few each evening.</p>`);
    return row('people', `What people say about ${esc(brandOf(x))}`, `<ul class="xsay">${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><b>${v}</b> ${esc(MS.TOPIC[k].toLowerCase())}</li>`).join('')}</ul><p class="small">From ${t.length} TikTok ${t.length === 1 ? 'comment' : 'comments'} on videos that name this brand. They may be about another product from it. An AI model sorted them. ${tag('ai')}</p>`);
  }
  function profile(x) {
    const f = factOf(x), key = keysOf(x), sim = similar(x), sc = scentOf(x) && [scentOf(x), ...scentFrom(x).slice(1)];
    const gaps = [!f.ingredients && 'the full ingredient list', !f.price && 'the price', !f.size && 'the size', !sc && 'if it has added scent'].filter(Boolean);
    openBox(`<div class="pftop"><div class="xpic">${shot(x)}</div><div><p class="small">${esc(brandOf(x))}${f.brandFrom ? `, brand from ${esc(f.brandFrom)}` : ''}. ${esc(S[x.step] || '')}</p><h2 id="boxh">${esc(x.name)}</h2></div><div class="xrow">${addBtn(x)}${heart(x)}${cmpBtn(x)}${buy(x)}</div></div>
      ${fitHtml(x)}
      ${x.note ? row('miscu', "Miscu's note", `<p>${esc(x.note).replace(/\n+/g, '<br>')}</p>`) : ''}
      ${row('brand', 'What it is', `<p>${esc(x.about || '')}</p>${x.how ? `<p><b>How to use it:</b> ${esc(x.how)}</p>` : ''}${x.src ? src(x.src[1], x.src[0]) : ''}`)}
      ${/retin/i.test(x.name + x.about) || key.some(k => ['retinol', 'tretinoin'].includes(k.id)) ? '<p class="xwarn"><b>Night only.</b> Never wear it in the sun. Use SPF 30 or higher every morning. Do not use it if you are pregnant or trying to be.</p>' : ''}
      ${key.length ? row('brand', 'Main ingredients', `<p>Tap one to see what the science says.</p><div class="xrow">${key.map(chip).join('')}</div><p class="small">These are the ones the brand or store names. It is not the full list.</p>`) : ''}
      ${castHtml(x)}${tiktokHtml(x)}${talkHtml(x)}
      ${sc || f.price || f.size || f.feel ? `<section class="pf"><h3>Quick facts</h3><dl class="facts">${f.feel ? `<div><dt>Feel</dt><dd>${esc(f.feel)}</dd></div>` : ''}${sc ? `<div><dt>Scent</dt><dd>${sc[0] === 'no' ? 'None added' : 'Has scent'}. From ${sc[2] ? `<a target="_blank" rel="noopener" href="${esc(sc[2])}">${esc(sc[1])}</a>` : esc(sc[1])}</dd></div>` : ''}${f.price ? `<div><dt>Price</dt><dd>$${f.price.usd.toFixed(2)} at <a target="_blank" rel="noopener" href="${esc(f.price.url)}">${esc(f.price.store)}</a>, checked ${esc(f.price.checked)}.${f.price.stock === 'out' ? ' Sold out then.' : ''}${f.price.note ? ' ' + esc(f.price.note) : ''}</dd></div>` : ''}${f.size ? `<div><dt>Size</dt><dd>${f.size.amount} ${esc(f.size.unit)}${unit(x) ? `, ${unit(x)}` : ''}</dd></div>` : ''}${f.priceHistory?.length ? `<div><dt>Before</dt><dd>${f.priceHistory.slice(-3).map(h => `$${h.usd.toFixed(2)} on ${esc(h.checked)}`).join(', ')}</dd></div>` : ''}</dl></section>` : ''}
      ${f.ingredients ? row('brand', 'Full ingredient list', `${f.ingredientsChanged ? `<p class="xwarn"><b>This list changed.</b> We saw a new list on ${esc(f.ingredientsChanged)}. Check your bottle.</p>` : ''}<details><summary>Show the list</summary><p class="small">${esc(f.ingredients)}</p></details><p class="small">From <a target="_blank" rel="noopener" href="${esc(f.ingredientsFrom?.[1] || '')}">${esc(f.ingredientsFrom?.[0] || 'the store')}</a>, checked ${esc(f.ingredientsChecked || '')}. Versions can differ by country, so read the box too.</p>`) : ''}
      ${sim.length ? `<section class="pf"><h3>Similar products</h3><ul class="xsim">${sim.map(r => `<li><button type="button" class="xname" data-open="${r.y.id}">${esc(r.y.name)}</button><span>${esc(r.why)}</span></li>`).join('')}</ul><p class="small">Similar does not mean it works the same. Amounts and formulas differ.</p></section>` : ''}
      ${gaps.length ? row('none', 'What we do not know yet', `<p>We have not checked ${and(gaps)}. Read the box before you buy.</p>`) : ''}
      <p class="small">Last update of these facts: December 2026.</p>`);
  }

  /* ---------- Ingredient page ---------- */
  function ingPage(id) {
    const i = ingr[id]; if (!i) return;
    const L = LEVEL[i.level], l = list().filter(x => has(x, id));
    openBox(`<h2 id="boxh">${esc(i.name)}</h2><p class="small">On a label: ${esc(i.inci)}${i.also.length ? `. Also called: ${esc(i.also.join(', '))}` : ''}</p>
      <section class="pf"><h3>What it does</h3><p>${esc(i.job)}. People use it for ${and(i.helps.map(k => low(C[k]?.[0] || k)))}.</p></section>
      ${row(L[1], L[0], i.says ? `<p>${esc(i.says)}</p><p class="small">Sources: ${i.src.map(s => `<a target="_blank" rel="noopener" href="${esc(s[1])}">${esc(s[0])}</a>`).join(', ')}. Checked ${esc(i.checked)}.</p>` : '<p>We have not found and read a good study for this one yet. That does not mean it is bad or that it does not work.</p>')}
      ${i.watch ? `<p class="xwarn"><b>Be careful:</b> ${esc(i.watch)}</p>` : ''}
      <section class="pf"><h3>Good to know</h3><p>A study on an ingredient does not prove that a product with it works. The amount and the formula matter, and most brands do not say how much they use.</p></section>
      ${l.length ? `<section class="pf"><h3>Products here with it</h3><ul class="xsim">${l.map(x => `<li><button type="button" class="xname" data-open="${x.id}">${esc(x.name)}</button>${keysOf(x).find(k => k.id === id).much ? `<span>${esc(keysOf(x).find(k => k.id === id).much)}, from the brand</span>` : ''}</li>`).join('')}</ul></section>` : ''}
      <div class="xrow"><button type="button" class="main" data-with="${id}">Search products with it</button><button type="button" data-without="${id}">Search products without it</button></div>`);
  }
  function ingredients() {
    const q = ($('xingq')?.value || '').toLowerCase().trim(), l = Object.entries(ingr).map(([id, i]) => ({ id, ...i })).filter(i => !q || [i.name, i.inci, ...i.also].join(' ').toLowerCase().includes(q)).sort((a, b) => LEVEL[b.level][2] - LEVEL[a.level][2] || a.name.localeCompare(b.name));
    $('xing').innerHTML = Object.entries(LEVEL).map(([k, L]) => { const g = l.filter(i => i.level === k); return g.length ? `<section class="xgroup"><h3>${L[0]} ${tag(L[1])}</h3><div class="xgrid">${g.map(i => `<button type="button" class="xing" data-ing="${i.id}"><b>${esc(i.name)}</b><span>${esc(i.job)}</span></button>`).join('')}</div></section>` : ''; }).join('') || '<div class="xempty"><h3>We do not have that one yet</h3><p>Try another name, such as "cica" or "vitamin b3".</p></div>';
  }

  /* ---------- Compare 2 to 4 products ---------- */
  function compare() {
    const l = picks.map(byId).filter(Boolean), box = $('xcompare');
    const add = l.length < MAX ? `<label class="xadd">Add a product<select id="xaddsel"><option value="">Pick one</option>${list().filter(x => !picks.includes(x.id)).sort((a, b) => a.name.localeCompare(b.name)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : '<p class="small">You can compare up to 4.</p>';
    if (l.length < 2) { box.innerHTML = `<div class="xempty"><h3>Pick 2 to 4 products</h3><p>${l.length ? `You have ${esc(l[0].name)}. Add one more.` : 'Add them here, or tap "+ Compare" on any product.'}</p>${add}</div>`; return; }
    const ids = [...new Set(l.flatMap(x => keysOf(x).map(k => k.id)))], shared = ids.filter(id => l.every(x => has(x, id))), gap = '<span class="xgap">Not checked</span>';
    const rows = [
      ['Kind', x => esc(S[x.step] || '')],
      ['Good for', x => esc(and(tagsOf(x).map(k => C[k][0])))],
      ['Main ingredients', x => keysOf(x).map(chip).join(' ') || gap],
      ['When', x => esc(x.use || '')], ['Feel', x => esc(factOf(x).feel || '') || gap],
      ['Added scent', x => ({ no: 'None', yes: 'Yes' })[scentOf(x)] || gap],
      ['White cast', x => (needsCast(x) ? (x.cast ? `${esc(MS.CL[x.cast.level] || '')}${castWarn(x) ? `<br><b>${esc(castWarn(x))}</b>` : ''}` : gap) : 'Does not apply')],
      ['Your match', x => fitTag(fit(x)) || 'Take the quiz'],
      ['Price', x => (priceOf(x) ? `$${priceOf(x).usd.toFixed(2)}` : gap)], ['Price for the amount', x => unit(x) || gap],
      ['Brand from', x => esc(factOf(x).brandFrom || '') || gap],
      ["Miscu's pick", x => (x.kind === 'miscu' ? 'Yes' : 'No')],
    ];
    box.innerHTML = `${add}<p><b>They share:</b> ${shared.length ? shared.map(id => chip({ id, name: ingr[id].name })).join(' ') : 'no main ingredient that we know of'}</p>
      <div class="xscroll" tabindex="0" role="region" aria-label="Comparison table"><table class="xtable"><thead><tr><th scope="col"><span class="vh">Fact</span></th>${l.map(x => `<th scope="col"><div class="xpic">${shot(x)}</div><button type="button" class="xname" data-open="${x.id}">${esc(x.name)}</button><button type="button" class="xbtn" data-cmp="${x.id}" aria-label="Remove ${esc(x.name)}">Remove</button></th>`).join('')}</tr></thead>
      <tbody>${rows.map(([h, f]) => { const v = l.map(f), diff = new Set(v).size > 1 && !v.every(t => t === gap); return `<tr class="${diff ? 'diff' : ''}"><th scope="row">${h}${diff ? '<span class="xdiff">Different</span>' : ''}</th>${v.map(t => `<td>${t}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
      <p class="small">We compare the main ingredients each brand names. Sharing ingredients does not mean they work the same. "Not checked" means we do not know.</p>`;
  }
  function savedView() {
    const l = saved.map(byId).filter(Boolean);
    $('xsaved').innerHTML = l.length ? `<p class="small">Saved in this browser only. Nobody else can see it.</p><div class="xlist">${l.map(x => cardOf({ x, why: [] })).join('')}</div>` : '<div class="xempty"><h3>Nothing saved yet</h3><p>Tap "♡ Save" on a product. It stays in this browser.</p></div>';
  }

  /* ---------- Pop-up box ---------- */
  const box = $('xbox');
  let back = null;
  function openBox(html) {
    if (!box.open) back = document.activeElement;
    $('xboxin').innerHTML = html;
    if (!box.open) box.showModal();
    $('xboxin').scrollTop = 0; $('xclose').focus();
  }
  box.addEventListener('close', () => back?.isConnected && back.focus());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  $('xclose').onclick = () => box.close();

  /* ---------- How we know: the labels and an honest count of what is missing ---------- */
  function method() {
    const l = list(), n = f => l.filter(f).length, sun = l.filter(needsCast), I = Object.values(ingr);
    $('evlist').innerHTML = Object.entries(EV).map(([k, v]) => `<div>${tag(k)}<p>${v[1]}</p></div>`).join('');
    const bars = [['Main ingredients from the brand', n(x => factOf(x).key?.length), l.length], ['A source link', n(x => x.src?.[1]), l.length], ['White cast reports, for sunscreens', sun.filter(x => x.cast).length, sun.length], ['Knows if it has added scent', n(x => factOf(x).scent), l.length], ['Full ingredient list', n(x => factOf(x).ingredients), l.length], ['Checked price', n(priceOf), l.length], ['Ingredients with a source we read', I.filter(i => i.src.length).length, I.length]];
    $('evgaps').innerHTML = bars.map(([t, a, b]) => `<div class="gap"><span>${t}</span><span class="gbar" aria-hidden="true"><i style="width:${b ? Math.round((a / b) * 100) : 0}%"></i></span><b>${a} of ${b}</b></div>`).join('');
  }

  /* ---------- Draw and listen ---------- */
  function draw() {
    if (!list().length) return;
    frame();
    for (const k of ['find', 'compare', 'ingredients', 'saved']) $('xv-' + k).hidden = k !== view;
    $('xform').hidden = $('xtry').hidden = view !== 'find';
    if (failed) $('xnote').textContent = 'Some facts did not load. Refresh the page to try again.';
    ({ find: results, compare, ingredients, saved: savedView })[view]();
    method();
  }
  const setView = v => { view = v; draw(); $('explorebox').scrollIntoView({ block: 'start' }); };
  function toggle(id, l, max) { const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else if (!max || l.length < max) l.push(id); else return false; return true; }
  document.addEventListener('click', e => {
    const b = e.target.closest('#explorebox button, #xbox button'); if (!b) return;
    const d = b.dataset;
    if ('goquiz' in d) { box.close(); return MS.go('quiz'); }
    if (d.add) { MINE.toggle(d.add); const x = byId(d.add); draw(); if (box.open) profile(x); $('xlive').textContent = MINE.has(d.add) ? 'Added to My Skincare.' : 'Removed from My Skincare.'; (box.open ? box : root).querySelector(`[data-add="${CSS.escape(d.add)}"]`)?.focus({ preventScroll: true }); return; }
    if (d.xv) return setView(d.xv);
    if (d.open) { const x = byId(d.open); return x && profile(x); }
    if (d.ing) return ingPage(d.ing);
    if (d.save || d.cmp) {
      if (d.save) { toggle(d.save, saved); store.set('ms_saved', saved); } else if (!toggle(d.cmp, picks, MAX)) { $('xlive').textContent = 'You can compare up to 4 products.'; return; }
      const id = d.save || d.cmp, k = d.save ? 'save' : 'cmp', inBox = box.open;
      $('xlive').textContent = d.save ? (saved.includes(id) ? 'Saved.' : 'Removed from saved.') : `${picks.length} of 4 picked to compare.`;
      draw(); if (inBox) profile(byId(id));
      const again = (inBox ? box : root).querySelector(`[data-${k}="${CSS.escape(id)}"]`); again?.focus({ preventScroll: true }); return;
    }
    if (d.with || d.without) { filter = blank(); filter[d.with ? 'has' : 'not'].push(d.with || d.without); typed = $('xq').value = ''; box.close(); return setView('find'); }
    if (d.off) {
      const k = d.off; if (k === 'all') { filter = blank(); typed = $('xq').value = ''; } else if (k === 'has' || k === 'not') filter[k] = filter[k].filter(i => i !== d.i); else filter[k] = blank()[k];
      draw(); $('xq').focus({ preventScroll: true }); return;
    }
    if (b.id === 'xmean') return byMeaning(b);
  });
  async function byMeaning(b) {
    b.disabled = true; b.textContent = 'Loading the model';
    try { const r = (await MS.byHF(typed, list(), [])).sort((a, z) => z.s - a.s).slice(0, 6); $('xlist').innerHTML = r.length ? `<p class="small">Closest in meaning to "${esc(typed)}". ${tag('ai')}</p>${r.map(m => cardOf({ x: m.x, why: [] })).join('')}` : '<div class="xempty"><h3>Still nothing close</h3><p>Try simpler words.</p></div>'; } catch { b.textContent = 'The model did not load. Try again later.'; }
  }
  root.addEventListener('change', e => {
    const k = e.target.dataset.f, v = e.target.value;
    if (e.target.id === 'xaddsel' && v) { toggle(v, picks, MAX); return draw(); }
    if (!k) return;
    if (k === 'sort') sort = v; else if (k === 'has' || k === 'not') v && filter[k].push(v); else if (k === 'scent' || k === 'cast') filter[k] = e.target.checked; else filter[k] = k === 'max' ? +v : v;
    draw(); root.querySelector(`[data-f="${k}"]`)?.focus({ preventScroll: true });
  });
  $('xform').addEventListener('submit', e => { e.preventDefault(); typed = $('xq').value.trim(); filter = understand(typed); view = 'find'; draw(); });
  $('xtry').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('xq').value = b.textContent; $('xform').requestSubmit(); } });
  $('xingq').addEventListener('input', ingredients);

  const wide = matchMedia('(min-width:821px)'), fold = () => { $('xfold').open = wide.matches; };
  wide.addEventListener('change', fold); fold();

  const get = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  Promise.all([get('facts.json'), get('ingredients.json')]).then(([f, i]) => { facts = f.items || {}; ingr = i.items || {}; }).catch(() => { failed = true; }).finally(() => {
    let tries = 0; const wait = setInterval(() => { if (list().length || ++tries > 60) { clearInterval(wait); draw(); MS.redrawClips(); window.MINE?.draw(); } }, 200);
  });
  /* The chat and My Skincare use these. */
  const inText = t => { const w = new Set(plainW(t)), j = plainW(t).join(''); return list().filter(x => { const b = plainW(brandOf(x)).join(''), m = [...new Set(plainW(x.name))]; return j.includes(b) && m.filter(q => w.has(q)).length / m.length >= 0.8; }).slice(0, 3); };
  window.MSX = {
    understand, redraw: () => { cardList = null; draw(); }, list, byId, factOf, keysOf, has, priceOf, fit, fitTag, similar, scentOf, isRetin, whichProduct, facts: () => facts, ready: () => Object.keys(facts).length > 0,
    open: id => { const x = byId(id); if (x) profile(x); }, saved: id => saved.includes(id),
    save: id => { toggle(id, saved); store.set('ms_saved', saved); draw(); }, compare: id => { if (!picks.includes(id)) toggle(id, picks, MAX); MS.go('explore'); setView('compare'); },
    chatButtons: t => { const l = inText(t); return l.length ? `<span class="cbtns">${l.map(x => `<span><b>${esc(x.name)}</b><button type="button" data-cadd="${x.id}">${window.MINE?.has(x.id) ? '✓ In my routine' : `+ My ${isRetin(x) ? 'night ' : ''}routine`}</button><button type="button" data-copen="${x.id}">Details</button><button type="button" data-ccmp="${x.id}">Compare</button></span>`).join('')}</span>` : ''; },
    clipCards: v => { const l = (Array.isArray(v.cards) ? v.cards : []).map(c => ({ ...c, who: v.who, url: v.url, x: whichProduct(c.product) })); return l.length ? `<details class="clipcards"><summary>${l.length === 1 ? '1 product' : l.length + ' products'} in this video</summary>${l.map(c => cardHtml(c, true)).join('')}<p class="small">AI pulled this from the script. It can be wrong. ${tag('ai')}</p></details>` : ''; },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-cadd],[data-copen],[data-ccmp],.clipcards [data-open]'); if (!b || b.closest('#xbox,#explorebox')) return;
    const d = b.dataset;
    if (d.cadd) { MINE.toggle(d.cadd); b.textContent = MINE.has(d.cadd) ? '✓ In my routine' : '+ My routine'; } else if (d.ccmp) { $('shut')?.click(); window.MSX.compare(d.ccmp); } else window.MSX.open(d.copen || d.open);
  });
})();
