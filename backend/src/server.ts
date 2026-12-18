// src/server.ts
import { buildApp } from './app';
import { env } from './lib/env';

buildApp().listen({ port: env.PORT, host: '0.0.0.0' }).catch((err) => {
  console.error(err);
  process.exit(1);
});