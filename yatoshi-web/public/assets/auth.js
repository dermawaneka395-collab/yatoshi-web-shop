// auth.js - sesi akun website Yatoshi. Semua data datang dari API (source/index.js),
// bukan localStorage: saldo, order, dan deposit nyambung dengan database yang sama
// dengan bot Telegram.
//
// Dua cara masuk:
//   1. Email + sandi  -> POST /api/auth/login
//   2. Telegram       -> tautan t.me/bot?start=web_<token>, bot kirim kode OTP
(function () {
  const KEY = 'yatoshi.token';

  const read = (k, fallback) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };

  // Nilai yang disimpan: { token, uid, nama, role }.
  // Ambil string token saja untuk header Authorization.
  const session = () => read(KEY, null);
  const token = () => { const s = session(); return s ? (s.token || null) : null; };

  async function api(path, opts) {
    const o = Object.assign({ headers: {} }, opts || {});
    o.headers = Object.assign({ 'Content-Type': 'application/json' }, o.headers);
    const t = token();
    if (t) o.headers.Authorization = 'Bearer ' + t;
    const r = await fetch(path, o);
    let j = {};
    try { j = await r.json(); } catch (e) { j = { ok: false, error: 'Server tidak merespons.' }; }
    if (r.status === 401) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } j = { ok: false, error: 'Sesi habis. Masuk lagi.' }; }
    return j;
  }

  window.AUTH = {
    api,
    token,
    session,

    // ---------- masuk / daftar ----------
    async login(email, sandi) {
      const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, sandi }) });
      if (r.error) return null;
      write(KEY, { token: r.token, uid: r.uid, nama: r.nama, role: r.role });
      return r;
    },

    async register(nama, email, sandi) {
      const r = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ nama, email, sandi }) });
      if (r.error) return { error: r.error };
      write(KEY, { token: r.token, uid: r.uid, nama: r.nama, role: r.role });
      return { session: r };
    },

    // ---------- masuk lewat Telegram ----------
    // 1) minta token + tautan deep-link
    async mulaiLoginTelegram() {
      const r = await api('/api/auth/telegram/minta', { method: 'POST', body: '{}' });
      if (r.error) return r;
      return { ok: true, token: r.token, link: r.link, bot: r.bot };
    },
    // 2) setelah user masukkan kode OTP dari Telegram
    async verifikasiTelegram(token, kode) {
      const r = await api('/api/auth/telegram/verifikasi', { method: 'POST', body: JSON.stringify({ token, kode }) });
      if (r.error) return { error: r.error };
      write(KEY, { token: r.token, uid: r.uid, nama: r.nama, role: r.role });
      return { session: r };
    },

    async logout() {
      try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); } catch (e) { /* ignore */ }
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },

    // ---------- penjaga halaman ----------
    require(role) {
      const s = session();
      if (!s) { location.replace('masuk.html?next=' + encodeURIComponent(location.pathname.split('/').pop() || 'dashboard.html')); return null; }
      if (role && s.role !== role) { location.replace(s.role === 'admin' ? 'admin.html' : 'dashboard.html'); return null; }
      return s;
    },

    // Halaman yang boleh dibuka tamu (berita, kebijakan): tidak redirect,
    // tapi bagian yang butuh akun tetap disembunyikan.
    optional() {
      return session();
    },

    // ---------- data ----------
    async dashboard() { return api('/api/dashboard'); },
    async services(server, negara) { return api('/api/layanan?server=' + encodeURIComponent(server) + '&negara=' + encodeURIComponent(negara)); },
    async countries(server) { return api('/api/negara?server=' + encodeURIComponent(server)); },
    async config() { return api('/api/config'); },
    async order(payload) { return api('/api/order', { method: 'POST', body: JSON.stringify(payload) }); },
    async cekOrder(id) { return api('/api/order/cek', { method: 'POST', body: JSON.stringify({ id }) }); },
    async batalOrder(id) { return api('/api/order/batal', { method: 'POST', body: JSON.stringify({ id }) }); },
    async resendOrder(id) { return api('/api/order/resend', { method: 'POST', body: JSON.stringify({ id }) }); },
    async deposit(nominal) { return api('/api/deposit', { method: 'POST', body: JSON.stringify({ nominal }) }); },
    async cekDeposit(id) { return api('/api/deposit/cek', { method: 'POST', body: JSON.stringify({ id }) }); },
    async batalDeposit(id) { return api('/api/deposit/batal', { method: 'POST', body: JSON.stringify({ id }) }); },
    async berita() { return api('/api/berita'); },
    async iklan() { return api('/api/iklan'); },

    // ---------- saldo (dipakai top bar) ----------
    async saldo() {
      const d = await api('/api/dashboard');
      return d.ok ? d.user.balance : 0;
    },

    async user() {
      const r = await api('/api/auth/me');
      return r.ok ? r.user : null;
    },

    // kompatibilitas dengan pemanggilan lama (yang masih lokal)
    async refreshBalance() {
      const bal = await this.saldo();
      document.querySelectorAll('[data-balance]').forEach((el) => { el.textContent = APP.rupiah(bal); });
      return bal;
    },
  };
})();
