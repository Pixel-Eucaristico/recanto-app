import { handleDebugEnvGet } from '../adminRoutes.core';

export async function GET() {
  return handleDebugEnvGet();
}
