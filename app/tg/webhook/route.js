// Webhook Telegram: Telegram mengirim update bot ke sini. Verifikasi secret
// token dan pemrosesan update tetap di webapi (satu sumber dengan server lama).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(request) {
  const { layani } = await import('../../../lib/web-bridge.js');
  return layani(request);
}

export { handle as GET, handle as POST };
