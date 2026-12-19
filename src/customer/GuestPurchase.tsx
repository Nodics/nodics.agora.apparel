/** Offer a private purchase proof only for HTTPS shopping. Keep the proof out of browser storage. */
import { useState, useRef, type FormEvent } from "react";
import { requestGuestProof, usesSecureRecovery } from "../api/profileClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

interface Props {
  config: AgoraRuntimeConfig;
  busy: boolean;
  enter: (proof: string) => void;
}

/** A returning buyer uses the same proof to reopen the original order. */
export function GuestPurchase({ config, busy, enter }: Props) {
  const [issued, setIssued] = useState("");
  const [error, setError] = useState("");
  const pending = useRef(false);
  const serial = useRef(0);
  if (!usesSecureRecovery(config) || new URL(config.commerceBaseUrl).protocol !== "https:") return null;
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current || busy) return;
    const current = ++serial.current;
    pending.current = true;
    setError("");
    try {
      const proof = await requestGuestProof(config);
      if (current === serial.current) setIssued(proof);
    } catch {
      if (current === serial.current) setError("Guest checkout is unavailable. Sign in with your customer account.");
    } finally {
      pending.current = false;
    }
  };
  return <details onToggle={event => {
    if (!event.currentTarget.open) { serial.current++; setIssued(""); setError(""); }
  }}>
    <summary>Shop as a guest</summary>
    <p>One basket of physical products at this store. Keep your private code to see the order later.</p>
    {issued ? <>
      <p>Save this code before continuing. Anyone with it can access this order.</p>
      <code>{issued}</code>
      <button disabled={busy} type="button" onClick={() => enter(issued)}>I saved my code. Continue</button>
    </> : <>
      <form onSubmit={create}>
        <label><input type="checkbox" required />I agree to a limited shopper record for this purchase.</label>
        <button disabled={busy} type="submit">Get a private code</button>
      </form>
      <form onSubmit={event => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("proof") || "");
        event.currentTarget.reset();
        enter(code);
      }}>
        <label>Previous purchase code<input name="proof" type="password" autoComplete="off" required /></label>
        <button type="submit" disabled={busy}>Open my purchase</button>
      </form>
    </>}
    <p role="status">{error}</p>
  </details>;
}
