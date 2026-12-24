// THE INVITE'S FRAME (Dec 24). Every app-drawn invite is laid out once, at
// 366 x 512 (5 x 7, the standard invite size), and this scales it to
// whatever width it is given: the card's cover, the invite page, a 150px
// picker tile, a 44px thumbnail. One layout, four sizes, nothing redrawn.
import { useLayoutEffect, useRef, useState } from "react";
import { INVITE_BASE_W, INVITE_BASE_H, inviteScale } from "../lib/looks";

export function InviteFrame({ children, label, className = "" }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(INVITE_BASE_W);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className={`relative aspect-[5/7] w-full overflow-hidden ${className}`}
    >
      <div
        className="absolute left-0 top-0 origin-top-left overflow-hidden"
        style={{
          width: INVITE_BASE_W,
          height: INVITE_BASE_H,
          transform: `scale(${inviteScale(width)})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

// The host's photo, filling a box (it was already fitted to the invite's
// shape on "Fit it"; a look may show it through a filter or under a fade,
// but the stored picture is never changed).
export function InvitePhoto({ src, className = "" }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}
