// Membuat hash sandi admin untuk ADMIN_SANDI_HASH.
//   node scripts/buat-sandi-admin.mjs "sandi-admin-minimal-12-karakter"
// Salin hasilnya ke environment variable ADMIN_SANDI_HASH. Sandi asli tidak disimpan di mana pun.
import crypto from 'node:crypto';

const sandi = process.argv[2] || '';
if (sandi.length < 12) {
  console.error('Pakai: node scripts/buat-sandi-admin.mjs "sandi-minimal-12-karakter"');
  process.exit(1);
}
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(sandi, salt, 64);
console.log(`ADMIN_SANDI_HASH=${salt.toString('hex')}:${hash.toString('hex')}`);
