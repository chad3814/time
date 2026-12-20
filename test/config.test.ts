import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readConfig } from "../src/config.ts";

describe("readConfig", () => {
  it("defaults to 0.0.0.0:3000", () => {
    assert.deepEqual(readConfig({}), { host: "0.0.0.0", port: 3000 });
  });

  it("reads HOST and PORT from the environment", () => {
    assert.deepEqual(
      readConfig({ HOST: "127.0.0.1", PORT: "9000" }),
      { host: "127.0.0.1", port: 9000 },
    );
  });

  it("trims values and falls back when they are blank", () => {
    assert.deepEqual(
      readConfig({ HOST: "  localhost  ", PORT: " 9000 " }),
      { host: "localhost", port: 9000 },
    );
    assert.deepEqual(
      readConfig({ HOST: "   ", PORT: "   " }),
      { host: "0.0.0.0", port: 3000 },
    );
  });

  it("rejects invalid ports", () => {
    for (const value of [
      "0",
      "65536",
      "-1",
      "abc",
      "3000.5",
      "1e3",
      "80 80",
      "99999999999999999999999999",
    ]) {
      assert.throws(() => readConfig({ PORT: value }), RangeError);
    }
  });
});
