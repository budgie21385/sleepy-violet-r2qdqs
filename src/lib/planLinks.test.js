import { linkPage, withLinkReplies, guestLine, nameList, takenReply } from "./planLinks";
jest.mock("../supabaseClient", () => ({ supabase: {} }));

test("one link: invite before the start, photos from it, details when it takes none", () => {
  const now = Date.parse("2026-12-26T08:00:00Z");
  const before = { starts_at: "2026-12-26T09:00:00Z", collect_photos: true };
  const after = { starts_at: "2026-12-26T07:00:00Z", collect_photos: true };
  expect(linkPage(before, now)).toBe("invite");
  expect(linkPage({ ...before, collect_photos: false }, now)).toBe("invite");
  expect(linkPage(after, now)).toBe("photos");
  expect(linkPage({ ...after, collect_photos: false }, now)).toBe("details");
  expect(linkPage({ ...after, starts_at: "2026-12-26T08:00:00Z" }, now)).toBe("photos");
  expect(linkPage(null, now)).toBe("photos");
});

test("link replies join the count once, and the app's answer wins", () => {
  const t = withLinkReplies(
    { going: ["host", "a"], maybe: [], cant: [], waiting: ["b"] },
    [
      { user_id: "g1", reply: "going" },
      { user_id: "g2", reply: "maybe" },
      { user_id: "a", reply: "cant" },
      { user_id: "g3", reply: "nonsense" },
    ]
  );
  expect(t).toEqual({ going: ["host", "a", "g1"], maybe: ["g2"], cant: [], waiting: ["b"] });
  expect(guestLine(t)).toBe("3 going · 1 maybe · 1 no reply");
});

test("names read as a sentence", () => {
  expect(nameList([])).toBe("");
  expect(nameList(["Mark"])).toBe("Mark");
  expect(nameList(["Mark", "Resha"])).toBe("Mark and Resha");
  expect(nameList(["Mark", "Resha", "Tori", "Dan"])).toBe("Mark, Resha, Tori and Dan");
});

test("a taken name is told apart from any other failure", () => {
  expect(takenReply({ message: "name_taken", details: "maybe" })).toBe("maybe");
  expect(takenReply({ message: "name_taken" })).toBe("going");
  expect(takenReply({ message: "plan_started" })).toBeNull();
  expect(takenReply(null)).toBeNull();
});
