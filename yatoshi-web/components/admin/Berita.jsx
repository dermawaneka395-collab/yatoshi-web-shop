'use client';
// View #berita: daftar berita dari /api/berita.
import { EmptyRow, Tag, View } from './ui.jsx';

export default function Berita({ aktif, rows, onTulis, onToggle, onHapus }) {
  return (
    <View id="berita" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Berita</h1>
          <p>4 berita terbit untuk halaman pelanggan. Tulis, jadwalkan atau sembunyikan dari sini.</p>
        </div>
        <div className="btn-row">
          <button className="btn btn--primary" type="button" id="tulis-berita" onClick={onTulis}>Tulis berita</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Judul</th><th>Tanggal</th><th>Jenis</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody id="news-body">
            {rows.length ? rows.map((n, i) => (
              <tr key={n.id || i}>
                <td>{n.judul}</td>
                <td>{n.tanggal}</td>
                <td>{n.jenis}</td>
                <td><Tag tone={n.status === 'terbit' ? 'ok' : 'plain'}>{n.status}</Tag></td>
                <td>
                  <span className="btn-row" style={{ gap: 6 }}>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onToggle(i)}>
                      {n.status === 'terbit' ? 'Sembunyikan' : 'Terbitkan'}
                    </button>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onHapus(i)}>Hapus</button>
                  </span>
                </td>
              </tr>
            )) : <EmptyRow span={5}>Belum ada berita.</EmptyRow>}
          </tbody>
        </table>
      </div>
    </View>
  );
}
