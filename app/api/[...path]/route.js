// Semua endpoint /api/* diteruskan ke webapi Yatoshi (sumber logika yang sama).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(request) {
  const { layani } = await import('../../../lib/web-bridge.js');
  return layani(request);
}

export { handle as GET, handle as POST, handle as OPTIONS, handle as PUT, handle as PATCH, handle as DELETE, handle as HEAD };
