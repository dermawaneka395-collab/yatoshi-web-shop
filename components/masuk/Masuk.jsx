'use client';
// Halaman masuk / daftar / login Telegram / login nomor HP (WhatsApp atau SMS).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AUTH } from '../../lib/client-auth';
import Banner from '../Banner.jsx';

const TABS = [
  { id: 'masuk', label: 'Masuk' },
  { id: 'daftar', label: 'Daftar' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'hp', label: 'Nomor HP' },
];

export default function Masuk() {
  const router = useRouter();
  const [tab, setTab] = useState('masuk');
  useEffect(() => {
    if (window.location.hash === '#daftar') setTab('daftar');
    if (window.location.hash === '#telegram') setTab('telegram');
    if (window.location.hash === '#hp' || window.location.hash === '#wa') setTab('hp');
  }, []);

  // ---------- masuk email + sandi ----------
  const [mEmail, setMEmail] = useState('');
  const [mSandi, setMSandi] = useState('');
  const [mErr, setMErr] = useState({ email: '', sandi: '' });
  const [mStatus, setMStatus] = useState('');

  const go = (session) => {
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(next || (session.role === 'admin' ? '/admin' : '/dashboard'));
  };

  const submitMasuk = async (e) => {
    e.preventDefault();
    const err = { email: '', sandi: '' };
    if (!/^\S+@\S+\.\S+$/.test(mEmail)) err.email = 'Tulis email dengan tanda @, seperti nama@email.com.';
    if (mSandi.length < 3) err.sandi = 'Tulis sandi akunmu.';
    setMErr(err);
    if (err.email || err.sandi) { setMStatus('Ada isian yang perlu diperbaiki.'); return; }
    setMStatus('Memeriksa akun…');
    const s = await AUTH.login(mEmail, mSandi);
    if (!s) {
      setMErr({ email: '', sandi: 'Sandi ini tidak cocok dengan emailnya.' });
      setMStatus('Email atau sandi belum cocok.');
      return;
    }
    setMStatus('Berhasil masuk. Membuka dasbor…');
    go(s);
  };

  // ---------- daftar ----------
  const [dNama, setDNama] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dSandi, setDSandi] = useState('');
  const [dErr, setDErr] = useState({ nama: '', email: '', sandi: '' });
  const [dStatus, setDStatus] = useState('');

  const submitDaftar = async (e) => {
    e.preventDefault();
    const err = { nama: '', email: '', sandi: '' };
    if (!dNama.trim()) err.nama = 'Tulis nama yang dipakai di akun.';
    if (!/^\S+@\S+\.\S+$/.test(dEmail)) err.email = 'Tulis email dengan tanda @, seperti nama@email.com.';
    if (dSandi.length < 6) err.sandi = 'Tulis sandi minimal 6 karakter.';
    setDErr(err);
    if (err.nama || err.email || err.sandi) { setDStatus('Ada isian yang perlu diperbaiki.'); return; }
    setDStatus('Membuat akun…');
    const r = await AUTH.register(dNama, dEmail, dSandi);
    if (r.error) {
      setDErr({ nama: '', email: r.error, sandi: '' });
      setDStatus(r.error);
      return;
    }
    setDStatus('Akun dibuat. Membuka dasbor…');
    go(r.session);
  };

  // ---------- masuk lewat Telegram ----------
  const [tgToken, setTgToken] = useState(null);
  const [tgLink, setTgLink] = useState('');
  const [tgKode, setTgKode] = useState('');
  const [tgErr, setTgErr] = useState('');
  const [tgStatus, setTgStatus] = useState('');
  const [tgForm, setTgForm] = useState(false);
  const kodeRef = useRef(null);

  const mulaiTelegram = async () => {
    setTgStatus('Menyiapkan tautan login…');
    const r = await AUTH.mulaiLoginTelegram();
    if (r.error || !r.link) { setTgStatus(r.error || 'Tautan login belum bisa dibuat. Coba lagi.'); return; }
    setTgToken(r.token);
    setTgLink(r.link);
    setTgForm(true);
    setTgStatus('Buka tautan di Telegram, lalu salin kode yang dikirim bot.');
    setTimeout(() => kodeRef.current?.focus(), 0);
  };

  const submitTelegram = async (e) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(tgKode.trim())) {
      setTgErr('Kode login berupa angka 6 digit.');
      setTgStatus('Kode yang dimasukkan belum benar.');
      return;
    }
    setTgErr('');
    setTgStatus('Memeriksa kode…');
    const r = await AUTH.verifikasiTelegram(tgToken, tgKode.trim());
    if (r.error) { setTgErr(r.error); setTgStatus(r.error); return; }
    setTgStatus('Berhasil masuk. Membuka dasbor…');
    go(r.session);
  };

  // ---------- masuk lewat nomor HP (kode via WhatsApp / SMS) ----------
  const [hpNomor, setHpNomor] = useState('');
  const [hpSaluran, setHpSaluran] = useState('wa');
  const [hpAktif, setHpAktif] = useState({ wa: true, sms: true });
  const [hpToken, setHpToken] = useState(null);
  const [hpTampil, setHpTampil] = useState('');
  const [hpKode, setHpKode] = useState('');
  const [hpErr, setHpErr] = useState({ nomor: '', kode: '' });
  const [hpStatus, setHpStatus] = useState('');
  const [hpJeda, setHpJeda] = useState(0);
  const [hpKirim, setHpKirim] = useState(false);
  const hpKodeRef = useRef(null);

  useEffect(() => {
    AUTH.config().then((c) => {
      const a = c && c.loginTelepon;
      if (!a) return;
      setHpAktif(a);
      if (!a.wa && a.sms) setHpSaluran('sms');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (hpJeda <= 0) return undefined;
    const t = setTimeout(() => setHpJeda((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [hpJeda]);

  const kirimKodeHp = async (e) => {
    if (e) e.preventDefault();
    if (hpKirim || hpJeda > 0) return;
    if (!/^\+?[\d\s().-]{9,20}$/.test(hpNomor.trim())) {
      setHpErr({ nomor: 'Tulis nomor HP, contoh 0812 3456 7890.', kode: '' });
      setHpStatus('Nomor HP belum benar.');
      return;
    }
    setHpErr({ nomor: '', kode: '' });
    setHpKirim(true);
    setHpStatus('Mengirim kode…');
    const r = await AUTH.mintaKodeTelepon(hpNomor, hpSaluran);
    setHpKirim(false);
    if (r.error) { setHpErr({ nomor: r.error, kode: '' }); setHpStatus(r.error); return; }
    setHpToken(r.token);
    setHpTampil(r.nomorTampil);
    setHpKode('');
    setHpJeda(r.jeda);
    setHpStatus('Kode sudah dikirim lewat ' + (hpSaluran === 'sms' ? 'SMS' : 'WhatsApp') + '. Berlaku 5 menit.');
    setTimeout(() => hpKodeRef.current?.focus(), 0);
  };

  const submitHp = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(hpKode.trim())) {
      setHpErr({ nomor: '', kode: 'Kode berupa angka 6 digit.' });
      setHpStatus('Kode yang dimasukkan belum benar.');
      return;
    }
    setHpErr({ nomor: '', kode: '' });
    setHpStatus('Memeriksa kode…');
    const r = await AUTH.verifikasiTelepon(hpToken, hpKode.trim());
    if (r.error) { setHpErr({ nomor: '', kode: r.error }); setHpStatus(r.error); return; }
    setHpStatus('Berhasil masuk. Membuka dasbor…');
    go(r.session);
  };

  const gantiNomorHp = () => { setHpToken(null); setHpKode(''); setHpErr({ nomor: '', kode: '' }); setHpStatus(''); };

  return (
    <div className="auth">
      <aside className="auth__side">
        <Link className="nav__logo" href="/"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</Link>
        <h1>Satu akun untuk nomor OTP, saldo dan panel.</h1>
        <p>Masuk untuk membeli nomor verifikasi, mengisi saldo lewat QRIS, dan melihat riwayat order di satu tempat.</p>
        <ul className="auth__facts">
          <li>8 server nomor OTP untuk WhatsApp, Telegram, Shopee dan lainnya.</li>
          <li>Deposit QRIS mulai Rp 1.000, saldo masuk otomatis.</li>
          <li>Order dan kode OTP berjalan otomatis 24 jam.</li>
          <li>Saldo yang sama untuk produk digital dan panel hosting.</li>
        </ul>
        <p className="t-small"><a className="link" href="https://t.me/informasinokosyatoshi">Channel pengumuman Yatoshi</a></p>
      </aside>

      <main className="auth__main" id="main">
        <div className="auth__card">
          <Banner />
          <a className="btn btn--secondary btn--block" href="/api/auth/google">Masuk dengan Google</a>
          <a className="btn btn--secondary btn--block" href="/masuk#wa">Masuk dengan WhatsApp</a>
          <div className="tabs" role="tablist" aria-label="Masuk atau daftar">
            {TABS.map((t) => (
              <button key={t.id} className="tab" type="button" role="tab" id={'tab-' + t.id}
                aria-controls={'panel-' + t.id} aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>

          {tab === 'masuk' && (
            <section id="panel-masuk" role="tabpanel" aria-labelledby="tab-masuk">
              <h2 className="t-h2" style={{ fontSize: 'var(--t-h3)' }}>Masuk ke akun</h2>
              <form className="form" id="form-masuk" onSubmit={submitMasuk} noValidate style={{ marginTop: 'var(--s-5)' }}>
                <div className="field">
                  <label htmlFor="m-email">Email</label>
                  <input id="m-email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="nama@email.com"
                    aria-describedby="m-email-err" aria-invalid={!!mErr.email} value={mEmail} onChange={(e) => setMEmail(e.target.value)} />
                  <p className="field__error" id="m-email-err" hidden={!mErr.email}>{mErr.email || 'Tulis email dengan tanda @, seperti nama@email.com.'}</p>
                </div>
                <div className="field">
                  <label htmlFor="m-sandi">Sandi</label>
                  <input id="m-sandi" name="password" type="password" autoComplete="current-password" aria-describedby="m-sandi-err"
                    aria-invalid={!!mErr.sandi} value={mSandi} onChange={(e) => setMSandi(e.target.value)} />
                  <p className="field__error" id="m-sandi-err" hidden={!mErr.sandi}>{mErr.sandi || 'Tulis sandi akunmu.'}</p>
                </div>
                <div className="btn-row"><button className="btn btn--primary" type="submit">Masuk</button></div>
                <p className="form__status" role="status" id="status-masuk">{mStatus}</p>
              </form>
            </section>
          )}

          {tab === 'daftar' && (
            <section id="panel-daftar" role="tabpanel" aria-labelledby="tab-daftar">
              <h2 className="t-h2" style={{ fontSize: 'var(--t-h3)' }}>Buat akun baru</h2>
              <form className="form" id="form-daftar" onSubmit={submitDaftar} noValidate style={{ marginTop: 'var(--s-5)' }}>
                <div className="field">
                  <label htmlFor="d-nama">Nama</label>
                  <input id="d-nama" name="name" type="text" autoComplete="name" aria-describedby="d-nama-err" aria-invalid={!!dErr.nama}
                    value={dNama} onChange={(e) => setDNama(e.target.value)} />
                  <p className="field__error" id="d-nama-err" hidden={!dErr.nama}>{dErr.nama || 'Tulis nama yang dipakai di akun.'}</p>
                </div>
                <div className="field">
                  <label htmlFor="d-email">Email</label>
                  <input id="d-email" name="email" type="email" autoComplete="email" inputMode="email" aria-describedby="d-email-err"
                    aria-invalid={!!dErr.email} value={dEmail} onChange={(e) => setDEmail(e.target.value)} />
                  <p className="field__error" id="d-email-err" hidden={!dErr.email}>{dErr.email || 'Tulis email dengan tanda @, seperti nama@email.com.'}</p>
                </div>
                <div className="field">
                  <label htmlFor="d-sandi">Sandi</label>
                  <input id="d-sandi" name="password" type="password" autoComplete="new-password" aria-describedby="d-sandi-err"
                    aria-invalid={!!dErr.sandi} value={dSandi} onChange={(e) => setDSandi(e.target.value)} />
                  <p className="field__error" id="d-sandi-err" hidden={!dErr.sandi}>{dErr.sandi || 'Tulis sandi minimal 6 karakter.'}</p>
                </div>
                <div className="btn-row"><button className="btn btn--primary" type="submit">Daftar</button></div>
                <p className="form__status" role="status" id="status-daftar">{dStatus}</p>
              </form>
            </section>
          )}

          {tab === 'telegram' && (
            <section id="panel-telegram" role="tabpanel" aria-labelledby="tab-telegram">
              <h2 className="t-h2" style={{ fontSize: 'var(--t-h3)' }}>Masuk lewat Telegram</h2>
              <p className="muted" style={{ marginTop: 'var(--s-3)' }}>Akun dan saldo kamu otomatis nyambung dengan akun bot Telegram. Tidak perlu buat akun baru.</p>
              <div className="tg-login" id="tg-step-1">
                <ol className="steps" style={{ marginTop: 'var(--s-4)' }}>
                  <li><h3 className="t-card" style={{ fontSize: 'var(--t-body)' }}>Buka bot Yatoshi</h3><p>Kirim perintah ini ke bot, lalu buka tautannya.</p></li>
                  <li><h3 className="t-card" style={{ fontSize: 'var(--t-body)' }}>Masukkan kode</h3><p>Bot kirim kode 6 digit ke chat kamu. Masukkan di bawah.</p></li>
                </ol>
                <div className="btn-row" style={{ marginTop: 'var(--s-4)' }}>
                  <button className="btn btn--primary" type="button" id="tg-mulai" onClick={mulaiTelegram}>Minta kode login</button>
                </div>
                <div id="tg-tautan" hidden={!tgLink} style={{ marginTop: 'var(--s-4)' }}>
                  <p className="otp-note">Buka tautan ini di Telegram:</p>
                  <p className="mono" style={{ marginTop: 'var(--s-2)' }}><a id="tg-link" href={tgLink || '#'} target="_blank" rel="noopener">{tgLink || 'memuat…'}</a></p>
                </div>
                <p className="form__status" role="status" id="status-telegram">{tgStatus}</p>
              </div>
              <form className="form" id="form-telegram" hidden={!tgForm} onSubmit={submitTelegram} style={{ marginTop: 'var(--s-5)' }}>
                <div className="field">
                  <label htmlFor="t-kode">Kode dari Telegram</label>
                  <input ref={kodeRef} id="t-kode" name="kode" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6}
                    aria-describedby="t-kode-err" aria-invalid={!!tgErr} value={tgKode} onChange={(e) => setTgKode(e.target.value)} />
                  <p className="field__error" id="t-kode-err" hidden={!tgErr}>{tgErr || 'Kode yang dimasukkan tidak cocok.'}</p>
                </div>
                <div className="btn-row"><button className="btn btn--primary" type="submit">Selesaikan login</button></div>
                <p className="form__status" role="status" id="status-telegram-2"></p>
              </form>
            </section>
          )}

          {tab === 'hp' && (
            <section id="panel-hp" role="tabpanel" aria-labelledby="tab-hp">
              <h2 className="t-h2" style={{ fontSize: 'var(--t-h3)' }}>Masuk dengan nomor HP</h2>
              <p className="muted" style={{ marginTop: 'var(--s-3)' }}>
                Kami kirim kode 6 digit ke nomormu. Belum punya akun? Akun dibuat otomatis setelah kode benar.
              </p>
              {!hpAktif.wa && !hpAktif.sms ? (
                <p className="form__status" role="status" style={{ marginTop: 'var(--s-5)' }}>Login nomor HP belum aktif. Pakai Google, email, atau Telegram dulu.</p>
              ) : !hpToken ? (
                <form className="form" id="form-hp" onSubmit={kirimKodeHp} noValidate style={{ marginTop: 'var(--s-5)' }}>
                  <div className="field">
                    <label htmlFor="hp-nomor">Nomor HP</label>
                    <input id="hp-nomor" name="tel" type="tel" autoComplete="tel" inputMode="tel" placeholder="0812 3456 7890"
                      aria-describedby="hp-nomor-err" aria-invalid={!!hpErr.nomor} value={hpNomor} onChange={(e) => setHpNomor(e.target.value)} />
                    <p className="field__error" id="hp-nomor-err" hidden={!hpErr.nomor}>{hpErr.nomor}</p>
                  </div>
                  <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                    <legend>Kirim kode lewat</legend>
                    <div className="btn-row" style={{ marginTop: 'var(--s-2)' }}>
                      {hpAktif.wa && (
                        <label className="btn btn--secondary" style={{ cursor: 'pointer', borderColor: hpSaluran === 'wa' ? 'var(--ink)' : undefined, fontWeight: hpSaluran === 'wa' ? 600 : 400 }}>
                          <input type="radio" name="saluran" value="wa" checked={hpSaluran === 'wa'} onChange={() => setHpSaluran('wa')} style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }} />
                          WhatsApp
                        </label>
                      )}
                      {hpAktif.sms && (
                        <label className="btn btn--secondary" style={{ cursor: 'pointer', borderColor: hpSaluran === 'sms' ? 'var(--ink)' : undefined, fontWeight: hpSaluran === 'sms' ? 600 : 400 }}>
                          <input type="radio" name="saluran" value="sms" checked={hpSaluran === 'sms'} onChange={() => setHpSaluran('sms')} style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }} />
                          SMS
                        </label>
                      )}
                    </div>
                  </fieldset>
                  <div className="btn-row"><button className="btn btn--primary" type="submit" disabled={hpKirim}>{hpKirim ? 'Mengirim…' : 'Kirim kode'}</button></div>
                  <p className="form__status" role="status" id="status-hp">{hpStatus}</p>
                </form>
              ) : (
                <form className="form" id="form-hp-kode" onSubmit={submitHp} noValidate style={{ marginTop: 'var(--s-5)' }}>
                  <p className="otp-note">Kode dikirim ke <span className="mono">{hpTampil}</span></p>
                  <div className="field">
                    <label htmlFor="hp-kode">Kode 6 digit</label>
                    <input ref={hpKodeRef} id="hp-kode" name="kode" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6}
                      aria-describedby="hp-kode-err" aria-invalid={!!hpErr.kode} value={hpKode} onChange={(e) => setHpKode(e.target.value.replace(/\D/g, ''))} />
                    <p className="field__error" id="hp-kode-err" hidden={!hpErr.kode}>{hpErr.kode}</p>
                  </div>
                  <div className="btn-row">
                    <button className="btn btn--primary" type="submit">Masuk</button>
                    <button className="btn btn--secondary" type="button" onClick={kirimKodeHp} disabled={hpJeda > 0 || hpKirim}>
                      {hpJeda > 0 ? 'Kirim ulang (' + hpJeda + ')' : 'Kirim ulang'}
                    </button>
                  </div>
                  <p className="form__status" role="status" id="status-hp-2">{hpStatus}</p>
                  <p className="t-small"><button className="link" type="button" onClick={gantiNomorHp} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>Ganti nomor</button></p>
                </form>
              )}
            </section>
          )}

          <Link className="auth__back" href="/">Kembali ke halaman utama</Link>
        </div>
      </main>
    </div>
  );
}
