import bcrypt from "bcrypt";
import { BcryptPasswordHasher } from "./bcrypt-password-hasher.js";

describe("BcryptPasswordHasher", () => {
  const hasher = new BcryptPasswordHasher();

  it("hashes with bcrypt cost 12 and verifies only the same password", async () => {
    const hash = await hasher.hash("Analytical1!");

    expect(bcrypt.getRounds(hash)).toBe(12);
    await expect(hasher.verify("Analytical1!", hash)).resolves.toBe(true);
    await expect(hasher.verify("analytical1!", hash)).resolves.toBe(false);
  });

  it("refuses any password when there is no hash, still running a cost 12 comparison", async () => {
    const compare = vi.spyOn(bcrypt, "compare");

    await expect(hasher.verify("Analytical1!", null)).resolves.toBe(false);

    const [, comparedHash] = compare.mock.calls[0] ?? [];
    expect(bcrypt.getRounds(comparedHash as string)).toBe(12);
    compare.mockRestore();
  });
});
