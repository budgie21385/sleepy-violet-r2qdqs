// flanit.co/c/<token> (Dec 23): ONE link per plan. Before the plan starts it
// is the invite; from the start it is the photo page (CollectScreen, as it
// always was). A link that takes no photos shows the plan's details then.
// Anything unexpected (no SQL yet, a dead link) falls through to
// CollectScreen, which already handles both.
import { useCallback, useEffect, useState } from "react";
import { CollectScreen } from "./CollectScreen";
import { PlanInviteScreen } from "./PlanInviteScreen";
import { fetchPlanInvite, linkPage } from "../lib/planLinks";

export function PlanLinkScreen({ token }) {
  const [state, setState] = useState({ loading: true, invite: null });
  const load = useCallback(async () => {
    const { invite } = await fetchPlanInvite(token);
    // The host, and friends invited in the app, belong on the card.
    if (invite?.on_card && linkPage(invite) === "invite") {
      window.location.replace(`/?night=${invite.activity_id}`);
      return;
    }
    // A failed refresh keeps the page that's already showing.
    setState((prev) => ({ loading: false, invite: invite || prev.invite }));
  }, [token]);
  useEffect(() => {
    load();
  }, [load]);

  if (state.loading) {
    return (
      <div className="fl-body flex min-h-screen items-center justify-center bg-[#fdfbf9] text-sm text-[#1a3025]/75">
        Opening…
      </div>
    );
  }
  const page = state.invite ? linkPage(state.invite) : "photos";
  if (page === "photos") return <CollectScreen token={token} />;
  return (
    <PlanInviteScreen
      token={token}
      invite={state.invite}
      started={page === "details"}
      onReload={load}
    />
  );
}
