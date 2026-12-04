import { useCallback, useEffect, useRef, useState } from "react";
import {
  addShoppingListEntry, readShoppingList, removeShoppingListEntry,
  type ShoppingListEntry, type ShoppingListResponse,
} from "../api/commerceClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

type Selection = Pick<ShoppingListEntry, "productCode" | "variantCode">;
type SavedList = { entries: readonly ShoppingListEntry[]; ready: boolean; message?: string };

function confirmedEntries(response: ShoppingListResponse): readonly ShoppingListEntry[] {
  if (response.list?.listType !== "SAVE_FOR_LATER" || !Array.isArray(response.entries))
    throw new Error("The saved list was not confirmed.");
  return response.entries;
}

/** Restores and updates the signed shopper's saved variants through their Store's Shopping List owner. */
export function useSavedForLater(config: AgoraRuntimeConfig, token?: string) {
  const [list, setList] = useState<SavedList>({ entries: [], ready: false });
  const request = useRef(0);
  const locked = useRef(false);
  const load = useCallback(async () => {
    const version = ++request.current;
    locked.current = true;
    setList({ entries: [], ready: false });
    if (!token) return;
    try {
      const entries = confirmedEntries(await readShoppingList(config, token, "SAVE_FOR_LATER"));
      if (request.current === version) setList({ entries, ready: true });
    } catch {
      if (request.current === version)
        setList({ entries: [], ready: false, message: "Your saved items could not be loaded. Please try again." });
    } finally {
      if (request.current === version) locked.current = false;
    }
  }, [config, token]);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  function find(selection: Selection) {
    return list.entries.find(entry => entry.productCode === selection.productCode && entry.variantCode === selection.variantCode);
  }

  async function toggle(selection: Selection) {
    if (!token || !list.ready || locked.current) return;
    locked.current = true;
    const version = ++request.current;
    const previous = find(selection);
    setList(current => ({ ...current, ready: false, message: undefined }));
    try {
      const response = previous
        ? await removeShoppingListEntry(config, token, "SAVE_FOR_LATER", previous.code)
        : await addShoppingListEntry(config, token, "SAVE_FOR_LATER", selection);
      const entries = confirmedEntries(response);
      if (request.current === version)
        setList({ entries, ready: true, message: previous ? "Removed from saved items." : "Saved for later." });
    } catch {
      if (request.current === version)
        setList(current => ({ ...current, ready: false, message: "Your change could not be confirmed. Reload your saved items before trying again." }));
    } finally {
      if (request.current === version) locked.current = false;
    }
  }
  return { ...list, find, toggle, reload: load };
}
