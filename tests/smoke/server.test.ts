import { spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const HOST = '127.0.0.1';
const STARTUP_TIMEOUT_MS = 45_000;
const SHUTDOWN_TIMEOUT_MS = 10_000;
const MAX_LOG_CHARS = 8_000;

const require = createRequire(import.meta.url);

function appendLog(current: string, chunk: Buffer): string {
  const next = current + chunk.toString('utf8');
  return next.length > MAX_LOG_CHARS ? next.slice(-MAX_LOG_CHARS) : next;
}

/**
 * Reserves an ephemeral free TCP port on 127.0.0.1 to avoid conflicts with
 * any running dev/prod server on port 3000.
 */
function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to resolve an ephemeral TCP port')));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

/**
 * Terminates the spawned Next.js server and its entire process tree so no
 * child worker processes or listening ports remain open after Vitest exits.
 */
async function terminateProcessTree(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  const exitPromise = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, SHUTDOWN_TIMEOUT_MS);
    child.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
  });

  if (process.platform === 'win32' && child.pid) {
    await new Promise<void>((resolve) => {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.once('error', () => {
        child.kill('SIGKILL');
        resolve();
      });
      killer.once('close', () => resolve());
    });
    await exitPromise;
    return;
  }

  child.kill('SIGTERM');
  const exitedGracefully = await Promise.race([
    exitPromise.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5_000)),
  ]);

  if (!exitedGracefully && child.exitCode === null && child.signalCode === null) {
    child.kill('SIGKILL');
    await exitPromise;
  }
}

async function waitForServerReady(
  baseUrl: string,
  child: ChildProcess,
  getLogs: () => string,
): Promise<void> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `Next.js server exited prematurely (code=${child.exitCode}, signal=${child.signalCode}).\nLogs:\n${getLogs()}`,
      );
    }

    try {
      // Probe a non-existent path so readiness succeeds quickly even if `/`
      // is slow or intentionally returning HTTP 500 (caught by the test itself).
      const response = await fetch(`${baseUrl}/__smoke-readiness-check`, {
        signal: AbortSignal.timeout(15_000),
      });
      await response.body?.cancel();
      if (response.status >= 200) {
        return;
      }
    } catch {
      // Server is still starting up; retry until deadline.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(
    `Timed out after ${STARTUP_TIMEOUT_MS}ms waiting for ${baseUrl}.\nLogs:\n${getLogs()}`,
  );
}

describe('Next.js production server smoke test', () => {
  let baseUrl = '';
  let serverProcess: ChildProcess | null = null;
  let stopPromise: Promise<void> | null = null;
  let logs = '';

  const stopServer = async (): Promise<void> => {
    if (stopPromise) {
      return stopPromise;
    }
    const target = serverProcess;
    if (!target) {
      return;
    }
    stopPromise = terminateProcessTree(target).finally(() => {
      serverProcess = null;
    });
    return stopPromise;
  };

  const handleSignal = () => {
    void stopServer();
  };

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://${HOST}:${port}`;
    const nextBin = require.resolve('next/dist/bin/next');

    process.once('SIGINT', handleSignal);
    process.once('SIGTERM', handleSignal);

    serverProcess = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', HOST], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    serverProcess.stdout?.on('data', (chunk: Buffer) => {
      logs = appendLog(logs, chunk);
    });
    serverProcess.stderr?.on('data', (chunk: Buffer) => {
      logs = appendLog(logs, chunk);
    });

    try {
      await waitForServerReady(baseUrl, serverProcess, () => logs);
    } catch (error) {
      await stopServer();
      throw error;
    }
  });

  afterAll(async () => {
    process.off('SIGINT', handleSignal);
    process.off('SIGTERM', handleSignal);
    await stopServer();
  });

  it('serves GET / with HTTP 200 and HTML content', async () => {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type') ?? '').toContain('text/html');
    expect(html.toLowerCase()).toContain('<html');
  });

  it('serves static public and auth entry routes without HTTP 500', async () => {
    const routes = ['/old/sobre', '/old/doacoes', '/old/contatos', '/app/login', '/app/register'];

    for (const route of routes) {
      const response = await fetch(`${baseUrl}${route}`);
      await response.body?.cancel();

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type') ?? '').toContain('text/html');
    }
  });

  it('handles CMS public slugs gracefully without Firestore credentials', async () => {
    const cmsRoutes = ['/sobre', '/doacoes', '/contatos'];

    for (const route of cmsRoutes) {
      const response = await fetch(`${baseUrl}${route}`);
      await response.body?.cancel();

      expect([200, 404]).toContain(response.status);
    }
  });

  it('serves authenticated dashboard shell routes without HTTP 500 when unauthenticated', async () => {
    for (const route of ['/app', '/app/dashboard']) {
      const response = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
      await response.body?.cancel();

      expect([200, 302, 307]).toContain(response.status);
    }
  });

  it('responds on /api/env/health and blocks unauthenticated /api/auth/session and /api/library requests', async () => {
    const healthRes = await fetch(`${baseUrl}/api/env/health`);
    const healthJson = (await healthRes.json()) as { valid?: boolean };
    expect(healthRes.status).toBe(200);
    expect(healthJson.valid).toBe(true);

    const sessionRes = await fetch(`${baseUrl}/api/auth/session`);
    const sessionJson = (await sessionRes.json()) as { authenticated?: boolean };
    expect(sessionRes.status).toBe(401);
    expect(sessionJson.authenticated).toBe(false);

    const libraryRes = await fetch(`${baseUrl}/api/library/smoke-test-book/epub`);
    await libraryRes.body?.cancel();
    expect([401, 403]).toContain(libraryRes.status);
  });

  it('returns HTTP 404 for a nonexistent route', async () => {
    const response = await fetch(`${baseUrl}/__rota-inexistente-smoke-check-404`);
    await response.body?.cancel();

    expect(response.status).toBe(404);
  });
});
