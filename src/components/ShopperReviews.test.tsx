/** @file Signed shopper status, single-write recovery and withdrawal through the Engagement client. */
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShopperReviews } from "./ShopperReviews";
import { shopperReviews, changeReview } from "../api/engagementClient";
import type { AgoraRuntimeConfig } from "../runtime/config";
vi.mock("../api/engagementClient", () => ({
  shopperReviews: vi.fn(),
  changeReview: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it("checks original history after a lost response, then withdraws once and clears private state on sign-in change", async () => {
  const config = {} as AgoraRuntimeConfig;
  const row = {
    code: "original",
    revision: 1,
    status: "PENDING_MODERATION",
    body: "Good fit",
  };
  vi.mocked(shopperReviews)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row])
    .mockRejectedValueOnce(Error("denied"));
  vi.mocked(changeReview)
    .mockRejectedValueOnce(Error("lost"))
    .mockResolvedValueOnce({ ...row, status: "WITHDRAWN", revision: 2 });
  const mount = (token: string) => (
    <ShopperReviews
      config={config}
      token={token}
      product="dress"
      refresh={vi.fn()}
    />
  );
  const view = render(mount("buyer"));
  fireEvent.change(await screen.findByLabelText("Rating"), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByLabelText("Your experience"), {
    target: { value: "Good fit" },
  });
  fireEvent.click(screen.getByText("Submit review"));
  await screen.findByText(/change is unconfirmed/);
  expect(screen.queryByText("Submit review")).toBeNull();
  fireEvent.click(screen.getByText("Check my reviews"));
  await screen.findByText("Awaiting moderation");
  expect(changeReview).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Withdraw review"));
  await screen.findByText("Withdrawn");
  expect(changeReview).toHaveBeenLastCalledWith(config, "buyer", "dress", {
    withdraw: row,
  });
  view.rerender(mount("other"));
  await screen.findByText("Your reviews are unavailable.");
  expect(screen.queryByText("Good fit")).toBeNull();
});
