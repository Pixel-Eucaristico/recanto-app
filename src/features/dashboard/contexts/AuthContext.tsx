'use client';

import type { ReactNode } from 'react';
import { AuthContext, useAuth, type AuthContextProps } from './authContextInstance';
import { useAuthProvider } from './hooks/useAuthProvider';

export { AuthContext, useAuth, type AuthContextProps };

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const value = useAuthProvider();

  return (
    <AuthContext.Provider value={value}>
      {value.loading ? (
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};
