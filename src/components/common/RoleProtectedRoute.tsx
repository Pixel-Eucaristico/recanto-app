'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/dashboard/contexts/authContextInstance';
import { Role } from '@/features/auth/types/user';

interface RoleProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: Role[];
  /**
   * Quando definida, basta ter essa feature — mesmo que o role não esteja em
   * `allowedRoles`. Cobre permissões concedidas individualmente ou via
   * `permissions_config`, que a checagem por role sozinha não enxerga.
   */
  requiredFeature?: string;
  fallbackPath?: string;
}

interface RoleProtectedRouteViewProps extends RoleProtectedRouteProps {
  onNavigate: (path: string) => void;
}

export function RoleProtectedRouteView({
  children,
  allowedRoles,
  requiredFeature,
  fallbackPath = '/app/dashboard',
  onNavigate,
}: RoleProtectedRouteViewProps) {
  const { user, can, loading, permissionsLoaded } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  const rolesKey = allowedRoles.map((r) => r ?? 'null').join(',');
  const isAdmin = user?.role === 'admin' || (user?.features ?? []).includes('*');
  const featureOk = requiredFeature ? can(requiredFeature) : false;

  useEffect(() => {
    if (loading || !permissionsLoaded) return;

    if (!user) {
      onNavigate('/app/login');
      return;
    }

    const roleOk = allowedRoles.includes(null) || allowedRoles.includes(user.role ?? null);

    if (!isAdmin && !roleOk && !featureOk) {
      onNavigate(fallbackPath);
      return;
    }

    setHasAccess(true);
    setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, onNavigate, rolesKey, fallbackPath, loading, permissionsLoaded, isAdmin, featureOk]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return hasAccess ? <>{children}</> : null;
}

export default function RoleProtectedRoute({
  children,
  allowedRoles,
  requiredFeature,
  fallbackPath = '/app/dashboard',
}: RoleProtectedRouteProps) {
  const router = useRouter();
  return (
    <RoleProtectedRouteView
      allowedRoles={allowedRoles}
      requiredFeature={requiredFeature}
      fallbackPath={fallbackPath}
      onNavigate={(path) => router.push(path)}
    >
      {children}
    </RoleProtectedRouteView>
  );
}
