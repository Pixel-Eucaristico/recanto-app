'use client';

import React from 'react';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { HeartHandshake } from 'lucide-react';
import ThemeController from '@/components/ui/daisyui/theme-controller';
import Link from 'next/link';

export default function LoginPage() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-base-300 p-4">
      <div className="absolute right-4 top-4">
        <ThemeController />
      </div>
      <div className="w-full flex flex-col items-center justify-center max-w-md text-center">
        <div className="flex justify-center items-center gap-4 mb-6">
          <HeartHandshake className="w-12 h-12 text-primary" />
          <div>
            <h1 className="text-3xl font-bold text-primary/80">Recanto Digital</h1>
            <p className="text-primary/50">do Amor Misericordioso</p>
          </div>
        </div>

        <div className="card w-96 bg-base-100 shadow-xl p-8 pt-0">
          <div className="card-body">
            <h2 className="card-title justify-center mb-4">Entrar</h2>
            <p className="text-lg italic mb-4">
              &ldquo;Não devias tu, igualmente, ter compaixão do teu companheiro, como eu também
              tive compaixão de ti?&rdquo;
            </p>
            <p className="mt-2 font-semibold text-sm mb-4">- Mateus 18:33</p>
          </div>
          <div className="card-actions justify-center">
            <LoginForm />
          </div>
          <p className="text-xs mt-4">
            Não possui uma conta?{' '}
            <Link href="/app/register" className="text-primary hover:underline">
              Cadastre-se
            </Link>
          </p>
          <p className="text-xs mt-2">Paz e Unção! Seja bem-vindo ao nosso recanto digital.</p>
        </div>
      </div>
    </div>
  );
}
