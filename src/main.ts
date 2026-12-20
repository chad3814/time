import { readConfig } from "./config.ts";
import { createTimeServer } from "./server.ts";

function main(): void {
  try {
    const config = readConfig(process.env);
    const server = createTimeServer();
    server.on("error", () => {
      process.exitCode = 1;
    });
    server.once("listening", () => {
      const stop = (): void => {
        server.close();
      };
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
    server.listen(config.port, config.host);
  } catch {
    process.exitCode = 1;
  }
}

main();
