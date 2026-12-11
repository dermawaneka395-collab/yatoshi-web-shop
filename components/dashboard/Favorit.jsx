'use client';
// Favorit layanan yang disimpan dari halaman detail; sekali tekan memilih
// server/negara/layanan di bagian beli.
export default function Favorit({ items, onPick }) {
  return (
    <section className="app-block" id="favorit" aria-labelledby="favorit-h">
      <div className="app-block__head">
        <h2 id="favorit-h">Favorit</h2>
        <span className="t-small">Sampai 10 layanan, sekali tekan untuk membeli lagi</span>
      </div>
      <div className="chips" id="favorit-chips">
        {items.length ? items.map((f, i) => (
          <button key={i} className="chip" type="button" onClick={() => onPick(f)}
            title={[f.nama, f.negara, f.server ? 'Server ' + f.server : ''].filter(Boolean).join(' · ')}>
            {f.nama}{f.negara ? ' · ' + f.negara : ''}
          </button>
        )) : (
          <span className="hint">Favorit akan muncul setelah kamu menyimpan layanan dari halaman detail.</span>
        )}
      </div>
    </section>
  );
}
