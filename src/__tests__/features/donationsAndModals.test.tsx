import React from 'react';
import { TextDecoder, TextEncoder } from 'node:util';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfirmModal } from '@/components/ui/modals/ConfirmModal';
import { AlertModal } from '@/components/ui/modals/AlertModal';
import { PromptModal } from '@/components/ui/modals/PromptModal';
import PixDisplay from '@/components/shared/PixDisplay';

beforeAll(() => {
  if (!globalThis.TextEncoder) {
    Object.assign(globalThis, { TextEncoder, TextDecoder });
  }
});

describe('UI modals and PixDisplay', () => {
  it('ConfirmModal handles closed state, confirmation and cancel callbacks', () => {
    let confirmed = 0;
    let closed = 0;
    const { rerender } = render(
      <ConfirmModal
        isOpen={false}
        onClose={() => closed++}
        onConfirm={() => confirmed++}
        title="Excluir item"
        message="Tem certeza?"
      />,
    );
    expect(screen.queryByText('Excluir item')).not.toBeInTheDocument();

    rerender(
      <ConfirmModal
        isOpen={true}
        onClose={() => closed++}
        onConfirm={() => confirmed++}
        title="Excluir item"
        message="Tem certeza?"
        type="warning"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(confirmed).toBe(1);
    expect(closed).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(closed).toBe(2);
  });

  it('AlertModal renders type variants and closes on OK click', () => {
    let closed = 0;
    render(
      <AlertModal
        isOpen={true}
        onClose={() => closed++}
        title="Sucesso"
        message="Operacao concluida"
        type="success"
      />,
    );

    expect(screen.getByText('Operacao concluida')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(closed).toBe(1);
  });

  it('PromptModal validates non-empty input and submits trimmed text on Enter/click', () => {
    const submitted: string[] = [];
    let closed = 0;

    render(
      <PromptModal
        isOpen={true}
        onClose={() => closed++}
        onConfirm={(val) => submitted.push(val)}
        title="Novo nome"
        message="Digite abaixo"
        placeholder="Nome..."
      />,
    );

    const confirmBtn = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmBtn).toBeDisabled();

    const input = screen.getByPlaceholderText('Nome...');
    fireEvent.change(input, { target: { value: '  Recanto  ' } });
    expect(confirmBtn).toBeEnabled();
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(submitted).toEqual(['Recanto']);
    expect(closed).toBe(1);
  });

  it('PixDisplay renders error when pixKey is missing and generates payload when configured', async () => {
    const copiedTexts: string[] = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (txt: string) => {
          copiedTexts.push(txt);
        },
      },
    });

    const { rerender } = render(
      <PixDisplay pixKey="" merchantName="Recanto" merchantCity="SAO PAULO" />,
    );
    expect(screen.getByText('Chave Pix não configurada.')).toBeInTheDocument();

    rerender(
      <PixDisplay
        pixKey="contato@recanto.org"
        merchantName="Recanto Amor"
        merchantCity="SAO PAULO"
        amount="25.00"
        description="Doacao mensal"
      />,
    );

    expect(screen.getByText('Recanto Amor')).toBeInTheDocument();
    expect(screen.getByText('R$ 25.00')).toBeInTheDocument();
    expect(screen.getByText('Doacao mensal')).toBeInTheDocument();

    const copyBtn = screen.getByTitle('Copiar Código');
    await waitFor(() => {
      const payloadInput = document.querySelector('input[readonly]') as HTMLInputElement;
      expect(payloadInput.value).toContain('BR.GOV.BCB.PIX');
    });

    fireEvent.click(copyBtn);
    expect(copiedTexts[0]).toContain('BR.GOV.BCB.PIX');

    // Inline amount editing
    fireEvent.click(screen.getByText('R$ 25.00'));
    const editInput = document.querySelector(
      'input[type="text"]:not([readonly])',
    ) as HTMLInputElement;
    fireEvent.change(editInput, { target: { value: '50,00abc' } });
    expect(editInput.value).toBe('50,00');
    fireEvent.keyDown(editInput, { key: 'Enter' });
    expect(screen.getByText('R$ 50,00')).toBeInTheDocument();
  });
});
