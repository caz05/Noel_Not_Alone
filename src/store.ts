import { createClient } from '@supabase/supabase-js';
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
const db = url && key ? createClient(url, key) : null;
export const online = !!db;
const demo: Record<string, Record<number, string>> = {};

export async function getSlots(frame: string): Promise<Record<number, string>> {
  if (!db) return { ...(demo[frame] ?? {}) };
  const { data, error } = await db.from('slots').select('slot,path').eq('frame', frame);
  if (error) throw new Error('Không tải được khung. Hãy tải lại trang.');
  return Object.fromEntries(data.map(r => [r.slot, db.storage.from('faces').getPublicUrl(r.path).data.publicUrl]));
}

export async function addSlot(frame: string, slot: number, canvas: HTMLCanvasElement) {
  if (!db) {
    demo[frame] ??= {};
    demo[frame][slot] = canvas.toDataURL('image/png');
    return;
  }
  const blob = await new Promise<Blob>(ok => canvas.toBlob(b => ok(b!), 'image/png'));
  const path = `${frame}/${crypto.randomUUID()}.png`;
  const up = await db.storage.from('faces').upload(path, blob, { contentType: 'image/png' });
  if (up.error) throw new Error('Tải ảnh lên chưa được. Kiểm tra mạng rồi thử lại.');
  const { error } = await db.from('slots').insert({ frame, slot, path });
  if (error) throw new Error(error.code === '23505' ? 'Ô này vừa có người chọn. Hãy chọn ô khác.' : 'Chưa lưu được. Hãy thử lại.');
}
