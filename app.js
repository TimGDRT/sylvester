// Silvester-App · Vanilla JS, kein Build nötig.
// Daten: lokal (Demo) oder gemeinsam über Supabase (siehe config.js).

const CFG = window.SILVESTER_CONFIG || {};
const PARTY = CFG.partyId || 'silvester-2026';
const TABLE = 'silvester_items';
const LOCAL_KEY = 'silvester.data.' + PARTY;
const ME_KEY = 'silvester.me.' + PARTY;
const COLORS = ['#D8B567', '#8FB8DE', '#E59C8C', '#9CCB9A', '#C7A6E0', '#7FC8C0', '#E6A3C4', '#E8C07D'];
const CATS = ['Aktivität', 'Drink', 'Essen', 'Sonstiges'];
const CAT_ORDER = ['Essen', 'Aktivität', 'Drink', 'Sonstiges'];

const items = new Map();
let backend = null;
let loadFailed = false;
let me = safeGet(ME_KEY);
const ui = { filter: 'alle', group: 'programm', openOnly: false, freeOnly: false, form: null, afterWho: null };

// ───────────────────────── Helfer ─────────────────────────
function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } }
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const ts = (r) => Date.parse((r && r.updated_at) || 0) || 0;
const now = () => new Date().toISOString();

function list(kind) {
  const out = [];
  for (const r of items.values()) if (r.kind === kind && !r.data.deleted) out.push({ ...r.data, id: r.id });
  return out;
}
function get(id) {
  const r = id && items.get(id);
  return r && !r.data.deleted ? { ...r.data, id: r.id } : null;
}
function applyRow(row) {
  if (!row || !row.id) return false;
  const cur = items.get(row.id);
  if (cur && ts(cur) > ts(row)) return false;
  if (cur && JSON.stringify(cur.data) === JSON.stringify(row.data || {})) return false;
  items.set(row.id, { id: row.id, kind: row.kind, data: row.data || {}, updated_at: row.updated_at });
  return true;
}
function persistLocal() {
  if (backend && backend.mode === 'local') safeSet(LOCAL_KEY, JSON.stringify([...items.values()]));
}
async function save(kind, data, id) {
  id = id || data.id || uid();
  const clean = { ...data };
  delete clean.id;
  const row = { id, kind, data: clean, updated_at: now() };
  items.set(id, row);
  persistLocal();
  render();
  if (backend) await backend.upsert([row]);
  return id;
}
function remove(id) {
  const r = items.get(id);
  if (r) save(r.kind, { ...r.data, deleted: true }, id);
}

// Beziehungen
const people = () => list('person').sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
const owners = (actId) => list('owner').filter((o) => o.activityId === actId).map((o) => get(o.personId)).filter(Boolean);
const votesFor = (actId) => list('vote').filter((v) => v.activityId === actId && get(v.personId));
const shopFor = (actId) => list('shop').filter((s) => (s.activityIds || []).includes(actId));
const activities = () => list('activity').sort((a, b) =>
  (a.status === 'fix' ? 0 : 1) - (b.status === 'fix' ? 0 : 1) ||
  CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category) ||
  (a.title || '').localeCompare(b.title || ''));
const isMe = (p) => p && p.id === me;
const FREE = '<span class="free">Noch frei</span>';
const meP = () => get(me);

function safeColor(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#D8B567'; }
function initials(name) { return (name || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
function avatar(p, extra = '') {
  if (!p) return '';
  return `<span class="av ${extra}" style="background:${safeColor(p.color)}" title="${esc(p.name)}">${esc(initials(p.name))}</span>`;
}
function nameChip(p) {
  return p ? `<span class="who">${avatar(p, 'sm')}${esc(p.name)}${isMe(p) ? ' <em>(du)</em>' : ''}</span>` : '';
}
function actChip(a) {
  return a ? `<a class="chip link" href="#programm/${encodeURIComponent(a.id)}">${catIcon(a.category)}${esc(a.title)}</a>` : '';
}
function catIcon(cat) {
  const paths = {
    'Aktivität': '<path d="M12 3l2.4 5.6 6 .5-4.6 4 1.4 5.9L12 16l-5.2 3 1.4-5.9-4.6-4 6-.5z"/>',
    'Drink': '<path d="M6 4h12l-6 8zM12 12v7M8 20h8"/>',
    'Essen': '<path d="M5 3v8a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 1-3 4-3 7h3v11"/>',
    'Sonstiges': '<circle cx="12" cy="12" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>'
  };
  return `<svg class="ci" viewBox="0 0 24 24" aria-hidden="true">${paths[cat] || paths.Sonstiges}</svg>`;
}
const ICON = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>',
  file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z"/></svg>'
};
function timeKey(t) {
  const m = String(t || '').match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return 9999;
  let h = +m[1];
  if (h < 12) h += 24;
  return h * 60 + +m[2];
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2800);
}

// ───────────────────────── Speicher ─────────────────────────
function localBackend() {
  const ch = 'BroadcastChannel' in window ? new BroadcastChannel(LOCAL_KEY) : null;
  return {
    mode: 'local',
    async load() { try { return JSON.parse(safeGet(LOCAL_KEY) || '[]'); } catch { return []; } },
    async upsert(rows) { persistLocal(); if (ch) ch.postMessage(rows); },
    subscribe(cb) { if (ch) ch.onmessage = (e) => cb(e.data); }
  };
}
async function supabaseBackend(creds) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const sb = createClient(creds.url, creds.key);
  const api = {
    mode: 'online',
    async load() {
      const { data, error } = await sb.from(TABLE).select('id,kind,data,updated_at').eq('party', PARTY);
      if (error) throw error;
      return data || [];
    },
    async upsert(rows) {
      const { error } = await sb.from(TABLE).upsert(rows.map((r) => ({ ...r, party: PARTY })), { onConflict: 'party,id' });
      if (error) { console.error(error); toast('Speichern hat nicht geklappt – bist du online?'); }
    },
    subscribe(cb) {
      sb.channel('party-' + PARTY)
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'party=eq.' + PARTY },
          (p) => { if (p.new && p.new.id) cb([p.new]); })
        .subscribe();
      // Sicherheitsnetz, falls Realtime nicht aktiv ist
      setInterval(async () => { try { cb(await api.load()); } catch { /* offline */ } }, 15000);
    }
  };
  return api;
}

// ───────────────────────── Startdaten ─────────────────────────
function buildSeed() {
  const rows = [];
  const t = now();
  const add = (id, kind, data) => rows.push({ id, kind, data, updated_at: t });
  add('meta', 'meta', {
    title: 'Silvester 2026',
    kicker: '31.12.2026 · Silvester mat dene Beschten',
    welcome: 'E rouege a chiquen Owend mat Kollegen an Aktivitéiten',
    principleTitle: 'Alles ka sinn, mee néicht muss.',
    principle: 'Geplangt ass lo mol just d´Raclette, jideren kann seng Ideen eranschreiwen, sou hu mir een Iwwerbléck, a wëssen wat mir all musse kaafen.',
    countdownTo: '2027-01-01T00:00'
  });
  const A = (id, category, title, description, details, status = 'idee', when = '') =>
    add('a-' + id, 'activity', { category, title, description, details, status, when, createdAt: t });
  A('raclette', 'Essen', 'Raclette', 'Das Herzstück des Abends: lang, gemütlich, mit richtig gutem Käse.', 'Pro Person ca. 200–250 g Käse.\nDazu Pellkartoffeln, Gemüse, Schinken, Gurken und Silberzwiebeln.', 'fix', 'ab ca. 20:00');
  A('quiz', 'Aktivität', 'Die große Quizshow', '2 gegen 2 mit Quizmaster, Jokern und Pokal.', 'Runde 1: Jahresrückblick 2026\nRunde 2: Schätzen & Staunen\nRunde 3: Hit oder Niete (Song-Intros)\nRunde 4: Wer von uns …?\nFinale: Alles oder nichts – Punkte setzen\n\nJoker (je einmal pro Team): 50:50, Publikum, Telefon (30 Sekunden Sprachnachricht).\nGewinner bekommt den Pokal, Verlierer mixt die nächste Runde Drinks.', 'idee', 'nach dem Essen');
  A('kaese', 'Essen', 'Käse-Blindverkostung', 'Drei, vier Käse ohne Etikett probieren und einen Favoriten küren.', '', 'idee', 'beim Raclette');
  A('dessert', 'Essen', 'Dessert-Raclette', 'Banane, Schokolade und Marshmallows ins Pfännchen.', '', 'idee', 'nach dem Raclette');
  A('fotos', 'Aktivität', 'Mein 2026 in drei Fotos', 'Jede und jeder zeigt drei Handyfotos aus dem Jahr und erzählt die Geschichte dazu.', '', 'idee', 'auf der Couch');
  A('spiel', 'Aktivität', 'Gesellschaftsspiel', 'Gut zu fünft: Just One, Codenames, Wavelength oder Tabu.', 'Wer ein Spiel hat, trägt es beim Einkauf unter „Mitbringen“ ein.', 'idee', 'auf der Couch');
  A('giessen', 'Aktivität', 'Zinn- oder Wachsgießen', 'Formen gießen und mit maximal viel Fantasie deuten.', 'Bleigießen-Sets gibt es in der EU seit 2018 nicht mehr – Zinn oder Wachs funktionieren genauso.', 'idee', 'nach Mitternacht');
  A('wunderkerzen', 'Aktivität', 'Wunderkerzen-Foto', 'Mit Langzeitbelichtung „2027“ in die Luft schreiben.', 'Handy auf Nachtmodus oder Langzeitbelichtung, eine Person schreibt, eine fotografiert.', 'idee', 'Mitternacht');
  A('zeitkapsel', 'Aktivität', 'Zeitkapsel', 'Drei Prognosen für 2027 und einen Wunsch aufschreiben, nächstes Silvester öffnen.', '', 'idee', 'nach Mitternacht');
  A('dinner', 'Sonstiges', 'Dinner for One', 'Der Klassiker im Fernsehen, nebenbei.', '', 'idee', 'vor Mitternacht');
  A('hugo', 'Drink', 'Golden Hugo', 'Prickelnd, blumig – Alkohol schmeckt man kaum.', '2 cl Holunderblütensirup\n10 cl Prosecco oder Crémant\nSchuss Soda, Limettenscheibe, Minze\nGlasrand in Goldzucker tupfen', 'fix');
  A('kir', 'Drink', 'Kir Royal', 'Fruchtig und elegant, der Klassiker für den Toast.', '1–2 cl Crème de Cassis ins Glas, mit kaltem Sekt auffüllen.', 'idee', 'Mitternacht');
  A('pornstar', 'Drink', 'Pornstar Martini', 'Maracuja und Vanille – schmeckt mild, hat\'s aber in sich.', '4 cl Vanillewodka\n2 cl Maracujalikör\n2 cl Limettensaft\n1 cl Vanillesirup\n½ Maracuja\nAuf Eis shaken, kleiner Schluck Sekt daneben.', 'idee');
  A('cocoa', 'Drink', 'Midnight Cocoa', 'Heiße Schokolade mit Rum, cremig und warm.', '200 ml Milch + 30 g Zartbitterschokolade erhitzen\n2–3 cl brauner Rum oder Baileys\nSahne und goldene Streusel obendrauf', 'idee');
  A('punsch', 'Drink', 'Bratapfel-Punsch', 'Warm und würzig, ohne Alkohol – wer mag, gibt einen Schuss in die eigene Tasse.', '1 l naturtrüber Apfelsaft\n250 ml Orangensaft\n2 Zimtstangen, 3 Nelken, 1 Sternanis, 1 Vanilleschote\nApfelscheiben\nHeiß machen, nicht kochen. Reicht für ca. 6 Tassen.\nOptional: 2 cl Amaretto oder Calvados pro Tasse', 'fix');
  A('spritz', 'Drink', 'Glitzer-Spritz', 'Komplett ohne Alkohol.', '3 cl Granatapfelsaft\nmit alkoholfreiem Sekt auffüllen\nRosmarinzweig und Granatapfelkerne', 'fix');

  const S = (id, title, qty, acts, type = 'kaufen') =>
    add('s-' + id, 'shop', { title, qty, type, activityIds: acts.map((a) => 'a-' + a), buyerId: '', done: false, createdAt: t });
  S('kaese', 'Raclette-Käse', 'ca. 1,2 kg', ['raclette']);
  S('kartoffeln', 'Kleine Kartoffeln', '1,5 kg', ['raclette']);
  S('beilagen', 'Gurken, Silberzwiebeln, Schinken', '', ['raclette']);
  S('gemuese', 'Gemüse (Paprika, Pilze, Zucchini)', '', ['raclette']);
  S('baguette', 'Baguette', '2', ['raclette']);
  S('spezial', '3–4 besondere Käse', 'je 150 g', ['kaese']);
  S('dessert', 'Bananen, Schokolade, Marshmallows', '', ['dessert']);
  S('pokal', 'Kleiner Pokal', '1', ['quiz']);
  S('stifte', 'Zettel und Stifte', '', ['quiz', 'zeitkapsel']);
  S('giessset', 'Zinn- oder Wachsgieß-Set', '1', ['giessen']);
  S('schuessel', 'Schüssel und Löffel', '', ['giessen'], 'mitbringen');
  S('wunderkerzen', 'Wunderkerzen', '2 Packungen', ['wunderkerzen']);
  S('umschlaege', 'Briefumschläge', '5', ['zeitkapsel']);
  S('spiele', 'Gesellschaftsspiel(e)', '', ['spiel'], 'mitbringen');
  S('sekt', 'Sekt, Prosecco oder Crémant', '3 Flaschen', ['hugo', 'kir', 'pornstar']);
  S('holunder', 'Holunderblütensirup, Limetten, Minze', '', ['hugo']);
  S('cassis', 'Crème de Cassis', '1 Flasche', ['kir']);
  S('pornstar', 'Vanillewodka, Maracujalikör, Vanillesirup, Maracujas', '', ['pornstar']);
  S('kakao', 'Zartbitterschokolade, Milch, Sahne', '', ['cocoa']);
  S('rum', 'Brauner Rum oder Baileys', '1 Flasche', ['cocoa']);
  S('punsch', 'Apfelsaft, Orangensaft, Punsch-Gewürze', '', ['punsch']);
  S('amaretto', 'Amaretto oder Calvados', '1 Flasche', ['punsch']);
  S('spritz', 'Alkoholfreier Sekt, Granatapfel(saft), Rosmarin', '', ['spritz']);
  S('gold', 'Goldzucker / essbares Schimmerpulver', '', ['hugo', 'cocoa', 'spritz']);
  S('bierwein', 'Bier und trockener Weißwein', '', []);
  S('eis', 'Eiswürfel', '2 Beutel', ['pornstar']);

  const T = (id, time, title, note, act = '') => add('t-' + id, 'slot', { time, title, note, activityId: act ? 'a-' + act : '' });
  T('1', '19:00', 'Ankommen', 'Welcome-Drink in die Hand, Jacke weg, erstmal ankommen.', 'hugo');
  T('2', '20:00', 'Raclette', 'Lang und gemütlich.', 'raclette');
  T('3', '22:00', 'Freie Runde', 'Quizshow, ein Spiel oder einfach Couch. Entscheiden wir spontan.', 'quiz');
  T('4', '23:45', 'Gläser füllen', 'Sekt oder Alkoholfreies, Wunderkerzen bereitlegen.', 'kir');
  T('5', '00:00', 'Prost auf 2027', 'Anstoßen, umarmen, Wunderkerzen-Fotos.', 'wunderkerzen');
  T('6', 'danach', 'Ausklang', 'Gießen, Zeitkapsel, Dessert – oder einfach weiterquatschen.', 'giessen');
  return rows;
}

function getCreds() {
  if (CFG.supabaseUrl && CFG.supabaseAnonKey) return { url: CFG.supabaseUrl, key: CFG.supabaseAnonKey };
  return null;
}

// ───────────────────────── Ansichten ─────────────────────────
function viewStart() {
  const m = get('meta') || {};
  const p = meP();
  const acts = activities();
  const shop = list('shop');
  const ppl = people();
  const freeActs = acts.filter((a) => owners(a.id).length === 0);
  const freeShop = shop.filter((s) => !s.buyerId && !s.done);
  const myActs = p ? acts.filter((a) => owners(a.id).some(isMe)) : [];
  const myShop = p ? shop.filter((s) => s.buyerId === p.id) : [];

  return `
  <section class="hero">
    <svg class="spark s1" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z"/></svg>
    <svg class="spark s2" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z"/></svg>
    <svg class="spark s3" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z"/></svg>
    <div class="kicker">${esc(m.kicker)}</div>
    <h1>Willkommen zu<br><span class="gold">${esc(m.title || 'Silvester')}</span></h1>
    <p class="lead">Schön, dass du da bist${p ? ', ' + esc(p.name) : ''}! ${esc(m.welcome)}</p>
    <div id="countdown" class="countdown"></div>
    <div class="row gap">
      ${p ? '' : '<button class="btn primary" data-action="who">Wer bist du?</button>'}
      <button class="btn ghost" data-action="share">${ICON.share}Link teilen</button>
    </div>
  </section>

  <section class="card principle">
    <div class="row between"><h2 class="serif-i gold">${esc(m.principleTitle)}</h2>
      <button class="icon-btn" data-action="edit-meta" aria-label="Texte bearbeiten">${ICON.edit}</button></div>
    <p>${esc(m.principle)}</p>
  </section>

  <section class="stats">
    <a href="#leute" class="stat"><b>${ppl.length}</b><span>Leute dabei</span></a>
    <a href="#programm" class="stat"><b>${acts.length}</b><span>Programmpunkte</span></a>
    <a href="#einkauf" class="stat"><b>${freeShop.length}</b><span>Einkäufe ohne Person</span></a>
  </section>

  ${p ? `
  <section class="block">
    <h2>Deine Sachen</h2>
    ${myActs.length || myShop.length ? `
      ${myActs.length ? `<div class="sub">Du organisierst</div><div class="chips">${myActs.map(actChip).join('')}</div>` : ''}
      ${myShop.length ? `<div class="sub">Du kaufst / bringst mit</div><ul class="plain">${myShop.map((s) => `<li class="${s.done ? 'done' : ''}">${esc(s.title)}${s.qty ? ` <span class="muted">· ${esc(s.qty)}</span>` : ''}</li>`).join('')}</ul>` : ''}
    ` : '<p class="muted">Noch nichts übernommen. Schau unten, was noch offen ist.</p>'}
  </section>` : ''}

  <section class="block">
    <div class="row between wrap"><h2>Noch frei – wer mag?</h2>${freeActs.length + freeShop.length ? `<span class="free big">${freeActs.length + freeShop.length} offen</span>` : ''}</div>
    <p class="muted">${freeActs.length || freeShop.length
      ? `${freeActs.length} Programmpunkte und ${freeShop.length} Einkäufe hat noch niemand übernommen.`
      : 'Alles verteilt. Stark!'}</p>
    <div class="list">
      ${freeActs.slice(0, 4).map((a) => `
        <div class="li">
          <a class="li-main" href="#programm/${encodeURIComponent(a.id)}">${catIcon(a.category)}<span>${esc(a.title)}</span></a>
          <button class="btn small" data-action="toggle-owner" data-id="${esc(a.id)}">Übernehmen</button>
        </div>`).join('')}
      ${freeShop.slice(0, 4).map((s) => `
        <div class="li">
          <span class="li-main"><svg class="ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><span>${esc(s.title)}</span></span>
          <button class="btn small" data-action="claim-shop" data-id="${esc(s.id)}">Übernehmen</button>
        </div>`).join('')}
    </div>
    <div class="row gap wrap">
      ${freeActs.length > 4 ? `<button class="btn ghost small" data-action="show-free-acts">Alle ${freeActs.length} freien Programmpunkte</button>` : ''}
      ${freeShop.length > 4 ? `<button class="btn ghost small" data-action="show-free-shop">Alle ${freeShop.length} freien Einkäufe</button>` : ''}
    </div>
  </section>
  ${modeNote()}`;
}

function viewAblauf() {
  const slots = list('slot').sort((a, b) => timeKey(a.time) - timeKey(b.time));
  return `
  <header class="page-head">
    <div class="kicker">Grober Fahrplan</div>
    <h1>Der <span class="gold serif-i">Abend</span></h1>
    <p class="lead">Alle Zeiten sind Richtwerte, kein Programm. Tipp einen Punkt an, um ihn zu ändern.</p>
  </header>
  <ol class="timeline">
    ${slots.map((s) => {
      const a = get(s.activityId);
      return `<li>
        <button class="tl-btn" data-action="edit-slot" data-id="${esc(s.id)}">
          <span class="tl-time">${esc(s.time)}</span>
          <span class="tl-body"><b>${esc(s.title)}</b>${s.note ? `<span class="muted">${esc(s.note)}</span>` : ''}</span>
        </button>
        ${a ? `<div class="tl-link">${actChip(a)}</div>` : ''}
      </li>`;
    }).join('')}
  </ol>
  <button class="btn primary wide" data-action="add-slot">${ICON.plus}Zeitpunkt hinzufügen</button>
  ${modeNote()}`;
}

function viewProgramm() {
  const f = ui.filter;
  let acts = activities();
  if (f === 'vorschlag') acts = acts.filter((a) => a.status !== 'fix');
  else if (f === 'frei') acts = acts.filter((a) => owners(a.id).length === 0);
  else if (f !== 'alle') acts = acts.filter((a) => a.category === f);
  const filters = [['alle', 'Alle'], ['Aktivität', 'Aktivitäten'], ['Drink', 'Drinks'], ['Essen', 'Essen'], ['frei', 'Noch frei'], ['vorschlag', 'Nur Vorschläge']];
  return `
  <header class="page-head">
    <div class="kicker">Alles kann, nichts muss</div>
    <h1>Das <span class="gold serif-i">Programm</span></h1>
    <p class="lead">Aktivitäten, Drinks und Essen. Stimm ab, übernimm etwas oder schlag selbst was vor.</p>
  </header>
  <div class="filters" role="group" aria-label="Filter">
    ${filters.map(([v, l]) => `<button class="pill ${f === v ? 'on' : ''}" aria-pressed="${f === v}" data-action="filter" data-v="${v}">${l}</button>`).join('')}
  </div>
  <div class="btn-row">
    <button class="btn primary" data-action="add-activity">${ICON.plus}Vorschlag</button>
    <button class="btn ghost" data-action="recipe-pdf">${ICON.file}Rezept-PDF</button>
  </div>
  <button class="link-btn" data-action="recipe-text">oder Rezepttext einfügen</button>
  <div class="cards">
    ${acts.map(cardActivity).join('') || '<p class="muted">Hier ist noch nichts.</p>'}
  </div>
  ${modeNote()}`;
}

function voteSummary(actId) {
  const v = votesFor(actId);
  const c = (x) => v.filter((y) => y.value === x).length;
  if (!v.length) return '';
  return `<span>${c('gern')} gern · ${c('egal')} egal · ${c('nein')} lieber nicht</span>`;
}
function cardActivity(a) {
  const own = owners(a.id);
  const shop = shopFor(a.id);
  const done = shop.filter((s) => s.done).length;
  const by = get(a.proposedBy);
  return `
  <a class="card act" href="#programm/${encodeURIComponent(a.id)}">
    <div class="row between">
      <span class="tag">${catIcon(a.category)}${esc(a.category)}</span>
      <span class="badge ${a.status === 'fix' ? 'fix' : ''}">${a.status === 'fix' ? 'Fix dabei' : 'Vorschlag'}</span>
    </div>
    <h3>${esc(a.title)}</h3>
    ${a.description ? `<p>${esc(a.description)}</p>` : ''}
    <div class="meta">
      ${own.length ? `<span class="avs">${own.map((p) => avatar(p, 'sm')).join('')}<span>${own.map((p) => esc(p.name)).join(', ')}</span></span>` : '<span class="free">Noch frei · sucht jemanden</span>'}
      ${shop.length ? `<span>${done}/${shop.length} besorgt</span>` : ''}
      ${voteSummary(a.id)}
      ${by ? `<span class="muted">Idee von ${esc(by.name)}</span>` : ''}
    </div>
  </a>`;
}

function shopRow(s, opts = {}) {
  const buyer = get(s.buyerId);
  const acts = (s.activityIds || []).map(get).filter(Boolean).filter((a) => a.id !== opts.hideAct);
  const xBtn = opts.removeFrom !== undefined
    ? `<button class="icon-btn x-btn" data-action="remove-shop" data-id="${esc(s.id)}" data-act="${esc(opts.removeFrom || '')}" aria-label="${esc(s.title)} entfernen" title="Entfernen">${ICON.x}</button>`
    : '';
  return `
  <div class="shop ${s.done ? 'done' : ''} ${xBtn ? 'with-x' : ''}">
    <button class="check ${s.done ? 'on' : ''}" aria-pressed="${!!s.done}" aria-label="${esc(s.title)} erledigt" data-action="toggle-done" data-id="${esc(s.id)}">${ICON.check}</button>
    <div class="shop-main">
      <button class="shop-title" data-action="edit-shop" data-id="${esc(s.id)}">${esc(s.title)}${s.qty ? ` <span class="muted">· ${esc(s.qty)}</span>` : ''}${s.type === 'mitbringen' ? ' <span class="tag mini">Mitbringen</span>' : ''}</button>
      ${!buyer && !s.done ? FREE : ''}
      ${acts.length ? `<div class="chips">${acts.map(actChip).join('')}</div>` : ''}
      ${s.note ? `<div class="muted small">${esc(s.note)}</div>` : ''}
    </div>
    <div class="shop-who">
      ${buyer ? `<button class="who-btn" data-action="${isMe(buyer) ? 'unclaim-shop' : 'edit-shop'}" data-id="${esc(s.id)}" title="${isMe(buyer) ? 'Antippen: doch nicht' : 'Ändern'}">${avatar(buyer, 'sm')}<span>${isMe(buyer) ? 'Du' : esc(buyer.name)}<small>${s.type === 'mitbringen' ? (isMe(buyer) ? 'bringst mit' : 'bringt mit') : (isMe(buyer) ? 'kaufst' : 'kauft')}</small></span></button>`
        : s.done ? '' : `<button class="btn small" data-action="claim-shop" data-id="${esc(s.id)}">Übernehmen</button>`}
    </div>
    ${xBtn}
  </div>`;
}

function viewEinkauf() {
  let shop = list('shop').sort((a, b) => (a.done - b.done) || (a.title || '').localeCompare(b.title || ''));
  const total = shop.length;
  const doneN = shop.filter((s) => s.done).length;
  const freeN = shop.filter((s) => !s.buyerId && !s.done).length;
  if (ui.openOnly) shop = shop.filter((s) => !s.done);
  if (ui.freeOnly) shop = shop.filter((s) => !s.done && !get(s.buyerId));
  let groups = [];
  if (ui.group === 'programm') {
    const seen = new Set();
    for (const a of activities()) {
      const its = shop.filter((s) => !seen.has(s.id) && (s.activityIds || []).includes(a.id));
      its.forEach((s) => seen.add(s.id));
      if (its.length) groups.push({ head: actChip(a), items: its, hide: a.id });
    }
    const rest = shop.filter((s) => !seen.has(s.id));
    if (rest.length) groups.push({ head: '<span class="chip">Allgemein</span>', items: rest });
  } else {
    const free = shop.filter((s) => !get(s.buyerId));
    if (free.length) groups.push({ head: '<span class="free big">Noch frei – niemand zuständig</span>', items: free });
    for (const p of people()) {
      const its = shop.filter((s) => s.buyerId === p.id);
      if (its.length) groups.push({ head: nameChip(p), items: its });
    }
  }
  return `
  <header class="page-head">
    <div class="kicker">${doneN} von ${total} erledigt · ${freeN} noch frei</div>
    <h1>Einkauf &amp; <span class="gold serif-i">Mitbringen</span></h1>
    <p class="lead">Jede Sache kann zu einem oder mehreren Programmpunkten gehören. Bei allem mit „Noch frei“ kannst du auf „Übernehmen“ tippen.</p>
  </header>
  <div class="filters" role="group" aria-label="Sortierung">
    <button class="pill ${ui.group === 'programm' ? 'on' : ''}" aria-pressed="${ui.group === 'programm'}" data-action="group" data-v="programm">Nach Programm</button>
    <button class="pill ${ui.group === 'person' ? 'on' : ''}" aria-pressed="${ui.group === 'person'}" data-action="group" data-v="person">Nach Person</button>
    <button class="pill ${ui.freeOnly ? 'on' : ''}" aria-pressed="${ui.freeOnly}" data-action="free-only">Nur noch frei</button>
    <button class="pill ${ui.openOnly ? 'on' : ''}" aria-pressed="${ui.openOnly}" data-action="open-only">Nicht abgehakt</button>
  </div>
  <button class="btn primary wide" data-action="add-shop">${ICON.plus}Sache hinzufügen</button>
  ${groups.map((g) => `<section class="group"><div class="group-head">${g.head}</div>${g.items.map((s) => shopRow(s, { hideAct: g.hide, removeFrom: '' })).join('')}</section>`).join('') || '<p class="muted">Nichts mehr offen.</p>'}
  ${modeNote()}`;
}

function viewLeute() {
  const ppl = people();
  const acts = activities();
  const shop = list('shop');
  return `
  <header class="page-head">
    <div class="kicker">${ppl.length} Leute</div>
    <h1>Wer macht <span class="gold serif-i">was?</span></h1>
    <p class="lead">Alle auf einen Blick: wer was organisiert und wer was besorgt.</p>
  </header>
  <div class="cards">
    ${ppl.map((p) => {
      const mine = acts.filter((a) => owners(a.id).some((o) => o.id === p.id));
      const buys = shop.filter((s) => s.buyerId === p.id);
      return `
      <div class="card person">
        <div class="row between">
          <div class="row gap-s">${avatar(p, 'lg')}<div><h3>${esc(p.name)}${isMe(p) ? ' <em class="muted">(du)</em>' : ''}</h3>
            <div class="muted small">${p.status === 'vielleicht' ? 'Vielleicht dabei' : 'Dabei'}${p.note ? ' · ' + esc(p.note) : ''}</div></div></div>
          <button class="icon-btn" data-action="edit-person" data-id="${esc(p.id)}" aria-label="${esc(p.name)} bearbeiten">${ICON.edit}</button>
        </div>
        ${mine.length ? `<div class="sub">Organisiert</div><div class="chips">${mine.map(actChip).join('')}</div>` : ''}
        ${buys.length ? `<div class="sub">Kauft / bringt mit</div><ul class="plain">${buys.map((s) => `<li class="${s.done ? 'done' : ''}">${esc(s.title)}${(s.activityIds || []).map(get).filter(Boolean).map((a) => ` <a class="mini-link" href="#programm/${encodeURIComponent(a.id)}">${esc(a.title)}</a>`).join('')}</li>`).join('')}</ul>` : ''}
        ${!mine.length && !buys.length ? '<p class="muted small">Noch nichts übernommen.</p>' : ''}
        ${isMe(p) ? '' : `<button class="btn ghost small" data-action="be-me" data-id="${esc(p.id)}">Das bin ich</button>`}
      </div>`;
    }).join('') || '<p class="muted">Noch niemand eingetragen.</p>'}
  </div>
  <button class="btn primary wide" data-action="add-person">${ICON.plus}Person hinzufügen</button>
  ${modeNote()}`;
}

function modeNote() {
  if (loadFailed) return '<p class="mode warn">Die gemeinsamen Daten konnten nicht geladen werden. Prüf die Supabase-Daten in config.js.</p>';
  if (backend && backend.mode === 'local') return '<p class="mode">Demo-Modus: Änderungen werden nur auf diesem Gerät gespeichert. Für gemeinsames Planen Supabase in config.js eintragen.</p>';
  return '<p class="mode">Live: Änderungen sehen alle sofort.</p>';
}

// ───────────────────────── Detail-Ansicht ─────────────────────────
function renderDetail(a) {
  const el = $('#detail');
  if (!a) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; syncLock(); } return; }
  const body = el.querySelector('.sheet-body');
  const scroll = body ? body.scrollTop : 0;
  const own = owners(a.id);
  const iOwn = own.some(isMe);
  const votes = votesFor(a.id);
  const myVote = votes.find((v) => v.personId === me);
  const shop = shopFor(a.id);
  const by = get(a.proposedBy);
  const slot = list('slot').find((s) => s.activityId === a.id);
  const vb = (val, label) => `<button class="pill ${myVote && myVote.value === val ? 'on' : ''}" aria-pressed="${!!(myVote && myVote.value === val)}" data-action="vote" data-id="${esc(a.id)}" data-v="${val}">${label}</button>`;
  const voters = (val) => votes.filter((v) => v.value === val).map((v) => get(v.personId)).filter(Boolean);
  el.innerHTML = `
  <div class="sheet-backdrop" data-action="close-detail"></div>
  <article class="sheet" role="dialog" aria-modal="true" aria-label="${esc(a.title)}">
    <div class="sheet-head">
      <span class="tag">${catIcon(a.category)}${esc(a.category)}</span>
      <button class="icon-btn" data-action="close-detail" aria-label="Schließen">${ICON.x}</button>
    </div>
    <div class="sheet-body">
      <h2 class="big">${esc(a.title)}</h2>
      <div class="row gap wrap">
        <span class="badge ${a.status === 'fix' ? 'fix' : ''}">${a.status === 'fix' ? 'Fix dabei' : 'Vorschlag'}</span>
        ${a.when ? `<span class="muted">${esc(a.when)}</span>` : ''}
        ${slot ? `<a class="mini-link" href="#ablauf">im Ablauf: ${esc(slot.time)}</a>` : ''}
        ${by ? `<span class="muted">Idee von ${esc(by.name)}</span>` : ''}
      </div>
      ${a.description ? `<p class="lead">${esc(a.description)}</p>` : ''}
      ${a.details ? `<div class="details">${esc(a.details)}</div>` : ''}

      <h3 class="sec">Wer organisiert?</h3>
      <div class="row between wrap gap">
        <div class="avs">${own.length ? own.map(nameChip).join('') : FREE}</div>
        <button class="btn ${iOwn ? 'ghost' : 'primary'} small" data-action="toggle-owner" data-id="${esc(a.id)}">${iOwn ? 'Doch nicht' : 'Ich übernehme das'}</button>
      </div>

      <h3 class="sec">Lust drauf?</h3>
      <div class="filters">${vb('gern', 'Gern')}${vb('egal', 'Egal')}${vb('nein', 'Lieber nicht')}</div>
      ${votes.length ? `<div class="votes">
        ${[['gern', 'Gern'], ['egal', 'Egal'], ['nein', 'Lieber nicht']].map(([v, l]) => voters(v).length ? `<div><span class="muted">${l}:</span> ${voters(v).map((p) => esc(p.name)).join(', ')}</div>` : '').join('')}
      </div>` : ''}

      <h3 class="sec">Einkauf &amp; Mitbringen <span class="muted">(${shop.filter((s) => s.done).length}/${shop.length})</span></h3>
      ${shop.map((s) => shopRow(s, { hideAct: a.id, removeFrom: a.id })).join('') || '<p class="muted">Dafür muss nichts besorgt werden – oder es fehlt noch was?</p>'}
      <button class="btn ghost wide" data-action="add-shop" data-act="${esc(a.id)}">${ICON.plus}Sache dafür hinzufügen</button>
    </div>
    <div class="sheet-foot">
      <button class="btn ghost" data-action="toggle-status" data-id="${esc(a.id)}">${a.status === 'fix' ? 'Zurück zu Vorschlag' : 'Als fix markieren'}</button>
      <button class="btn primary" data-action="edit-activity" data-id="${esc(a.id)}">${ICON.edit}Bearbeiten</button>
    </div>
  </article>`;
  const fresh = el.hidden || el.dataset.id !== a.id;
  el.dataset.id = a.id;
  el.hidden = false;
  syncLock();
  const nb = el.querySelector('.sheet-body');
  if (nb) nb.scrollTop = fresh ? 0 : scroll;
}

// ───────────────────────── Formulare ─────────────────────────
function fieldHtml(fd, val) {
  const id = 'f-' + fd.name;
  const ph = fd.placeholder ? ` placeholder="${esc(fd.placeholder)}"` : '';
  if (fd.type === 'textarea') return `<label class="field" for="${id}"><span>${esc(fd.label)}</span><textarea id="${id}" name="${fd.name}" rows="${fd.rows || 3}"${ph}>${esc(val)}</textarea></label>`;
  if (fd.type === 'select') return `<label class="field" for="${id}"><span>${esc(fd.label)}</span><select id="${id}" name="${fd.name}">${fd.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val ?? '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  if (fd.type === 'multi') {
    const sel = new Set(val || []);
    return `<fieldset class="field"><legend>${esc(fd.label)}</legend><div class="multi">${fd.options.map((o) => `<label class="opt"><input type="checkbox" name="${fd.name}" value="${esc(o.value)}" ${sel.has(o.value) ? 'checked' : ''}><span>${esc(o.label)}</span></label>`).join('') || '<span class="muted">Noch keine Programmpunkte.</span>'}</div></fieldset>`;
  }
  const type = fd.type === 'datetime' ? 'datetime-local' : 'text';
  return `<label class="field" for="${id}"><span>${esc(fd.label)}</span><input id="${id}" type="${type}" name="${fd.name}" value="${esc(val)}"${ph}${fd.required ? ' required' : ''}></label>`;
}
function readForm(form, fields) {
  const out = {};
  for (const fd of fields) {
    if (fd.type === 'multi') out[fd.name] = [...form.querySelectorAll(`input[name="${fd.name}"]:checked`)].map((i) => i.value);
    else out[fd.name] = form.elements[fd.name].value.trim();
  }
  return out;
}
function openForm({ title, fields, values = {}, onSave, onDelete, saveLabel = 'Speichern', intro = '' }) {
  const f = $('#form');
  f.innerHTML = `
  <div class="sheet-backdrop" data-action="close-form"></div>
  <form class="sheet" novalidate role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-action="close-form" aria-label="Schließen">${ICON.x}</button></div>
    <div class="sheet-body">${intro}${fields.map((fd) => fieldHtml(fd, values[fd.name])).join('')}</div>
    <div class="sheet-foot">
      ${onDelete ? '<button type="button" class="btn ghost danger" data-action="form-delete">Löschen</button>' : '<span></span>'}
      <button type="submit" class="btn primary">${esc(saveLabel)}</button>
    </div>
  </form>`;
  f.hidden = false;
  syncLock();
  ui.form = { onDelete };
  const form = f.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const vals = readForm(form, fields);
    const missing = fields.find((fd) => fd.required && !vals[fd.name]);
    if (missing) { toast(`Bitte „${missing.label}“ ausfüllen`); form.elements[missing.name].focus(); return; }
    closeForm();
    onSave(vals);
  });
}
function closeForm() { const f = $('#form'); f.hidden = true; f.innerHTML = ''; ui.form = null; syncLock(); }
function syncLock() { document.body.classList.toggle('locked', !$('#form').hidden || !$('#detail').hidden); }

const actOptions = () => activities().map((a) => ({ value: a.id, label: `${a.title} (${a.category})` }));
const personOptions = (empty) => [{ value: '', label: empty }, ...people().map((p) => ({ value: p.id, label: p.name }))];

function formActivity(a) {
  openForm({
    title: a ? 'Programmpunkt bearbeiten' : 'Neuer Vorschlag',
    values: a || { category: 'Aktivität', status: 'idee' },
    fields: [
      { name: 'title', label: 'Titel', required: true, placeholder: 'z. B. Zinngießen' },
      { name: 'category', label: 'Art', type: 'select', options: CATS.map((c) => ({ value: c, label: c })) },
      { name: 'status', label: 'Status', type: 'select', options: [{ value: 'idee', label: 'Vorschlag' }, { value: 'fix', label: 'Fix dabei' }] },
      { name: 'when', label: 'Wann ungefähr?', placeholder: 'z. B. nach dem Essen' },
      { name: 'description', label: 'Kurzbeschreibung', type: 'textarea', rows: 2 },
      { name: 'details', label: 'Details, Regeln oder Rezept', type: 'textarea', rows: 5 }
    ],
    onSave: async (v) => {
      const id = await save('activity', a ? { ...a, ...v } : { ...v, proposedBy: me || '', createdAt: now() });
      if (!a) location.hash = '#programm/' + encodeURIComponent(id);
    },
    onDelete: a ? () => { if (confirm(`„${a.title}“ wirklich löschen?`)) { remove(a.id); location.hash = '#programm'; } } : null
  });
}
function formShop(s, preAct) {
  openForm({
    title: s ? 'Sache bearbeiten' : 'Neue Sache',
    values: s || { type: 'kaufen', activityIds: preAct ? [preAct] : [], buyerId: '' },
    fields: [
      { name: 'title', label: 'Was?', required: true, placeholder: 'z. B. Zinn zum Gießen' },
      { name: 'qty', label: 'Menge', placeholder: 'z. B. 2 Packungen' },
      { name: 'type', label: 'Art', type: 'select', options: [{ value: 'kaufen', label: 'Muss gekauft werden' }, { value: 'mitbringen', label: 'Hat jemand, wird mitgebracht' }] },
      { name: 'buyerId', label: 'Wer kümmert sich?', type: 'select', options: personOptions('Noch niemand') },
      { name: 'activityIds', label: 'Gehört zu', type: 'multi', options: actOptions() },
      { name: 'note', label: 'Notiz', placeholder: 'z. B. gibt’s im Bastelladen' }
    ],
    onSave: (v) => save('shop', s ? { ...s, ...v } : { ...v, done: false, createdAt: now() }),
    onDelete: s ? () => { if (confirm(`„${s.title}“ löschen?`)) remove(s.id); } : null
  });
}
function formSlot(s) {
  openForm({
    title: s ? 'Zeitpunkt bearbeiten' : 'Neuer Zeitpunkt',
    values: s || {},
    fields: [
      { name: 'time', label: 'Uhrzeit', required: true, placeholder: 'z. B. 21:30 oder „danach“' },
      { name: 'title', label: 'Was passiert?', required: true },
      { name: 'note', label: 'Notiz', type: 'textarea', rows: 2 },
      { name: 'activityId', label: 'Verknüpfter Programmpunkt', type: 'select', options: [{ value: '', label: 'Keiner' }, ...actOptions()] }
    ],
    onSave: (v) => save('slot', s ? { ...s, ...v } : v),
    onDelete: s ? () => { if (confirm('Diesen Zeitpunkt löschen?')) remove(s.id); } : null
  });
}
function formPerson(p) {
  openForm({
    title: p ? 'Person bearbeiten' : 'Person hinzufügen',
    values: p || { status: 'dabei' },
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'status', label: 'Kommt', type: 'select', options: [{ value: 'dabei', label: 'Ja, dabei' }, { value: 'vielleicht', label: 'Vielleicht' }] },
      { name: 'note', label: 'Notiz', placeholder: 'z. B. kommt erst ab 21 Uhr, isst vegetarisch' }
    ],
    onSave: (v) => save('person', p ? { ...p, ...v } : { ...v, color: COLORS[people().length % COLORS.length], createdAt: now() }),
    onDelete: p ? () => {
      if (!confirm(`${p.name} entfernen? Übernommene Sachen werden wieder frei.`)) return;
      list('owner').filter((o) => o.personId === p.id).forEach((o) => remove(o.id));
      list('shop').filter((s) => s.buyerId === p.id).forEach((s) => save('shop', { ...s, buyerId: '' }));
      remove(p.id);
      if (p.id === me) { me = null; safeSet(ME_KEY, ''); }
    } : null
  });
}
function formMeta() {
  const m = get('meta') || {};
  openForm({
    title: 'Texte bearbeiten',
    values: m,
    fields: [
      { name: 'title', label: 'Titel', required: true },
      { name: 'kicker', label: 'Zeile über dem Titel' },
      { name: 'welcome', label: 'Begrüßung', type: 'textarea', rows: 3 },
      { name: 'principleTitle', label: 'Grundprinzip – Überschrift' },
      { name: 'principle', label: 'Grundprinzip – Text', type: 'textarea', rows: 4 },
      { name: 'countdownTo', label: 'Countdown bis', type: 'datetime' }
    ],
    onSave: (v) => save('meta', { ...m, ...v }, 'meta')
  });
}
function openWho(after) {
  ui.afterWho = after || null;
  const ppl = people();
  openForm({
    title: 'Wer bist du?',
    saveLabel: 'Los geht’s',
    intro: `<p class="muted">Damit alle sehen, wer was übernimmt. Gespeichert wird nur dein Name.</p>
      ${ppl.length ? `<div class="pick">${ppl.map((p) => `<button type="button" class="pick-btn" data-action="pick-me" data-id="${esc(p.id)}">${avatar(p)}<span>${esc(p.name)}</span></button>`).join('')}</div><div class="sub">Oder neu hier:</div>` : ''}`,
    fields: [{ name: 'name', label: 'Dein Name', placeholder: 'z. B. Paula' }],
    onSave: async (v) => {
      if (!v.name) { toast('Bitte Namen eingeben oder oben antippen'); openWho(ui.afterWho); return; }
      const existing = people().find((p) => p.name.toLowerCase() === v.name.toLowerCase());
      const id = existing ? existing.id : await save('person', { name: v.name, status: 'dabei', color: COLORS[people().length % COLORS.length], createdAt: now() });
      setMe(id);
    }
  });
}
function setMe(id) {
  me = id;
  safeSet(ME_KEY, id);
  const p = get(id);
  toast(p ? `Hallo ${p.name}!` : 'Gespeichert');
  render();
  const fn = ui.afterWho;
  ui.afterWho = null;
  if (fn) fn();
}
function requireMe(fn) { if (meP()) fn(); else openWho(fn); }

// ───────────────────────── Rezept aus PDF ─────────────────────────
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
let pdfjsPromise = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = PDFJS + 'pdf.min.js';
      sc.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      sc.onerror = () => { pdfjsPromise = null; reject(new Error('pdf.js nicht geladen')); };
      document.head.appendChild(sc);
    });
  }
  return pdfjsPromise;
}
async function pdfToLines(file) {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5];
      const h = Math.abs(it.transform[3]) || it.height || 0;
      let r = rows.find((row) => Math.abs(row.y - y) <= Math.max(2, h * 0.3));
      if (!r) { r = { y, parts: [], h: 0 }; rows.push(r); }
      r.parts.push({ x: it.transform[4], w: it.width || 0, s: it.str });
      r.h = Math.max(r.h, h);
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      let text = '';
      let end = null;
      for (const pt of r.parts) {
        if (end !== null && pt.x - end > 1.5 && !text.endsWith(' ') && !pt.s.startsWith(' ')) text += ' ';
        text += pt.s;
        end = pt.x + pt.w;
      }
      text = text.replace(/\s+/g, ' ').trim();
      if (text) lines.push({ text, h: r.h });
    }
  }
  return lines;
}

const UNIT = '(?:cl|ml|dl|l|g|gr|kg|el|tl|essl[öo]ffel|teel[öo]ffel|prisen?|stk|st[üu]ck|scheiben?|zweige?|spritzer|schuss|dash(?:es)?|oz|tassen?|becher|gl[äa]s(?:er)?|flaschen?|dosen?|pck|p[äa]ckchen|packung(?:en)?|handvoll|bl[äa]tt(?:er)?|bund|msp|cm|kugeln?|würfel)';
const QTY = '(?:ca\\.\\s*)?(?:\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔⅛])(?:\\s*(?:[-–/]|bis)\\s*(?:\\d+(?:[.,]\\d+)?|[½¼¾]))?(?:\\s*[½¼¾])?';
const RE_QTY_FIRST = new RegExp('^(' + QTY + '\\s*(?:' + UNIT + '\\.?)?)\\s+(.{2,})$', 'i');
const RE_QTY_LAST = new RegExp('^(.{2,}?)[\\s:,–-]+(' + QTY + '\\s*(?:' + UNIT + '\\.?)?)$', 'i');
const RE_UNIT_WORD = /^((?:eine?n?\s+)?(?:prise|schuss|spritzer|handvoll|zweig|scheibe|dash)\.?)\s+(.{2,})$/i;
const RE_ING_HEAD = /^(zutaten|zuetaten|ingredien(?:ts?|ten)|du brauchst|was du brauchst|f[üu]r \d+\s*(?:gl[äa]s|portion|person|drink|cocktail)|fir \d+)\b/i;
const RE_STEP_HEAD = /^(zubereitung|anleitung|so geht'?s|so wird'?s gemacht|schritte?|preparation|method|instructions|directions|virbereedung|zoubereedung|preparatioun)\b/i;
const RE_BULLET = /^[•·▪◦●○■□✓✔*\-–]\s*/;

function parseIngredient(line) {
  let m = line.match(RE_QTY_FIRST);
  if (m) return { qty: m[1].trim(), name: m[2].trim() };
  m = line.match(RE_UNIT_WORD);
  if (m) return { qty: m[1].trim(), name: m[2].trim() };
  m = line.match(RE_QTY_LAST);
  if (m && m[1].length < 50) return { qty: m[2].trim(), name: m[1].trim() };
  return { qty: '', name: line.trim() };
}
function looksLikeIngredient(t) {
  return t.length <= 70 && (RE_QTY_FIRST.test(t) || RE_UNIT_WORD.test(t) || RE_QTY_LAST.test(t));
}
function parseRecipe(lines, fallbackTitle) {
  const L = lines.map((l) => ({ text: l.text.replace(RE_BULLET, '').trim(), h: l.h || 0, bullet: RE_BULLET.test(l.text) })).filter((l) => l.text);
  let ti = 0;
  const head = L.slice(0, 8);
  const maxH = Math.max(0, ...head.map((l) => l.h));
  if (maxH > 0) ti = head.findIndex((l) => l.h === maxH && !RE_ING_HEAD.test(l.text) && !RE_STEP_HEAD.test(l.text));
  if (ti < 0) ti = 0;
  let title = L[ti] ? L[ti].text : '';
  if (!title || title.length > 80 || RE_ING_HEAD.test(title) || looksLikeIngredient(title)) { title = fallbackTitle || 'Neues Rezept'; ti = -1; }
  const intro = [], ingredients = [], steps = [], serves = [];
  let mode = 'intro';
  let lastWasIng = false;
  L.forEach((l, i) => {
    if (i === ti) return;
    const t = l.text;
    if (/^(f[üu]r|fir|for|ergibt|reicht f[üu]r|portionen?|serves|makes)\b/i.test(t) && t.length < 40 && !RE_ING_HEAD.test(t.replace(/:$/, '') + ' x')) { serves.push(t); return; }
    const wasIng = lastWasIng;
    lastWasIng = false;
    if (RE_ING_HEAD.test(t) && t.length < 60) { mode = 'ing'; return; }
    if (RE_STEP_HEAD.test(t) && t.length < 60) { mode = 'step'; return; }
    if (mode === 'ing') {
      if (t.length > 90 && !looksLikeIngredient(t)) { mode = 'step'; steps.push(t); }
      else ingredients.push(t);
      return;
    }
    if (mode === 'intro' && looksLikeIngredient(t)) { ingredients.push(t); lastWasIng = true; return; }
    if (mode === 'intro' && wasIng && t.length < 45 && !/[.!?:]$/.test(t)) { ingredients.push(t); lastWasIng = true; return; }
    if (mode === 'intro' && ingredients.length && (/[.!]$/.test(t) || t.length > 60)) { mode = 'step'; }
    if (mode === 'step' || /^\d+[.)]\s+\S/.test(t)) {
      const clean = t.replace(/^\d+[.)]\s+/, '');
      const prev = steps[steps.length - 1];
      if (prev && !/^\d+[.)]\s/.test(t) && /^[a-zäöüß]/.test(clean)) steps[steps.length - 1] = prev + ' ' + clean;
      else steps.push(clean);
      mode = mode === 'intro' ? 'step' : mode;
      return;
    }
    intro.push(t);
  });
  const ings = ingredients.map(parseIngredient).filter((x) => x.name);
  const all = lines.map((l) => l.text).join(' ').toLowerCase();
  const isDrink = /\b(\d+\s*cl|cocktail|drink|punsch|glas|shaker|shaken|eisw[üu]rfel|sekt|prosecco|crémant|rum|wodka|vodka|gin|likör|sirup|aperitif|spritz|mocktail)\b/.test(all);
  const description = [intro.join(' '), serves.join(', ')].filter(Boolean).join(' · ').slice(0, 220);
  const details = [
    ings.length ? (ings.map((x) => (x.qty ? x.qty + ' ' : '') + x.name).join('\n')) : '',
    steps.length ? steps.map((s, i) => `${i + 1}. ${s}`).join('\n') : ''
  ].filter(Boolean).join('\n\n');
  return { title, category: isDrink ? 'Drink' : 'Essen', description, details, ings };
}

function pickRecipeFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'application/pdf,.pdf,text/plain,.txt';
  inp.addEventListener('change', async () => {
    const file = inp.files && inp.files[0];
    if (!file) return;
    const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    try {
      let lines;
      if (/\.txt$/i.test(file.name) || file.type === 'text/plain') {
        lines = (await file.text()).split(/\r?\n/).map((text) => ({ text, h: 0 }));
      } else {
        toast('Lese das Rezept …');
        lines = await pdfToLines(file);
      }
      if (!lines.some((l) => l.text.trim())) {
        toast('In der PDF ist kein lesbarer Text – wohl ein Scan.');
        formRecipeText('In dieser PDF steckt kein Text (vermutlich ein Foto oder Scan). Kopier oder tipp das Rezept hier rein:');
        return;
      }
      reviewRecipe(parseRecipe(lines, base), file.name);
    } catch (e) {
      console.error(e);
      toast('Die PDF konnte nicht gelesen werden.');
      formRecipeText('Die PDF konnte nicht gelesen werden. Du kannst den Rezepttext hier einfügen:');
    }
  });
  inp.click();
}
function formRecipeText(hint) {
  openForm({
    title: 'Rezepttext einfügen',
    saveLabel: 'Weiter',
    intro: `<p class="muted">${esc(hint || 'Rezept aus einer Webseite, Nachricht oder Notiz hier reinkopieren. Am besten mit Name in der ersten Zeile.')}</p>`,
    fields: [{ name: 'text', label: 'Rezept', type: 'textarea', rows: 10, required: true, placeholder: 'Pornstar Martini\n\nZutaten\n4 cl Vanillewodka\n2 cl Maracujalikör\n…\n\nZubereitung\n1. Alles auf Eis shaken …' }],
    onSave: (v) => reviewRecipe(parseRecipe(v.text.split(/\r?\n/).map((text) => ({ text, h: 0 })), ''), '')
  });
}
function reviewRecipe(r, source) {
  const opts = r.ings.map((x, i) => ({ value: String(i), label: (x.qty ? x.qty + ' ' : '') + x.name }));
  const skip = /^(wasser|leitungswasser|eis|eisw[üu]rfel|crushed ice|salz|pfeffer)$/i;
  openForm({
    title: 'Rezept prüfen',
    saveLabel: 'Ins Programm übernehmen',
    intro: `<p class="muted">${source ? `Aus „${esc(source)}“ erkannt. ` : ''}Schau kurz drüber und korrigier, was nicht passt.${r.ings.length ? '' : ' Zutaten habe ich keine sicher erkannt – du kannst sie unten im Feld „Details“ ergänzen und später auf die Einkaufsliste setzen.'}</p>`,
    values: {
      title: r.title, category: r.category, status: 'idee', when: '',
      description: r.description, details: r.details,
      shop: r.ings.map((x, i) => String(i)).filter((i) => !skip.test(r.ings[+i].name))
    },
    fields: [
      { name: 'title', label: 'Name', required: true },
      { name: 'category', label: 'Art', type: 'select', options: CATS.map((c) => ({ value: c, label: c })) },
      { name: 'status', label: 'Status', type: 'select', options: [{ value: 'idee', label: 'Vorschlag' }, { value: 'fix', label: 'Fix dabei' }] },
      { name: 'when', label: 'Wann ungefähr?', placeholder: 'z. B. Mitternacht' },
      { name: 'description', label: 'Kurzbeschreibung', type: 'textarea', rows: 2 },
      { name: 'details', label: 'Zutaten und Zubereitung', type: 'textarea', rows: 8 },
      ...(opts.length ? [{ name: 'shop', label: 'Auf die Einkaufsliste setzen', type: 'multi', options: opts }] : [])
    ],
    onSave: async (v) => {
      const { shop: picked = [], ...act } = v;
      const id = await save('activity', { ...act, proposedBy: me || '', createdAt: now() });
      let added = 0, linked = 0;
      for (const i of picked) {
        const ing = r.ings[+i];
        if (!ing) continue;
        const existing = list('shop').find((s) => (s.title || '').trim().toLowerCase() === ing.name.toLowerCase());
        if (existing) {
          if (!(existing.activityIds || []).includes(id)) { await save('shop', { ...existing, activityIds: [...(existing.activityIds || []), id] }); linked++; }
        } else {
          await save('shop', { title: ing.name, qty: ing.qty, type: 'kaufen', activityIds: [id], buyerId: '', done: false, createdAt: now() });
          added++;
        }
      }
      toast(`${act.title} ist drin${added ? ` · ${added} Sachen auf der Einkaufsliste` : ''}${linked ? ` · ${linked} schon vorhanden und verknüpft` : ''}`);
      location.hash = '#programm/' + encodeURIComponent(id);
    }
  });
}

// ───────────────────────── Aktionen ─────────────────────────
const actions = {
  who: () => openWho(),
  'pick-me': (d) => { closeForm(); setMe(d.id); },
  'be-me': (d) => setMe(d.id),
  share: async () => {
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: (get('meta') || {}).title || 'Silvester', url });
      else { await navigator.clipboard.writeText(url); toast('Link kopiert'); }
    } catch { /* abgebrochen */ }
  },
  'edit-meta': () => formMeta(),
  filter: (d) => { ui.filter = d.v; render(); },
  group: (d) => { ui.group = d.v; render(); },
  'open-only': () => { ui.openOnly = !ui.openOnly; render(); },
  'free-only': () => { ui.freeOnly = !ui.freeOnly; render(); },
  'show-free-shop': () => { ui.freeOnly = true; location.hash = '#einkauf'; },
  'show-free-acts': () => { ui.filter = 'frei'; location.hash = '#programm'; },
  'add-activity': () => requireMe(() => formActivity(null)),
  'recipe-pdf': () => requireMe(() => pickRecipeFile()),
  'recipe-text': () => requireMe(() => formRecipeText()),
  'edit-activity': (d) => formActivity(get(d.id)),
  'toggle-status': (d) => { const a = get(d.id); if (a) save('activity', { ...a, status: a.status === 'fix' ? 'idee' : 'fix' }); },
  'toggle-owner': (d) => requireMe(() => {
    const id = `own_${d.id}_${me}`;
    if (get(id)) remove(id);
    else { save('owner', { activityId: d.id, personId: me }, id); toast('Danke! Du bist eingetragen.'); }
  }),
  vote: (d) => requireMe(() => {
    const id = `vote_${d.id}_${me}`;
    const cur = get(id);
    if (cur && cur.value === d.v) remove(id);
    else save('vote', { activityId: d.id, personId: me, value: d.v }, id);
  }),
  'add-shop': (d) => formShop(null, d.act),
  'edit-shop': (d) => formShop(get(d.id)),
  'toggle-done': (d) => { const s = get(d.id); if (s) save('shop', { ...s, done: !s.done }); },
  'claim-shop': (d) => requireMe(() => { const s = get(d.id); if (s) { save('shop', { ...s, buyerId: me }); toast('Super, ist eingetragen.'); } }),
  'remove-shop': (d) => {
    const s = get(d.id);
    if (!s) return;
    const others = (s.activityIds || []).filter((x) => x !== d.act);
    if (d.act && others.length) {
      const names = others.map(get).filter(Boolean).map((a) => a.title).join(', ');
      save('shop', { ...s, activityIds: others });
      toast(`Hier entfernt – bleibt bei ${names}`);
    } else if (confirm(`„${s.title}“ von der Einkaufsliste löschen?`)) {
      remove(s.id);
      toast('Gelöscht');
    }
  },
  'unclaim-shop': (d) => { const s = get(d.id); if (s) save('shop', { ...s, buyerId: '' }); },
  'add-slot': () => formSlot(null),
  'edit-slot': (d) => formSlot(get(d.id)),
  'add-person': () => formPerson(null),
  'edit-person': (d) => formPerson(get(d.id)),
  'close-form': () => closeForm(),
  'form-delete': () => { const fn = ui.form && ui.form.onDelete; closeForm(); if (fn) fn(); },
  'close-detail': () => { location.hash = '#programm'; }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  e.preventDefault();
  fn(el.dataset, el);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#form').hidden) closeForm();
  else if (!$('#detail').hidden) location.hash = '#programm';
});

// ───────────────────────── Render & Start ─────────────────────────
const VIEWS = { start: viewStart, ablauf: viewAblauf, programm: viewProgramm, einkauf: viewEinkauf, leute: viewLeute };
let lastRoute = '';
function render() {
  if (!backend) return;
  const [raw, param] = (location.hash.slice(1) || 'start').split('/');
  const route = VIEWS[raw] ? raw : 'start';
  $('#view').innerHTML = VIEWS[route]();
  document.querySelectorAll('.nav a').forEach((a) => {
    const on = a.getAttribute('href') === '#' + route;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  renderDetail(route === 'programm' && param ? get(decodeURIComponent(param)) : null);
  if (route !== lastRoute) { window.scrollTo(0, 0); lastRoute = route; }
  updateCountdown();
}
function updateCountdown() {
  const el = $('#countdown');
  if (!el) return;
  const m = get('meta') || {};
  const diff = new Date(m.countdownTo || '2027-01-01T00:00') - new Date();
  if (isNaN(diff)) { el.textContent = ''; return; }
  if (diff <= 0) { el.innerHTML = '<b>Frohes neues Jahr!</b>'; return; }
  const d = Math.floor(diff / 864e5), h = Math.floor((diff % 864e5) / 36e5), mi = Math.floor((diff % 36e5) / 6e4);
  el.innerHTML = `Noch <b>${d}</b> Tage <b>${h}</b> Std <b>${mi}</b> Min bis Mitternacht`;
}

async function init() {
  const creds = getCreds();
  try {
    backend = creds ? await supabaseBackend(creds) : localBackend();
  } catch (e) {
    console.error(e);
    backend = localBackend();
    toast('Online-Speicher nicht erreichbar – Demo-Modus');
  }
  try {
    (await backend.load()).forEach(applyRow);
  } catch (e) {
    console.error(e);
    loadFailed = true;
  }
  if (!loadFailed && !items.has('meta')) {
    const seed = buildSeed();
    seed.forEach((r) => items.set(r.id, r));
    persistLocal();
    await backend.upsert(seed);
  }
  backend.subscribe((rows) => {
    let changed = false;
    (rows || []).forEach((r) => { if (applyRow(r)) changed = true; });
    if (changed) { persistLocal(); render(); }
  });
  window.addEventListener('hashchange', render);
  render();
  setInterval(updateCountdown, 30000);
  if (!meP() && !loadFailed) setTimeout(() => { if ($('#form').hidden) openWho(); }, 400);
}
init();
