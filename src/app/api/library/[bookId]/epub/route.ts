export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { adminAuth, firestore } from '@/domains/auth/services/firebaseAdmin';
import { verifySession } from '@/domains/auth/services/sessionService';
import { adminGetBook, adminListChapters } from '@/application/library/BookAdminLoader';
import { bookEpubGenerator } from '@/application/library/BookEpubGenerator';
import { handleLibraryEpubGet, type AuthedLibraryUser } from '../../libraryDownload.core';

async function verifyRequest(req: NextRequest): Promise<AuthedLibraryUser | null> {
  const bearer = req.headers.get('authorization')?.replace('Bearer ', '');
  if (bearer) {
    try {
      const decoded = await adminAuth.verifyIdToken(bearer);
      const userDoc = await firestore.collection('users').doc(decoded.uid).get();
      const data = userDoc.exists ? userDoc.data() : null;
      return {
        uid: decoded.uid,
        role: data?.role ?? null,
        features: (data?.features as string[] | undefined) ?? [],
        birthdate: data?.birthdate as string | undefined,
      };
    } catch {
      // Fall through
    }
  }
  const session = await verifySession();
  if (!session) return null;
  return {
    uid: session.uid,
    role: (session as { role?: string | null }).role ?? null,
    features: (session as { features?: string[] }).features ?? [],
    birthdate: (session as { birthdate?: string }).birthdate,
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  return handleLibraryEpubGet(req, bookId, {
    verifyRequest,
    userHasProgress: async (userId, id) => {
      const snap = await firestore.collection('book_reading_progress').doc(`${userId}_${id}`).get();
      return snap.exists;
    },
    getBook: (id) => adminGetBook(id),
    userHasGrant: async (userId, id) => {
      const snap = await firestore
        .collection('content_grants')
        .where('user_id', '==', userId)
        .where('content_id', '==', id)
        .where('content_type', '==', 'book')
        .limit(1)
        .get();
      return !snap.empty;
    },
    listChapters: (id) => adminListChapters(id),
    generateEpub: (book, chapters, coverBuffer) =>
      bookEpubGenerator.generate(book, chapters, coverBuffer),
  });
}
