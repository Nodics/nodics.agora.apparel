import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { readShoppingList, addShoppingListEntry, removeShoppingListEntry, type ShoppingListResponse } from "../api/commerceClient";
import { runtimeConfig } from "../runtime/config";
import { useSavedForLater } from "./useSavedForLater";

vi.mock("../api/commerceClient", () => ({
  readShoppingList: vi.fn(), addShoppingListEntry: vi.fn(), removeShoppingListEntry: vi.fn(),
}));
const choice = { productCode: "linen", variantCode: "ivoryS" };
const entry = { ...choice, code: "owner-entry", status: "ACTIVE" };
function reply(entries: ShoppingListResponse["entries"]): ShoppingListResponse {
  return { list: { code: "saved", listType: "SAVE_FOR_LATER", ownerId: "shopper", status: "ACTIVE" }, entries };
}
describe("signed Save for Later", () => {
  it("confirms the selected variant with the owner, keeps other sizes distinct and uses its exact removal code", async () => {
    vi.mocked(readShoppingList).mockResolvedValueOnce(reply([]));
    vi.mocked(addShoppingListEntry).mockResolvedValueOnce(reply([entry]));
    vi.mocked(removeShoppingListEntry).mockResolvedValueOnce(reply([]));
    const hook = renderHook(() => useSavedForLater(runtimeConfig, "shopper"));
    await waitFor(() => expect(hook.result.current.ready).toBe(true));
    await act(() => hook.result.current.toggle(choice));
    expect(addShoppingListEntry).toHaveBeenCalledWith(runtimeConfig, "shopper", "SAVE_FOR_LATER", choice);
    expect(hook.result.current.find(choice)?.code).toBe(entry.code);
    expect(hook.result.current.find({ ...choice, variantCode: "ivoryM" })).toBeUndefined();
    await act(() => hook.result.current.toggle(choice));
    expect(removeShoppingListEntry).toHaveBeenCalledWith(runtimeConfig, "shopper", "SAVE_FOR_LATER", entry.code);
    expect(hook.result.current.entries).toHaveLength(0);
    hook.unmount();
  });
  it("discards a former shopper’s delayed response and refuses an unconfirmed list", async () => {
    let resolve!: (r: ShoppingListResponse) => void;
    vi.mocked(readShoppingList).mockReturnValueOnce(new Promise(done => { resolve = done; }));
    vi.mocked(readShoppingList).mockResolvedValueOnce({} as ShoppingListResponse);
    const hook = renderHook(({ token }) => useSavedForLater(runtimeConfig, token), { initialProps: { token: "first" } });
    hook.rerender({ token: "second" });
    await waitFor(() => expect(hook.result.current.message).toContain("could not be loaded"));
    await act(async () => { resolve(reply([entry])); });
    expect(hook.result.current.ready).toBe(false);
    expect(hook.result.current.entries).toHaveLength(0);
    hook.unmount();
  });
});
