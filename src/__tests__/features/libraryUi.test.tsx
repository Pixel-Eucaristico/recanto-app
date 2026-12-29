import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { BookReadingProgress } from '@/domain/library/types';
import { ContinueBanner } from '@/features/library/components/BookReader/components/ContinueBanner';
import { ContinueModal } from '@/features/library/components/BookReader/components/ContinueModal';
import { ExitGuardModal } from '@/features/library/components/BookReader/components/ExitGuardModal';
import { slugify } from '@/features/library/components/LibraryCategoryManager/utils/slugify';

const sampleProgress: BookReadingProgress = {
  id: 'prog-1',
  user_id: 'u1',
  book_id: 'b1',
  last_chapter_order: 3,
  last_ref: '3:12',
  percent: 45,
  updated_at: new Date().toISOString(),
};

describe('Library reader UI & slugify helpers', () => {
  it('slugifies accented Portuguese category titles cleanly', () => {
    expect(slugify('Espiritualidade & Oração!')).toBe('espiritualidade-oracao');
    expect(slugify('  São João Paulo II  ')).toBe('sao-joao-paulo-ii');
    expect(slugify('---Test---')).toBe('test');
  });

  it('ContinueBanner renders chapter ref and triggers dismiss or continue', () => {
    let dismissed = 0;
    let continued = 0;

    render(
      <ContinueBanner
        progress={sampleProgress}
        onDismiss={() => dismissed++}
        onContinue={() => continued++}
      />,
    );

    expect(screen.getByText(/cap\. 3 — ref\. 3:12/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ignorar' }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    expect(dismissed).toBe(1);
    expect(continued).toBe(1);
  });

  it('ContinueModal renders progress and triggers clear, close or continue', async () => {
    let cleared = 0;
    let closed = 0;
    let continued = 0;

    render(
      <ContinueModal
        progress={sampleProgress}
        chapters={[]}
        onClose={() => closed++}
        onClearPosition={async () => {
          cleared++;
        }}
        onContinue={() => continued++}
      />,
    );

    expect(screen.getByText('Cap. 3')).toBeInTheDocument();
    expect(screen.getByText('3:12')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Limpar posição/i }));
    await waitFor(() => expect(cleared).toBe(1));

    fireEvent.click(screen.getByRole('button', { name: /Começar do início/i }));
    expect(closed).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    expect(continued).toBe(1);
  });

  it('ExitGuardModal renders reading progress, bookmark recency and save/exit actions', async () => {
    let closed = 0;
    let exited = 0;
    let savedAndExited = 0;

    render(
      <ExitGuardModal
        readPercent={64}
        chapterTitle="A Misericordia"
        chapterOrder={2}
        currentRef="2:9"
        lastBookmarkAt={new Date().toISOString()}
        onClose={() => closed++}
        onExit={() => exited++}
        onSaveAndExit={async () => {
          savedAndExited++;
        }}
      />,
    );

    expect(
      screen.getByText(/Última marcação hoje\. Você está em 64% do livro\./),
    ).toBeInTheDocument();
    expect(screen.getByText('Cap. 2: A Misericordia')).toBeInTheDocument();
    expect(screen.getByText('Parágrafo 2:9')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continuar lendo' }));
    expect(closed).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Sair sem salvar' }));
    expect(exited).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: /Salvar e sair/i }));
    await waitFor(() => expect(savedAndExited).toBe(1));
  });
});
