/** Private, session-scoped address book. The shopper explicitly chooses whether to fill checkout. */
import { useRef, useState } from "react";
import { accountAddresses, type AddressBook, type AddressChange, type SavedDestination } from "../api/profileClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

interface Props {
  config: AgoraRuntimeConfig;
  token: string;
  select: (address: SavedDestination) => void;
}

/** A lost save response requires a new read before any further edit. */
export function CustomerAddresses({ config, token, select }: Props) {
  const [book, setBook] = useState<AddressBook>();
  const [draft, setDraft] = useState<SavedDestination>();
  const [remove, setRemove] = useState<string>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function refresh(change?:AddressChange) {
    if (lock.current || change && !book) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await accountAddresses(config, token, change && book ? {...change, expectedVersion:book.version} : undefined);
      setBook(result);
      if (change) setMessage("Your saved addresses are up to date.");
    } catch {
      setBook(undefined);
      setMessage("We couldn’t confirm your saved addresses. Reopen the list before changing it.");
    } finally {
      setDraft(undefined);
      setRemove(undefined);
      setBusy(false);
      lock.current = false;
    }
  }
  return <div>
    {!book ? <button type="button" disabled={busy} onClick={() => void refresh()}>Saved addresses</button> :
      <fieldset disabled={busy}><legend>Saved addresses</legend>
        {draft ? <form onSubmit={event => {
          event.preventDefault();
          const {code, ...address} = draft;
          void refresh(code ? {action:"REPLACE", code, address} : {action:"ADD", address});
        }}>
          {([["addressLine1","Street address","address-line1"], ["city","City","address-level2"],
            ["state","State or region","address-level1"], ["postalCode","Postal code","postal-code"],
            ["countryCode","Two-letter country code","country"]] as const).map(([key,label,autocomplete]) =>
              <label key={key}>{label}<input required maxLength={key === "countryCode" ? 2 : 160}
                pattern={key === "countryCode" ? "[A-Z]{2}" : undefined} autoComplete={autocomplete} value={draft[key]}
                onChange={event => setDraft({...draft, [key]:key === "countryCode" ?
                  event.target.value.toUpperCase() : event.target.value})} /></label>)}
          <button type="submit">Save address</button>
          <button type="button" onClick={() => setDraft(undefined)}>Cancel</button>
        </form> : <>
          {!book.addresses.length && <p>No addresses saved yet.</p>}
          {book.addresses.map(row => <div key={row.code}>
            <p>{[row.addressLine1, row.city, row.state, row.postalCode, row.countryCode].join(", ")}</p>
            {remove === row.code ? <>
              <p>Remove this saved address? Existing orders keep their original address.</p>
              <button type="button" onClick={() => void refresh({action:"REMOVE", code:row.code})}>Confirm removal</button>
              <button type="button" onClick={() => setRemove(undefined)}>Cancel</button>
            </> : <>
              <button type="button" onClick={() => select(row)}>Use at checkout</button>
              <button type="button" onClick={() => setDraft(row)}>Edit address</button>
              <button type="button" onClick={() => setRemove(row.code)}>Remove address</button>
            </>}
          </div>)}
          <button type="button" onClick={() => setDraft({code:"", addressLine1:"", city:"", state:"", postalCode:"", countryCode:""})}>Add address</button>
          <button type="button" onClick={() => {setBook(undefined); setRemove(undefined); setMessage("");}}>Close addresses</button>
        </>}
      </fieldset>}
    <p role="status">{busy ? "Checking saved addresses…" : message}</p>
  </div>;
}
