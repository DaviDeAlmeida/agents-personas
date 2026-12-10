import { loadEmailConfig } from "./email-config.js";

const FROM = "Agents Personas <no-reply@agents-personas.dev>";

describe("loadEmailConfig", () => {
  it("selects Resend when NODE_ENV is production", () => {
    expect(
      loadEmailConfig({ NODE_ENV: "production", EMAIL_FROM: FROM, RESEND_API_KEY: "re_key" }),
    ).toEqual({ provider: "resend", from: FROM, apiKey: "re_key" });
  });

  it.each(["development", "test", undefined])(
    "selects the Mailtrap sandbox when NODE_ENV is %s",
    (nodeEnv) => {
      expect(
        loadEmailConfig({
          NODE_ENV: nodeEnv,
          EMAIL_FROM: FROM,
          MAILTRAP_API_TOKEN: "token",
          MAILTRAP_SANDBOX_ID: "123456",
        }),
      ).toEqual({ provider: "mailtrap", from: FROM, token: "token", sandboxId: 123456 });
    },
  );

  it("does not require the Mailtrap variables in production", () => {
    expect(() =>
      loadEmailConfig({ NODE_ENV: "production", EMAIL_FROM: FROM, RESEND_API_KEY: "re_key" }),
    ).not.toThrow();
  });

  it.each([
    [{ NODE_ENV: "production", RESEND_API_KEY: "re_key" }, "EMAIL_FROM"],
    [{ NODE_ENV: "production", EMAIL_FROM: FROM }, "RESEND_API_KEY"],
    [{ EMAIL_FROM: FROM, MAILTRAP_SANDBOX_ID: "1" }, "MAILTRAP_API_TOKEN"],
    [{ EMAIL_FROM: FROM, MAILTRAP_API_TOKEN: "token" }, "MAILTRAP_SANDBOX_ID"],
    [{ MAILTRAP_API_TOKEN: "token", MAILTRAP_SANDBOX_ID: "1" }, "EMAIL_FROM"],
    [{ EMAIL_FROM: "  ", MAILTRAP_API_TOKEN: "token", MAILTRAP_SANDBOX_ID: "1" }, "EMAIL_FROM"],
  ])("fails naming the missing variable (%o → %s)", (env, variable) => {
    expect(() => loadEmailConfig(env)).toThrow(
      `Missing required environment variable: ${variable}`,
    );
  });

  it("fails naming MAILTRAP_SANDBOX_ID when it is not a positive integer", () => {
    expect(() =>
      loadEmailConfig({
        EMAIL_FROM: FROM,
        MAILTRAP_API_TOKEN: "token",
        MAILTRAP_SANDBOX_ID: "abc",
      }),
    ).toThrow("MAILTRAP_SANDBOX_ID must be a positive integer");
  });
});
