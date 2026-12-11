'use client';
// View #produk: server OTP dan paket panel dari konfigurasi toko.
import { Tag, View } from './ui.jsx';

export default function Produk({ aktif, servers }) {
  return (
    <View id="produk" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Produk</h1>
          <p>Server OTP, layanan populer dan paket dari konfigurasi toko.</p>
        </div>
      </div>

      <div className="app-block">
        <div className="app-block__head"><h2>Server OTP</h2><span className="t-small">8 server</span></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Server</th><th>Status</th><th>Negara default</th><th>Mode</th></tr></thead>
            <tbody id="servers-body">
              {servers.length ? servers.map((x, i) => (
                <tr key={i}>
                  <td>{x.nama}</td>
                  <td>{x.aktif ? <Tag tone="ok">Aktif</Tag> : <Tag>Nonaktif</Tag>}</td>
                  <td>{x.negaraDefault}</td>
                  <td>{x.tanpaNegara ? 'WA siap pakai' : 'Negara lalu layanan'}</td>
                </tr>
              )) : (
                <tr><td colSpan={4} className="table__empty">Belum ada server yang bisa ditampilkan.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="app-block">
        <div className="app-block__head"><h2>Paket panel hosting</h2><span className="t-small">Dari fitur.config.js</span></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Paket</th><th>RAM</th><th>Harga</th><th>Aksi</th></tr></thead>
            <tbody id="panel-body">
              <tr><td colSpan={4} className="table__empty">Belum ada paket panel dari API.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </View>
  );
}
