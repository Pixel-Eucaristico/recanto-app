import { NextRequest, NextResponse } from 'next/server';
import type { MainPageContent } from '@/types/main-content';

export interface MainContentDeps {
  readContent: () => Promise<string>;
  writeContent: (serialized: string) => Promise<void>;
}

export async function handleMainContentGet(deps: Pick<MainContentDeps, 'readContent'>) {
  try {
    const fileContent = await deps.readContent();
    const content: MainPageContent = JSON.parse(fileContent);
    return NextResponse.json(content);
  } catch (error) {
    console.error('Error reading main content:', error);
    return NextResponse.json({ error: 'Failed to load main content' }, { status: 500 });
  }
}

export async function handleMainContentPut(
  request: NextRequest,
  deps: Pick<MainContentDeps, 'writeContent'>,
) {
  try {
    const body = await request.json();

    if (!body.communityFeedbacks || !body.projects || !body.evangelization) {
      return NextResponse.json({ error: 'Invalid content structure' }, { status: 400 });
    }

    await deps.writeContent(JSON.stringify(body, null, 2));

    return NextResponse.json({
      success: true,
      message: 'Content updated successfully',
    });
  } catch (error) {
    console.error('Error updating main content:', error);
    return NextResponse.json({ error: 'Failed to update main content' }, { status: 500 });
  }
}
