// Pulihkan backup penuh (satu zip berisi seluruh proyek + database) ke folder proyek.
//
//   node scripts/restore-backup.mjs backup.zip              (pulihkan database saja)
//   node scripts/restore-backup.mjs backup.zip --semua      (pulihkan seluruh proyek + .env.production)
//   node scripts/restore-backup.mjs backup.zip --tujuan /tmp/uji
//
// Aman: file lama dicadangkan dulu dengan akhiran .lama-<waktu>.
// Hentikan server dulu sebelum memulihkan.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const iTujuan = args.indexOf('--tujuan')
const tujuan = iTujuan >= 0 ? path.resolve(args[iTujuan + 1]) : ROOT
const zipPath = args.find((a, i) => !a.startsWith('--') && i !== iTujuan + 1)
const semua = args.includes('--semua')

if (!zipPath) {
  console.error('pemakaian: node scripts/restore-backup.mjs <backup.zip> [--semua] [--tujuan <folder>]')
  process.exit(2)
}

function bacaZip(file) {
  const buf = fs.readFileSync(file)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Bukan file zip yang valid')
  const jumlah = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const isi = new Map()
  for (let n = 0; n < jumlah; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Direktori zip rusak')
    const metode = buf.readUInt16LE(p + 10)
    const csize = buf.readUInt32LE(p + 20)
    const nlen = buf.readUInt16LE(p + 28)
    const xlen = buf.readUInt16LE(p + 30)
    const clen = buf.readUInt16LE(p + 32)
    const lho = buf.readUInt32LE(p + 42)
    const nama = buf.toString('utf8', p + 46, p + 46 + nlen)
    p += 46 + nlen + xlen + clen
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28)
    const mentah = buf.subarray(start, start + csize)
    isi.set(nama, metode === 8 ? zlib.inflateRawSync(mentah) : Buffer.from(mentah))
  }
  return isi
}

const waktu = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
let entri
try { entri = bacaZip(zipPath) } catch (e) { console.error(`❌ Gagal membaca backup: ${e.message}`); process.exit(1) }

// 1. Database (wajib). Format baru: source/data/database.json. Format lama: data/database.json.
const dbNama = entri.has('source/data/database.json') ? 'source/data/database.json' : 'data/database.json'
const dbBaru = entri.get(dbNama)
if (!dbBaru) { console.error('❌ File backup tidak berisi database.json; tidak ada yang diubah.'); process.exit(1) }
try { JSON.parse(dbBaru.toString('utf8')) } catch { console.error('❌ database.json di backup rusak; database Anda TIDAK diubah.'); process.exit(1) }

const dbDst = path.join(tujuan, 'source', 'data', 'database.json')
fs.mkdirSync(path.dirname(dbDst), { recursive: true })
if (fs.existsSync(dbDst)) {
  fs.copyFileSync(dbDst, `${dbDst}.lama-${waktu}`)
  console.log(`Database lama dicadangkan: ${dbDst}.lama-${waktu}`)
}
fs.writeFileSync(dbDst, dbBaru)
console.log(`✅ Database dipulihkan (${(dbBaru.length / 1024).toFixed(1)} KB)`)

// 2. Seluruh proyek (opsional, --semua)
if (semua) {
  let n = 0
  for (const [nama, data] of entri) {
    if (nama === dbNama) continue
    const dst = path.join(tujuan, nama)
    const rel = path.relative(tujuan, dst)
    if (rel.startsWith('..') || path.isAbsolute(rel)) continue
    if (fs.existsSync(dst)) fs.copyFileSync(dst, `${dst}.lama-${waktu}`)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, data)
    n++
  }
  console.log(`✅ ${n} file proyek dipulihkan (versi lama diberi akhiran .lama-${waktu}).`)
}

console.log('\nLangkah berikutnya: npm install, npm run build, lalu jalankan server. Login ulang diperlukan.')
