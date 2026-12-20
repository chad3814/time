const DEFAULT_HOST = "0.0.0.0";
const DEFAULT_PORT = 3000;
const MAX_PORT = 65_535;

export interface Config {
  readonly host: string;
  readonly port: number;
}

export type Environment = Readonly<Record<string, string | undefined>>;

function parsePort(value: string | undefined): number {
  const trimmed = value?.trim();
  if (trimmed === undefined || trimmed === "") {
    return DEFAULT_PORT;
  }

  const port = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || port < 1 || port > MAX_PORT) {
    throw new RangeError(
      `PORT must be an integer between 1 and ${MAX_PORT}; received "${trimmed}"`,
    );
  }

  return port;
}

export function readConfig(env: Environment): Config {
  return {
    host: env.HOST?.trim() || DEFAULT_HOST,
    port: parsePort(env.PORT),
  };
}
