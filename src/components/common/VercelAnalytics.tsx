'use client';

import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Vercel Analytics only has a backing endpoint (`/_vercel/insights/script.js`)
 * on Vercel deployments. On a local `npm run start` the script 404s with an
 * HTML body, which throws a console SyntaxError, so it is skipped on local hosts.
 * The hostname is checked at runtime because build-time env vars are unreliable
 * (`.env.production` pulled from Vercel also sets `VERCEL=1`).
 */
export function VercelAnalytics() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(!LOCAL_HOSTS.has(window.location.hostname));
  }, []);

  return enabled ? <Analytics /> : null;
}
