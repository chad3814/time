import assert from "node:assert/strict";
import {
  spawn,
  type ChildProcessWithoutNullStreams,
} from "node:child_process";
import { createServer, type Server as NetServer } from "node:net";
import type { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { describe, it, type TestContext } from "node:test";

interface ServerProcess {
  readonly child: ChildProcessWithoutNullStreams;
  readonly stdout: () => string;
  readonly stderr: () => string;
}

interface ExitStatus {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
}

function captureOutput(stream: Readable): () => string {
  let output = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk: string) => {
    output += chunk;
  });
  return () => output;
}

function startServer(env: Readonly<Record<string, string>>): ServerProcess {
  const child = spawn(process.execPath, ["dist/main.js"], {
    env: { ...process.env, ...env },
  });
  return {
    child,
    stdout: captureOutput(child.stdout),
    stderr: captureOutput(child.stderr),
  };
}

function waitForExit(child: ChildProcessWithoutNullStreams): Promise<ExitStatus> {
  return new Promise((resolve) => {
    child.once("close", (code, signal) => {
      resolve({ code, signal });
    });
  });
}

function killAfterTest(
  t: TestContext,
  child: ChildProcessWithoutNullStreams,
): void {
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = waitForExit(child);
      child.kill("SIGKILL");
      await exited;
    }
  });
}

function closeServer(server: NetServer): Promise<void> {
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

async function findFreePort(): Promise<number> {
  const probe = createServer();
  const port = await new Promise<number>((resolve, reject) => {
    const onError = (error: Error): void => {
      reject(error);
    };
    probe.once("error", onError);
    probe.listen(0, "127.0.0.1", () => {
      probe.off("error", onError);
      const address = probe.address();
      if (address === null || typeof address === "string") {
        reject(new Error("Expected the probe to have a TCP address"));
        return;
      }
      resolve(address.port);
    });
  });
  await closeServer(probe);
  return port;
}

async function requestWhenReady(
  url: string,
  child: ChildProcessWithoutNullStreams,
): Promise<Response> {
  const deadline = Date.now() + 5_000;
  for (;;) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `Server exited before accepting requests (code ${String(child.exitCode)}, signal ${String(child.signalCode)})`,
      );
    }
    try {
      return await fetch(url);
    } catch (error) {
      if (Date.now() >= deadline) {
        throw new Error("Timed out waiting for the server", { cause: error });
      }
      await delay(25);
    }
  }
}

describe("main process", () => {
  it(
    "serves Unix time and writes nothing to stdout or stderr",
    { timeout: 10_000 },
    async (t) => {
      const port = await findFreePort();
      const server = startServer({ HOST: "127.0.0.1", PORT: String(port) });
      killAfterTest(t, server.child);

      const before = Math.floor(Date.now() / 1000);
      const response = await requestWhenReady(
        `http://127.0.0.1:${String(port)}/`,
        server.child,
      );
      const body = await response.text();
      const after = Math.floor(Date.now() / 1000);

      assert.equal(response.status, 200);
      assert.match(body, /^\d+$/);
      const reported = Number(body);
      assert.ok(
        reported >= before && reported <= after,
        `expected ${String(reported)} to be between ${String(before)} and ${String(after)}`,
      );
      assert.equal(server.child.exitCode, null);
      assert.equal(server.child.signalCode, null);

      const exited = waitForExit(server.child);
      server.child.kill("SIGTERM");
      const { code, signal } = await exited;

      assert.equal(code, 0);
      assert.equal(signal, null);
      assert.equal(server.stdout(), "");
      assert.equal(server.stderr(), "");
    },
  );

  it(
    "exits non-zero without output when PORT is invalid",
    { timeout: 10_000 },
    async (t) => {
      const server = startServer({ PORT: "not-a-port" });
      killAfterTest(t, server.child);

      const { code, signal } = await waitForExit(server.child);

      assert.equal(code, 1);
      assert.equal(signal, null);
      assert.equal(server.stdout(), "");
      assert.equal(server.stderr(), "");
    },
  );

  it(
    "exits non-zero without output when the port is already in use",
    { timeout: 10_000 },
    async (t) => {
      const blocker = createServer();
      t.after(() => closeServer(blocker));
      await new Promise<void>((resolve, reject) => {
        const onError = (error: Error): void => {
          reject(error);
        };
        blocker.once("error", onError);
        blocker.listen(0, "127.0.0.1", () => {
          blocker.off("error", onError);
          resolve();
        });
      });
      const address = blocker.address();
      assert.ok(address !== null && typeof address !== "string");

      const server = startServer({
        HOST: "127.0.0.1",
        PORT: String(address.port),
      });
      killAfterTest(t, server.child);

      const { code, signal } = await waitForExit(server.child);

      assert.equal(code, 1);
      assert.equal(signal, null);
      assert.equal(server.stdout(), "");
      assert.equal(server.stderr(), "");
    },
  );
});
