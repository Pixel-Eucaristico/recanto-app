import { NextRequest } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { handleMainContentGet, handleMainContentPut } from './mainContentRoute.core';

const CONTENT_PATH = path.join(process.cwd(), 'repositor', 'main-content.json');

export async function GET() {
  return handleMainContentGet({
    readContent: () => fs.readFile(CONTENT_PATH, 'utf-8'),
  });
}

export async function PUT(request: NextRequest) {
  return handleMainContentPut(request, {
    writeContent: (serialized) => fs.writeFile(CONTENT_PATH, serialized, 'utf-8'),
  });
}
