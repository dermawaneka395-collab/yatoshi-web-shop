// Format angka yang dipakai semua halaman (sama dengan prototipe).
export const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
export const angka = (n) => Number(n || 0).toLocaleString('id-ID');

export const statusOrder = (st) => ({
  success: { label: 'Selesai', tag: 'tag--ok' },
  pending: { label: 'Menunggu', tag: 'tag--wait' },
  waiting: { label: 'Menunggu', tag: 'tag--wait' },
  canceled: { label: 'Batal', tag: 'tag--bad' },
  expired: { label: 'Kedaluwarsa', tag: 'tag--plain' },
}[st] || { label: st || '-', tag: 'tag--plain' });

export const statusDeposit = (st) => ({
  paid: { label: 'Lunas', tag: 'tag--ok' },
  pending: { label: 'Menunggu', tag: 'tag--wait' },
  expired: { label: 'Kedaluwarsa', tag: 'tag--plain' },
  cancelled: { label: 'Dibatalkan', tag: 'tag--plain' },
}[st] || { label: st || '-', tag: 'tag--plain' });
