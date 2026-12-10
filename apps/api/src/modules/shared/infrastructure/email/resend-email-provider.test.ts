import { ResendEmailProvider, type ResendClient } from "./resend-email-provider.js";

const email = {
  from: "Agents Personas <no-reply@agents-personas.dev>",
  to: "ada@example.com",
  subject: "Confirm your account",
  html: "<p>Hi</p>",
  text: "Hi",
  template: "account-confirmation",
};

function fakeClient(result: Awaited<ReturnType<ResendClient["emails"]["send"]>>) {
  const send = vi.fn<ResendClient["emails"]["send"]>().mockResolvedValue(result);
  return { client: { emails: { send } }, send };
}

describe("ResendEmailProvider", () => {
  it("creates the SDK client with the API key", () => {
    const createClient = vi.fn(() => fakeClient({ data: { id: "x" }, error: null }).client);

    new ResendEmailProvider({ apiKey: "re_key" }, createClient);

    expect(createClient).toHaveBeenCalledWith("re_key");
  });

  it("sends from, to, subject, html and text and resolves to the Resend message id", async () => {
    const { client, send } = fakeClient({ data: { id: "re_123" }, error: null });
    const provider = new ResendEmailProvider({ apiKey: "re_key" }, () => client);

    await expect(provider.send(email)).resolves.toBe("re_123");
    expect(provider.name).toBe("resend");
    expect(send).toHaveBeenCalledWith({
      from: email.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
  });

  it("throws the Resend error message when the SDK returns an error", async () => {
    const { client } = fakeClient({
      data: null,
      error: { name: "validation_error", message: "Invalid `from` field" },
    });
    const provider = new ResendEmailProvider({ apiKey: "re_key" }, () => client);

    await expect(provider.send(email)).rejects.toThrow("Invalid `from` field");
  });
});
