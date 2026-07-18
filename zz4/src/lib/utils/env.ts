export function getRequiredEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function getDevSafeEnv(name: string, fallback: string) {
  return process.env[name] ?? fallback;
}
