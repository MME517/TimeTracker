import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin, supabaseAnon } from '../lib/supabase';
import { HttpError, isNetworkError, unwrap } from '../lib/errors';
import { authenticate } from '../lib/auth';
import { env } from '../lib/env';

const credentials = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8, 'at least 8 characters').max(72),
});
const registerBody = credentials.extend({ name: z.string().trim().min(2).max(80) });

async function signIn(email: string, password: string) {
  const { data, error } = await supabaseAnon.auth.signInWithPassword({ email, password });
    if (error && isNetworkError(error)) throw new HttpError(503, 'Authentication service unreachable, please retry');
    if (error || !data.session) throw new HttpError(401, 'Invalid email or password');
  const profile = unwrap(await supabaseAdmin.from('profiles').select('*').eq('id', data.user.id).single());
  return {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at, // unix seconds; mobile uses it for auto-logout
    user: { ...profile, email: data.user.email },
  };
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (req, reply) => {
    const body = registerBody.parse(req.body);
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: body.email, password: body.password, email_confirm: true,
      user_metadata: { name: body.name },
      app_metadata: { role: 'employee' },   // role can NEVER come from the request
    });
    if (error) {
      if (isNetworkError(error)) throw new HttpError(503, 'Authentication service unreachable, please retry');
      if (/already|registered|exists/i.test(error.message)) throw new HttpError(409, 'Email already registered');
      throw new HttpError(400, error.message);
    }
    return reply.code(201).send(await signIn(body.email, body.password));
  });

  app.post('/auth/login', async (req) => {
    const body = credentials.parse(req.body);
    return signIn(body.email, body.password);
  });

  app.post('/auth/forgot-password', async (req) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    await supabaseAnon.auth.resetPasswordForEmail(email, { redirectTo: env.PASSWORD_RESET_REDIRECT });
    // Always the same answer -> no user enumeration
    return { message: 'If that email exists, a reset link has been sent.' };
  });

  app.get('/auth/me', { preHandler: authenticate }, async (req) => {
    const profile = unwrap(await supabaseAdmin.from('profiles').select('*').eq('id', req.user.id).single());
    return { ...profile, email: req.user.email, role: req.user.role };
  });
}