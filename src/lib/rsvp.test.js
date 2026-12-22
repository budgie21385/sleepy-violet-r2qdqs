import { replyOf, tallyReplies, tallyLine, rootAsksRsvps } from "./rsvp";

jest.mock("../supabaseClient", () => ({ supabase: {} }));
jest.mock("./photos", () => ({}));

test("a reply is read off the tag: accepted, removed, pending+maybe", () => {
  expect(replyOf({ status: "accepted" })).toBe("going");
  expect(replyOf({ status: "removed" })).toBe("cant");
  expect(replyOf({ status: "pending", rsvp: "maybe" })).toBe("maybe");
  expect(replyOf({ status: "pending" })).toBeNull();
  expect(replyOf(null)).toBeNull();
});

test("tally: host first, one answer each, mirrors and unanswered join requests left out", () => {
  const t = tallyReplies(
    [
      { tagged_user_id: "a", status: "accepted" },
      { tagged_user_id: "b", status: "pending", rsvp: "maybe" },
      { tagged_user_id: "c", status: "removed", rsvp: "cant" },
      { tagged_user_id: "d", status: "pending" },
      { tagged_user_id: "host", status: "accepted", reciprocal: true },
      { tagged_user_id: "e", status: "pending", requested_by: "e" },
      // the same person tagged on two shards: the stronger answer wins
      { tagged_user_id: "b", status: "accepted" },
    ],
    "host"
  );
  expect(t.going).toEqual(["host", "a", "b"]);
  expect(t.maybe).toEqual([]);
  expect(t.cant).toEqual(["c"]);
  expect(t.waiting).toEqual(["d"]);
  expect(tallyLine(t)).toBe("3 going · 1 can't");
});

test("Ask for RSVPs is read off the plan's root, and unknown means on", () => {
  const rows = {
    1: { id: 1, joined_from: null, ask_rsvps: false },
    2: { id: 2, joined_from: 1, ask_rsvps: true },
    3: { id: 3, joined_from: null, ask_rsvps: true },
    4: { id: 4, joined_from: 99, ask_rsvps: true },
  };
  expect(rootAsksRsvps(rows, 1)).toBe(false);
  expect(rootAsksRsvps(rows, 2)).toBe(false);
  expect(rootAsksRsvps(rows, 3)).toBe(true);
  expect(rootAsksRsvps(rows, 4)).toBe(true);
  expect(rootAsksRsvps(rows, 5)).toBe(true);
});

test("tally line drops empty parts but always says who's going", () => {
  expect(tallyLine({ going: ["h"], maybe: [], cant: [] })).toBe("1 going");
  expect(tallyLine({ going: ["h", "a"], maybe: ["b"], cant: [] })).toBe(
    "2 going · 1 maybe"
  );
});
