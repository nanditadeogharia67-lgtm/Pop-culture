/* DesiPulse — daily dose of India's pop culture & trends.
   Pulls live headlines from Google News India RSS feeds (no API key),
   via public CORS proxies, parses them in-browser, and renders cards. */

// ---- Categories & their live feeds --------------------------------------
// Each category maps to a Google News India RSS search. hl/gl/ceid pin it to India.
const GN = (q) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;

const CATEGORIES = [
  { id: 'all',       label: '✨ All',           emoji: '✨', grad: 'linear-gradient(135deg,#ff8a3d,#8b5cf6)' },
  { id: 'trending',  label: '🔥 Trending',      emoji: '🔥', grad: 'linear-gradient(135deg,#ff512f,#ff4d8d)',
    feed: GN('India trending viral social media today') },
  { id: 'bollywood', label: '🎬 Bollywood',     emoji: '🎬', grad: 'linear-gradient(135deg,#f7971e,#ff4d8d)',
    feed: GN('Bollywood news') },
  { id: 'ott',       label: '📺 OTT & Series',  emoji: '📺', grad: 'linear-gradient(135deg,#ee0979,#8b5cf6)',
    feed: GN('India OTT web series Netflix Prime Video') },
  { id: 'viral',     label: '😂 Viral & Memes', emoji: '😂', grad: 'linear-gradient(135deg,#fc4a1a,#f7b733)',
    feed: GN('India viral video meme internet') },
  { id: 'music',     label: '🎵 Music',         emoji: '🎵', grad: 'linear-gradient(135deg,#7028e4,#e5b2ca)',
    feed: GN('India music trending song punjabi bollywood') },
  { id: 'celebs',    label: '🌟 Celebs',        emoji: '🌟', grad: 'linear-gradient(135deg,#fceabb,#ff8a3d)',
    feed: GN('Indian celebrity gossip') },
  { id: 'sports',    label: '🏏 Sports Buzz',   emoji: '🏏', grad: 'linear-gradient(135deg,#11998e,#38ef7d)',
    feed: GN('India cricket IPL sports buzz') },
];

// Public CORS proxies — only used as a fallback if our own /api route isn't
// available (e.g. opened as a pure static file with no serverless backend).
const PROXIES = [
  (url) => `https://api.codetabs.com/v1/proxy/?quest=${encodeURIComponent(url)}`,
  (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
];

const PAGE = 12;

// ---- State ---------------------------------------------------------------
let allItems = [];
let activeCat = 'all';
let query = '';
let shown = PAGE;

// ---- DOM -----------------------------------------------------------------
const $grid = document.getElementById('grid');
const $filters = document.getElementById('filters');
const $status = document.getElementById('status');
const $search = document.getElementById('searchInput');
const $refresh = document.getElementById('refreshBtn');
const $loadMore = document.getElementById('loadMore');
const $today = document.getElementById('todayPill');
const $updated = document.getElementById('updatedAt');

// ---- Helpers -------------------------------------------------------------
function fmtToday() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

function timeAgo(date) {
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html || '';
  return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
}

function decode(str) {
  const tmp = document.createElement('textarea');
  tmp.innerHTML = str || '';
  return tmp.value;
}

// Fetch a category's RSS. Primary path: our own same-origin serverless function
// (/api/feed) — rock solid, no CORS. Fallback: public proxies hitting Google directly.
async function fetchFeed(cat) {
  // 1) Our serverless function (works on Vercel).
  try {
    const res = await fetch(`/api/feed?cat=${encodeURIComponent(cat.id)}`);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 200 && text.includes('<item')) return text;
    }
  } catch (_) { /* fall through to proxies */ }

  // 2) Public CORS proxies (for pure-static / local use).
  let lastErr;
  for (const make of PROXIES) {
    try {
      const res = await fetch(make(cat.feed), { headers: { 'Accept': 'text/xml, */*' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (text && text.length > 200 && text.includes('<item')) return text;
      throw new Error('empty');
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('all sources failed');
}

// Parse a Google News RSS string into normalized items.
function parseFeed(xmlText, cat) {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const nodes = [...doc.querySelectorAll('item')];
  return nodes.map((it) => {
    const rawTitle = it.querySelector('title')?.textContent || '';
    // Google News titles look like "Headline - Source"; strip the trailing
    // " - Source" and prefer the dedicated <source> tag when present.
    const srcTag = it.querySelector('source')?.textContent || '';
    const lastDash = rawTitle.lastIndexOf(' - ');
    let title = rawTitle, src = srcTag;
    if (lastDash > 20) {
      title = rawTitle.slice(0, lastDash);
      if (!src) src = rawTitle.slice(lastDash + 3);
    }
    const link = it.querySelector('link')?.textContent || '#';
    const pub = it.querySelector('pubDate')?.textContent;
    const date = pub ? new Date(pub) : new Date();
    const cleanTitle = decode(title).trim();
    let desc = stripHtml(decode(it.querySelector('description')?.textContent || ''))
      .replace(/^.*?·\s*/, ''); // trim leading source/date prefix Google adds
    // Google News descriptions are usually just the headline relinked — drop the
    // redundant ones so cards aren't showing the title twice.
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50);
    if (!desc || norm(desc).includes(norm(cleanTitle)) || norm(cleanTitle).includes(norm(desc))) {
      desc = '';
    }
    return {
      title: cleanTitle,
      source: decode(src).trim() || 'News',
      link,
      date,
      desc,
      cat: cat.id,
      emoji: cat.emoji,
      grad: cat.grad,
    };
  }).filter((x) => x.title && x.link !== '#');
}

// ---- Rendering -----------------------------------------------------------
function catMeta(id) { return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]; }

function cardHTML(item) {
  const cat = catMeta(item.cat);
  return `
    <a class="card" href="${item.link}" target="_blank" rel="noopener noreferrer">
      <div class="card-banner" style="background:${item.grad}">
        <span class="card-emoji">${item.emoji}</span>
        <span class="card-cat">${cat.label.replace(/^\S+\s/, '')}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        ${item.desc ? `<p class="card-desc">${escapeHtml(item.desc)}</p>` : ''}
        <div class="card-foot">
          <span class="card-source">${escapeHtml(item.source)}</span>
          <span class="card-time">${timeAgo(item.date)}</span>
        </div>
      </div>
    </a>`;
}

function escapeHtml(s) {
  return (s || '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function skeletonHTML() {
  return `
    <div class="card skeleton">
      <div class="card-banner"></div>
      <div class="card-body">
        <div class="sk-line" style="width:90%"></div>
        <div class="sk-line" style="width:75%"></div>
        <div class="sk-line" style="width:55%"></div>
        <div class="card-foot" style="margin-top:14px">
          <div class="sk-line" style="width:40%;margin:0"></div>
        </div>
      </div>
    </div>`;
}

function getFiltered() {
  let items = activeCat === 'all' ? allItems : allItems.filter((i) => i.cat === activeCat);
  if (query) {
    const q = query.toLowerCase();
    items = items.filter((i) =>
      i.title.toLowerCase().includes(q) ||
      i.desc.toLowerCase().includes(q) ||
      i.source.toLowerCase().includes(q));
  }
  return items;
}

function render() {
  const items = getFiltered();
  if (!items.length) {
    $grid.innerHTML = `<div class="empty"><div class="big">🦗</div>
      <p>No buzz found${query ? ` for "${escapeHtml(query)}"` : ''}. Try another category or search.</p></div>`;
    $loadMore.hidden = true;
    return;
  }
  const slice = items.slice(0, shown);
  $grid.innerHTML = slice.map(cardHTML).join('');
  $loadMore.hidden = shown >= items.length;
}

function renderFilters() {
  $filters.innerHTML = CATEGORIES.map((c) =>
    `<button class="chip ${c.id === activeCat ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
  ).join('');
  $filters.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.cat;
      shown = PAGE;
      renderFilters();
      render();
      window.scrollTo({ top: $filters.offsetTop - 80, behavior: 'smooth' });
    });
  });
}

function showStatus(msg, isError) {
  if (!msg) { $status.hidden = true; return; }
  $status.hidden = false;
  $status.textContent = msg;
  $status.classList.toggle('error', !!isError);
}

// ---- Load ----------------------------------------------------------------
async function loadAll() {
  $refresh.classList.add('spinning');
  showStatus('');
  $grid.innerHTML = Array.from({ length: 8 }, skeletonHTML).join('');

  const feeds = CATEGORIES.filter((c) => c.feed);
  const results = await Promise.allSettled(
    feeds.map(async (c) => parseFeed(await fetchFeed(c), c))
  );

  const collected = [];
  let ok = 0;
  results.forEach((r) => {
    if (r.status === 'fulfilled' && r.value.length) { ok++; collected.push(...r.value); }
  });

  // De-dupe by title, keep newest first.
  const seen = new Set();
  allItems = collected
    .sort((a, b) => b.date - a.date)
    .filter((i) => {
      const key = i.title.toLowerCase().slice(0, 70);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  $refresh.classList.remove('spinning');
  $updated.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  if (!allItems.length) {
    $grid.innerHTML = '';
    showStatus('Couldn’t reach the news feeds right now (public proxies may be busy). Hit Refresh in a few seconds.', true);
    return;
  }
  if (ok < feeds.length) {
    showStatus(`Loaded ${allItems.length} stories. Some feeds were slow — hit Refresh for the rest.`, false);
  }
  render();
}

// ---- Wire up -------------------------------------------------------------
$today.textContent = fmtToday();
renderFilters();

$search.addEventListener('input', (e) => {
  query = e.target.value.trim();
  shown = PAGE;
  render();
});

$refresh.addEventListener('click', () => { shown = PAGE; loadAll(); });

$loadMore.addEventListener('click', () => {
  shown += PAGE;
  render();
});

loadAll();
