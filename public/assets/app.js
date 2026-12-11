// app.js - helper yang dipakai semua halaman website Yatoshi (tanpa framework).
window.APP = (function () {
  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const angka = (n) => Number(n || 0).toLocaleString('id-ID');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(message) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = message;
    requestAnimationFrame(() => el.classList.add('is-on'));
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('is-on'), 2600);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Kode disalin: ' + text); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Kode disalin: ' + text); } catch (e2) { toast('Tidak bisa menyalin di browser ini'); }
      ta.remove();
    }
  }

  // Top bar: saldo & avatar. Saldo diambil dari server, bukan dari penyimpanan lokal.
  // Avatar membuka menu akun; keluar hanya dari item "Keluar" (bukan dari klik avatar).
  async function topbar(session) {
    const el = document.querySelector('[data-top-user]');
    if (!el || !session) return;
    const inisial = esc(session.avatar || (session.nama || 'Y').slice(0, 1).toUpperCase());
    const nama = esc(session.nama || 'Akun saya');
    const peran = session.role === 'admin' ? 'Admin' : 'Pelanggan';
    el.innerHTML = '<span class="app-balance">Saldo <b data-balance>Rp 0</b></span>' +
      '<button class="app-avatar" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="app-usermenu" aria-label="Menu akun" title="Menu akun">' + inisial + '</button>' +
      '<div class="app-usermenu" id="app-usermenu" role="menu" aria-label="Menu akun" hidden>' +
        '<div class="app-usermenu__head"><span class="app-usermenu__avatar" aria-hidden="true">' + inisial + '</span>' +
          '<span class="app-usermenu__id"><b>' + nama + '</b><small>' + peran + '</small></span></div>' +
        '<a role="menuitem" href="dashboard.html">Dasbor</a>' +
        '<a role="menuitem" href="dashboard.html#deposit">Isi saldo</a>' +
        '<a role="menuitem" href="dashboard.html#riwayat">Riwayat order</a>' +
        (session.role === 'admin' ? '<a role="menuitem" href="admin.html">Panel admin</a>' : '') +
        '<a role="menuitem" href="berita.html">Berita &amp; promo</a>' +
        '<div class="app-usermenu__sep" role="separator"></div>' +
        '<button role="menuitem" type="button" class="app-usermenu__out" data-user-logout>Keluar</button>' +
      '</div>';

    const btn = el.querySelector('.app-avatar');
    const menu = el.querySelector('.app-usermenu');
    const items = () => Array.from(menu.querySelectorAll('[role="menuitem"]'));
    const open = (on, focusFirst) => {
      menu.hidden = !on;
      btn.setAttribute('aria-expanded', String(on));
      if (on && focusFirst) { const f = items()[0]; if (f) f.focus(); }
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      open(menu.hidden, false);
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        if (menu.hidden) { e.preventDefault(); open(true, true); }
      }
    });
    menu.addEventListener('keydown', (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1 + list.length) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); open(false); btn.focus(); }
      else if (e.key === 'Tab') { open(false); }
    });
    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) open(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); }
    });
    menu.querySelector('[data-user-logout]').addEventListener('click', async () => {
      await AUTH.logout();
      location.href = 'masuk.html';
    });
    refreshBalance();
  }

  // the rail is the menu: full height on a wide screen, a drawer on a phone
  function rail() {
    const nav = document.querySelector('.app-rail');
    const open = document.querySelector('[data-rail-open]');
    if (!nav || !open) return;
    const set = (on) => {
      nav.classList.toggle('is-open', on);
      document.body.classList.toggle('nav-open', on);
      open.setAttribute('aria-expanded', String(on));
      open.setAttribute('aria-label', on ? 'Tutup menu' : 'Buka menu');
    };
    open.addEventListener('click', () => set(!nav.classList.contains('is-open')));
    document.querySelectorAll('[data-rail-close]').forEach((b) => b.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { if (window.matchMedia('(max-width: 919px)').matches) set(false); }));
    // a page that drives its own links (the admin panel) keeps its own active item
    if (document.querySelector('[data-view-link]')) return;
    // a rail link to a section on this page also marks itself as the current item
    const mark = () => {
      const id = location.hash.slice(1);
      if (!id) return;
      nav.querySelectorAll('a[href^="#"]').forEach((a) => a.classList.toggle('is-on', a.getAttribute('href').slice(1) === id));
    };
    window.addEventListener('hashchange', mark);
    mark();
  }

  async function refreshBalance() {
    const bal = await AUTH.saldo();
    document.querySelectorAll('[data-balance]').forEach((el) => { el.textContent = rupiah(bal); });
    return bal;
  }

  // the small QR block of the deposit mock, drawn from its seed so it is the same every time
  function qr(seed, cells) {
    let s = Number(seed) || 7; const out = [];
    const n = cells || 81;
    for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; out.push(s / 233280 > 0.52 ? '<i></i>' : '<i style="background:transparent"></i>'); }
    return out.join('');
  }

  // Label status order yang dipakai di beberapa halaman.
  const statusOrder = (st) => ({
    success: '<span class="tag tag--ok">Selesai</span>',
    pending: '<span class="tag tag--wait">Menunggu</span>',
    waiting: '<span class="tag tag--wait">Menunggu</span>',
    canceled: '<span class="tag tag--bad">Batal</span>',
    expired: '<span class="tag tag--plain">Kedaluwarsa</span>',
  }[st] || '<span class="tag tag--plain">' + esc(st) + '</span>');

  const statusDeposit = (st) => ({
    paid: '<span class="tag tag--ok">Lunas</span>',
    pending: '<span class="tag tag--wait">Menunggu</span>',
    expired: '<span class="tag tag--plain">Kedaluwarsa</span>',
    cancelled: '<span class="tag tag--plain">Dibatalkan</span>',
  }[st] || '<span class="tag tag--plain">' + esc(st) + '</span>');

  return { rupiah, angka, esc, toast, copy, topbar, rail, refreshBalance, qr, statusOrder, statusDeposit };
})();
