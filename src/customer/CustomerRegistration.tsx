/** Offers personal signup only for a site currently admitted by Profile. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { customerSignupAvailability, registerCustomer, type SignupAvailability } from "../api/profileClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

interface Props {
  config: AgoraRuntimeConfig;
  children: ReactNode;
  onReturn: (email: string, message?: string) => void;
}

/** Collect registration details and report the enrollment outcome. */
export function CustomerRegistration({ config, children, onReturn }: Props) {
  const [offer, setOffer] = useState<SignupAvailability>();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    let current = true;
    setOffer(undefined);
    setEditing(false);
    void customerSignupAvailability(config).then(result => {
      if (current) setOffer(result);
    });
    return () => { current = false; };
  }, [config]);

  if (!offer || !editing) return (
    <>
      {children}
      {offer && <button type="button" className="secondary" onClick={() => {
        onReturn("");
        setEditing(true);
      }}>Create an account</button>}
    </>
  );

  return (
    <form aria-label="Create an account" onSubmit={async event => {
      event.preventDefault();
      if (pending.current) return;
      pending.current = true;
      setSaving(true);
      const form = event.currentTarget;
      const fields = new FormData(form);
      const email = String(fields.get("email")).trim();
      const saved = await registerCustomer(config, {
        email, name: String(fields.get("name")), password: String(fields.get("password")),
      });
      pending.current = false;
      if (!form.isConnected) return;
      form.reset();
      setEditing(false);
      setSaving(false);
      setOffer(undefined);
      onReturn(email, saved
        ? "Account created. Sign in with your new password."
        : "We couldn’t confirm your account. Try signing in before registering again.");
    }}>
      <label>Full name<input name="name" autoComplete="name" required /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
      <label>New password
        <input name="password" type="password" autoComplete="new-password" required
          minLength={offer.minimumPasswordCharacters} maxLength={offer.maximumPasswordCharacters} />
      </label>
      <small>Use {offer.minimumPasswordCharacters} to {offer.maximumPasswordCharacters} characters.</small>
      <button type="submit" disabled={saving}>{saving ? "Creating account…" : "Create account"}</button>
      <button type="button" className="secondary" disabled={saving} onClick={() => setEditing(false)}>
        Back to sign in
      </button>
    </form>
  );
}
