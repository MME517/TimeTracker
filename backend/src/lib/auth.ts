import type { FastifyRequest } from 'fastify';
import { supabaseAdmin } from './supabase';
import { HttpError } from './errors';

export type Role = 'employee' | 'manager' | 'admin';
export interface AuthUser { id: string; email: string; role: Role }

declare module 'fastify' {
  interface FastifyRequest { user: AuthUser }
}

/** preHandler: validates the Bearer JWT with Supabase and attaches req.user */
export async function authenticate(req: FastifyRequest): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'Missing bearer token');
  const { data, error } = await supabaseAdmin.auth.getUser(header.slice(7));
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired token');
  req.user = {
    id: data.user.id,
    email: data.user.email ?? '',
    role: (data.user.app_metadata?.role as Role | undefined) ?? 'employee',
  };
}

/** preHandler: authenticated AND admin/manager */
export async function requireStaff(req: FastifyRequest): Promise<void> {
  await authenticate(req);
  if (req.user.role === 'employee') throw new HttpError(403, 'Admin or manager access required');
}