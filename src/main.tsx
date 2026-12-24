import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Editor from './Editor';
import { face, loadImg } from './draw';
import { addSlot, getSlots, online } from './store';
import './style.css';

const W = 3060, H = 4080;
const FRAMES = [
  { id: 'khung-giang-sinh-1', name: 'Giáng Sinh 1' },
  { id: 'khung-giang-sinh-2', name: 'Giáng Sinh 2' },
  { id: 'khung-giang-sinh-3', name: 'Giáng Sinh 3' },
  { id: 'khung-nhom-1', name: 'Nhóm' },
  { id: 'khung-vong-la-4', name: 'Vòng lá' },
];
const GROUP_SPOTS = [
  { x: 1242, y: 2390, r: 685 },
  { x: 2000, y: 1900, r: 500 },
  { x: 2040, y: 1040, r: 404 },
  { x: 1300, y: 1400, r: 404 },
  { x: 697, y: 1995, r: 410 },
];
const SINGLE_SPOTS: Record<string, { x: number; y: number; r: number }> = {
  'khung-giang-sinh-1': { x: 1530, y: 1820, r: 906 },
  'khung-giang-sinh-2': { x: 1530, y: 1960, r: 1120 },
  'khung-giang-sinh-3': { x: 1530, y: 1680, r: 980 },
  'khung-vong-la-4': { x: 1460, y: 1820, r: 870 },
};
const code = new URLSearchParams(location.search).get('g') ?? crypto.randomUUID();
history.replaceState(null, '', `?g=${code}`);

function drawFrame(c: CanvasRenderingContext2D, frame: HTMLImageElement | null) {
  if (frame) c.drawImage(frame, 0, 0, W, H);
}

function save(canvas: HTMLCanvasElement) {
  canvas.toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b!); a.download = 'giang-sinh.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

function Group({ frame, frameId }: { frame: HTMLImageElement | null; frameId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [sel, setSel] = useState<number | null>(null);
  const [adjust, setAdjust] = useState<number | null>(null);
  const [slotTransforms, setSlotTransforms] = useState<Record<number, { rotation: number; zoom: number }>>({});
  const [slotPositions, setSlotPositions] = useState<Record<number, { x: number; y: number }>>({});
  const dragSlot = useRef<{ i: number; x: number; y: number } | null>(null);
  const [error, setError] = useState('');
  const storageFrame = `${code}:${frameId}`;
  const spots = frameId === 'khung-nhom-1' ? GROUP_SPOTS : [];
  const refresh = () => getSlots(storageFrame).then(u => { setUrls(u); setError(''); }).catch(e => setError(e.message));
  useEffect(() => { refresh(); const t = setInterval(refresh, 8000); return () => clearInterval(t); }, [frameId]);
  useEffect(() => {
    let stale = false;
    Promise.all(spots.map((_, i) => urls[i] ? loadImg(urls[i]).catch(() => null) : null)).then(imgs => {
      if (stale || !canvas.current) return;
      const c = canvas.current.getContext('2d')!;
      c.clearRect(0, 0, W, H);
      [2, 3, 1, 4, 0].forEach(i => {
        const s = spots[i];
        if (!s || !imgs[i]) return;
        const pos = slotPositions[i] ?? { x: s.x, y: s.y };
        const x = pos.x;
        const y = pos.y;
        const r = s.r;
        const transform = slotTransforms[i] ?? { rotation: 0, zoom: 1 };
        c.save();
        c.beginPath();
        c.rect(x - r, y - r, r * 2, r * 2);
        c.clip();
        c.translate(x, y);
        c.rotate(transform.rotation);
        const cos = Math.abs(Math.cos(transform.rotation));
        const sin = Math.abs(Math.sin(transform.rotation));
        const rotatedW = 420 * cos + 570 * sin;
        const rotatedH = 420 * sin + 570 * cos;
        const fit = Math.min((r * 2) / rotatedW, (r * 2) / rotatedH);
        c.scale(fit * transform.zoom, fit * transform.zoom);
        c.drawImage(imgs[i]!, -210, -285, 420, 570);
        c.restore();
      });
      drawFrame(c, frame);
    });
    return () => { stale = true; };
  }, [urls, frame, frameId, slotTransforms, slotPositions]);

  if (sel !== null) return <>
    <section className="crop-page">
      <header className="crop-header">
        <button className="back-button" onClick={() => { setSel(null); refresh(); }}>Quay lại khung nhóm</button>
        <h1>Cắt ảnh Người {sel + 1}</h1>
      </header>
      <Editor key={sel} width={140} height={190} spot={{ x: 70, y: 95, r: 95 }} personCircular={false}
        initialSrc={urls[sel]} cropOnly action={`Lưu ảnh Người ${sel + 1}`}
        onDone={async c => { await addSlot(storageFrame, sel, c); await refresh(); setAdjust(sel); setSel(null); }} />
    </section>
  </>;

  const complete = spots.every((_, i) => !!urls[i]);
  return <section>
    {!online && <p className="notice">Ảnh được lưu và chỉ tải khi đủ mọi người.</p>}
    <canvas className="frame-canvas" ref={canvas} width={W} height={H}
      onPointerDown={e => {
        if (adjust === null) return;
        const b = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - b.left) * W / b.width;
        const y = (e.clientY - b.top) * H / b.height;
        const s = spots[adjust];
        if (!s) return;
        const pos = slotPositions[adjust] ?? { x: s.x, y: s.y };
        if (Math.hypot(pos.x - x, pos.y - y) <= s.r) {
          dragSlot.current = { i: adjust, x, y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerMove={e => {
        const d = dragSlot.current;
        if (!d) return;
        const b = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - b.left) * W / b.width;
        const y = (e.clientY - b.top) * H / b.height;
        setSlotPositions(p => ({ ...p, [d.i]: { x: (p[d.i]?.x ?? spots[d.i].x) + x - d.x, y: (p[d.i]?.y ?? spots[d.i].y) + y - d.y } }));
        dragSlot.current = { ...d, x, y };
      }}
      onPointerUp={() => dragSlot.current = null}
      onPointerCancel={() => dragSlot.current = null} />
    <div className="slot-list">
      {spots.map((_, i) => <button key={i} aria-pressed={sel === i || adjust === i}
        className={urls[i] ? 'slot filled' : 'slot'} onClick={() => urls[i] ? setAdjust(i) : setSel(i)}>
        <span>Người {i + 1}</span>
        <b>{urls[i] ? 'Đã chụp' : 'Chụp ảnh'}</b>
      </button>)}
    </div>
    {adjust !== null && urls[adjust] && <div className="group-adjust">
      <strong>Điều chỉnh Người {adjust + 1}</strong>
      <div className="row">
        <button onClick={() => setSlotTransforms(t => ({ ...t, [adjust]: { ...(t[adjust] ?? { rotation: 0, zoom: 1 }), rotation: (t[adjust]?.rotation ?? 0) - Math.PI / 2 } }))}>Xoay trái</button>
        <button onClick={() => setSlotTransforms(t => ({ ...t, [adjust]: { ...(t[adjust] ?? { rotation: 0, zoom: 1 }), rotation: (t[adjust]?.rotation ?? 0) + Math.PI / 2 } }))}>Xoay phải</button>
        <button onClick={() => setSlotTransforms(t => ({ ...t, [adjust]: { ...t[adjust], rotation: 0, zoom: 1 } }))}>Đặt lại</button>
        <button onClick={() => setSlotPositions(p => { const next = { ...p }; delete next[adjust]; return next; })}>Về ô gốc</button>
      </div>
      <label>Zoom trong khung <input type="range" min="0.5" max="2" step="0.05"
        value={slotTransforms[adjust]?.zoom ?? 1}
        onChange={e => setSlotTransforms(t => ({ ...t, [adjust]: { ...(t[adjust] ?? { rotation: 0, zoom: 1 }), zoom: +e.target.value } }))} /></label>
      <label>Xoay <input type="range" min="-180" max="180" step="1"
        value={(slotTransforms[adjust]?.rotation ?? 0) * 180 / Math.PI}
        onChange={e => setSlotTransforms(t => ({ ...t, [adjust]: { ...(t[adjust] ?? { rotation: 0, zoom: 1 }), rotation: +e.target.value * Math.PI / 180 } }))} /></label>
    </div>}
    <div className="row">
      <button onClick={() => navigator.clipboard.writeText(location.href).then(() => alert('Đã chép link'))}>Chép link mời</button>
      <button className="main" disabled={!complete} onClick={() => save(canvas.current!)}>Tải khung về</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </section>;
}

function App() {
  const [owner, setOwner] = useState<HTMLImageElement | null>(null);
  const [frames, setFrames] = useState<Record<string, HTMLImageElement>>({});
  const [frameId, setFrameId] = useState(FRAMES[0].id);
  const [withAdmin, setWithAdmin] = useState(true);
  const [adminPos, setAdminPos] = useState({ x: 720, y: 2040 });
  const [adminZoom, setAdminZoom] = useState(1);
  const [adminRotation, setAdminRotation] = useState(0);
  useEffect(() => {
    loadImg('/owner.png').then(setOwner).catch(() => setOwner(null));
    Promise.all(FRAMES.map(f => loadImg(`/frames/${f.id}.png`).then(img => [f.id, img] as const).catch(() => null)))
      .then(items => setFrames(Object.fromEntries(items.filter((item): item is readonly [string, HTMLImageElement] => !!item))));
  }, []);
  const isGroup = frameId === 'khung-nhom-1';
  return <main>
    <video className="web-background" src="/video_bg.mp4" autoPlay loop muted playsInline />
    <div className="page-content">
    <header className="app-header">
      <h1>Khung ảnh Giáng Sinh</h1>
      <p>{isGroup ? 'Khung nhóm: mỗi người chụp một ô, đủ ảnh sẽ được tải xuống.' : 'Chọn một khung để chụp ảnh cá nhân hoặc cùng admin.'}</p>
    </header>
    {isGroup ? <Group frame={frames[frameId] ?? null} frameId={frameId} /> :
      <section className="single-layout">
        <button className="admin-toggle" aria-pressed={withAdmin} onClick={() => setWithAdmin(v => !v)}>
          <span>Chụp ảnh cùng Admin</span><b>{withAdmin ? 'Bật' : 'Tắt'}</b>
        </button>
        <Editor width={W} height={H}
          spot={SINGLE_SPOTS[frameId] ?? { x: W / 2, y: 930, r: 310 }}
          adminTransform={withAdmin ? { x: adminPos.x, y: adminPos.y, r: 570 * adminZoom } : undefined}
          onAdminMove={(dx, dy) => setAdminPos(p => ({ x: p.x + dx, y: p.y + dy }))}
          personCircular={false}
          action="Tải ảnh về"
          onDone={save}
          base={c => c.clearRect(0, 0, W, H)}
          adminOverlay={c => {
            if (withAdmin) face(c, owner, adminPos.x, adminPos.y, 570, adminZoom, 0, 0, false, '', adminRotation, false);
          }}
          overlay={c => drawFrame(c, frames[frameId] ?? null)}
          />
        {withAdmin && <div className="adjust-controls admin-controls">
          <label>Zoom Admin <input type="range" min="0.5" max="3" step="0.05" value={adminZoom} onChange={e => setAdminZoom(+e.target.value)} /></label>
          <label>Xoay Admin <input type="range" min="-180" max="180" step="1" value={adminRotation * 180 / Math.PI} onChange={e => setAdminRotation(+e.target.value * Math.PI / 180)} /></label>
          <button onClick={() => { setAdminPos({ x: 720, y: 2040 }); setAdminZoom(1); setAdminRotation(0); }}>Đặt lại Admin</button>
        </div>}
      </section>}
    <section className="frame-section">
      <h2>Chọn khung</h2>
      <div className="frame-picker" aria-label="Chọn khung nền">
        {FRAMES.map(f => <button key={f.id} className="frame-option"
          aria-pressed={frameId === f.id} onClick={() => setFrameId(f.id)}>
          <img src={`/frames/${f.id}.png`} alt="" />
          <span>{f.name}</span>
        </button>)}
      </div>
    </section>
    </div>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
