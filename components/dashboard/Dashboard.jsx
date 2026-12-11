'use client';
// Dasbor pelanggan Yatoshi: ringkasan, beli nomor OTP, deposit QRIS,
// riwayat order, favorit, berita mini dan iklan mini.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import RailMenu from '../RailMenu.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../AppShell.jsx';
import { AUTH, useGuard } from '../../lib/client-auth';
import { rupiah, angka } from '../../lib/format';
import { toast } from '../Toaster.jsx';
import BeliNomor from './BeliNomor.jsx';
import BeritaMini from './BeritaMini.jsx';
import Deposit from './Deposit.jsx';
import Favorit from './Favorit.jsx';
import Ringkasan from './Ringkasan.jsx';
import Riwayat from './Riwayat.jsx';
import { cocokNegara, labelStatusOrder, qrSel, sisaWaktu } from './fungsi.js';

export default function Dashboard() {
  // Dasbor boleh dibuka customer maupun admin; useGuard tanpa peran hanya
  // memastikan sudah masuk.
  const session = useGuard();
  const router = useRouter();

  const [config, setConfig] = useState(null);
  const [data, setData] = useState(null);
  const [server, setServer] = useState('4');
  const [countries, setCountries] = useState([]);
  const [negara, setNegara] = useState('');
  const [services, setServices] = useState([]);
  const [service, setService] = useState(null);
  const [serviceQuery, setServiceQuery] = useState('');
  const [active, setActive] = useState(null);
  const activeRef = useRef(null);
  const katalogSeq = useRef(0);
  const [now, setNow] = useState(() => Date.now());
  const [depositMin, setDepositMin] = useState(10000);
  const [depositMax, setDepositMax] = useState(9000000);
  const [depositPilihan, setDepositPilihan] = useState([]);
  const [depositNominal, setDepositNominal] = useState(10000);
  const [nominalInput, setNominalInput] = useState('');
  const [depositInv, setDepositInv] = useState(null);
  const [pending, setPending] = useState([]);
  const [pendingBusy, setPendingBusy] = useState('');
  const [beliLoading, setBeliLoading] = useState(false);
  const [depositLoading, setDepositLoading] = useState(false);
  const [cariInput, setCariInput] = useState('');
  const [riwayatCari, setRiwayatCari] = useState('');
  const [berita, setBerita] = useState([]);
  const [iklan, setIklan] = useState([]);
  const [hash, setHash] = useState('');

  const saldo = Number(data?.kpi?.saldo || 0);
  const favorit = data?.favorit || [];
  const servers = config?.servers || [];

  // ---------- layanan: semua ditampilkan, termurah dulu ----------
  const servicesUrut = useMemo(
    () => services.slice().sort((a, b) => a.jual - b.jual || a.nama.localeCompare(b.nama)),
    [services],
  );
  const q = serviceQuery.trim().toLowerCase();
  const layanan = q
    ? servicesUrut.filter((x) => (x.nama + ' ' + x.produk).toLowerCase().includes(q))
    : servicesUrut;
  const countLabel = q
    ? angka(layanan.length) + ' dari ' + angka(servicesUrut.length)
    : angka(servicesUrut.length) + ' layanan';

  const negaraObj = countries.find((c) => c.code === negara);
  const sumNegara = negaraObj ? (negaraObj.flag || '') + ' ' + negaraObj.name : (negara || '-');
  const sumHarga = service ? rupiah(service.jual) : '-';

  // ---------- order aktif & timer ----------
  const totalMs = active?.kadaluarsa && active?.dibuat ? Math.max(1, active.kadaluarsa - active.dibuat) : 1;
  const sisaMs = active?.kadaluarsa ? active.kadaluarsa - now : 0;
  const timerPct = active?.status === 'pending' && active?.kadaluarsa
    ? Math.max(0, Math.min(100, (sisaMs / totalMs) * 100)) : 0;
  const timerText = active?.status === 'pending' && active?.kadaluarsa
    ? (sisaMs > 0 ? sisaWaktu(sisaMs) : 'kedaluwarsa') : '-';
  const codeService = active
    ? active.service + (active.negara ? ' · ' + active.negara : '') + ' · Server ' + active.server
    : 'Pilih layanan, lalu beli nomor';
  const orderTag = active
    ? {
      label: labelStatusOrder(active.status),
      cls: active.status === 'pending' ? 'tag--wait' : active.status === 'success' ? 'tag--ok' : 'tag--bad',
    }
    : { label: 'Belum ada', cls: 'tag--plain' };

  // ---------- deposit ----------
  const totalBayar = depositInv ? Number(depositInv.deposit.total) : depositNominal;
  const masuk = depositInv ? Number(depositInv.deposit.amount) : depositNominal;
  const biaya = totalBayar !== masuk && totalBayar > masuk
    ? '(termasuk biaya ' + rupiah(totalBayar - masuk) + ')' : '';
  const expiryMs = depositInv ? Number(depositInv.deposit.expires || depositInv.deposit.kedaluwarsa || 0) : 0;
  const expiry = expiryMs
    ? 'Kode berlaku sampai ' + new Date(expiryMs).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB.'
    : '';
  const ditagih = depositInv ? Number(depositInv.deposit.dibayar || depositInv.deposit.amount) : 0;
  const dibayarInfo = depositInv && ditagih !== Number(depositInv.deposit.amount)
    ? 'Untuk menghindari antrean, tagihan dibuat ' + rupiah(ditagih) + '. Saldo masuk ' + rupiah(depositInv.deposit.amount) + '.'
    : '';
  const qrIsi = depositInv
    ? (depositInv.qris
      ? <img src={depositInv.qris} alt="QRIS deposit" width="220" height="220" style={{ borderRadius: '8px' }} />
      : qrSel(depositInv.seed || 7).map((on, i) => <i key={i} style={on ? undefined : { background: 'transparent' }}></i>))
    : null;

  // ---------- riwayat (difilter dari pencarian rail) ----------
  const orders = data?.orders || [];
  const cari = riwayatCari.trim().toLowerCase();
  const riwayat = cari
    ? orders.filter((o) => (o.id + ' ' + o.service + ' ' + (o.negara || '') + ' ' + (o.number || '') + ' ' + (o.otp || '') + ' ' + o.waktu).toLowerCase().includes(cari))
    : orders;
  const riwayatCount = riwayat.length + ' order' + (cari ? ' (dicari: "' + riwayatCari.trim() + '")' : '');
  const riwayatKosong = cari ? 'Tidak ada order yang cocok.' : 'Belum ada order di akun ini.';

  // ---------- fungsi data ----------
  const setActiveOrder = (o) => {
    activeRef.current = o;
    setActive(o);
    setNow(Date.now());
  };

  const muatPending = async () => {
    const p = await AUTH.api('/api/deposit/pending');
    setPending((p.ok && p.pending) || []);
  };

  const muatDashboard = async () => {
    const d = await AUTH.dashboard();
    if (!d.ok) { toast(d.error || 'Gagal memuat dasbor.'); return; }
    setData(d);
    const pendingOrder = (d.orders || []).find((o) => o.status === 'pending');
    const o = activeRef.current;
    if (pendingOrder && (!o || o.id !== pendingOrder.id)) setActiveOrder(pendingOrder);
    else if (!pendingOrder && o && o.status === 'pending') setActiveOrder(null);
    muatPending();
  };

  const muatBerita = async () => {
    const b = await AUTH.berita();
    setBerita((b.ok && b.berita) || []);
    const ik = await AUTH.iklan();
    setIklan((ik.ok && ik.iklan) || []);
  };

  const muatLayanan = async (serverId, kodeNegara, produkKode) => {
    const seq = ++katalogSeq.current;
    const r = await AUTH.services(serverId, kodeNegara);
    if (seq !== katalogSeq.current) return;
    if (!r.ok) { setServices([]); setService(null); return; }
    const daftar = r.layanan || [];
    const urut = daftar.slice().sort((a, b) => a.jual - b.jual || a.nama.localeCompare(b.nama));
    setServices(daftar);
    setServiceQuery('');
    const pilih = (produkKode && (urut.find((x) => x.produk === produkKode) || urut.find((x) => x.nama === produkKode))) || urut[0] || null;
    setService(pilih);
  };

  const pilihServer = async (id, kodeNegara, produkKode, negaraNama) => {
    setServer(id);
    setCountries([]);
    setNegara('');
    setServices([]);
    setService(null);
    setServiceQuery('');
    const seq = ++katalogSeq.current;
    const cr = await AUTH.countries(id);
    if (seq !== katalogSeq.current) return;
    const list = cr.ok ? (cr.negara || []) : [];
    setCountries(list);
    let kode = list[0]?.code || 'id';
    if (kodeNegara && list.some((c) => c.code === kodeNegara)) kode = kodeNegara;
    else if (negaraNama) { const cocok = cocokNegara(list, negaraNama); if (cocok) kode = cocok; }
    setNegara(kode);
    await muatLayanan(id, kode, produkKode);
  };

  const gantiNegara = async (kode) => {
    setNegara(kode);
    await muatLayanan(server, kode);
  };

  // ---------- order ----------
  const beli = async () => {
    if (!service) { toast('Pilih layanan dulu.'); return; }
    setBeliLoading(true);
    const r = await AUTH.order({ server, negara, produk: service.produk, provider: service.provider });
    setBeliLoading(false);
    if (!r.ok) {
      const err = String(r.error || 'Order gagal.');
      if (/stok/i.test(err)) {
        // Stok di provider bisa habis di antara katalog dimuat dan pembelian:
        // muat ulang daftar supaya pilihan otomatis jatuh ke layanan tersedia.
        toast('Stok layanan itu habis. Katalog dimuat ulang.');
        await muatLayanan(server, negara, '');
      } else {
        toast(err);
        if (/saldo/i.test(err)) window.location.hash = 'deposit';
      }
      return;
    }
    toast('Nomor dibeli. Menunggu kode OTP.');
    setActiveOrder(r.order);
    await muatDashboard();
  };

  const salin = async (teks) => {
    try {
      await navigator.clipboard.writeText(teks);
      toast('Kode disalin: ' + teks);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = teks;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Kode disalin: ' + teks); }
      catch { toast('Tidak bisa menyalin di browser ini'); }
      ta.remove();
    }
  };
  const salinKode = () => { if (active?.otp) salin(active.otp.replace(' ', '')); };
  const salinNomor = () => { if (active?.number) salin(active.number); };

  const batalOrder = async () => {
    const o = activeRef.current;
    if (!o) return;
    const r = await AUTH.batalOrder(o.id);
    if (!r.ok) { toast(r.error || 'Gagal membatalkan.'); return; }
    setActiveOrder(r.order);
    toast(r.order.refunded ? 'Order dibatalkan, saldo dikembalikan.' : 'Permintaan batal dikirim.');
    await muatDashboard();
  };

  const mintaUlang = async () => {
    const o = activeRef.current;
    if (!o) return;
    const r = await AUTH.resendOrder(o.id);
    if (!r.ok) { toast(r.error || 'Gagal mengirim ulang.'); return; }
    setActiveOrder(r.order);
    toast('Permintaan kode ulang dikirim.');
  };

  // ---------- deposit ----------
  const setNominal = (n) => {
    n = Math.round(Number(n) || 0);
    if (!Number.isFinite(n) || n < depositMin) { toast('Minimal deposit ' + rupiah(depositMin) + '.'); return false; }
    if (n > depositMax) { toast('Maksimal deposit ' + rupiah(depositMax) + '.'); return false; }
    setDepositNominal(n);
    return true;
  };

  const pakaiNominal = () => {
    const raw = String(nominalInput || '').replace(/\D/g, '');
    if (!raw) { toast('Isi dulu nominalnya, contoh: 750000'); return; }
    if (setNominal(Number(raw))) {
      setNominalInput('');
      toast('Nominal ' + rupiah(Number(raw)) + ' dipakai.');
    }
  };

  const buatQris = async () => {
    setDepositLoading(true);
    const r = await AUTH.deposit(depositNominal);
    setDepositLoading(false);
    if (!r.ok) { toast(r.error || 'Gagal membuat tagihan.'); return; }
    setDepositInv({ ...r, seed: depositNominal + 11 });
    muatPending();
    toast('Tagihan ' + rupiah(r.deposit.amount) + ' dibuat. Bayar sesuai total, lalu tekan "Cek pembayaran".');
  };

  const cekPembayaran = async () => {
    if (!depositInv) { await buatQris(); return; }
    const r = await AUTH.cekDeposit(depositInv.deposit.id);
    if (!r.ok) { toast(r.error || 'Gagal cek pembayaran.'); return; }
    if (r.status === 'paid') {
      toast('Pembayaran diterima. Saldo bertambah ' + rupiah(r.deposit.amount) + '.');
      setDepositInv(null);
      await muatDashboard();
      return;
    }
    toast(r.status === 'expired' ? 'Tagihan kedaluwarsa. Buat tagihan baru.' : 'Belum terbayar. Scan QRIS lalu coba lagi.');
  };

  const cekPending = async (id) => {
    setPendingBusy('cek:' + id);
    const r = await AUTH.cekDeposit(id);
    setPendingBusy('');
    if (!r.ok) { toast(r.error || 'Gagal cek pembayaran.'); return; }
    if (r.status === 'paid') toast('Pembayaran diterima. Saldo bertambah ' + rupiah(r.deposit.amount) + '.');
    else toast(r.status === 'expired' ? 'Tagihan kedaluwarsa.' : 'Belum terbayar. Coba lagi setelah membayar.');
    await muatDashboard();
  };

  const batalPending = async (id) => {
    if (!window.confirm('Batalkan tagihan ini? Kalau nanti dibayar, saldonya tetap masuk.')) return;
    setPendingBusy('batal:' + id);
    const r = await AUTH.batalDeposit(id);
    setPendingBusy('');
    if (!r.ok) { toast(r.error || 'Gagal membatalkan tagihan.'); return; }
    if (r.status === 'paid') toast('Tagihan ini ternyata sudah dibayar. Saldo bertambah ' + rupiah(r.deposit.amount) + '.');
    else toast('Tagihan dibatalkan. Kamu bisa membuat tagihan baru.');
    await muatDashboard();
  };

  // ---------- pencarian, favorit, keluar ----------
  const cariRiwayat = () => {
    setRiwayatCari(cariInput);
    window.location.hash = 'riwayat';
  };

  const beliLagi = async (f) => {
    await pilihServer(String(f.server || server), undefined, f.produk, f.negara);
    window.location.hash = 'beli';
    toast('Layanan ' + f.nama + ' dipilih. Tekan Beli nomor.');
  };

  const keluar = async () => {
    await AUTH.logout();
    router.push('/masuk');
  };

  // ---------- efek ----------
  // rail: tandai item yang cocok dengan hash halaman
  useEffect(() => {
    const onHash = () => setHash(window.location.hash.slice(1));
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // muat data awal setelah sesi siap
  useEffect(() => {
    if (!session) return;
    let mati = false;
    (async () => {
      const cfg = await AUTH.config();
      if (mati) return;
      if (!cfg.ok) { toast('Gagal memuat konfigurasi server.'); return; }
      setConfig(cfg);
      const min = Number(cfg.deposit?.min) || 10000;
      const max = Number(cfg.deposit?.max) || 9000000;
      setDepositMin(min);
      setDepositMax(max);
      const pilihan = (cfg.deposit?.pilihan || []).filter((n) => n >= min && n <= max);
      setDepositPilihan(pilihan);
      setDepositNominal(pilihan.includes(50000) ? 50000 : (pilihan[0] || min));
      const daftar = cfg.servers || [];
      const awal = daftar.some((s) => s.id === '4') ? '4' : (daftar[0]?.id || '4');
      await pilihServer(awal);
      if (mati) return;
      await muatDashboard();
      if (mati) return;
      await muatBerita();
    })();
    return () => { mati = true; };
    // Fungsi di atas hanya memakai setter/ref, cukup dijalankan sekali per sesi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // detak timer order aktif
  useEffect(() => {
    if (!active || active.status !== 'pending' || !active.kadaluarsa) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  // cek status order ke server setiap 8 detik selama pending
  useEffect(() => {
    if (!active || active.status !== 'pending') return;
    const id = active.id;
    const t = setInterval(async () => {
      const o = activeRef.current;
      if (!o || o.id !== id || o.status !== 'pending') return;
      const r = await AUTH.cekOrder(id);
      if (!r.ok) return;
      const baru = r.order;
      if (baru.status !== o.status || baru.otp !== o.otp) {
        setActiveOrder(baru);
        if (baru.otp && baru.otp !== o.otp) toast('Kode OTP diterima: ' + baru.otp);
        muatDashboard();
      }
    }, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.status]);

  // segarkan angka & status order secara berkala
  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => {
      if (!activeRef.current || activeRef.current.status === 'pending') muatDashboard();
    }, 20000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // ---------- tampilan ----------
  const railAktif = (id) => ((hash ? hash === id : id === 'ringkasan') ? 'is-on' : undefined);

  return (
    <>
    <a className="skip-link" href="#main">Langsung ke isi</a>
    <AppShell
      title="Dasbor"
      railLabel="Menu akun"
      notif={2}
      pengguna
      banner
      balance={saldo}
      session={session}
      foot={
        <>
          <span>Akun · {session?.nama || 'saya'}</span>
          <button className="btn btn--secondary btn--sm" type="button" onClick={keluar}>Keluar</button>
        </>
      }
      rail={
        <>
          <label className="app-rail__search" htmlFor="app-search">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
            <input id="app-search" type="search" placeholder="Cari order, layanan…" autoComplete="off"
              value={cariInput} onChange={(e) => setCariInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); cariRiwayat(); } }} />
          </label>
          <div className="app-rail__nav">
            <span className="app-rail__label">Utama</span>
            <a className={railAktif('ringkasan')} href="#ringkasan"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M5 6h6M5 9h4" /></svg>Ringkasan</a>
            <a className={railAktif('beli')} href="#beli"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 7h12" /></svg>Beli nomor</a>
            <a className={railAktif('deposit')} href="#deposit"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" /></svg>Isi saldo</a>
            <a className={railAktif('riwayat')} href="#riwayat"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>Riwayat</a>
            <a className={railAktif('favorit')} href="#favorit"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.4a2.9 2.9 0 0 1 5.5 1.8C13.5 10 8 13.5 8 13.5Z" /></svg>Favorit</a>
          </div>
          <RailMenu />
          <div className="app-rail__nav">
            <span className="app-rail__label">Info &amp; layanan</span>
            <Link href="/berita"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 2.5h7.5v11H3z" /><path d="M10.5 5H13v8.5H3" /><path d="M5 5.5h3.5M5 8h3.5M5 10.5h2" /></svg>Berita &amp; promo<span className="ui-badge">2</span></Link>
            <Link href="/#harga"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2.5 8.5v-6h6l5 5-5 5z" /><circle cx="5.5" cy="5.5" r="1" /></svg>Harga &amp; paket</Link>
            <Link href="/kebijakan"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M4 2.5h8v11H4z" /><path d="M6 5.5h4M6 8h4M6 10.5h2" /></svg>Kebijakan</Link>
          </div>
          <div className="app-rail__nav">
            <span className="app-rail__label">Akun</span>
            <Link href="/admin"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2 3 4v4c0 3 2.2 5 5 6 2.8-1 5-3 5-6V4z" /></svg>Panel admin</Link>
          </div>
          <div className="app-rail__ad">
            <span>Iklan</span>
            <b>Panel hosting mulai Rp 1.000</b>
            <p>Paket 1GB sampai 10GB untuk bot dan website.</p>
            <Link className="btn btn--primary btn--sm" href="/#harga">Lihat paket</Link>
          </div>
        </>
      }
    >
      <Ringkasan data={data} config={config} saldo={saldo} depositPilihan={depositPilihan} depositMin={depositMin} />
      <BeliNomor
        config={config}
        servers={servers}
        server={server}
        onServer={(id) => pilihServer(id)}
        countries={countries}
        negara={negara}
        onNegara={gantiNegara}
        layanan={layanan}
        service={service}
        query={serviceQuery}
        onQuery={setServiceQuery}
        onService={setService}
        countLabel={countLabel}
        sumNegara={sumNegara}
        sumHarga={sumHarga}
        onBeli={beli}
        beliLoading={beliLoading}
        active={active}
        orderTag={orderTag}
        timerPct={timerPct}
        timerText={timerText}
        codeService={codeService}
        onCopyCode={salinKode}
        onCopyNumber={salinNomor}
        onCancel={batalOrder}
        onResend={mintaUlang}
      />
      <Deposit
        min={depositMin}
        max={depositMax}
        pilihan={depositPilihan}
        nominal={depositNominal}
        onNominal={setNominal}
        custom={nominalInput}
        onCustom={setNominalInput}
        onPakai={pakaiNominal}
        qrIsi={qrIsi}
        masuk={masuk}
        total={totalBayar}
        biaya={biaya}
        expiry={expiry}
        dibayarInfo={dibayarInfo}
        onBuat={buatQris}
        onCek={cekPembayaran}
        loading={depositLoading}
        pending={pending}
        pendingBusy={pendingBusy}
        onCekPending={cekPending}
        onBatalPending={batalPending}
      />
      <Riwayat rows={riwayat} countText={riwayatCount} emptyText={riwayatKosong} />
      <Favorit items={favorit} onPick={beliLagi} />
      <BeritaMini berita={berita} iklan={iklan} />
    </AppShell>
    </>
  );
}
