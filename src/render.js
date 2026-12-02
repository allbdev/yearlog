const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => x.toLocaleString('en-US');
// Big numbers get shortened (1,327,863 -> 1.33M) so they fit a tile; the exact value goes in the tooltip.
const compact = (x) => (Math.abs(x) >= 100_000 ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 }).format(x) : n(x));
const hourLabel = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const fmtDate = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—');

// 0–4 intensity per day, by quartile of your own active days.
function heatLevels(byDay) {
  const counts = Object.values(byDay).sort((a, b) => a - b);
  const q = (p) => counts[Math.floor(p * (counts.length - 1))] || 1;
  const thresholds = [q(0.25), q(0.5), q(0.75)];
  return (c) => (!c ? 0 : c <= thresholds[0] ? 1 : c <= thresholds[1] ? 2 : c <= thresholds[2] ? 3 : 4);
}

function heatmap(stats) {
  const { year, byDay } = stats;
  const level = heatLevels(byDay);

  const start = Date.UTC(year, 0, 1);
  const offset = new Date(start).getUTCDay();
  const cells = Array.from({ length: offset }, () => '<i class="pad"></i>');
  for (let t = start; new Date(t).getUTCFullYear() === year; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    const c = byDay[day] || 0;
    cells.push(`<i class="l${level(c)}" title="${fmtDate(day)}: ${c} commit${c === 1 ? '' : 's'}"></i>`);
  }
  return `<div class="heat">${cells.join('')}</div>`;
}

function bars(values, labels, { highlight } = {}) {
  const max = Math.max(...values, 1);
  return `<div class="bars">${values
    .map((v, i) => `<div class="bar${i === highlight ? ' hi' : ''}" title="${esc(labels[i])}: ${v}"><span style="height:${Math.max((v / max) * 100, v ? 3 : 0)}%"></span><em>${esc(labels[i])}</em></div>`)
    .join('')}</div>`;
}

function hbars(rows) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return rows
    .map((r) => `<div class="hrow"><span class="hl">${esc(r.label)}</span><span class="ht"><span style="width:${(r.value / max) * 100}%"></span></span><span class="hv">${esc(r.display)}</span></div>`)
    .join('');
}

const REPO_URL = 'https://github.com/allbdev/yearlog';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const HEAT_COLORS = ['#2a2a2f', '#4a1d52', '#86198f', '#c026d3', '#e879f9'];

// Card sizes, in the pixels each platform expects. `scale` is applied on export.
export const FORMATS = {
  square: { w: 1080, h: 1080, scale: 1, label: 'Square · 1:1' },
  story: { w: 1080, h: 1920, scale: 1, label: 'Story · 9:16' },
  wide: { w: 1200, h: 675, scale: 1.6, label: 'Wide · 16:9' },
};

// Rough font size that keeps `text` inside `width` (bold sans averages ~0.6em per glyph).
const fit = (text, width, max, em = 0.6) => Math.min(max, Math.floor(width / (Math.max(String(text).length, 1) * em)));

function heatSvg(stats, x, y, width) {
  const level = heatLevels(stats.byDay);
  const cell = width / 53;
  const size = cell * 0.82;
  const start = Date.UTC(stats.year, 0, 1);
  const offset = new Date(start).getUTCDay();
  const rects = [];
  for (let t = start, i = offset; new Date(t).getUTCFullYear() === stats.year; t += 86_400_000, i++) {
    const c = stats.byDay[new Date(t).toISOString().slice(0, 10)] || 0;
    const cx = x + Math.floor(i / 7) * cell;
    const cy = y + (i % 7) * cell;
    rects.push(`<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="${(size / 5).toFixed(1)}" fill="${HEAT_COLORS[level(c)]}"/>`);
  }
  return rects.join('');
}

/**
 * The share card as a standalone SVG, laid out for one of FORMATS.
 * Only totals: no repo names, no code.
 */
function shareCard(stats, achievements, name, format) {
  const { w, h } = FORMATS[format];
  const id = (k) => `${k}-${format}`;
  const title = name || 'My year in code';
  const lang = stats.languages[0]?.name || '—';
  const commits = n(stats.total);
  const stats4 = [
    [n(stats.activeDays), 'active days'],
    [n(stats.longestStreak.days), 'day streak'],
    [compact(stats.added + stats.deleted), 'lines changed'],
    [lang, 'top language'],
  ];
  const badges = achievements.slice(0, 3).map((a) => `${a.emoji} ${a.title}`);

  const text = (x, y, size, content, cls = '', extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" class="${cls}" ${extra}>${esc(content)}</text>`;
  const statGrid = (x, y, colW, rowH, valueSize, labelSize) =>
    stats4
      .map(([v, k], i) => {
        const cx = x + (i % 2) * colW;
        const cy = y + Math.floor(i / 2) * rowH;
        return text(cx, cy, fit(v, colW - 30, valueSize), v, 'v') + text(cx, cy + labelSize * 1.6, labelSize, k, 'k');
      })
      .join('');

  let body;
  if (format === 'story') {
    // Instagram/TikTok cover the top ~250px and bottom ~280px with UI, so content stays in between.
    const pad = 80;
    const inner = w - pad * 2;
    body = [
      text(pad, 300, 32, `YEARLOG · ${stats.year}`, 't'),
      text(pad, 395, fit(title, inner, 84), title, 'h'),
      text(pad, 640, fit(commits, inner, 230, 0.62), commits, 'big', `style="fill:url(#${id('ink')})"`),
      text(pad, 710, 40, 'commits', 'k'),
      statGrid(pad, 860, inner / 2, 170, 80, 32),
      heatSvg(stats, pad, 1150, inner),
      badges.map((b, i) => text(pad, 1400 + i * 70, fit(b, inner, 42, 0.55), b, 'a')).join(''),
      text(pad, 1630, 28, REPO_URL.replace('https://', ''), 'f'),
    ];
  } else if (format === 'wide') {
    const pad = 70;
    const left = 540;
    body = [
      text(pad, 105, 26, `YEARLOG · ${stats.year}`, 't'),
      text(pad, 175, fit(title, left, 56), title, 'h'),
      text(pad, 330, fit(commits, left, 130, 0.62), commits, 'big', `style="fill:url(#${id('ink')})"`),
      text(pad, 375, 28, 'commits', 'k'),
      statGrid(680, 165, 245, 135, 54, 24),
      heatSvg(stats, pad, 425, w - pad * 2),
      text(pad, 628, fit(badges.join('  ·  '), 640, 26, 0.55), badges.join('  ·  '), 'a'),
      text(w - pad, 628, 20, REPO_URL.replace('https://', ''), 'f', 'text-anchor="end"'),
    ];
  } else {
    const pad = 80;
    const inner = w - pad * 2;
    body = [
      text(pad, 130, 28, `YEARLOG · ${stats.year}`, 't'),
      text(pad, 210, fit(title, inner, 68), title, 'h'),
      text(pad, 380, fit(commits, inner, 170, 0.62), commits, 'big', `style="fill:url(#${id('ink')})"`),
      text(pad, 435, 32, 'commits', 'k'),
      statGrid(pad, 545, inner / 2, 130, 60, 26),
      heatSvg(stats, pad, 765, inner),
      text(pad, 965, fit(badges.join('  ·  '), inner, 30, 0.55), badges.join('  ·  '), 'a'),
      text(pad, 1020, 22, REPO_URL.replace('https://', ''), 'f'),
    ];
  }

  return `<svg class="card" data-format="${format}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <!-- Inline SVG <style> is page-global, so per-card values (gradient ids) go in attributes, not here. -->
    <linearGradient id="${id('bg')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#141416"/><stop offset="1" stop-color="#26102c"/></linearGradient>
    <radialGradient id="${id('glow')}" cx="1" cy="0" r="0.9"><stop offset="0" stop-color="#d946ef" stop-opacity=".35"/><stop offset="1" stop-color="#d946ef" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id('ink')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f5d0fe"/><stop offset="1" stop-color="#d946ef"/></linearGradient>
    <style>
      text{font-family:${FONT};fill:#f4f4f5}
      .t{fill:#a1a1aa;letter-spacing:4px;font-weight:600}
      .h{font-weight:800;letter-spacing:-1px}
      .big{font-weight:900;letter-spacing:-4px}
      .v{font-weight:800;fill:#e879f9}
      .k{fill:#a1a1aa}
      .a{font-weight:600}
      .f{fill:#71717a}
    </style>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#${id('bg')})"/>
  <rect width="${w}" height="${h}" fill="url(#${id('glow')})"/>
  ${body.join('\n  ')}
</svg>`;
}

// Prefilled post text. Platforms can't take an image through a link, so the PNG is attached by hand.
function caption(stats) {
  const lang = stats.languages[0]?.name;
  return `My ${stats.year} in code: ${n(stats.total)} commits over ${n(stats.activeDays)} active days${lang ? `, mostly ${lang}` : ''}. Private repos included. Made with Yearlog ${REPO_URL} #yearlog`;
}

export function renderHtml({ stats, achievements, name, redact }) {
  const repoLabel = (r, i) => (redact ? `Repo ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}` : r.name);
  const topRepos = stats.repos.slice(0, 8).map((r, i) => ({ label: repoLabel(r, i), value: r.count, display: n(r.count) }));
  const topLangs = stats.languages.slice(0, 8).map((l) => ({ label: l.name, value: l.lines, display: `${Math.round(l.share * 100)}%` }));
  const peakWeekday = stats.byWeekday.indexOf(Math.max(...stats.byWeekday));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Yearlog ${stats.year}${name ? ` — ${esc(name)}` : ''}</title>
<style>
  :root{--bg:#0f0f11;--panel:#18181b;--line:#2a2a2f;--text:#f4f4f5;--muted:#a1a1aa;--accent:#e879f9;--accent2:#c026d3;--track:#232327}
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font:16px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}
  main{max-width:980px;margin:0 auto;padding:48px 20px 96px}
  section{min-height:70vh;display:flex;flex-direction:column;justify-content:center;padding:48px 0;border-bottom:1px solid var(--line)}
  section:last-child{border:0}
  .eyebrow{color:var(--muted);letter-spacing:.2em;text-transform:uppercase;font-size:13px;margin-bottom:12px}
  h1{font-size:clamp(44px,8vw,88px);line-height:1;font-weight:800;letter-spacing:-.03em}
  h1 b,h2 b{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
  h2{font-size:clamp(30px,5vw,48px);line-height:1.1;font-weight:800;letter-spacing:-.02em;margin-bottom:24px}
  p.note{color:var(--muted);margin:-12px 0 24px}
  p.lead{color:var(--muted);font-size:20px;margin-top:16px;max-width:640px}
  .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
  @media (max-width:720px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media (max-width:420px){.grid{grid-template-columns:1fr}}
  .tile{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px;min-width:0}
  .tile .v{font-size:clamp(28px,4.2vw,40px);font-weight:800;color:var(--accent);line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
  .tile .k{color:var(--muted);font-size:14px;margin-top:4px}
  .heat{display:grid;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;grid-auto-columns:1fr;gap:3px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px;overflow-x:auto}
  .heat i{aspect-ratio:1;border-radius:3px;min-width:9px;background:var(--track)}
  .heat i.pad{background:transparent}.heat i.l1{background:#4a1d52}.heat i.l2{background:#86198f}.heat i.l3{background:#c026d3}.heat i.l4{background:var(--accent)}
  .months{display:flex;justify-content:space-between;color:var(--muted);font-size:12px;padding:8px 18px 0}
  .bars{display:flex;gap:6px;align-items:flex-end;height:220px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px 18px 34px}
  .bar{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;position:relative}
  .bar span{display:block;background:#3f3f46;border-radius:6px 6px 2px 2px}
  .bar.hi span{background:linear-gradient(180deg,var(--accent),var(--accent2))}
  .bar em{position:absolute;bottom:-24px;left:50%;transform:translateX(-50%);font-style:normal;font-size:11px;color:var(--muted);white-space:nowrap}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  @media (max-width:720px){.two{grid-template-columns:1fr}.bar em{font-size:9px}}
  .hrow{display:grid;grid-template-columns:130px 1fr 60px;gap:12px;align-items:center;margin:10px 0}
  .hl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ht{height:12px;background:var(--track);border-radius:99px;overflow:hidden}
  .ht span{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:99px}
  .hv{color:var(--muted);text-align:right;font-size:14px}
  .ach{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
  .ach .tile{display:flex;gap:16px;align-items:flex-start}
  .ach .e{font-size:40px;line-height:1}
  .ach h3{font-size:19px;margin-bottom:4px}
  .ach p{color:var(--muted);font-size:15px}
  .formats{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
  .chip{background:var(--panel);color:var(--muted);border:1px solid var(--line);border-radius:99px;padding:8px 14px;font:600 14px/1 inherit;cursor:pointer}
  .chip[aria-selected="true"]{color:var(--text);border-color:var(--accent);background:#2a1530}
  .cardwrap{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;justify-content:center}
  .cardwrap svg{width:100%;height:auto;max-height:70vh;display:block;border-radius:12px}
  .cardwrap svg[data-format="story"]{width:auto;height:min(70vh,760px)}
  .cardwrap svg[hidden]{display:none}
  .share{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
  .share.secondary{margin-top:10px}
  .btn{background:var(--accent);color:#2b0533;border:0;border-radius:12px;padding:12px 18px;font:700 15px/1 inherit;cursor:pointer}
  .btn:hover{filter:brightness(1.08)}
  .btn.ghost{background:transparent;color:var(--text);border:1px solid var(--line)}
  .btn.ghost:hover{border-color:var(--accent);filter:none}
  .hint{color:var(--muted);font-size:14px;margin-top:14px;min-height:21px}
  footer{color:var(--muted);font-size:13px;text-align:center;margin-top:40px}
</style>
</head>
<body>
<main>
  <section>
    <div class="eyebrow">Yearlog · ${stats.year}</div>
    <h1>${name ? `${esc(name)},<br>` : ''}your <b>${stats.year}</b><br>in code.</h1>
    <p class="lead">Every repo on your machine, private ones included. Nothing left this computer.</p>
  </section>

  <section>
    <div class="eyebrow">The numbers</div>
    <h2>You made <b>${n(stats.total)}</b> commits.</h2>
    ${stats.merges ? `<p class="note">Including ${n(stats.merges)} merge${stats.merges === 1 ? '' : 's'}, which GitHub counts too.</p>` : ''}
    <div class="grid">
      <div class="tile"><div class="v">${n(stats.activeDays)}</div><div class="k">active days</div></div>
      <div class="tile"><div class="v">${n(stats.longestStreak.days)}</div><div class="k">day streak (${fmtDate(stats.longestStreak.start)} – ${fmtDate(stats.longestStreak.end)})</div></div>
      <div class="tile"><div class="v" title="+${n(stats.added)}">+${compact(stats.added)}</div><div class="k">lines added</div></div>
      <div class="tile"><div class="v" title="−${n(stats.deleted)}">−${compact(stats.deleted)}</div><div class="k">lines deleted</div></div>
      <div class="tile"><div class="v">${n(stats.repos.length)}</div><div class="k">repositories</div></div>
      <div class="tile"><div class="v">${n(stats.busiestDay.count)}</div><div class="k">commits on ${fmtDate(stats.busiestDay.date)}, your busiest day</div></div>
    </div>
  </section>

  <section>
    <div class="eyebrow">Your year, day by day</div>
    <h2><b>${MONTHS[stats.busiestMonth]}</b> was your biggest month.</h2>
    ${heatmap(stats)}
    <div class="months">${MONTHS.map((m) => `<span>${m}</span>`).join('')}</div>
  </section>

  <section>
    <div class="eyebrow">When you code</div>
    <h2>Peak hour: <b>${hourLabel(stats.peakHour)}</b>. Favorite day: <b>${WEEKDAYS[peakWeekday]}</b>.</h2>
    <div class="two">
      ${bars(stats.byHour, stats.byHour.map((_, h) => (h % 3 === 0 ? hourLabel(h) : '')), { highlight: stats.peakHour })}
      ${bars(stats.byWeekday, WEEKDAYS, { highlight: peakWeekday })}
    </div>
  </section>

  <section>
    <div class="eyebrow">What you wrote and where</div>
    <h2>Mostly <b>${esc(stats.languages[0]?.name || 'code')}</b>.</h2>
    <div class="two">
      <div class="tile"><div class="k" style="margin-bottom:8px">Languages (lines changed)</div>${hbars(topLangs) || '<p class="k">No recognized languages.</p>'}</div>
      <div class="tile"><div class="k" style="margin-bottom:8px">Top repositories (commits)</div>${hbars(topRepos)}</div>
    </div>
  </section>

  <section>
    <div class="eyebrow">Achievements</div>
    <h2>You unlocked <b>${achievements.length}</b>.</h2>
    <div class="ach">
      ${achievements.map((a) => `<div class="tile"><div class="e">${a.emoji}</div><div><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p></div></div>`).join('')}
    </div>
  </section>

  <section>
    <div class="eyebrow">Share it</div>
    <h2>Post your <b>year</b>.</h2>
    <div class="formats" role="tablist" aria-label="Card format">
      ${Object.entries(FORMATS).map(([k, f], i) => `<button type="button" role="tab" class="chip" data-format="${k}" aria-selected="${i === 0}">${f.label}</button>`).join('')}
    </div>
    <div class="cardwrap">${Object.keys(FORMATS).map((k) => shareCard(stats, achievements, name, k)).join('')}</div>
    <div class="share">
      <button type="button" class="btn" data-platform="instagram-post">Instagram post</button>
      <button type="button" class="btn" data-platform="instagram-story">Instagram story</button>
      <button type="button" class="btn" data-platform="x">X</button>
      <button type="button" class="btn" data-platform="linkedin">LinkedIn</button>
      <button type="button" class="btn" data-platform="threads">Threads</button>
      <button type="button" class="btn" data-platform="bluesky">Bluesky</button>
    </div>
    <div class="share secondary">
      <button type="button" class="btn ghost" id="download">Download this format</button>
      <button type="button" class="btn ghost" id="copy">Copy caption</button>
    </div>
    <p class="hint" id="hint" aria-live="polite"></p>
    <footer>The cards only show totals. No repo names, no code.</footer>
  </section>
</main>
<script>
  const YEAR = ${stats.year};
  const CAPTION = ${JSON.stringify(caption(stats)).replace(/</g, '\\u003c')};
  const FORMATS = ${JSON.stringify(FORMATS)};
  const enc = encodeURIComponent;
  const PLATFORMS = {
    'instagram-post': { format: 'square', name: 'Instagram' },
    'instagram-story': { format: 'story', name: 'Instagram' },
    x: { format: 'square', name: 'X', intent: (t) => 'https://twitter.com/intent/tweet?text=' + enc(t) },
    linkedin: { format: 'square', name: 'LinkedIn', intent: (t) => 'https://www.linkedin.com/feed/?shareActive=true&text=' + enc(t) },
    threads: { format: 'square', name: 'Threads', intent: (t) => 'https://www.threads.net/intent/post?text=' + enc(t) },
    bluesky: { format: 'square', name: 'Bluesky', intent: (t) => 'https://bsky.app/intent/compose?text=' + enc(t) },
  };
  const hint = document.getElementById('hint');
  const say = (msg) => { hint.textContent = msg; };
  let current = 'square';

  function show(format) {
    current = format;
    document.querySelectorAll('.card').forEach((c) => { c.toggleAttribute('hidden', c.dataset.format !== format); });
    document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', String(c.dataset.format === format)));
  }
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => show(c.dataset.format)));
  show(current);

  // Render every format to PNG up front, so share/download run inside the click
  // (browsers only allow popups and the share sheet right after a user gesture).
  const blobs = {};
  const rendering = {};
  for (const format of Object.keys(FORMATS)) {
    rendering[format] = new Promise((resolve, reject) => {
      const { w, h, scale } = FORMATS[format];
      const node = document.querySelector('.card[data-format="' + format + '"]').cloneNode(true);
      node.removeAttribute('hidden');
      const svg = new XMLSerializer().serializeToString(node);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((b) => (b ? resolve((blobs[format] = b)) : reject(new Error('PNG export failed'))), 'image/png');
      };
      img.onerror = reject;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  const fileName = (format) => 'yearlog-' + YEAR + '-' + format + '.png';

  function download(format) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blobs[format]);
    a.download = fileName(format);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const copyCaption = () => navigator.clipboard?.writeText(CAPTION).catch(() => {});
  const isPhone = matchMedia('(pointer: coarse)').matches;

  async function share(key) {
    const p = PLATFORMS[key];
    show(p.format);
    if (!blobs[p.format]) await rendering[p.format];
    const file = new File([blobs[p.format]], fileName(p.format), { type: 'image/png' });

    // Phones: the system share sheet attaches the PNG straight into the app.
    if (isPhone && navigator.canShare?.({ files: [file] })) {
      copyCaption();
      try {
        await navigator.share({ files: [file], text: CAPTION });
        say('Caption copied too, in case ' + p.name + ' drops it.');
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    // Desktop: save the PNG, copy the caption, open the composer.
    copyCaption();
    download(p.format);
    if (p.intent) {
      window.open(p.intent(CAPTION), '_blank', 'noopener');
      say('Saved ' + fileName(p.format) + ' and copied the caption. Attach the image to the ' + p.name + ' post that just opened.');
    } else {
      say('Saved ' + fileName(p.format) + ' and copied the caption. Instagram only posts from the app: send the image to your phone and post it from there.');
    }
  }

  document.querySelectorAll('[data-platform]').forEach((b) => b.addEventListener('click', () => share(b.dataset.platform).catch((e) => say('Could not prepare the image: ' + e.message))));
  document.getElementById('download').addEventListener('click', async () => {
    if (!blobs[current]) await rendering[current];
    download(current);
    say('Saved ' + fileName(current) + '.');
  });
  document.getElementById('copy').addEventListener('click', async () => {
    await copyCaption();
    say('Caption copied.');
  });
</script>
</body>
</html>`;
}
