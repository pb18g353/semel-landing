import { createScanHandler } from './handler.ts';

Deno.serve(createScanHandler({
  url: Deno.env.get('SUPABASE_URL') ?? '',
  anonKey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  sightengineUser: Deno.env.get('SIGHTENGINE_API_USER') ?? '',
  sightengineSecret: Deno.env.get('SIGHTENGINE_API_SECRET') ?? '',
}));
