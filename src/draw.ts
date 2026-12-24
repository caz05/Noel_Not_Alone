export type Sticker = { e: string; x: number; y: number; size: number };
export type Src = HTMLImageElement | HTMLVideoElement;

export const loadImg = (url: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => ok(i); i.onerror = fail; i.src = url;
});

/** Vẽ ảnh lấp đầy hình tròn; zoom và lệch (dx, dy) để căn mặt */
export function face(c: CanvasRenderingContext2D, src: Src | null, x: number, y: number, r: number,
  zoom = 1, dx = 0, dy = 0, mirror = false, label = '', rotation = 0, circular = true,
  crop?: { top: number; right: number; bottom: number; left: number },
  targetRect?: { width: number; height: number }) {
  c.save();
  if (circular) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  }
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src?.width ?? 0;
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src?.height ?? 0;
  if (src && w) {
    const cLeft = crop?.left ?? 0;
    const cTop = crop?.top ?? 0;
    const cRight = crop?.right ?? 0;
    const cBottom = crop?.bottom ?? 0;
    const sx = w * cLeft / 100;
    const sy = h * cTop / 100;
    const sw = w * (1 - (cLeft + cRight) / 100);
    const sh = h * (1 - (cTop + cBottom) / 100);
    const targetW = targetRect?.width ?? 2 * r;
    const targetH = targetRect?.height ?? 2 * r;
    const s = Math.max(targetW / sw, targetH / sh) * zoom;
    c.translate(x + dx, y + dy);
    c.rotate(rotation);
    if (targetRect) {
      const cos = Math.abs(Math.cos(rotation));
      const sin = Math.abs(Math.sin(rotation));
      const rotatedW = sw * s * cos + sh * s * sin;
      const rotatedH = sw * s * sin + sh * s * cos;
      const fit = Math.min(targetW / rotatedW, targetH / rotatedH);
      c.scale(fit, fit);
    }
    if (mirror) c.scale(-1, 1);
    c.drawImage(src, sx, sy, sw, sh, -sw * s / 2, -sh * s / 2, sw * s, sh * s);
  }
  c.restore();
}

export function background(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#14463a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { c.beginPath(); c.arc((i * 263) % w, (i * 419) % h, 2 + i % 4, 0, 7); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 80px Georgia, serif'; c.fillText('Giáng Sinh an lành', w / 2, 90);
  c.font = '90px sans-serif'; c.fillText('🎄', 80, h - 80); c.fillText('🎁', w - 80, h - 80);
}

export function stickers(c: CanvasRenderingContext2D, list: Sticker[]) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
  for (const s of list) { c.font = `${s.size}px sans-serif`; c.fillText(s.e, s.x, s.y); }
}
