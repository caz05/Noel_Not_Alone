import { useEffect, useRef, useState, PointerEvent } from 'react';
import { face, loadImg, stickers, Sticker, Src } from './draw';

const EMOJI = ['🎅', '🎄', '⛄', '🦌', '🎁', '⭐', '❄️', '🔔', '👑', '🕶️', '❤️'];
type Props = {
  width: number; height: number;
  spot: { x: number; y: number; r: number };
  base?: (c: CanvasRenderingContext2D) => void;
  adminOverlay?: (c: CanvasRenderingContext2D) => void;
  overlay?: (c: CanvasRenderingContext2D) => void;
  personCircular?: boolean;
  adminTransform?: { x: number; y: number; r: number };
  onAdminMove?: (x: number, y: number) => void;
  onAdminZoom?: (zoom: number) => void;
  onAdminRotate?: (rotation: number) => void;
  initialSrc?: string;
  cropOnly?: boolean;
  action: string; onDone: (canvas: HTMLCanvasElement) => void | Promise<void>;
};

export default function Editor({ width, height, spot, base, adminOverlay, overlay, personCircular = true, adminTransform, onAdminMove, onAdminZoom, onAdminRotate, initialSrc, cropOnly = false, action, onDone }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [list, setList] = useState<Sticker[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const drag = useRef<{ x: number; y: number; i: number; admin: boolean } | null>(null);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      const c = canvas.current!.getContext('2d')!;
      c.clearRect(0, 0, width, height); base?.(c);
      const src: Src | null = video ?? img;
      face(c, src, spot.x, spot.y, spot.r, zoom, pos.x, pos.y, !!video, '', rotation, personCircular,
        cropOnly ? crop : undefined,
        cropOnly ? { width, height } : undefined);
      adminOverlay?.(c);
      if (!cropOnly) stickers(c, list);
      overlay?.(c);
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  });
  useEffect(() => () => (video?.srcObject as MediaStream | null)?.getTracks().forEach(t => t.stop()), [video]);
  useEffect(() => {
    if (!initialSrc) return;
    loadImg(initialSrc).then(i => {
      setImg(i);
      setVideo(null);
      setZoom(1);
      setRotation(0);
      setPos({ x: 0, y: 0 });
      setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
    }).catch(() => setMsg('Không tải lại được ảnh đã lưu.'));
  }, [initialSrc]);

  async function openCamera() {
    try {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true;
      v.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      await v.play(); setVideo(v); setMsg('');
    } catch { setMsg('Không mở được camera. Hãy cấp quyền, mở bằng Chrome/Safari, hoặc chọn ảnh có sẵn.'); }
  }
  function snap() {
    const v = video!, c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext('2d')!; g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0);
    loadImg(c.toDataURL('image/jpeg', 0.92)).then(i => { setImg(i); setVideo(null); });
  }
  function pick(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    loadImg(url).then(i => { setImg(i); setVideo(null); setZoom(1); setRotation(0); setPos({ x: 0, y: 0 }); setCrop({ top: 0, right: 0, bottom: 0, left: 0 }); })
      .catch(() => setMsg('Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.'))
      .finally(() => URL.revokeObjectURL(url));
  }
  const point = (e: PointerEvent) => {
    const b = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - b.left) * width / b.width, y: (e.clientY - b.top) * height / b.height };
  };
  function down(e: PointerEvent) {
    const p = point(e);
    if (adminTransform && Math.hypot(adminTransform.x - p.x, adminTransform.y - p.y) <= adminTransform.r) {
      drag.current = { ...p, i: -1, admin: true };
      canvas.current!.setPointerCapture(e.pointerId);
      return;
    }
    let i = list.length - 1;
    while (i >= 0 && Math.hypot(list[i].x - p.x, list[i].y - p.y) > list[i].size / 2) i--;
    drag.current = { ...p, i, admin: false }; canvas.current!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const d = drag.current; if (!d) return;
    const p = point(e), dx = p.x - d.x, dy = p.y - d.y;
    if (d.i >= 0) setList(l => l.map((s, i) => i === d.i ? { ...s, x: s.x + dx, y: s.y + dy } : s));
    else if (d.admin) onAdminMove?.(dx, dy);
    else setPos(o => ({ x: o.x + dx, y: o.y + dy }));
    drag.current = { ...d, x: p.x, y: p.y };
  }
  async function done() {
    setBusy(true); setMsg('');
    try { await onDone(canvas.current!); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }

  return <div>
    <canvas className="frame-canvas" ref={canvas} width={width} height={height} onPointerDown={down} onPointerMove={move}
      onPointerUp={() => drag.current = null} onPointerCancel={() => drag.current = null} />
    {!cropOnly && <div className="row">
      {video ? <button onClick={snap}>Chụp</button> : <button onClick={openCamera}>Mở camera</button>}
      <label className="btn">Chọn ảnh<input type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} /></label>
    </div>}
    {cropOnly && <div className="row">
      <label className="btn">Đổi ảnh Người {action.match(/\d+/)?.[0] ?? ''}<input type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} /></label>
    </div>}
    <div className="adjust-controls">
      <label>Phóng to <input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(+e.target.value)} /></label>
      {!cropOnly && <label>Xoay <input type="range" min="-180" max="180" step="1" value={rotation * 180 / Math.PI} onChange={e => setRotation(+e.target.value * Math.PI / 180)} /></label>}
      <button onClick={() => { setPos({ x: 0, y: 0 }); setZoom(1); setRotation(0); setCrop({ top: 0, right: 0, bottom: 0, left: 0 }); }}>Đặt lại ảnh</button>
    </div>
    {cropOnly && <div className="crop-controls">
      <label>Trên <input type="range" min="0" max="45" value={crop.top} onChange={e => setCrop(c => ({ ...c, top: +e.target.value }))} /></label>
      <label>Dưới <input type="range" min="0" max="45" value={crop.bottom} onChange={e => setCrop(c => ({ ...c, bottom: +e.target.value }))} /></label>
      <label>Trái <input type="range" min="0" max="45" value={crop.left} onChange={e => setCrop(c => ({ ...c, left: +e.target.value }))} /></label>
      <label>Phải <input type="range" min="0" max="45" value={crop.right} onChange={e => setCrop(c => ({ ...c, right: +e.target.value }))} /></label>
    </div>}
    {!cropOnly && <div className="row">
      <button onClick={() => setRotation(r => r - Math.PI / 2)}>Xoay trái 90°</button>
      <button onClick={() => setRotation(r => r + Math.PI / 2)}>Xoay phải 90°</button>
    </div>}
    {!cropOnly && <div className="row">{EMOJI.map(e => <button key={e} className="st"
      onClick={() => setList(l => [...l, { e, x: spot.x, y: spot.y - spot.r, size: spot.r * 0.7 }])}>{e}</button>)}</div>}
    {!cropOnly && list.length > 0 && <div className="row">
      <button onClick={() => setList(l => l.map((s, i) => i === l.length - 1 ? { ...s, size: s.size * 1.2 } : s))}>Sticker to hơn</button>
      <button onClick={() => setList(l => l.map((s, i) => i === l.length - 1 ? { ...s, size: s.size / 1.2 } : s))}>Nhỏ hơn</button>
      <button onClick={() => setList(l => l.slice(0, -1))}>Xóa sticker</button>
    </div>}
    <button className="main" disabled={!img || !!video || busy} onClick={done}>{busy ? 'Đang xử lý…' : action}</button>
    {msg && <p role="alert">{msg}</p>}
  </div>;
}
