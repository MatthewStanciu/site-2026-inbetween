// Also supports a dev server that was already running when .env.local was added.
// Production reads runtime environment variables, never bundled secret values.
if (import.meta.env?.DEV) {
  try {
    process.loadEnvFile('.env.local');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function streamEnv(name: 'DATABASE_URL' | 'STREAM_API_TOKEN'): string | undefined {
  return process.env[name];
}

export class StreamConfigurationError extends Error {
  constructor() {
    super('Stream database is not configured.');
    this.name = 'StreamConfigurationError';
  }
}
