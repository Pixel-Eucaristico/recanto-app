'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAtomValue } from 'jotai';
import { userAtom, loadingAtom } from '@/lib/auth-store';

interface AuthGuardProps {
  children: React.ReactNode;
  requireAuth?: boolean;
}

interface AuthGuardViewProps extends AuthGuardProps {
  user: unknown;
  loading: boolean;
  onNavigate: (path: string) => void;
}

export function AuthGuardView({
  children,
  requireAuth = true,
  user,
  loading,
  onNavigate,
}: AuthGuardViewProps) {
  useEffect(() => {
    if (!loading) {
      if (requireAuth && !user) {
        onNavigate('/login');
      } else if (!requireAuth && user) {
        onNavigate('/dashboard');
      }
    }
  }, [user, loading, requireAuth, onNavigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading loading-spinner loading-lg"></div>
      </div>
    );
  }

  if (requireAuth && !user) {
    return null;
  }

  if (!requireAuth && user) {
    return null;
  }

  return <>{children}</>;
}

export function AuthGuard({ children, requireAuth = true }: AuthGuardProps) {
  const user = useAtomValue(userAtom);
  const loading = useAtomValue(loadingAtom);
  const router = useRouter();

  return (
    <AuthGuardView
      requireAuth={requireAuth}
      user={user}
      loading={loading}
      onNavigate={(path) => router.push(path)}
    >
      {children}
    </AuthGuardView>
  );
}
