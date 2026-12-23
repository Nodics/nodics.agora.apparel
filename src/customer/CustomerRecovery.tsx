/** Enrol, withdraw or redeem a reviewed Profile recovery code without retaining credentials. */
import { useState, useRef, type FormEvent } from "react";
import { customerRecovery, usesSecureRecovery } from "../api/profileClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

/** Guide the shopper through account recovery. */
export function CustomerRecovery({config, token}:{config:AgoraRuntimeConfig; token?:string}) {
  const [message,setMessage]=useState("");
  const [secret,setSecret]=useState("");
  const [review,setReview]=useState<Awaited<ReturnType<typeof customerRecovery>>>();
  const busy=useRef(false);
  const serial=useRef(0);
  if (!usesSecureRecovery(config)) return null;
  const submit=async (event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if (busy.current) return;
    busy.current=true;
    const current=++serial.current;
    const form=event.currentTarget;
    const fields=new FormData(form);
    setMessage("Checking your account…");
    try {
      if (token && !review) {
        const state=await customerRecovery(config,{action:"INSPECT"},token);
        if (current!==serial.current) return;
        if (!state.available || !state.version) throw new Error();
        setReview(state);
        setMessage("Current request status: "+state.status?.toLowerCase());
        return;
      }
      const withdraw=["REQUESTED","APPROVED"].includes(review?.status || "");
      const response=await customerRecovery(config,token ? withdraw ? {action:"WITHDRAW",version:review?.version} :
        {action:"REQUEST",currentPassword:fields.get("current"),version:review?.version,consent:fields.has("consent"),
         expiresAt:new Date(String(fields.get("end"))).toISOString(),purpose:review?.purpose} :
        {loginId:fields.get("login"),password:fields.get("password"),recoveryCode:fields.get("code")},token);
      if (current!==serial.current) return;
      if (token && response.recoveryCode) {
        setSecret(response.recoveryCode);
        setMessage("Save this code privately now. It works once after review. Sign in again to check the decision.");
      } else if (response.passwordChanged || response.status==="WITHDRAWN") {
        setMessage(response.passwordChanged ? "Password changed. Sign in with your new password." : "Code withdrawn. Sign in again.");
      } else throw new Error();
      setReview(undefined);
    } catch { if (current===serial.current) setMessage("Recovery could not be confirmed. Check your details or contact support."); }
    finally { form.reset(); busy.current=false; }
  };
  const withdraw=["REQUESTED","APPROVED"].includes(review?.status || "");
  return <details onToggle={event=>{if (!event.currentTarget.open) {serial.current++;event.currentTarget.querySelector("form")?.reset();setSecret("");setReview(undefined);setMessage("");}}}>
    <summary>{token?"Recovery code":"Forgot your password?"}</summary>
    {!secret && <form onSubmit={submit}>
      {!token && <>
        <label>Email<input type="email" name="login" autoComplete="username" required /></label>
        <label>Approved recovery code<input name="code" type="password" autoComplete="off" required /></label>
        <label>New password<input name="password" type="password" autoComplete="new-password" required /></label>
      </>}
      {token && review && !withdraw && <>
        <label>Current password<input type="password" name="current" autoComplete="current-password" required /></label>
        <label>Code expires on<input name="end" type="datetime-local" required /></label>
        <label><input name="consent" type="checkbox" required />I allow a reviewer to check my account and verified contact for password recovery.</label>
      </>}
      <button type="submit">{!token?"Reset password":!review?"Check recovery options":withdraw?"Withdraw code":"Request a code"}</button>
    </form>}
    <p role="status">{message}</p>
    {secret && <code>{secret}</code>}
  </details>;
}
