const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => x.toLocaleString('en-US');
// Big numbers get shortened (1,327,863 -> 1.33M) so they fit a tile; the exact value goes in the tooltip.
const compact = (x) => (Math.abs(x) >= 100_000 ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 }).format(x) : n(x));
const hourLabel = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const fmtDate = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—');

function heatmap(stats) {
  const { year, byDay } = stats;
  const counts = Object.values(byDay).sort((a, b) => a - b);
  const q = (p) => counts[Math.floor(p * (counts.length - 1))] || 1;
  const thresholds = [q(0.25), q(0.5), q(0.75)];
  const level = (c) => (!c ? 0 : c <= thresholds[0] ? 1 : c <= thresholds[1] ? 2 : c <= thresholds[2] ? 3 : 4);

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

function shareCard(stats, achievements, name) {
  const top = achievements.slice(0, 3);
  const lang = stats.languages[0]?.name || '—';
  const stat = (x, label, value) => `
    <text x="${x}" y="370" class="v">${esc(value)}</text>
    <text x="${x}" y="410" class="k">${esc(label)}</text>`;
  return `<svg id="card" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18181b"/><stop offset="1" stop-color="#2a1030"/></linearGradient>
    <style>
      text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;fill:#f4f4f5}
      .t{font-size:30px;fill:#a1a1aa;letter-spacing:2px}
      .h{font-size:64px;font-weight:800}
      .v{font-size:48px;font-weight:800;fill:#e879f9}
      .k{font-size:22px;fill:#a1a1aa}
      .a{font-size:26px;font-weight:600}
      .f{font-size:20px;fill:#71717a}
    </style>
  </defs>
  <rect width="1200" height="630" rx="32" fill="url(#g)"/>
  <text x="70" y="110" class="t">YEARLOG · ${stats.year}</text>
  <text x="70" y="190" class="h">${esc(name || 'My year in code')}</text>
  ${stat(70, 'commits', n(stats.total))}
  ${stat(330, 'active days', n(stats.activeDays))}
  ${stat(590, 'day streak', n(stats.longestStreak.days))}
  ${stat(850, 'top language', lang)}
  ${top.map((a, i) => `<text x="${70 + i * 370}" y="510" class="a">${a.emoji} ${esc(a.title)}</text>`).join('')}
  <text x="70" y="580" class="f">Made with Yearlog · private repos included · nothing uploaded</text>
</svg>`;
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
  .cardwrap{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px}
  .cardwrap svg{width:100%;height:auto;display:block;border-radius:12px}
  button{margin-top:18px;align-self:flex-start;background:var(--accent);color:#2b0533;border:0;border-radius:12px;padding:12px 20px;font-weight:700;font-size:16px;cursor:pointer}
  button:hover{filter:brightness(1.08)}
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
    <h2>Your card.</h2>
    <div class="cardwrap">${shareCard(stats, achievements, name)}</div>
    <button id="dl">Download PNG</button>
    <footer>The card only shows totals. No repo names, no code.</footer>
  </section>
</main>
<script>
  document.getElementById('dl').addEventListener('click', () => {
    const svg = new XMLSerializer().serializeToString(document.getElementById('card'));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400; canvas.height = 1260;
      canvas.getContext('2d').drawImage(img, 0, 0, 2400, 1260);
      canvas.toBlob((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'yearlog-${stats.year}.png';
        a.click();
      });
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
</script>
</body>
</html>`;
}
