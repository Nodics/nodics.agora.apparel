import { useEffect, useMemo, useRef, useState } from "react";
import type { ProductCard } from "../api/commerceClient";

export interface LocalCartEntry {
  readonly productCode: string;
  readonly name?: string;
  readonly variantCode?: string;
  readonly variantLabel?: string;
  readonly quantity: number;
  readonly price?: ProductCard["price"];
}

/** Separate local cart lines by encoded product and variant identifiers. */
export const cartEntryKey = (
  entry: Pick<LocalCartEntry, "productCode" | "variantCode">,
) =>
  `${encodeURIComponent(entry.productCode)}:${encodeURIComponent(entry.variantCode ?? "")}`;

/** Checks that the signed calculation priced the same products, variants and quantities shown to the shopper. */
export function sameCartSelection(
  local: readonly LocalCartEntry[],
  remote: readonly { productCode: string; variantCode?: string; quantity: string | number }[],
): boolean {
  if (!Array.isArray(remote) || local.length !== remote.length) return false;
  const quantities = new Map(local.map(entry => [cartEntryKey(entry), entry.quantity]));
  if (quantities.size !== local.length) return false;
  return remote.every(entry => {
    if (!entry || typeof entry.productCode !== "string") return false;
    const key = cartEntryKey(entry);
    return quantities.get(key) === Number(entry.quantity) && quantities.delete(key);
  });
}

function restoreEntries(storageKey?: string): readonly LocalCartEntry[] {
  if (!storageKey || typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(storageKey) ?? "[]",
    );
    if (!Array.isArray(parsed) || parsed.length > 200) return [];
    return parsed.filter(
      (entry): entry is LocalCartEntry =>
        entry &&
        typeof entry.productCode === "string" &&
        entry.productCode.length <= 128 &&
        (entry.variantCode === undefined ||
          typeof entry.variantCode === "string") &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0 &&
        entry.quantity <= 999,
    );
  } catch {
    return [];
  }
}

/** Restore and edit local basket entries, respecting storage ownership. */
export function useLocalCart(storageKey?: string, ownsStorage: () => boolean = () => true) {
  const [entries, setEntries] = useState<readonly LocalCartEntry[]>(() =>
    restoreEntries(storageKey),
  );
  const currentEntries = useRef(entries);
  const persistEdit = useRef(true);
  const replace = (next: readonly LocalCartEntry[], persist = ownsStorage()) => {
    persistEdit.current = persist;
    currentEntries.current = next;
    setEntries(next);
  };
  useEffect(() => {
    if (!storageKey || !persistEdit.current) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      /* Shopping remains available when browser storage is blocked. */
    }
  }, [entries, storageKey]);
  const quantity = useMemo(
    () => entries.reduce((total, entry) => total + entry.quantity, 0),
    [entries],
  );
  const subtotal = useMemo(
    () =>
      entries.reduce(
        (total, entry) =>
          total + Number(entry.price?.unitAmount ?? 0) * entry.quantity,
        0,
      ),
    [entries],
  );
  const matches = (entry: LocalCartEntry, key: string) =>
    cartEntryKey(entry) === key ||
    (entry.productCode === key &&
      currentEntries.current.filter((item) => item.productCode === key)
        .length === 1);
  return {
    entries,
    currentEntries,
    quantity,
    subtotal,
    replace,
    add(
      product: ProductCard,
      amount = 1,
      variantCode = product.defaultVariantCode ?? product.variantCodes?.[0],
    ) {
      const key = cartEntryKey({
        productCode: product.productCode,
        variantCode,
      });
      const option = product.apparel?.options?.find(
        (item) => item.variantCode === variantCode,
      );
      const variantLabel = option
        ? [option.colourCode ?? option.colorCode, option.sizeCode]
            .filter(Boolean)
            .join(" · ")
        : undefined;
      const current = currentEntries.current;
      const existing = current.find((entry) => cartEntryKey(entry) === key);
      const nextQuantity = Math.min(
        999,
        (existing?.quantity ?? 0) + Math.max(1, Math.floor(amount)),
      );
      replace(
        existing
          ? current.map((entry) =>
              cartEntryKey(entry) === key
                ? { ...entry, quantity: nextQuantity }
                : entry,
            )
          : [
              ...current,
              {
                productCode: product.productCode,
                name: product.name,
                variantCode,
                variantLabel,
                price: product.price,
                quantity: nextQuantity,
              },
            ],
      );
      return nextQuantity;
    },
    remove(key: string) {
      replace(currentEntries.current.filter((entry) => !matches(entry, key)));
    },
    update(key: string, amount: number) {
      const quantity = Math.max(0, Math.min(999, Math.floor(amount)));
      replace(
        quantity <= 0
          ? currentEntries.current.filter((entry) => !matches(entry, key))
          : currentEntries.current.map((entry) =>
              matches(entry, key) ? { ...entry, quantity } : entry,
            ),
      );
    },
    clear(persist = ownsStorage()) {
      replace([], persist);
    },
  };
}
