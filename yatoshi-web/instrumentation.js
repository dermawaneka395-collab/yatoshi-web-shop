// Dijalankan sekali saat server Next.js hidup: menyalakan bot Telegram dan
// pemantau OTP/deposit di proses yang sama dengan route handler API.
// Dimatikan saat build dan saat YATOSHI_BOT=off (dev/test).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;

  // Diagnosis: catat hanya ADA / TIDAK ADA untuk variabel penting (nilai tidak pernah ditampilkan).
  const cek = ['APP_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'ADMIN_EMAILS', 'DITZNESIA_API_KEY', 'PORT'];
  const laporan = cek.map((k) => `${k}=${process.env[k] ? 'ada' : 'TIDAK ADA'}`).join(' ');
  console.log('[env] ' + laporan);

  if (process.env.YATOSHI_BOT === 'off') return;
  const { startBot } = await import('./lib/backend.js');
  startBot().catch((e) => console.error('[Telegram]', e?.message || e));
}
