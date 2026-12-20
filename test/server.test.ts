import assert from "node:assert/strict";
import type { Server } from "node:http";
import { describe, it } from "node:test";
import { createTimeServer } from "../src/server.ts";

function start(server: Server): Promise<string> {
  return new Promise((resolve, reject) => {
    const onError = (error: Error): void => {
      reject(error);
    };
    server.once("error", onError);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", onError);
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("Expected the server to have a TCP address"));
        return;
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

describe("createTimeServer", () => {
  it("returns the current Unix time in seconds as plain text", async (t) => {
    const server = createTimeServer(() => 1_700_000_000_999);
    t.after(() => close(server));
    const url = await start(server);

    const response = await fetch(url);

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(
      response.headers.get("content-type"),
      "text/plain; charset=utf-8",
    );
    assert.equal(response.headers.get("content-length"), "10");
    assert.equal(await response.text(), "1700000000");
  });

  it("reads the clock for every request, whatever the path", async (t) => {
    let now = 1_700_000_000_123;
    const server = createTimeServer(() => now);
    t.after(() => close(server));
    const url = await start(server);

    const first = await fetch(url);
    assert.equal(await first.text(), "1700000000");

    now = 1_700_000_001_999;
    const second = await fetch(`${url}/anything?value=1`);
    assert.equal(await second.text(), "1700000001");
  });

  it("answers HEAD requests without a body", async (t) => {
    const server = createTimeServer(() => 1_700_000_000_999);
    t.after(() => close(server));
    const url = await start(server);

    const response = await fetch(url, { method: "HEAD" });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-length"), "10");
    assert.equal(await response.text(), "");
  });
});
