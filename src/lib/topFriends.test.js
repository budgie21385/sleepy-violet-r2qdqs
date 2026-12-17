import { toggleTop, moveTopUp, TOP_CAP } from "./topFriends";

test("star adds to the end, unstar removes, full top refuses", () => {
  expect(toggleTop([], "a")).toEqual(["a"]);
  expect(toggleTop(["a", "b"], "a")).toEqual(["b"]);
  expect(toggleTop(["a", "b", "c", "d"], "e")).toBeNull();
  expect(toggleTop(["a", "b", "c", "d"], "c")).toEqual(["a", "b", "d"]);
  expect(TOP_CAP).toBe(4);
});

test("move up swaps with the one above, #1 stays put", () => {
  expect(moveTopUp(["a", "b", "c"], "c")).toEqual(["a", "c", "b"]);
  expect(moveTopUp(["a", "b"], "a")).toEqual(["a", "b"]);
  expect(moveTopUp(["a"], "zz")).toEqual(["a"]);
});
