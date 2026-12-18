// src/app.ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { env } from './lib/env';
import { errorHandler } from './lib/errors';
import { authRoutes } from './modules/auth';
import { shiftRoutes } from './modules/shifts';
import { timeEntryRoutes } from './modules/timeEntries';
import { reportRoutes } from './modules/reports';
import { dashboardRoutes } from './modules/dashboard';
import { mobileRoutes } from './modules/mobile';

export function buildApp() {
  const app = Fastify({ logger: true });
  app.decorateRequest('user');
  app.register(helmet);
  app.register(cors, {
    origin: env.CORS_ORIGIN.split(','),
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    exposedHeaders: ['Content-Disposition'],
  });
  app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler((req, reply) =>
    reply.status(404).send({ statusCode: 404, error: 'Not Found', message: `Route ${req.method} ${req.url} not found` }));

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes);
  app.register(shiftRoutes);
  app.register(timeEntryRoutes);
  app.register(reportRoutes);
  app.register(dashboardRoutes);
  app.register(mobileRoutes);
  return app;
}