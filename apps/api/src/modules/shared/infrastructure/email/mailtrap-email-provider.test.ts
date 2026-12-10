import { MailtrapEmailProvider, type MailtrapSendClient } from "./mailtrap-email-provider.js";

const email = {
  from: "Agents Personas <no-reply@agents-personas.dev>",
  to: "ada@example.com",
  subject: "Confirm your account",
  html: "<p>Hi</p>",
  text: "Hi",
  template: "account-confirmation",
};

const config = { token: "mt_token", sandboxId: 123456 };

function fakeClient() {
  const send = vi.fn<MailtrapSendClient["send"]>();
  return { client: { send }, send };
}

describe("MailtrapEmailProvider", () => {
  it("creates the SDK client in sandbox mode with the sandbox id", () => {
    const createClient = vi.fn(() => fakeClient().client);

    new MailtrapEmailProvider(config, createClient);

    expect(createClient).toHaveBeenCalledWith({
      token: "mt_token",
      sandbox: true,
      sandboxId: 123456,
    });
  });

  it("sends the message and resolves to the Mailtrap message id", async () => {
    const { client, send } = fakeClient();
    send.mockResolvedValue({ success: true, message_ids: ["mt_1"] });
    const provider = new MailtrapEmailProvider(config, () => client);

    await expect(provider.send(email)).resolves.toBe("mt_1");
    expect(provider.name).toBe("mailtrap");
    expect(send).toHaveBeenCalledWith({
      from: { name: "Agents Personas", email: "no-reply@agents-personas.dev" },
      to: [{ email: "ada@example.com" }],
      subject: email.subject,
      html: email.html,
      text: email.text,
      category: "account-confirmation",
    });
  });

  it("accepts a sender without a display name", async () => {
    const { client, send } = fakeClient();
    send.mockResolvedValue({ success: true, message_ids: ["mt_1"] });
    const provider = new MailtrapEmailProvider(config, () => client);

    await provider.send({ ...email, from: "no-reply@agents-personas.dev" });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ from: { email: "no-reply@agents-personas.dev" } }),
    );
  });

  it("propagates the SDK rejection", async () => {
    const { client, send } = fakeClient();
    send.mockRejectedValue(new Error("Unauthorized"));
    const provider = new MailtrapEmailProvider(config, () => client);

    await expect(provider.send(email)).rejects.toThrow("Unauthorized");
  });
});
