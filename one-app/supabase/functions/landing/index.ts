// Semel landing page: serves the HTML and handles waitlist signups.
// Deploy: supabase functions deploy landing --no-verify-jwt
// GET  /functions/v1/landing            -> HTML page
// POST /functions/v1/landing (JSON)     -> { "email": "...", "action": "waitlist" }

import { createClient } from 'npm:@supabase/supabase-js@2';

const COLORS = {
  cream: '#FAF6EC',
  ink: '#121214',
  teal: '#00B2A9',
  orange: '#FFA500',
  gold: '#B28E4C',
  white: '#FFFFFF',
};

const APK_URL = 'https://expo.dev/artifacts/eas/NuZgLWgIet3LfLoBKNPDSpjXMnjn7sFWTBqjQ3mE-Jo.apk';

function html(stats: { waiting: number; sold: number }): string {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Semel — One Shot. One Chance.</title>
<meta name="description" content="Semel: Ein Foto, ein Moment, eine Chance. Sichere dir deine Position in der Queue — kaufen, verkaufen, warten.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@500;700;900&family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  :root {
    --cream: ${COLORS.cream}; --ink: ${COLORS.ink}; --teal: ${COLORS.teal};
    --orange: ${COLORS.orange}; --gold: ${COLORS.gold}; --white: ${COLORS.white};
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: var(--cream); color: var(--ink); font-family: 'Plus Jakarta Sans', sans-serif; }
  h1, h2, h3, .brand { font-family: 'Rubik', sans-serif; }
  .wrap { max-width: 960px; margin: 0 auto; padding: 0 20px; }
  .card { background: var(--white); border: 3px solid var(--ink); border-radius: 18px; box-shadow: 6px 6px 0 var(--ink); }
  header { padding: 22px 0; }
  header .wrap { display: flex; align-items: center; justify-content: space-between; }
  .brand { font-weight: 900; font-size: 28px; letter-spacing: -0.5px; }
  .brand span { color: var(--teal); }
  .btn { display: inline-block; font-family: 'Rubik', sans-serif; font-weight: 700; text-decoration: none;
         border: 3px solid var(--ink); border-radius: 14px; padding: 14px 26px; box-shadow: 5px 5px 0 var(--ink);
         cursor: pointer; font-size: 16px; transition: transform .08s, box-shadow .08s; }
  .btn:active { transform: translate(3px,3px); box-shadow: 2px 2px 0 var(--ink); }
  .btn-teal { background: var(--teal); color: var(--ink); }
  .btn-orange { background: var(--orange); color: var(--ink); }
  .btn-sm { padding: 9px 18px; font-size: 14px; }
  .hero { text-align: center; padding: 64px 0 48px; }
  .hero h1 { font-size: clamp(38px, 7vw, 64px); font-weight: 900; line-height: 1.05; letter-spacing: -1px; }
  .hero h1 em { font-style: normal; color: var(--teal); }
  .hero p { margin: 18px auto 30px; max-width: 560px; font-size: 18px; line-height: 1.55; }
  .stats { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; margin-top: 36px; }
  .stat { padding: 18px 28px; text-align: center; min-width: 150px; }
  .stat b { display: block; font-family: 'Rubik', sans-serif; font-size: 30px; font-weight: 900; }
  .stat.teal b { color: var(--teal); } .stat.orange b { color: var(--orange); } .stat.gold b { color: var(--gold); }
  .stat small { font-size: 13px; font-weight: 600; }
  section { padding: 40px 0; }
  section h2 { font-size: 30px; font-weight: 900; margin-bottom: 24px; text-align: center; }
  .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px; }
  .step { padding: 24px; }
  .step .num { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px;
               background: var(--orange); border: 3px solid var(--ink); border-radius: 12px;
               font-family: 'Rubik', sans-serif; font-weight: 900; font-size: 18px; margin-bottom: 14px; }
  .step h3 { font-size: 18px; margin-bottom: 8px; }
  .step p { font-size: 14.5px; line-height: 1.5; }
  .waitlist { text-align: center; }
  .waitlist form { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 8px; }
  .waitlist input { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 16px; padding: 14px 18px;
                    border: 3px solid var(--ink); border-radius: 14px; min-width: 280px; background: var(--white); }
  .waitlist .msg { margin-top: 14px; font-weight: 700; min-height: 24px; }
  .waitlist .msg.ok { color: var(--teal); } .waitlist .msg.err { color: #EF4444; }
  footer { padding: 34px 0; text-align: center; font-size: 13.5px; }
  footer .brand { font-size: 20px; }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="brand">se<span>m</span>el</div>
    <a class="btn btn-orange btn-sm" href="${APK_URL}">App laden (Android)</a>
  </div>
</header>

<div class="hero wrap">
  <h1>One Shot.<br><em>One Chance.</em></h1>
  <p>Semel ist die App f&uuml;r den einen Moment: Tritt in die Queue, warte auf deine Position &mdash; und verkaufe sie, wenn du nicht den richtigen Moment lebst. Ein Foto pro Spot. Keine zweite Chance.</p>
  <a class="btn btn-teal" href="${APK_URL}">Jetzt Position sichern</a>
  <div class="stats">
    <div class="card stat teal"><b>${stats.waiting}</b><small>Menschen in der Queue</small></div>
    <div class="card stat orange"><b>Top 100</b><small>Rangliste &amp; Gallery</small></div>
    <div class="card stat gold"><b>Market</b><small>Positionen kaufen &amp; verkaufen</small></div>
  </div>
</div>

<section class="wrap">
  <h2>So funktioniert&rsquo;s</h2>
  <div class="steps">
    <div class="card step"><span class="num">1</span><h3>Position sichern</h3><p>Registriere dich und tritt in die Queue ein. Deine Position r&uuml;rkt vor, sobald die Reihe an dir ist.</p></div>
    <div class="card step"><span class="num">2</span><h3>Ein Foto. Ein Moment.</h3><p>Ist dein Spot aktiv, hast du <strong>eine</strong> Chance: ein Foto, das z&auml;hlt. Danach ist der Spot vergeben.</p></div>
    <div class="card step"><span class="num">3</span><h3>Handeln im Market</h3><p>Keine Zeit? Verkaufe deine Position im Market &mdash; oder kaufe eine h&ouml;here und r&uuml;cke auf.</p></div>
  </div>
</section>

<section class="waitlist wrap" id="waitlist">
  <h2>Web-App kommt &mdash; bleib dran</h2>
  <p>Die Semel Web-App ist in Arbeit. Trag dich ein und sei dabei, wenn es losgeht.</p>
  <form id="wl-form">
    <input type="email" id="wl-email" placeholder="deine@email.com" required>
    <button class="btn btn-teal" type="submit" id="wl-btn">Auf die Warteliste</button>
  </form>
  <div class="msg" id="wl-msg"></div>
</section>

<footer>
  <div class="brand">se<span style="color:${COLORS.teal}">m</span>el</div>
  <p>&copy; ${new Date().getFullYear()} Semel &mdash; One Shot. One Chance.</p>
</footer>

<script>
  document.getElementById('wl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('wl-email').value.trim();
    const msg = document.getElementById('wl-msg');
    const btn = document.getElementById('wl-btn');
    btn.disabled = true; msg.textContent = '...'; msg.className = 'msg';
    try {
      const res = await fetch(window.location.pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'waitlist', email }),
      });
      const data = await res.json();
      if (res.ok && data.ok) { msg.textContent = 'Du bist dabei! \u2713'; msg.className = 'msg ok'; }
      else { msg.textContent = data.error || 'Etwas ist schiefgelaufen.'; msg.className = 'msg err'; }
    } catch { msg.textContent = 'Netzwerkfehler \u2014 bitte sp\u00e4ter erneut.'; msg.className = 'msg err'; }
    btn.disabled = false;
  });
</script>
</body>
</html>`;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  if (req.method === 'POST') {
    try {
      const body = await req.json();
      if (body.action !== 'waitlist' || typeof body.email !== 'string') {
        return new Response(JSON.stringify({ ok: false, error: 'Ungültige Anfrage.' }), {
          status: 400, headers: { 'Content-Type': 'application/json' },
        });
      }
      const email = body.email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
        return new Response(JSON.stringify({ ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' }), {
          status: 400, headers: { 'Content-Type': 'application/json' },
        });
      }
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      );
      const { error } = await supabase.from('landing_signups').insert({ email, source: 'landing' });
      if (error) {
        // Unique violation = already on the list; treat as success for UX.
        if (error.code === '23505') {
          return new Response(JSON.stringify({ ok: true }), {
            status: 200, headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ ok: false, error: 'Speichern fehlgeschlagen.' }), {
          status: 500, headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200, headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      return new Response(JSON.stringify({ ok: false, error: 'Ungültige Anfrage.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // GET: page + live stats (best effort; falls back to placeholders).
  let stats = { waiting: 0, sold: 0 };
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );
    const [waitingRes, soldRes] = await Promise.all([
      supabase.from('one_shot_entries').select('id', { count: 'exact', head: true }).eq('status', 'waiting'),
      supabase.from('one_shot_entries').select('id', { count: 'exact', head: true }).not('sold_at', 'is', null),
    ]);
    stats = { waiting: waitingRes.count ?? 0, sold: soldRes.count ?? 0 };
  } catch { /* stats are non-critical */ }

  // The gateway may rewrite Content-Type to text/plain, so the page is
  // wrapped in a minimal document whose <head> forces UTF-8 via
  // <meta charset> (browsers honour it even when the header says text/plain).
  const wrapped = new TextEncoder().encode(
    '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' +
    html(stats) + '</body></html>',
  );
  return new Response(wrapped, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
});