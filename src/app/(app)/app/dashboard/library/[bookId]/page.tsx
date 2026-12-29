'use client';

import { use } from 'react';
import { BookReaderView } from './_BookReaderView';

export default function BookReaderPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = use(params);
  return <BookReaderView bookId={bookId} />;
}
