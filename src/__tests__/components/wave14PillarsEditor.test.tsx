import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';

type PillarValue = React.ComponentProps<typeof PillarsEditor>['value'];

/** Real state host: onChange feeds the editor back, like the CMS block form. */
function Host({
  initial,
  onOpenLibrary,
  onValue,
}: {
  initial?: PillarValue;
  onOpenLibrary?: (cb: (modId: string) => void) => void;
  onValue?: (v: PillarValue) => void;
}) {
  const [value, setValue] = React.useState<PillarValue>(initial ?? []);
  return (
    <DndContext>
      <PillarsEditor
        value={value}
        blockId="blk"
        onOpenLibrary={onOpenLibrary}
        onChange={(next) => {
          setValue(next);
          onValue?.(next);
        }}
      />
    </DndContext>
  );
}

const basePillar = {
  icon: 'Book',
  lottie: 'none',
  title: 'Fe',
  description: 'Descricao',
  iconColor: 'primary',
  actionType: 'url' as const,
};

describe('Wave 14 - PillarsEditor item editing', () => {
  it('starts with one default pillar and blocks removing the only item', () => {
    render(<Host />);
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByTitle('Remover Item')).toBeDisabled();
  });

  it('adds, edits and removes pillars while keeping the list consistent', () => {
    const seen: PillarValue[] = [];
    render(<Host initial={[basePillar]} onValue={(v) => seen.push(v)} />);

    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));
    expect(seen[seen.length - 1]).toHaveLength(2);
    expect(screen.getByText('Item 2')).toBeInTheDocument();

    const titles = screen.getAllByPlaceholderText(/tulo Principal/i);
    fireEvent.change(titles[1], { target: { value: 'Esperanca' } });
    const descriptions = screen.getAllByPlaceholderText(/Descri.*item/i);
    fireEvent.change(descriptions[1], { target: { value: 'Virtude teologal' } });
    expect(seen[seen.length - 1][1]).toMatchObject({
      title: 'Esperanca',
      description: 'Virtude teologal',
    });

    fireEvent.click(screen.getAllByTitle('Remover Item')[0]);
    expect(seen[seen.length - 1]).toHaveLength(1);
    expect(seen[seen.length - 1][0].title).toBe('Esperanca');
    expect(screen.queryByText('Item 2')).not.toBeInTheDocument();
  });

  it('picks an icon from the picker, closes it and shows its label; changes color and button text', () => {
    const seen: PillarValue[] = [];
    render(<Host initial={[basePillar]} onValue={(v) => seen.push(v)} />);

    expect(screen.getByText('Livro')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Livro'));
    fireEvent.click(screen.getByTitle('Estrela'));
    expect(seen[seen.length - 1][0].icon).toBe('Star');
    expect(screen.queryByTitle('Estrela')).not.toBeInTheDocument();
    expect(screen.getByText('Estrela')).toBeInTheDocument();

    const colorSelect = screen
      .getAllByRole('combobox')
      .find((el) => within(el).queryByRole('option', { name: 'Destaque' })) as HTMLSelectElement;
    fireEvent.change(colorSelect, { target: { value: 'accent' } });
    expect(seen[seen.length - 1][0].iconColor).toBe('accent');

    fireEvent.change(screen.getByPlaceholderText('Ex: Saiba Mais'), {
      target: { value: 'Ver mais' },
    });
    expect(seen[seen.length - 1][0].buttonText).toBe('Ver mais');
  });

  it('shows an unknown icon name as-is (falls back to a help icon) without crashing', () => {
    render(<Host initial={[{ ...basePillar, icon: 'IconeInexistente' }]} />);
    expect(screen.getByText('IconeInexistente')).toBeInTheDocument();
  });

  it('edits the destination URL when the action is a link and switches to modal mode', () => {
    const seen: PillarValue[] = [];
    render(<Host initial={[basePillar]} onValue={(v) => seen.push(v)} />);

    fireEvent.change(screen.getByPlaceholderText(/Ex: \/contato/), { target: { value: '/sobre' } });
    expect(seen[seen.length - 1][0].buttonLink).toBe('/sobre');

    fireEvent.click(screen.getByRole('button', { name: /Modal/ }));
    expect(seen[seen.length - 1][0].actionType).toBe('modal_block');
    expect(screen.getByText(/Arraste um bloco aqui/)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Ex: \/contato/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Link/ }));
    expect(seen[seen.length - 1][0].actionType).toBe('url');
    expect(screen.getByPlaceholderText(/Ex: \/contato/)).toHaveValue('/sobre');
  });
});

describe('Wave 14 - PillarsEditor modal block configuration', () => {
  const modalPillar = { ...basePillar, actionType: 'modal_block' as const };

  it('opens the library from the empty drop zone and stores the chosen block', () => {
    let pickBlock: ((modId: string) => void) | undefined;
    const seen: PillarValue[] = [];
    render(
      <Host
        initial={[modalPillar]}
        onValue={(v) => seen.push(v)}
        onOpenLibrary={(cb) => {
          pickBlock = cb;
        }}
      />,
    );

    fireEvent.click(screen.getByText(/Arraste um bloco aqui/));
    expect(pickBlock).toBeDefined();
    act(() => pickBlock!('PixMod'));

    expect(seen[seen.length - 1][0].modalBlock).toEqual({ modId: 'PixMod', props: {} });
    expect(screen.getByText('Bloco Pix')).toBeInTheDocument();
    expect(screen.getByText('Bloco configurado')).toBeInTheDocument();
  });

  it('edits nested block props (text, number) from the real mod config and removes the block', () => {
    const seen: PillarValue[] = [];
    render(
      <Host
        initial={[{ ...modalPillar, modalBlock: { modId: 'PixMod', props: {} } }]}
        onValue={(v) => seen.push(v)}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/CPF, CNPJ/), {
      target: { value: 'chave@pix.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '25' } });
    fireEvent.change(screen.getByPlaceholderText('Cidade da conta bancária'), {
      target: { value: 'Sumare' },
    });

    expect(seen[seen.length - 1][0].modalBlock).toEqual({
      modId: 'PixMod',
      props: { pixKey: 'chave@pix.com', amount: '25', city: 'Sumare' },
    });

    fireEvent.click(screen.getByTitle('Remover Bloco'));
    expect(seen[seen.length - 1][0].modalBlock).toBeUndefined();
    expect(screen.getByText(/Arraste um bloco aqui/)).toBeInTheDocument();
  });

  it('edits a nested select prop of a block (HeroMission title size)', () => {
    const seen: PillarValue[] = [];
    render(
      <Host
        initial={[{ ...modalPillar, modalBlock: { modId: 'HeroMission', props: {} } }]}
        onValue={(v) => seen.push(v)}
      />,
    );

    const sizeSelect = screen
      .getAllByRole('combobox')
      .find((el) =>
        within(el).queryByRole('option', { name: 'Extra Grande' }),
      ) as HTMLSelectElement;
    fireEvent.change(sizeSelect, { target: { value: 'xl' } });
    expect(seen[seen.length - 1][0].modalBlock?.props).toMatchObject({ titleSize: 'xl' });
  });

  it('reports a block that is not registered instead of rendering a form', () => {
    render(
      <Host initial={[{ ...modalPillar, modalBlock: { modId: 'ModFantasma', props: {} } }]} />,
    );
    expect(screen.getByText(/Mod ModFantasma n.o encontrado/)).toBeInTheDocument();
  });
});
