import { frameRect, clampFit, INVITE_W, INVITE_H, isDrawnInvite, DRAWN_INVITES } from "./invites";

jest.mock("../supabaseClient", () => ({ supabase: {} }));

const near = (a, b) => expect(Math.abs(a - b)).toBeLessThan(0.001);

test("unfitted, the frame is the biggest centred 5:7 that fits", () => {
  const wide = frameRect(2000, 1000, {});
  near(wide.sh, 1000);
  near(wide.sw, 5000 / 7);
  near(wide.sx, (2000 - 5000 / 7) / 2);
  near(wide.sy, 0);
  const tall = frameRect(1000, 2000, {});
  near(tall.sw, 1000);
  near(tall.sh, 1400);
  near(tall.sy, 300);
  near(wide.sw / wide.sh, INVITE_W / INVITE_H);
});

test("zoom shrinks the frame and is held between 1 and 4", () => {
  near(frameRect(2000, 1000, { zoom: 2 }).sw, 2500 / 7);
  near(frameRect(2000, 1000, { zoom: 0.2 }).sw, 5000 / 7);
  near(frameRect(2000, 1000, { zoom: 99 }).sw, 1250 / 7);
});

test("the frame never leaves the picture, and clampFit pulls the centre back", () => {
  const r = frameRect(2000, 1000, { zoom: 1, cx: 5, cy: -3 });
  near(r.sx, 2000 - 5000 / 7);
  near(r.sy, 0);
  const f = clampFit(2000, 1000, { zoom: 1, cx: 5, cy: -3 });
  near(f.cx, (2000 - 2500 / 7) / 2000);
  near(f.cy, 0.5);
  const l = clampFit(2000, 1000, { zoom: 2, cx: 0, cy: 0 });
  near(l.cx, 1250 / 7 / 2000);
  near(l.cy, 0.25);
});

test("the shape is the standard invite size, 5 x 7 (Mark, Dec 24)", () => {
  near(INVITE_W / INVITE_H, 5 / 7);
});

test("drawn invites: the app's own and one per look; an upload is not one", () => {
  expect(DRAWN_INVITES).toEqual(["plain", "darkroom", "magazine", "sheet"]);
  expect(isDrawnInvite("darkroom")).toBe(true);
  expect(isDrawnInvite("plain")).toBe(true);
  expect(isDrawnInvite("upload")).toBe(false);
  expect(isDrawnInvite(null)).toBe(false);
});
