// Baca satu nilai dari source/setting.js untuk dipakai skrip bash.
//   node scripts/config-value.mjs tunnel.token
//   node scripts/config-value.mjs server.port
// Keluar tanpa output (kode 1) bila nilainya kosong/tidak ada, supaya skrip
// pemanggil bisa memakai default-nya sendiri.
import { readFile } from 'node:fs/promises'

const key = process.argv[2]
if (!key) {
  console.error('pemakaian: node scripts/config-value.mjs <kunci>  (contoh: tunnel.token)')
  process.exit(2)
}

const source = await readFile(new URL('../source/setting.js', import.meta.url), 'utf8')
// setting.js adalah data ESM murni. Impor lewat data URL supaya tetap terbaca
// apa pun pengaturan "type" di package.json.
const mod = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

let value = mod.default
for (const part of key.split('.')) {
  if (value === null || typeof value !== 'object') {
    value = undefined
    break
  }
  value = value[part]
}

if (value === undefined || value === null || value === '') process.exit(1)
if (typeof value === 'object') console.log(JSON.stringify(value))
else console.log(String(value))
