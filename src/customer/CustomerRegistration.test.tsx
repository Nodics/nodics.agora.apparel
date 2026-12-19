// @vitest-environment-options {"url":"https://store.example.test/"}
/** Component checks use only the Profile form contract and local UI state. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runtimeConfig } from "../runtime/config";
import { CustomerAddresses } from "./CustomerAddresses";
import { CustomerAccountName } from "./CustomerAccountName";
import { CustomerRegistration } from "./CustomerRegistration";

import { GuestPurchase } from "./GuestPurchase";
import { CustomerRecovery } from "./CustomerRecovery";

const admitted = { available: true, minimumPasswordCharacters: 12, maximumPasswordCharacters: 40 };
const onReturn = vi.fn();
const mount = () => render(
  <CustomerRegistration config={{ ...runtimeConfig, profileBaseUrl: "https://profile.example" }} onReturn={onReturn}>
    <button>Sign in</button>
  </CustomerRegistration>
);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  onReturn.mockReset();
});

describe("Profile registration", () => {
  it("leaves sign-in alone when Profile has no decision", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ result: { available: false } })));
    mount();
    expect(await screen.findByText("Sign in")).toBeTruthy();
    expect(screen.queryByText("Create an account")).toBeNull();
    expect(onReturn).not.toHaveBeenCalled();
  });

  for (const registered of [true, false]) {
    it("returns to separate sign-in after one submission, confirmed " + registered, async () => {
      let resolve!: (response: Response) => void;
      let reject!: (error: Error) => void;
      const pending = new Promise<Response>((yes, no) => { resolve = yes; reject = no; });
      const send = vi.fn().mockResolvedValueOnce(Response.json({ result: admitted }))
        .mockReturnValueOnce(pending);
      vi.stubGlobal("fetch", send);
      mount();
      fireEvent.click(await screen.findByText("Create an account"));
      expect(screen.queryByText("Sign in")).toBeNull();
      expect(screen.getByText("Use 12 to 40 characters.")).toBeTruthy();
      const email = "me@example.test";
      for (const [label, value] of [["Full name", "Someone"], ["Email address", email], ["New password", "new test password"]]) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      }
      const form = screen.getByRole("form");
      fireEvent.submit(form);
      fireEvent.submit(form);
      expect(send).toHaveBeenCalledTimes(2);
      if (registered) resolve(Response.json({ result: { registered } }));
      else reject(new Error("unknown result"));
      expect(await screen.findByText("Sign in")).toBeTruthy();
      expect(screen.queryByLabelText("New password")).toBeNull();
      expect(onReturn).toHaveBeenLastCalledWith(email, expect.stringContaining(registered ? "Account created" : "couldn’t confirm"));
      expect(send).toHaveBeenCalledTimes(2);
    });
  }
});

it("reads a signed customer's own name and requires a fresh read after an uncertain save", async () => {
  const version = "a".repeat(64);
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
    data: {firstName: "Asha", lastName: "Roy", version},
  }))).mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  render(<CustomerAccountName config={{ ...runtimeConfig, profileBaseUrl: "https://profile.example" }} token="session" />);
  fireEvent.click(screen.getByText("Edit name"));
  fireEvent.change(await screen.findByLabelText("First name"), { target: {value: "Ana"} });
  fireEvent.click(screen.getByText("Save name"));
  await screen.findByText(/could not confirm/);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ firstName: "Ana", lastName: "Roy", expectedVersion: version });
  expect(screen.queryByText("Save name")).toBeNull();
});

it("chooses an address only on request and needs confirmation to unlink it", async () => {
  const row = { code:"home", addressLine1:"One Street", city:"London", state:"London", postalCode:"SW1", countryCode:"GB" };
  const version = "a".repeat(64);
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({data:{version, addresses:[row]}})))
    .mockResolvedValueOnce(new Response(JSON.stringify({data:{version:"b".repeat(64), addresses:[]}})));
  vi.stubGlobal("fetch", fetcher);
  const select = vi.fn();
  render(<CustomerAddresses config={{ ...runtimeConfig, profileBaseUrl:"https://profile.example" }} token="session" select={select} />);
  fireEvent.click(screen.getByText("Saved addresses"));
  fireEvent.click(await screen.findByText("Use at checkout"));
  expect(select).toHaveBeenCalledWith(row);
  fireEvent.click(screen.getByText("Remove address"));
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Confirm removal"));
  await screen.findByText("No addresses saved yet.");
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({action:"REMOVE", code:"home", expectedVersion:version});
});

it("only displays a guest proof after consent and keeps it out of storage", async () => {
  const enter = vi.fn();
  const fetch = vi.fn().mockResolvedValue(Response.json({result:{guestProof:"private:proof"}}));
  vi.stubGlobal("fetch",fetch);
  render(<GuestPurchase config={{...runtimeConfig,profileBaseUrl:"https://profile.example",
    commerceBaseUrl:"https://shop.example"}} busy={false} enter={enter} />);
  fireEvent.click(screen.getByText("Shop as a guest"));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Get a private code"));
  expect(await screen.findByText("private:proof")).toBeTruthy();
  expect(enter).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("I saved my code. Continue"));
  expect(enter).toHaveBeenCalledWith("private:proof");
  expect(JSON.stringify(localStorage)).not.toContain("private:proof");
});
it("redeems a recovery code without saving a session or echoing the code",async()=>{
  const fetch = vi.fn().mockResolvedValue(Response.json({result:{passwordChanged:true}}));
  vi.stubGlobal("fetch",fetch);
  render(<CustomerRecovery config={{...runtimeConfig,profileBaseUrl:"https://profile.example"}} />);
  fireEvent.click(screen.getByText("Forgot your password?"));
  for (const [label,value] of [["Email","buyer@example.org"],["Approved recovery code","private-code"],["New password","new-password"]])
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fireEvent.click(screen.getByText("Reset password"));
  expect(await screen.findByText(/Password changed/)).toBeTruthy();
  expect(fetch.mock.calls[0][1].credentials).toBe("omit");
  expect(JSON.stringify(localStorage)).not.toContain("private-code");
});
