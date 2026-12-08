/**
 * Local screenshot switch. Never honored on Render.
 * Set SCREENSHOT_FIXTURES=1 only on a machine you control, to render the
 * dashboard without a Supabase project. The production service sets RENDER.
 */
export function allowFixtureSession(): boolean {
  if (process.env.SCREENSHOT_FIXTURES !== "1") return false;
  if (process.env.RENDER || process.env.RENDER_SERVICE_ID) return false;
  return true;
}
