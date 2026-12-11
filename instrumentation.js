// Dijalankan sekali saat server hidup: bot Telegram dan pemantau OTP/deposit di proses yang sama.
// Error yang tidak tertangkap dicatat, tidak mematikan server. Bot dinyalakan ulang otomatis bila gagal start.

function catatError(jenis, e) {
  const pesan = (e && (e.stack || e.message)) || String(e);
  console.error(`[${jenis}] ${String(pesan).slice(0, 800)}`);
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;

  // Tangkap error global: tanpa ini, satu promise yang gagal bisa mematikan seluruh server.
  if (!globalThis.__yatoshiHandlerTerpasang) {
    globalThis.__yatoshiHandlerTerpasang = true;
    process.on('unhandledRejection', (e) => catatError('unhandledRejection', e));
    process.on('uncaughtException', (e) => catatError('uncaughtException', e));
  }

  // Diagnosis: hanya ADA / TIDAK ADA untuk variabel penting. Nilai tidak pernah ditampilkan.
  const cek = ['APP_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'ADMIN_EMAILS', 'DITZNESIA_API_KEY', 'TG_BOT_TOKEN', 'DIPAY_APIKEY', 'PORT'];
  console.log('[env] ' + cek.map((k) => `${k}=${process.env[k] ? 'ada' : 'TIDAK ADA'}`).join(' '));

  if (process.env.YATOSHI_BOT === 'off') return;

  // Nyalakan bot. Kalau gagal, coba lagi tiap 30 detik (tidak berhenti selamanya).
  const mulai = async (percobaan = 1) => {
    try {
      const { startBot } = await import('./lib/backend.js');
      await startBot();
      console.log('[bot] berjalan');
    } catch (e) {
      catatError('bot-gagal-start', e);
      const tunggu = Math.min(30000 * percobaan, 300000);
      setTimeout(() => mulai(percobaan + 1), tunggu);
    }
  };
  mulai();
}
