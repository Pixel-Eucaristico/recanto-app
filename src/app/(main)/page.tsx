import { getHomePage } from '@/lib/cms-helpers';
import type { Metadata } from 'next';
import { buildHomeMetadata, renderHomeView } from './homePage.core';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildHomeMetadata(getHomePage);
}

export default async function Home() {
  return renderHomeView(getHomePage);
}
