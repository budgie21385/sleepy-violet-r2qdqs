import { frameRect, clampFit, INVITE_W, INVITE_H } from "./invites";

jest.mock("../supabaseClient", () => ({ supabase: {} }));

const near = (a, b) => expect(Math.abs(a - b)).toBeLessThan(0.001);

test("unfitted, the frame is the biggest centred 4:5 that fits", () => {
  const wide = frameRect(2000, 1000, {});
  near(wide.sh, 1000);
  near(wide.sw, 800);
  near(wide.sx, 600);
  near(wide.sy, 0);
  const tall = frameRect(1000, 2000, {});
  near(tall.sw, 1000);
  near(tall.sh, 1250);
  near(tall.sy, 375);
  near(wide.sw / wide.sh, INVITE_W / INVITE_H);
});

test("zoom shrinks the frame and is held between 1 and 4", () => {
  near(frameRect(2000, 1000, { zoom: 2 }).sw, 400);
  near(frameRect(2000, 1000, { zoom: 0.2 }).sw, 800);
  near(frameRect(2000, 1000, { zoom: 99 }).sw, 200);
});

test("the frame never leaves the picture, and clampFit pulls the centre back", () => {
  const r = frameRect(2000, 1000, { zoom: 1, cx: 5, cy: -3 });
  near(r.sx, 1200);
  near(r.sy, 0);
  const f = clampFit(2000, 1000, { zoom: 1, cx: 5, cy: -3 });
  near(f.cx, 0.8);
  near(f.cy, 0.5);
  const l = clampFit(2000, 1000, { zoom: 2, cx: 0, cy: 0 });
  near(l.cx, 0.1);
  near(l.cy, 0.25);
});
