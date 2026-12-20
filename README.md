# time-server

A tiny HTTP server that returns the current Unix time in seconds. It has no
runtime dependencies and writes nothing to stdout or stderr: there are no
startup, access, or error logs.

## Run in Docker

```sh
docker build -t time-server .
docker run --rm -p 3000:3000 time-server
```

The container publishes port 3000 and prints nothing. In another terminal:

```sh
curl -s http://localhost:3000
```

The response body is a plain-text decimal integer such as `1700000000`, with no
trailing newline.

If port 3000 is already in use on the host, publish a different host port, for
example `-p 3001:3000`, and request `http://localhost:3001`.

## Behavior

- Every request, regardless of path, returns the current time in seconds since
  the Unix epoch as `text/plain; charset=utf-8`.
- Responses include `Cache-Control: no-store`.
- `HEAD` requests return the same headers with an empty body.
- `PORT` defaults to `3000` and `HOST` defaults to `0.0.0.0`.
- An invalid configuration or a port that cannot be bound makes the process
  exit with status 1, still without producing output.

## Development

Requires Node.js 24 or newer.

```sh
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

`npm test` builds first, then runs the unit tests and process-level tests. The
latter start the built server, make requests, and assert that stdout and stderr
stay empty.
