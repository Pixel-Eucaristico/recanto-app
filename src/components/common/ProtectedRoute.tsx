'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/dashboard/contexts/authContextInstance';

interface ProtectedRouteProps {
  children: React.ReactNode;
  fallbackPath?: string;
}

interface ProtectedRouteViewProps extends ProtectedRouteProps {
  onNavigate: (path: string) => void;
}

export function ProtectedRouteView({
  children,
  fallbackPath = '/',
  onNavigate,
}: ProtectedRouteViewProps) {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = () => {
      const hasSession = localStorage.getItem('session');

      if (!user && !hasSession) {
        onNavigate(fallbackPath);
      } else {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [user, onNavigate, fallbackPath]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return <>{children}</>;
}

export default function ProtectedRoute({ children, fallbackPath = '/' }: ProtectedRouteProps) {
  const router = useRouter();
  return (
    <ProtectedRouteView fallbackPath={fallbackPath} onNavigate={(path) => router.push(path)}>
      {children}
    </ProtectedRouteView>
  );
}
