// Shared session / filter UI constants. Extracted from App.js so the form-field
// components and the session-setup screens can import them too.

export const ALL = "All";

// PICK TOGETHER SWITCH (Mark, Dec 10, 2026): hidden for now, NOT deleted.
// While false, nobody can START a new Pick together session: the + sheet's
// fourth option is "Send a shortlist" straight to the filters, and the With
// friends tab shows only the shortlist card. Existing Pick together
// sessions, /s/ links, boards and reminders keep working untouched.
// Set to true to bring everything back exactly as it was.
export const PICK_TOGETHER_ENABLED = false;

// SEND ALL (Mark, Dec 10, 2026): the shortlist's "Start swiping ▾" can skip
// swiping and send every place in the pool as the shortlist. Over
// SEND_ALL_WARN it asks first (Dec 24, Mark: "allow someone to send all, but
// give them a warning"). SEND_ALL_MAX only stops an unfiltered "All venues"
// pool (1,000+) from going out as a vote.
export const SEND_ALL_WARN = 30;
export const SEND_ALL_MAX = 500;

// "ok" = send on the tap, "warn" = ask first, "block" = too many / none.
export function sendAllCheck(count) {
  if (!count || count > SEND_ALL_MAX) return "block";
  return count > SEND_ALL_WARN ? "warn" : "ok";
}

// 1-3 per Mark (July 9, 2026) — a match target above 3 stops being decisive.
export const MATCH_OPTIONS = [1, 2, 3];
// 0 = the suburb itself; >0 extends that far past its border.
export const RADIUS_OPTIONS = [0, 1, 3, 5, 10];

// PARTICIPANT_OPTIONS and TIME_LIMIT_OPTIONS_* removed July 9, 2026 with the
// dead ParticipantsField / TimeLimitField controls. Sessions now always get
// the 24h default expires_at at create (see startSwiping); if per-session
// expiry ever returns it needs actual enforcement first (see 04-next.md).
