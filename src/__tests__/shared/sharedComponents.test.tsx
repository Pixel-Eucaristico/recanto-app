import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { BookOpen } from 'lucide-react';
import { AccessBlockedModal } from '@/shared/components/AccessBlockedModal/AccessBlockedModal';
import { AgeRatingBadge } from '@/shared/components/AgeRatingBadge/AgeRatingBadge';
import { EmptyState } from '@/shared/components/EmptyState/EmptyState';
import { LoadingCard, RefreshOverlay } from '@/shared/components/LoadingCard/LoadingCard';
import { StatCard } from '@/shared/components/StatCard/StatCard';
import { TagInput } from '@/shared/components/TagInput/TagInput';

describe('Shared UI components', () => {
  it('renders AccessBlockedModal variants and handles close', () => {
    let closes = 0;
    const { rerender } = render(
      <AccessBlockedModal
        open={false}
        decision={{ allowed: false, reason: 'role' }}
        onClose={() => closes++}
      />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <AccessBlockedModal
        open={true}
        decision={{ allowed: false, reason: 'age', minAge: 14 }}
        contentTitle="Livro Especial"
        onClose={() => closes++}
      />,
    );
    expect(screen.getByText('Conteúdo classificado por idade')).toBeInTheDocument();
    expect(screen.getByText(/14 anos/)).toBeInTheDocument();

    rerender(
      <AccessBlockedModal
        open={true}
        decision={{ allowed: false, reason: 'no_birthdate', minAge: 12 }}
        onClose={() => closes++}
      />,
    );
    expect(screen.getByText('Complete seu perfil')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Completar perfil/i })).toHaveAttribute(
      'href',
      '/app/dashboard/profile',
    );

    rerender(
      <AccessBlockedModal
        open={true}
        decision={{ allowed: false, reason: 'not_authenticated' }}
        onClose={() => closes++}
      />,
    );
    expect(screen.getByText('Faça login')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(closes).toBe(1);
  });

  it('renders AgeRatingBadge, EmptyState and StatCard variants', () => {
    let clicked = 0;
    render(
      <div>
        <AgeRatingBadge rating="16" size="lg" showTooltip />
        <EmptyState
          title="Nenhum livro"
          description="Adicione o primeiro item"
          icon={<BookOpen />}
          action={<button type="button">Criar</button>}
          size="sm"
        />
        <StatCard
          label="Reflexoes"
          value={42}
          icon={<BookOpen />}
          color="text-primary"
          active
          onClick={() => clicked++}
          delta={{ value: 12, label: 'vs. semana passada', upIsGood: true }}
          hint="Ultimos 7 dias"
          trend={[10, 15, 22, 42]}
        />
      </div>,
    );

    expect(screen.getByLabelText('Classificação 16 anos')).toBeInTheDocument();
    expect(screen.getByText('Nenhum livro')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('Ultimos 7 dias')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reflexoes/i }));
    expect(clicked).toBe(1);
  });

  it('TagInput selects color, validates empty text, and submits trimmed marker', () => {
    const saved: Array<{ text: string; color: string }> = [];
    let closed = 0;

    render(
      <TagInput onSave={(text, color) => saved.push({ text, color })} onClose={() => closed++} />,
    );

    const okBtn = screen.getByRole('button', { name: 'OK' });
    expect(okBtn).toBeDisabled();

    fireEvent.click(screen.getByTitle('Azul'));
    const input = screen.getByPlaceholderText('Texto do marcador...');
    fireEvent.change(input, { target: { value: '  Passagem chave  ' } });
    expect(okBtn).toBeEnabled();
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(saved).toEqual([{ text: 'Passagem chave', color: 'blue' }]);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(closed).toBe(1);
  });

  it('LoadingCard and RefreshOverlay render loading indicator and aria-busy states', () => {
    render(
      <div>
        <LoadingCard label="Carregando livros..." size="sm" />
        <RefreshOverlay refreshing={true}>
          <span>Lista atual</span>
        </RefreshOverlay>
      </div>,
    );

    expect(screen.getByText('Carregando livros...')).toBeInTheDocument();
    expect(screen.getByText('Lista atual').parentElement).toHaveAttribute('aria-busy', 'true');
  });
});
