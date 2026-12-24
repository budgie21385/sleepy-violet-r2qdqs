// "FIT IT" (Dec 22, plan brief stage 3): the host's picture inside the one
// invite's 5 x 7 shape. Drag to move, pinch (or the slider, or a mouse
// wheel) to zoom, then "use this". Hands back a finished 1080x1512 JPEG;
// the host's own file is never changed.
// Rendered INSIDE its parent's fixed layer (the set-up form or the card),
// so it adds no z-index rung of its own.
import { useEffect, useRef, useState } from "react";
import {
  clampFit,
  frameRect,
  loadImage,
  renderInvite,
  MAX_ZOOM,
  INVITE_RATIO,
} from "../lib/invites";

export function InviteFit({ file, onUse, onClose, showToast }) {
  const [img, setImg] = useState(null);
  const [fit, setFit] = useState({ zoom: 1, cx: 0.5, cy: 0.5 });
  const [busy, setBusy] = useState(false);
  const frameRef = useRef(null);
  const [frameW, setFrameW] = useState(260);
  const pointers = useRef(new Map());
  const pinch = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    let cancelled = false;
    loadImage(url)
      .then((im) => {
        if (!cancelled) setImg(im);
      })
      .catch(() => {
        if (cancelled) return;
        showToast?.("Couldn't open that picture. Try a JPG or PNG.");
        onClose?.();
      });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const measure = () => setFrameW(el.clientWidth || 260);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [img]);

  const iw = img?.naturalWidth || 1;
  const ih = img?.naturalHeight || 1;
  const rect = frameRect(iw, ih, fit);
  const scale = frameW / rect.sw; // screen px per picture px

  function nudge(dxPx, dyPx, zoomMul = 1) {
    setFit((f) => {
      const r = frameRect(iw, ih, f);
      const s = frameW / r.sw;
      return clampFit(iw, ih, {
        zoom: Math.min(MAX_ZOOM, Math.max(1, f.zoom * zoomMul)),
        cx: f.cx - dxPx / s / iw,
        cy: f.cy - dyPx / s / ih,
      });
    });
  }

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = null;
  }
  function onPointerMove(e) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    const pts = Array.from(pointers.current.values());
    if (pts.length >= 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinch.current && d > 0) nudge(0, 0, d / pinch.current);
      pinch.current = d;
    } else {
      nudge(cur.x - prev.x, cur.y - prev.y);
    }
  }
  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  }

  async function use() {
    if (!img || busy) return;
    setBusy(true);
    try {
      onUse?.(await renderInvite(img, fit));
    } catch (err) {
      console.error("Invite render failed:", err);
      showToast?.("Couldn't use that picture");
    }
    setBusy(false);
  }

  return (
    <div className="absolute inset-0 z-20">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-[#1a3025]/60"
      />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto flex max-w-sm flex-col overflow-y-auto overscroll-contain fl-body rounded-t-[18px] bg-[#fdfbf9] px-5 pb-5 pt-[18px] text-[#1a3025] shadow-[0_-10px_40px_rgba(26,48,37,0.25)]"
        style={{ maxHeight: "calc(100% - 40px)" }}
      >
        <div className="mb-1 flex items-center justify-between">
          <p className="fl-display pt-[5px] text-[26px] font-black leading-none tracking-[-0.02em]">
            Fit it
          </p>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-90 transition"
          >
            ✕
          </button>
        </div>
        <p className="mb-3 text-[13px] leading-snug text-[#1a3025]/75">
          Drag to move it. Pinch or use the slider to zoom.
        </p>
        <div
          ref={frameRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => nudge(0, 0, e.deltaY < 0 ? 1.08 : 1 / 1.08)}
          className="relative mx-auto w-full max-w-[280px] cursor-grab overflow-hidden rounded-[14px] bg-[#1a3025]/10 shadow-[0_0_0_1.5px_#1a3025] active:cursor-grabbing"
          style={{ aspectRatio: INVITE_RATIO, touchAction: "none" }}
        >
          {img && (
            <img
              src={img.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none select-none"
              style={{
                width: iw * scale,
                height: ih * scale,
                left: -rect.sx * scale,
                top: -rect.sy * scale,
              }}
            />
          )}
        </div>
        <input
          type="range"
          aria-label="Zoom"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          value={fit.zoom}
          onChange={(e) =>
            setFit((f) => clampFit(iw, ih, { ...f, zoom: Number(e.target.value) }))
          }
          className="mx-auto mt-4 w-full max-w-[280px] accent-[#1a3025]"
        />
        <button
          type="button"
          disabled={!img || busy}
          onClick={use}
          className="fl-gothic lowercase mt-4 w-full h-[52px] shrink-0 rounded-[13px] bg-[#90f972] text-2xl leading-none text-[#1a3025] active:scale-[0.99] transition disabled:bg-[#1a3025]/[0.12] disabled:text-[#1a3025]/60"
        >
          {busy ? "One sec…" : "Use this"}
        </button>
      </div>
    </div>
  );
}
