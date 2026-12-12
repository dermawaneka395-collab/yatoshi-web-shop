'use client';
// Panel admin Yatoshi: kerangka rail + topbar, navigasi view dari hash, data
// dari API admin, dan aksi kecil (saldo, berita, iklan) ke endpoint yang sama.
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH, useGuard } from '../../lib/client-auth';
import { angka, rupiah } from '../../lib/format';
import AppShell from '../AppShell.jsx';
import { toast } from '../Toaster.jsx';
import Ikon from './Icons.jsx';
import Ringkasan from './Ringkasan.jsx';
import Pengguna from './Pengguna.jsx';
import Order from './Order.jsx';
import Deposit from './Deposit.jsx';
import Produk from './Produk.jsx';
import Berita from './Berita.jsx';
import Iklan from './Iklan.jsx';
import Pengaturan from './Pengaturan.jsx';
import Situs from './Situs.jsx';

const VIEWS = ['ringkasan', 'pengguna', 'order', 'deposit', 'produk', 'berita', 'iklan', 'situs', 'pengaturan'];

const MENU = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'pengguna', label: 'Pengguna', badge: 'pengguna' },
  { id: 'order', label: 'Order', badge: 'order' },
  { id: 'deposit', label: 'Deposit', badge: 'deposit' },
  { id: 'produk', label: 'Produk' },
  { id: 'berita', label: 'Berita', badge: 'berita' },
  { id: 'iklan', label: 'Iklan', badge: 'iklan' },
];

const MENU_AKUN = [{ id: 'situs', label: 'Situs & Analytics' }, { id: 'pengaturan', label: 'Pengaturan' }];

export default function Admin() {
  const router = useRouter();
  // Penjaga sesi: redirect ke /masuk (atau /dashboard bila bukan admin).
  const session = useGuard('admin');

  const [view, setView] = useState('ringkasan');
  const [stat, setStat] = useState(null);
  const [pengguna, setPengguna] = useState([]);
  const [order, setOrder] = useState([]);
  const [deposit, setDeposit] = useState([]);
  const [berita, setBerita] = useState(null);
  const [iklan, setIklan] = useState(null);
  const [saldo, setSaldo] = useState(0);

  const [qPengguna, setQPengguna] = useState('');
  const [statusOrder, setStatusOrder] = useState('');
  const [qOrder, setQOrder] = useState('');
  const [statusDeposit, setStatusDeposit] = useState('');
  const [qDeposit, setQDeposit] = useState('');

  const seq = useRef({ pengguna: 0, order: 0, deposit: 0 });
  const timer = useRef({});

  // ---------- view dari hash (#ringkasan, #pengguna, ...) ----------
  useEffect(() => {
    const dariHash = () => {
      const id = (window.location.hash || '#ringkasan').slice(1);
      setView(VIEWS.includes(id) ? id : 'ringkasan');
    };
    dariHash();
    window.addEventListener('hashchange', dariHash);
    return () => window.removeEventListener('hashchange', dariHash);
  }, []);

  const pilihView = (id) => (e) => {
    if (e) e.preventDefault();
    setView(id);
    if (window.location.hash !== '#' + id) window.history.replaceState(null, '', '#' + id);
    window.scrollTo(0, 0);
  };

  // ---------- pencarian dengan jeda 300 ms seperti prototype ----------
  const debounce = (kunci, fn) => {
    clearTimeout(timer.current[kunci]);
    timer.current[kunci] = setTimeout(fn, 300);
  };
  useEffect(() => () => { Object.values(timer.current).forEach(clearTimeout); }, []);

  // ---------- pemuat data ----------
  const muatStatistik = useCallback(async () => {
    const s = await AUTH.api('/api/admin/statistik');
    if (!s.ok) { toast(s.error || 'Gagal memuat statistik.'); return false; }
    setStat(s);
    return true;
  }, []);

  const muatPengguna = useCallback(async (q) => {
    const n = ++seq.current.pengguna;
    const p = await AUTH.api('/api/admin/pengguna?q=' + encodeURIComponent(q.trim()));
    if (n !== seq.current.pengguna) return;
    setPengguna((p.ok && p.pengguna) || []);
  }, []);

  const muatOrder = useCallback(async (status, q) => {
    const n = ++seq.current.order;
    const o = await AUTH.api('/api/admin/order?status=' + encodeURIComponent(status) + '&q=' + encodeURIComponent(q.trim()));
    if (n !== seq.current.order) return;
    setOrder((o.ok && o.order) || []);
  }, []);

  const muatDeposit = useCallback(async (status, q) => {
    const n = ++seq.current.deposit;
    const d = await AUTH.api('/api/admin/deposit?status=' + encodeURIComponent(status) + '&q=' + encodeURIComponent(q.trim()));
    if (n !== seq.current.deposit) return;
    setDeposit((d.ok && d.deposit) || []);
  }, []);

  const muatBerita = useCallback(async () => {
    const b = await AUTH.berita();
    setBerita((b.ok && b.berita) || []);
  }, []);

  const muatIklan = useCallback(async () => {
    const ik = await AUTH.iklan();
    setIklan((ik.ok && ik.iklan) || []);
  }, []);

  // Muat awal setelah sesi siap (statistik dulu, seperti prototype).
  useEffect(() => {
    if (!session) return;
    let batal = false;
    (async () => {
      const ok = await muatStatistik();
      if (batal || !ok) return;
      muatPengguna('');
      muatOrder('', '');
      muatDeposit('', '');
      muatBerita();
      muatIklan();
      AUTH.saldo().then((n) => { if (!batal) setSaldo(n); });
    })();
    return () => { batal = true; };
  }, [session, muatStatistik, muatPengguna, muatOrder, muatDeposit, muatBerita, muatIklan]);

  // Segarkan tiap 30 detik (setInterval(muatSemua, 30000) di prototype).
  const muatSemua = useCallback(() => {
    muatStatistik();
    muatPengguna(qPengguna);
    muatOrder(statusOrder, qOrder);
    muatDeposit(statusDeposit, qDeposit);
    muatBerita();
    muatIklan();
  }, [muatStatistik, muatPengguna, muatOrder, muatDeposit, muatBerita, muatIklan, qPengguna, statusOrder, qOrder, statusDeposit, qDeposit]);
  const muatRef = useRef(muatSemua);
  useEffect(() => { muatRef.current = muatSemua; }, [muatSemua]);
  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => muatRef.current(), 30000);
    return () => clearInterval(t);
  }, [session]);

  // ---------- filter ----------
  const cariPengguna = (v) => { setQPengguna(v); debounce('pengguna', () => muatPengguna(v)); };
  const cariOrder = (v) => { setQOrder(v); debounce('order', () => muatOrder(statusOrder, v)); };
  const ubahStatusOrder = (v) => { setStatusOrder(v); muatOrder(v, qOrder); };
  const cariDeposit = (v) => { setQDeposit(v); debounce('deposit', () => muatDeposit(statusDeposit, v)); };
  const ubahStatusDeposit = (v) => { setStatusDeposit(v); muatDeposit(v, qDeposit); };

  // ---------- ubah saldo (sama dengan perintah /addsaldo di bot) ----------
  const ubahSaldo = async (uid, arah) => {
    const nominal = window.prompt(arah > 0 ? 'Tambah saldo berapa?' : 'Kurangi saldo berapa?', '10000');
    if (!nominal) return;
    const n = Math.round(Number(String(nominal).replace(/\D/g, '')) * arah);
    if (!n) { toast('Nominal tidak valid.'); return; }
    const r = await AUTH.api('/api/admin/saldo', { method: 'POST', body: JSON.stringify({ uid, nominal: n }) });
    if (!r.ok) { toast(r.error || 'Gagal mengubah saldo.'); return; }
    toast('Saldo ' + r.nama + ' sekarang ' + rupiah(r.saldo) + '.');
    await muatStatistik();
    muatPengguna(qPengguna);
  };

  // ---------- tambah/kurangi saldo lewat username / ID / email / nomor HP ----------
  const saldoCepat = async (rujukan, nominalMentah, arah) => {
    const n = Math.round(Number(String(nominalMentah).replace(/\D/g, '')) * arah);
    if (!String(rujukan || '').trim()) { toast('Tulis username, ID, email, atau nomor HP.'); return false; }
    if (!n) { toast('Nominal tidak valid.'); return false; }
    const r = await AUTH.api('/api/admin/saldo', { method: 'POST', body: JSON.stringify({ rujukan: String(rujukan).trim(), nominal: n }) });
    if (!r.ok) { toast(r.error || 'Gagal mengubah saldo.'); return false; }
    toast('Saldo ' + r.nama + (r.username ? ' (@' + r.username + ')' : '') + ' sekarang ' + rupiah(r.saldo) + '.');
    await muatStatistik();
    muatPengguna(qPengguna);
    return true;
  };

  // ---------- ekspor CSV pengguna ----------
  const ekspor = () => {
    const rows = [['uid', 'email', 'nama', 'telegram', 'saldo', 'order', 'belanja', 'gabung', 'role']];
    pengguna.forEach((u) => rows.push([u.uid, u.email, u.nama, u.telegram, u.saldo, u.order, u.belanja, u.gabung, u.role]));
    const csv = rows.map((r) => r.map((c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'yatoshi-pengguna.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('CSV ' + pengguna.length + ' akun diunduh.');
  };

  // ---------- berita & iklan ----------
  // Prototype hanya punya tombol tanpa form; di sini tombolnya memakai endpoint
  // POST /api/berita dan POST /api/iklan (yang menerima daftar lengkap).
  const nomorBaru = (list) => list.reduce((n, x) => {
    const m = String((x && x.id) || '').match(/(\d+)\s*$/);
    return Math.max(n, m ? Number(m[1]) : 0);
  }, 0) + 1;

  const tulisBerita = async () => {
    const judul = window.prompt('Judul berita?');
    if (!judul || !judul.trim()) return;
    const jenis = window.prompt('Jenis berita?', 'Pengumuman');
    if (jenis === null) return;
    const ringkas = window.prompt('Ringkasan singkat?', '');
    if (ringkas === null) return;
    // Baca daftar terbaru dulu: POST /api/berita mengganti seluruh daftar.
    const b = await AUTH.berita();
    if (!b.ok) { toast(b.error || 'Gagal memuat berita.'); return; }
    const list = b.berita || [];
    const item = {
      id: 'N-' + nomorBaru(list),
      tanggal: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      jenis: jenis.trim() || 'Pengumuman',
      judul: judul.trim(),
      ringkas: ringkas.trim(),
      status: 'terbit',
    };
    const r = await AUTH.api('/api/berita', { method: 'POST', body: JSON.stringify({ list: [...list, item] }) });
    if (!r.ok) { toast(r.error || 'Gagal menyimpan berita.'); return; }
    toast('Berita ditambahkan.');
    muatBerita();
  };

  const tambahIklan = async () => {
    const nama = window.prompt('Nama iklan?');
    if (!nama || !nama.trim()) return;
    const pemasang = window.prompt('Pemasang?', 'Yatoshi');
    if (pemasang === null) return;
    // Baca daftar terbaru dulu: POST /api/iklan mengganti seluruh daftar.
    const ik = await AUTH.iklan();
    if (!ik.ok) { toast(ik.error || 'Gagal memuat iklan.'); return; }
    const list = ik.iklan || [];
    const item = {
      id: 'AD-' + nomorBaru(list),
      nama: nama.trim(),
      isi: '',
      pemasang: pemasang.trim() || 'Yatoshi',
      slot: 'Dasbor',
      tayang: '-',
      status: 'jeda',
      klik: 0,
    };
    const r = await AUTH.api('/api/iklan', { method: 'POST', body: JSON.stringify({ list: [...list, item] }) });
    if (!r.ok) { toast(r.error || 'Gagal menyimpan iklan.'); return; }
    toast('Slot iklan ditambahkan.');
    muatIklan();
  };

  // Aksi baris: baca daftar terbaru, ubah, lalu simpan seluruh daftar lewat
  // endpoint yang sama dengan tombol atas.
  const ubahBerita = async (fn) => {
    const b = await AUTH.berita();
    if (!b.ok) { toast(b.error || 'Gagal memuat berita.'); return; }
    const hasil = fn(b.berita || []);
    const r = await AUTH.api('/api/berita', { method: 'POST', body: JSON.stringify({ list: hasil }) });
    if (!r.ok) { toast(r.error || 'Gagal menyimpan berita.'); return; }
    setBerita(hasil);
  };
  const toggleBerita = (i) => ubahBerita((list) => list.map((n, k) => k === i ? { ...n, status: n.status === 'terbit' ? 'draft' : 'terbit' } : n));
  const hapusBerita = (i) => {
    if (!window.confirm('Hapus berita ini?')) return;
    ubahBerita((list) => list.filter((_, k) => k !== i));
  };

  const ubahIklan = async (fn) => {
    const ik = await AUTH.iklan();
    if (!ik.ok) { toast(ik.error || 'Gagal memuat iklan.'); return; }
    const hasil = fn(ik.iklan || []);
    const r = await AUTH.api('/api/iklan', { method: 'POST', body: JSON.stringify({ list: hasil }) });
    if (!r.ok) { toast(r.error || 'Gagal menyimpan iklan.'); return; }
    setIklan(hasil);
  };
  const toggleIklan = (i) => ubahIklan((list) => list.map((a, k) => k === i ? { ...a, status: a.status === 'aktif' ? 'jeda' : 'aktif' } : a));
  const hapusIklan = (i) => {
    if (!window.confirm('Hapus slot iklan ini?')) return;
    ubahIklan((list) => list.filter((_, k) => k !== i));
  };

  const keluar = async () => {
    await AUTH.logout();
    router.push('/masuk');
  };

  if (!session) return null;

  const badge = (nama) => {
    if (nama === 'berita') return berita ? angka(berita.length) : '–';
    if (nama === 'iklan') return iklan ? angka(iklan.length) : '–';
    return stat ? angka(stat[nama]) : '–';
  };

  const tautan = (m) => (
    <a key={m.id} className={view === m.id ? 'is-on' : undefined} href={'#' + m.id} onClick={pilihView(m.id)}>
      <Ikon nama={m.id} />
      {m.label}
      {m.badge ? <span className="ui-badge">{badge(m.badge)}</span> : null}
    </a>
  );

  const rail = (
    <>
      <div className="app-rail__nav">
        <span className="app-rail__label">Menu</span>
        {MENU.map(tautan)}
      </div>
      <div className="app-rail__nav">
        <span className="app-rail__label">Akun</span>
        {MENU_AKUN.map(tautan)}
      </div>
    </>
  );

  const foot = (
    <>
      <span>{session.nama || 'Admin'}</span>
      <button className="btn btn--secondary btn--sm" type="button" onClick={keluar}>Keluar</button>
    </>
  );

  return (
    <AppShell title="Panel admin" railLabel="Menu admin" rail={rail} foot={foot} session={session} balance={saldo}>
      <Ringkasan aktif={view === 'ringkasan'} stat={stat} order={order} onView={pilihView} />
      <Pengguna aktif={view === 'pengguna'} rows={pengguna} q={qPengguna} onCari={cariPengguna} onSaldo={ubahSaldo} onSaldoCepat={saldoCepat} onEkspor={ekspor} />
      <Order aktif={view === 'order'} rows={order} status={statusOrder} q={qOrder} onStatus={ubahStatusOrder} onCari={cariOrder} />
      <Deposit aktif={view === 'deposit'} rows={deposit} status={statusDeposit} q={qDeposit} onStatus={ubahStatusDeposit} onCari={cariDeposit} />
      <Produk aktif={view === 'produk'} servers={(stat && stat.server) || []} />
      <Berita aktif={view === 'berita'} rows={berita || []} onTulis={tulisBerita} onToggle={toggleBerita} onHapus={hapusBerita} />
      <Iklan aktif={view === 'iklan'} rows={iklan || []} onTambah={tambahIklan} onToggle={toggleIklan} onHapus={hapusIklan} />
      <Situs aktif={view === 'situs'} />
      <Pengaturan aktif={view === 'pengaturan'} />
    </AppShell>
  );
}
