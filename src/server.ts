import { createServer, type Server } from "node:http";

export type Clock = () => number;

function unixSeconds(clock: Clock): string {
  return Math.floor(clock() / 1000).toString(10);
}

export function createTimeServer(clock: Clock = () => Date.now()): Server {
  return createServer((_request, response) => {
    const body = unixSeconds(clock);
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": Buffer.byteLength(body),
      "Content-Type": "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    });
    response.end(body);
  });
}
