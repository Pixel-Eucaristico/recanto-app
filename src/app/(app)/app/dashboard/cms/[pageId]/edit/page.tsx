'use client';

import { use } from 'react';
import { CmsPageEditorView } from './_CmsPageEditorView';

interface PageEditorProps {
  params: Promise<{
    pageId: string;
  }>;
}

export default function CMSPageEditor({ params }: PageEditorProps) {
  const { pageId } = use(params);
  return <CmsPageEditorView pageId={pageId} />;
}
