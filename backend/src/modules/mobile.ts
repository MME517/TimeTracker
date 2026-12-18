import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin as db } from '../lib/supabase';
import { HttpError, unwrap } from '../lib/errors';
import { authenticate } from '../lib/auth';
import { EntryRow, loadRules, present } from '../services/calc';

const SELECT = '*, breaks(*), shift:shifts(planned_start, planned_end, location)';

export async function mobileRoutes(app: FastifyInstance) {
  app.get('/break-rules', { preHandler: authenticate }, async () => {
    const rules = await loadRules();
    return [...rules].sort((a, b) => a.min_work_minutes - b.min_work_minutes);
  });

  // The open entry (if any). server_time lets the app correct for a wrong phone clock.
  app.get('/time-entries/current', { preHandler: authenticate }, async (req) => {
    const rows = unwrap(await db.from('time_entries').select(SELECT)
      .eq('user_id', req.user.id).is('clock_out', null)) as unknown as EntryRow[];
    const rules = await loadRules();
    return { entry: rows[0] ? present(rows[0], rules) : null, server_time: new Date().toISOString() };
  });

  // Same rule clock-in uses: nearest non-cancelled shift starting within +-12h
  app.get('/shifts/today', { preHandler: authenticate }, async (req) => {
    const now = Date.now();
    const lo = new Date(now - 12 * 3600e3).toISOString();
    const hi = new Date(now + 12 * 3600e3).toISOString();
    const rows = unwrap(await db.from('shifts').select('id, planned_start, planned_end, location')
      .eq('user_id', req.user.id).eq('cancelled', false)
      .gte('planned_start', lo).lte('planned_start', hi));
    const shift = [...rows].sort((a, b) =>
      Math.abs(new Date(a.planned_start).getTime() - now) -
      Math.abs(new Date(b.planned_start).getTime() - now))[0] ?? null;
    return { shift };
  });

  // Avatar as base64 JSON: avoids adding a multipart plugin
  app.post('/auth/me/avatar', { preHandler: authenticate, bodyLimit: 8 * 1024 * 1024 }, async (req) => {
    const b = z.object({
      image_base64: z.string().min(100).max(7_000_000),
      content_type: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
    }).parse(req.body);

    const buffer = Buffer.from(b.image_base64, 'base64');
    if (buffer.length > 5 * 1024 * 1024) throw new HttpError(400, 'Image too large (max 5 MB)');

    const path = `${req.user.id}/avatar`; // one fixed file per user: re-uploading replaces it
    const up = await db.storage.from('avatars').upload(path, buffer, { contentType: b.content_type, upsert: true });
    if (up.error) { req.log.error(up.error); throw new HttpError(500, 'Could not store the image'); }

    const url = `${db.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`; // ?v= busts the image cache
    const profile = unwrap(await db.from('profiles').update({ avatar_url: url }).eq('id', req.user.id).select().single());
    return { ...profile, email: req.user.email, role: req.user.role };
  });
}