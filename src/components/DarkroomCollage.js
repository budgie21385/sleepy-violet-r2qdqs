import { useLayoutEffect, useRef, useState, useId } from "react";
import { scrapbookLayout, printDecor } from "../lib/looks";

// DARKROOM COLLAGE (Dec 17, Mark): the Darkroom card's gallery. Option 6
// ("scrapbook") from the design canvas, made to feel like Mark's reference:
// prints packed edge to edge in mixed sizes, black-and-white with pink /
// violet light leaks and grain, tape, crayon hatching, and the host's
// captions scrawled across the photos. All of it is DISPLAY ONLY: tapping a
// print opens the untouched original (full colour) in the viewer.
//
// Same night → same collage (seeded by the night's root id); same photo →
// same leak / tape / caption spot (seeded by the photo id).

const LEAKS = {
  pink: "radial-gradient(circle, rgba(255,110,205,0.95) 0%, rgba(255,205,95,0.7) 38%, rgba(255,205,95,0) 70%)",
  violet: "radial-gradient(circle, rgba(170,120,255,0.95) 0%, rgba(255,150,200,0.65) 40%, rgba(255,210,110,0) 72%)",
};

function Caption({ text, decor, imgW }) {
  const { spot, pen, rot, left } = decor;
  const size = Math.max(13, Math.min(26, Math.round(imgW * (pen ? 0.15 : 0.11))));
  const base = {
    position: "absolute",
    zIndex: 3,
    color: pen ? "#1d1d1d" : "#c8321f",
    fontSize: size,
    lineHeight: 0.95,
    textShadow: pen
      ? "0 0 2px rgba(255,255,255,0.7)"
      : "0 0 1px rgba(255,255,255,0.45)",
    pointerEvents: "none",
    overflowWrap: "anywhere",
  };
  const cls = pen ? "dr-hand" : "dr-marker";
  if (spot === "side") {
    return (
      <span
        className={cls}
        style={{
          ...base,
          right: 4,
          top: 8,
          maxHeight: "88%",
          writingMode: "vertical-rl",
          transform: `rotate(${180 + rot}deg)`,
          whiteSpace: "nowrap",
          overflow: "hidden",
        }}
      >
        {text}
      </span>
    );
  }
  if (spot === "across") {
    return (
      <span
        className={cls}
        style={{
          ...base,
          left: `${left}%`,
          top: "38%",
          maxWidth: "82%",
          transform: `rotate(${rot}deg)`,
        }}
      >
        {text}
      </span>
    );
  }
  if (spot === "top") {
    return (
      <span
        className={cls}
        style={{
          ...base,
          left: `${left}%`,
          top: 6,
          maxWidth: "78%",
          transform: `rotate(${rot}deg)`,
        }}
      >
        {text}
      </span>
    );
  }
  // corner: low on the photo (kept ON the photo: the next print can cover
  // the white border below it)
  return (
    <span
      className={cls}
      style={{
        ...base,
        left: 6,
        bottom: 6,
        maxWidth: "86%",
        transform: `rotate(${rot}deg)`,
        transformOrigin: "left bottom",
      }}
    >
      {text}
    </span>
  );
}

export function DarkroomCollage({
  photos, // visible photos, in order
  moreCount = 0, // hidden photos behind the "+N more" pile (0 when expanded)
  morePhoto = null, // the photo shown under the pile
  pending = [],
  showAdd = false,
  addLabel = "+ ADD PHOTOS",
  seed,
  onOpen,
  onMore,
  onAdd,
}) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(326);
  const uid = useId().replace(/:/g, "");

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setWidth(w);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const items = [
    ...photos.map((p) => ({ kind: "photo", key: p.id, photo: p })),
    ...(moreCount > 0 ? [{ kind: "more", key: "more" }] : []),
    ...pending.map((p) => ({ kind: "pending", key: p.key, pending: p })),
    ...(showAdd ? [{ kind: "add", key: "add" }] : []),
  ];
  const { prints, crayons, height } = scrapbookLayout(items.length, width, seed);

  return (
    <div ref={wrapRef} className="relative" style={{ height }}>
      {/* crayon hatching behind the prints */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={width}
        height={height}
        style={{ zIndex: 0 }}
      >
        <defs>
          <filter id={`dr-crayon-${uid}`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" result="t" />
            <feDisplacementMap in="SourceGraphic" in2="t" scale="3" />
          </filter>
        </defs>
        {crayons.map((c, i) => {
          const lines = [];
          for (let x = 0; x < c.w + c.h; x += 7) {
            lines.push(
              <line
                key={x}
                x1={x}
                y1={0}
                x2={x - c.h}
                y2={c.h}
                stroke={c.color}
                strokeWidth="4"
                strokeLinecap="round"
              />
            );
          }
          return (
            <g
              key={i}
              filter={`url(#dr-crayon-${uid})`}
              opacity="0.8"
              transform={`translate(${c.x} ${c.y}) rotate(${c.rot} ${c.w / 2} ${c.h / 2})`}
            >
              <clipPath id={`dr-crayon-clip-${uid}-${i}`}>
                <rect width={c.w} height={c.h} rx="4" />
              </clipPath>
              <g clipPath={`url(#dr-crayon-clip-${uid}-${i})`}>{lines}</g>
            </g>
          );
        })}
      </svg>

      {items.map((it, i) => {
        const l = prints[i];
        if (!l) return null;
        const imgW = l.w - l.pad * 2;
        const imgH = l.h - l.pad - l.padBottom;
        const decor = it.kind === "photo" ? printDecor(it.photo.id) : null;
        const frameStyle = {
          left: l.x,
          top: l.y,
          width: l.w,
          height: l.h,
          padding: `${l.pad}px ${l.pad}px ${l.padBottom}px`,
          transform: `rotate(${l.rot}deg)`,
          zIndex: i + 1,
        };
        const photoBox = { width: imgW, height: imgH };

        if (it.kind === "photo") {
          const p = it.photo;
          return (
            <button
              key={it.key}
              type="button"
              onClick={() => onOpen?.(p)}
              aria-label={p.caption ? `Photo: ${p.caption}` : "Photo"}
              className="dr-print absolute active:scale-[0.98] transition-transform"
              style={frameStyle}
            >
              <span className="relative block overflow-hidden" style={photoBox}>
                <img src={p.url} alt="" loading="lazy" decoding="async" className="dr-photo h-full w-full object-cover" />
                {decor.leak && (
                  <span
                    className="dr-leak"
                    style={{
                      left: `${decor.leak.x}%`,
                      top: `${decor.leak.y}%`,
                      width: `${decor.leak.size}%`,
                      paddingBottom: `${decor.leak.size}%`,
                      opacity: decor.leak.opacity,
                      background: LEAKS[decor.leak.tone],
                    }}
                  />
                )}
                <span className="dr-grain" />
                {p.kind === "video" && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-sm text-white">
                      ▶
                    </span>
                  </span>
                )}
              </span>
              {decor.tape && (
                <span
                  aria-hidden="true"
                  className="dr-tape-strip"
                  style={{
                    background: decor.tape.color,
                    transform: `rotate(${decor.tape.rot}deg)`,
                    ...(decor.tape.spot === "tl"
                      ? { left: -12, top: -6 }
                      : decor.tape.spot === "tr"
                      ? { right: -12, top: -6 }
                      : { left: "38%", top: -9 }),
                  }}
                />
              )}
              {p.caption && (
                <span
                  className="absolute"
                  style={{ left: l.pad, top: l.pad, width: imgW, height: imgH }}
                >
                  <Caption text={p.caption} decor={decor.caption} imgW={imgW} />
                </span>
              )}
            </button>
          );
        }

        if (it.kind === "more") {
          return (
            <button
              key={it.key}
              type="button"
              onClick={onMore}
              aria-label={`Show ${moreCount} more photos`}
              className="dr-print absolute active:scale-[0.98] transition-transform"
              style={frameStyle}
            >
              <span className="relative block overflow-hidden bg-[#2b2b2b]" style={photoBox}>
                {morePhoto && (
                  <img src={morePhoto.url} alt="" className="dr-photo h-full w-full object-cover opacity-40" />
                )}
                <span className="dr-grain" />
                <span className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="dr-marker text-[28px] leading-none text-white">+{moreCount}</span>
                  <span className="dr-hand text-[18px] text-white/85">more prints</span>
                </span>
              </span>
            </button>
          );
        }

        if (it.kind === "pending") {
          const p = it.pending;
          return (
            <div key={it.key} className="dr-print absolute" style={frameStyle}>
              <span className="relative block overflow-hidden bg-[#3a3a3a]" style={photoBox}>
                {p.preview && (
                  <img src={p.preview} alt="" className="dr-photo h-full w-full object-cover opacity-60" />
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="dr-mono rounded bg-black/55 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                    {p.progress != null ? `DEVELOPING ${p.progress}%` : "DEVELOPING…"}
                  </span>
                </span>
              </span>
            </div>
          );
        }

        // add tile: an empty print waiting for yours
        return (
          <button
            key={it.key}
            type="button"
            onClick={onAdd}
            className="dr-print absolute active:scale-[0.98] transition-transform"
            style={frameStyle}
          >
            <span
              className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-[#b0a99c]"
              style={photoBox}
            >
              <span className="dr-mono text-[11px] font-bold tracking-wide text-[#2b2b2b]">{addLabel}</span>
              <span className="dr-hand text-[17px] text-[#6b665e]">yours go here</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
