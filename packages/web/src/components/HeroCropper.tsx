import { useRef, useState } from "react";
import { api, type RecipeFull } from "../api";
import { Crop } from "../icons";
import { Modal, Seg, Spinner, errMsg, useToast } from "../ui";

/** Shapes a crop can take: the recipe page shows the main photo wide, the recipe cards show it 4:3. */
const SHAPES = { wide: 16 / 9, card: 4 / 3, square: 1 } as const;
type Shape = keyof typeof SHAPES;
const MAX_ZOOM = 6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const isCropFile = (f: string) => /^images\/hero-crop-[a-z0-9]+\.jpg$/.test(f);

/**
 * Pick one of the recipe's photos and cut the main photo out of it: drag the frame to move it, zoom to tighten it.
 * The photo itself is kept, so the crop can be changed again later. (Same idea as CharacterStudio's cover crop.)
 */
export function HeroCropper({ r, onClose, onSaved }: { r: RecipeFull; onClose: () => void; onSaved: (next: RecipeFull) => void }) {
  const toast = useToast();
  const imgs = r.meta.images;
  const saved = imgs.heroCrop ?? null;
  // every photo the main photo can come from: the original it was cropped from, an uploaded main photo, the gallery
  const sources = [...new Set([saved?.source, imgs.hero && !isCropFile(imgs.hero) ? imgs.hero : null, ...imgs.gallery.map((g) => g.file)].filter((f): f is string => !!f))];
  const [source, setSource] = useState(saved?.source ?? (imgs.hero && !isCropFile(imgs.hero) ? imgs.hero : sources[0]));
  const [shape, setShape] = useState<Shape>("wide");
  const [ratio, setRatio] = useState<number | null>(null); // the photo's width / height, once it has loaded
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ cx: 0.5, cy: 0.5 });
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const restored = useRef(false);

  // the largest frame of this shape that fits in the photo (zoom 1), as fractions of the photo
  const A = SHAPES[shape];
  const fit = ratio ? (ratio >= A ? { w: A / ratio, h: 1 } : { w: 1, h: ratio / A }) : { w: 1, h: 1 };
  const fw = fit.w / zoom;
  const fh = fit.h / zoom;
  const x = clamp(center.cx - fw / 2, 0, 1 - fw);
  const y = clamp(center.cy - fh / 2, 0, 1 - fh);

  const onLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const R = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight;
    setRatio(R);
    // opening on the saved crop: pick the shape closest to it and put the frame back where it was
    if (!restored.current && saved && saved.source === source) {
      restored.current = true;
      const cropAspect = (saved.w * R) / saved.h;
      const best = (Object.keys(SHAPES) as Shape[]).reduce((a, b) => (Math.abs(Math.log(SHAPES[b] / cropAspect)) < Math.abs(Math.log(SHAPES[a] / cropAspect)) ? b : a));
      const S = SHAPES[best];
      const fitW = R >= S ? S / R : 1;
      setShape(best);
      setZoom(clamp(fitW / saved.w, 1, MAX_ZOOM));
      setCenter({ cx: saved.x + saved.w / 2, cy: saved.y + saved.h / 2 });
    }
  };

  const choose = (f: string) => {
    if (f === source) return;
    setSource(f);
    setRatio(null);
    setZoom(1);
    setCenter({ cx: 0.5, cy: 0.5 });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, cx: x + fw / 2, cy: y + fh / 2 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !stage.current) return;
    const b = stage.current.getBoundingClientRect();
    setCenter({
      cx: clamp(drag.current.cx + (e.clientX - drag.current.px) / b.width, fw / 2, 1 - fw / 2),
      cy: clamp(drag.current.cy + (e.clientY - drag.current.py) / b.height, fh / 2, 1 - fh / 2),
    });
  };
  const endDrag = () => (drag.current = null);
  const onWheel = (e: React.WheelEvent) => setZoom((z) => clamp(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 1, MAX_ZOOM));

  const save = async (crop: { x: number; y: number; w: number; h: number } | null) => {
    setBusy(true);
    try {
      onSaved(await api.post<RecipeFull>(`/api/recipes/${r.slug}/hero/crop`, { source, crop }));
      toast(crop ? "Main photo cropped" : "Now the main photo");
      onClose();
    } catch (e) {
      toast(errMsg(e), "bad");
      setBusy(false);
    }
  };

  return (
    <Modal title="Main photo" onClose={onClose} wide>
      <div className="stack">
        {sources.length > 1 && (
          <div className="stack tight">
            <div className="small muted">Crop it from</div>
            <div className="crop-sources">
              {sources.map((f, i) => (
                <button key={f} type="button" className={f === source ? "on" : ""} aria-pressed={f === source} aria-label={`Photo ${i + 1}`} onClick={() => choose(f)}>
                  <img src={`/images/${r.slug}/${f}?w=160`} alt="" />
                </button>
              ))}
            </div>
          </div>
        )}
        <Seg<Shape>
          value={shape}
          onChange={(s) => {
            setShape(s);
            setZoom(1);
          }}
          options={[
            { value: "wide", label: "Wide" },
            { value: "card", label: "4:3" },
            { value: "square", label: "Square" },
          ]}
        />
        <div ref={stage} className="crop-stage" onWheel={onWheel} data-testid="crop-stage">
          <img key={source} src={`/images/${r.slug}/${source}?w=1200`} alt="Photo to crop" onLoad={onLoad} draggable={false} />
          {ratio && (
            <div
              className="crop-frame"
              data-testid="crop-frame"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${fw * 100}%`, height: `${fh * 100}%` }}
            />
          )}
        </div>
        <label className="row" style={{ gap: 10 }}>
          <span className="small muted" style={{ width: 44 }}>
            Zoom
          </span>
          <input type="range" className="grow" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
        </label>
        <div className="small muted">Drag the frame to move it; zoom in to pick out the picture of the dish. The photo itself isn't changed.</div>
        <div className="row wrap" style={{ justifyContent: "flex-end" }}>
          <button className="btn" disabled={busy} onClick={() => save(null)}>
            Use the whole photo
          </button>
          <button className="btn primary" disabled={busy || !ratio} onClick={() => save({ x, y, w: fw, h: fh })}>
            {busy ? <Spinner /> : <Crop />} Save crop
          </button>
        </div>
      </div>
    </Modal>
  );
}
