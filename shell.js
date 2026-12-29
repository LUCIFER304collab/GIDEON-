// Gideon's front door. This public page holds only the login. After you log in, her brain checks that it's
// you and sends the rest of her (her code, styles and picture) to this screen alone; none of it is public.
(() => {
  // never run inside another site's frame (stops a fake page from tricking you into typing your password into hers)
  if (window.top !== window.self) { document.documentElement.innerHTML = ''; try { window.top.location = window.self.location.href; } catch (e) { /* blocked: stay blank */ } return; }
  const cfg = window.GIDEON_CONFIG || {};
  const $ = s => document.querySelector(s);
  const msg = t => { $('#gmsg').textContent = t; };
  if (!cfg.SUPABASE_URL || !window.supabase) { msg('Gideon is not set up on this page.'); return; }
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  window.__gideonSb = sb;
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => null);

  // Her files are kept on this screen after the first load, so she opens at once; her brain is asked in the
  // background whether they changed, and a newer copy is used the next time she opens.
  const CK = 'gideon-app-cache';
  const fetchApp = async (have) => {
    const { data, error } = await sb.functions.invoke(cfg.FUNCTION_NAME || 'gideon', { body: { action: 'app', have } });
    if (error || !(data?.js || data?.same)) {
      let why = error?.message || data?.error || 'She did not answer.';
      try { const j = await error?.context?.clone?.().json?.(); if (j?.error) why = j.error; } catch (e) { /* plain error */ }
      throw new Error(why);
    }
    return data;
  };
  const keep = d => { try { localStorage.setItem(CK, JSON.stringify(d)); } catch (e) { /* no room: she loads from her brain next time */ } };
  async function start(data) {
    // her picture and styles, as private in-memory files
    const blobUrl = (text, type) => URL.createObjectURL(new Blob([text], { type }));
    const img = Uint8Array.from(atob(data.img || ''), c => c.charCodeAt(0));
    const body = URL.createObjectURL(new Blob([img], { type: 'image/webp' }));
    window.GIDEON_ASSETS = { body };
    window.GIDEON_SOURCE = data.js;
    const css = document.createElement('link'); css.rel = 'stylesheet';
    css.href = blobUrl(String(data.css || '').replaceAll('url(gideon-body.webp)', `url(${body})`), 'text/css');
    document.head.appendChild(css);
    await new Promise(r => { css.onload = r; css.onerror = r; setTimeout(r, 3000); });
    document.body.innerHTML = data.body || '<main id="main"></main><div id="toast" role="status" hidden></div>';
    const s = document.createElement('script'); s.src = blobUrl(data.js, 'text/javascript');
    document.body.appendChild(s);
  }
  async function load() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) { cached = null; }
    if (cached?.js) {
      start(cached);
      fetchApp(cached.v || '').then(d => { if (d?.js && d.v !== cached.v) keep(d); }, () => null);
      return;
    }
    msg('Waking Gideon…');
    let data;
    try { data = await fetchApp(''); } catch (e) { msg(e.message); showForm(); return; }
    keep(data); start(data);
  }
  function showForm() { $('#gform').hidden = false; }
  $('#gform').addEventListener('submit', async e => {
    e.preventDefault();
    msg('Logging in…');
    const { error } = await sb.auth.signInWithPassword({ email: $('#gemail').value.trim(), password: $('#gpass').value });
    $('#gpass').value = ''; // the password never stays on the page
    if (error) { msg(error.message); return; }
    $('#gform').hidden = true; load();
  });
  sb.auth.getSession().then(({ data }) => { if (data?.session) load(); else { msg('Log in to Gideon.'); showForm(); } });
})();
