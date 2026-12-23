/** Signed Profile name editing. An uncertain write always requires a fresh read before another save. */
import { useRef, useState } from "react";
import { accountName, type AccountName } from "../api/profileClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

interface Props {
  config: AgoraRuntimeConfig;
  token: string;
}

/** Show the account name for the current customer. */
export function CustomerAccountName({ config, token }: Props) {
  const [draft, setDraft] = useState<AccountName>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  async function load(edit?: AccountName) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    try {
      const current = await accountName(config, token, edit);
      setDraft(current);
      if (edit) setMessage("Your name was saved.");
    } catch {
      setDraft(undefined);
      setMessage(edit ? "We could not confirm the change. Reopen your details before editing again."
        : "We could not load your details. Check your sign-in and try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return <div>
    {draft ? <form onSubmit={event => {
      event.preventDefault();
      void load({ ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim() });
    }}>
      <label>First name<input required autoComplete="given-name" disabled={busy} maxLength={100}
        value={draft.firstName} onChange={event => setDraft({...draft, firstName: event.target.value})} /></label>
      <label>Last name<input autoComplete="family-name" disabled={busy} maxLength={100}
        value={draft.lastName} onChange={event => setDraft({...draft, lastName: event.target.value})} /></label>
      <button type="submit" disabled={busy || !draft.firstName.trim()}>Save name</button>
      <button type="button" className="secondary" disabled={busy} onClick={() => { setDraft(undefined); setMessage(""); }}>Close</button>
    </form> : <button type="button" className="secondary" disabled={busy} onClick={() => void load()}>Edit name</button>}
    <p role="status">{busy ? "Checking your details…" : message}</p>
  </div>;
}
