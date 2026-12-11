'use client';
// View #iklan: slot iklan dari /api/iklan.
import { angka } from '../../lib/format';
import { EmptyRow, Tag, View } from './ui.jsx';

export default function Iklan({ aktif, rows, onTambah, onToggle, onHapus }) {
  return (
    <View id="iklan" active={aktif}>
      <div className="page-head">
        <div>
          <h1>Iklan</h1>
          <p>Slot iklan di dasbor dan halaman berita. Prototipe: status bisa diubah, tidak ada jaringan iklan sungguhan.</p>
        </div>
        <div className="btn-row">
          <button className="btn btn--secondary" type="button" id="tambah-iklan" onClick={onTambah}>Tambah slot</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Iklan</th><th>Pemasang</th><th>Slot</th><th>Tayang</th><th>Klik</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody id="ads-body">
            {rows.length ? rows.map((a, i) => (
              <tr key={a.id || i}>
                <td>{a.nama}</td>
                <td>{a.pemasang}</td>
                <td>{a.slot}</td>
                <td>{a.tayang}</td>
                <td className="num">{angka(a.klik || 0)}</td>
                <td><Tag tone={a.status === 'aktif' ? 'ok' : 'plain'}>{a.status}</Tag></td>
                <td>
                  <span className="btn-row" style={{ gap: 6 }}>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onToggle(i)}>
                      {a.status === 'aktif' ? 'Jeda' : 'Aktifkan'}
                    </button>
                    <button className="btn btn--secondary btn--sm" type="button" onClick={() => onHapus(i)}>Hapus</button>
                  </span>
                </td>
              </tr>
            )) : <EmptyRow span={7}>Belum ada iklan.</EmptyRow>}
          </tbody>
        </table>
      </div>
    </View>
  );
}
