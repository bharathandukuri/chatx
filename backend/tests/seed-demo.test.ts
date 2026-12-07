import { describe, expect, it } from "vitest";
import { assertSeedDatabaseUri } from "../scripts/seed-demo";

describe("Demo seed database safety guard", () => {
  it("refuses any database whose name does not end in -test", () => {
    expect(() =>
      assertSeedDatabaseUri("mongodb://127.0.0.1:27017/chatx")
    ).toThrow(/-test/);
    expect(() =>
      assertSeedDatabaseUri("mongodb://127.0.0.1:27017/chatx-production")
    ).toThrow(/-test/);
    expect(() =>
      assertSeedDatabaseUri("mongodb://127.0.0.1:27017/")
    ).toThrow(/-test/);
  });

  it("accepts databases whose name ends in -test", () => {
    expect(
      assertSeedDatabaseUri("mongodb://127.0.0.1:27017/chatx-test")
    ).toBe("chatx-test");
    expect(
      assertSeedDatabaseUri("mongodb://127.0.0.1:27017/chatx-demo-test")
    ).toBe("chatx-demo-test");
  });
});
