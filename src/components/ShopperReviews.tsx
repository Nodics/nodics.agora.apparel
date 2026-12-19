/** @file Shopper-owned feedback on one product. Public ratings remain with Engagement moderation. */
import { useState, useEffect, useRef } from "react";
import {
  shopperReviews,
  changeReview,
  type ShopperReview,
} from "../api/engagementClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

const labels: Record<string, string> = {
  PENDING_MODERATION: "Awaiting moderation",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  REJECTED: "Declined",
  WITHDRAWN: "Withdrawn",
  DRAFT: "Draft",
  HIDDEN: "Hidden",
  QUARANTINED: "Under review",
  ARCHIVED: "Archived",
};

/** Read private history before offering a write. A lost acknowledgement permits only a fresh read. */
export function ShopperReviews({
  config,
  token,
  product,
  refresh,
}: {
  config: AgoraRuntimeConfig;
  token: string;
  product: string;
  refresh: () => void;
}) {
  const [history, setHistory] = useState<{
    token: string;
    rows: ShopperReview[];
  }>();
  const [rating, setRating] = useState("");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const current = useRef(0);
  const rows = history?.token === token ? history.rows : undefined;
  useEffect(() => {
    const active = ++current.current;
    setBusy(true);
    setMessage("Checking your reviews…");
    setHistory(undefined);
    setRating("");
    setText("");
    setUncertain(false);
    void shopperReviews(config, token, product)
      .then((list) => {
        if (active === current.current) {
          setHistory({ token, rows: list });
          setMessage("");
        }
      })
      .catch(() => {
        if (active === current.current)
          setMessage("Your reviews are unavailable.");
      })
      .finally(() => {
        if (active === current.current) setBusy(false);
      });
    return () => {
      current.current++;
    };
  }, [config, token, product]);
  async function run(action: "read" | "submit" | ShopperReview) {
    if (busy || (action !== "read" && (!rows || uncertain))) return;
    const active = ++current.current;
    setBusy(true);
    try {
      if (action === "read") {
        const list = await shopperReviews(config, token, product);
        if (current.current !== active) return;
        setHistory({ token, rows: list });
        setUncertain(false);
        setMessage("Your reviews have been refreshed.");
      } else {
        const receipt = await changeReview(
          config,
          token,
          product,
          action === "submit"
            ? { rating: Number(rating), text }
            : { withdraw: action },
        );
        if (current.current !== active) return;
        setHistory({
          token,
          rows: [
            receipt,
            ...(rows ?? []).filter((item) => item.code !== receipt.code),
          ],
        });
        setRating("");
        setText("");
        setMessage(
          action === "submit" ? "Review received." : "Review withdrawn.",
        );
      }
      refresh();
    } catch {
      if (current.current !== active) return;
      if (action !== "read") setUncertain(true);
      setMessage(
        action === "read"
          ? "Your reviews are unavailable."
          : "The change is unconfirmed. Check your reviews before trying again.",
      );
    } finally {
      if (current.current === active) setBusy(false);
    }
  }
  return (
    <section aria-label="Your product reviews">
      <h3>Your reviews</h3>
      <p role="status">{message}</p>
      {rows?.map((row) => (
        <article key={row.code}>
          <strong>{labels[row.status] ?? "Review recorded"}</strong>
          <p>{row.body}</p>
          {["DRAFT", "PENDING_MODERATION", "APPROVED"].includes(row.status) && (
            <button
              type="button"
              disabled={busy || uncertain}
              onClick={() => void run(row)}
            >
              Withdraw review
            </button>
          )}
        </article>
      ))}
      <button type="button" disabled={busy} onClick={() => void run("read")}>
        Check my reviews
      </button>
      {rows &&
        !uncertain &&
        !rows.some((row) =>
          [
            "DRAFT",
            "SUBMITTED",
            "PENDING_MODERATION",
            "APPROVED",
            "QUARANTINED",
          ].includes(row.status),
        ) && (
          <fieldset disabled={busy}>
            <legend>Review this product</legend>
            <label>
              Rating
              <select
                value={rating}
                onChange={(event) => setRating(event.target.value)}
              >
                <option value="">Choose a rating</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} out of 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Your experience
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            <p>
              Reviews may appear publicly after moderation. Leave out personal
              details.
            </p>
            <button
              type="button"
              disabled={!rating}
              onClick={() => void run("submit")}
            >
              Submit review
            </button>
          </fieldset>
        )}
    </section>
  );
}
