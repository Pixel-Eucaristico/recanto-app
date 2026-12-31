import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import type { ModPropConfig } from '@/types/cms-types';

/**
 * Hosts DynamicModForm with real state, the way the CMS block editor does:
 * every onChange is fed back as the new `values`.
 */
function Host({
  propConfigs,
  initial = {},
  onValues,
}: {
  propConfigs: ModPropConfig[];
  initial?: Record<string, unknown>;
  onValues?: (values: Record<string, unknown>) => void;
}) {
  const [values, setValues] = React.useState<Record<string, unknown>>(initial);
  return (
    <DndContext>
      <DynamicModForm
        modId="TestMod"
        propConfigs={propConfigs}
        values={values}
        onChange={(next) => {
          setValues(next);
          onValues?.(next);
        }}
      />
    </DndContext>
  );
}

describe('Wave 14 - DynamicModForm field rendering and editing', () => {
  it('renders labels, required marker and help text from both description and helpText', () => {
    render(
      <Host
        propConfigs={[
          {
            name: 'title',
            label: 'Titulo',
            type: 'string',
            required: true,
            description: 'Texto principal',
          },
          { key: 'legacy', label: 'Legado', type: 'string', helpText: 'Chave antiga' },
        ]}
      />,
    );

    expect(screen.getByText('Titulo')).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.getByText('Texto principal')).toBeInTheDocument();
    expect(screen.getByText('Legado')).toBeInTheDocument();
    expect(screen.getByText('Chave antiga')).toBeInTheDocument();
  });

  it('edits string, multiline, url and default (unknown type) fields and propagates the merged values', () => {
    const seen: Record<string, unknown>[] = [];
    render(
      <Host
        onValues={(v) => seen.push(v)}
        initial={{ keep: 'intocado' }}
        propConfigs={[
          { name: 'title', label: 'Titulo', type: 'string', placeholder: 'Digite o titulo' },
          {
            name: 'body',
            label: 'Corpo',
            type: 'string',
            multiline: true,
            placeholder: 'Digite o corpo',
          },
          { name: 'site', label: 'Site', type: 'url' },
          { name: 'misc', label: 'Misc', type: 'color', placeholder: 'cor' },
        ]}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Digite o titulo'), { target: { value: 'Ola' } });
    fireEvent.change(screen.getByPlaceholderText('Digite o corpo'), {
      target: { value: 'Texto longo' },
    });
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://recanto.org' },
    });
    fireEvent.change(screen.getByPlaceholderText('cor'), { target: { value: '#fff' } });

    expect(screen.getByPlaceholderText('Digite o corpo').tagName).toBe('TEXTAREA');
    expect(seen[seen.length - 1]).toEqual({
      keep: 'intocado',
      title: 'Ola',
      body: 'Texto longo',
      site: 'https://recanto.org',
      misc: '#fff',
    });
  });

  it('supports select fields with string options and {value,label} options, including legacy string+options', () => {
    const seen: Record<string, unknown>[] = [];
    render(
      <Host
        onValues={(v) => seen.push(v)}
        propConfigs={[
          {
            name: 'size',
            label: 'Tamanho',
            type: 'select',
            options: ['sm', 'md', 'lg'],
            default: 'md',
          },
          {
            name: 'color',
            label: 'Cor',
            type: 'select',
            options: [
              { value: 'primary', label: 'Principal' },
              { value: 'accent', label: 'Destaque' },
            ],
          },
          { name: 'legacy', label: 'Legado', type: 'string', options: ['a', 'b'] },
        ]}
      />,
    );

    const [size, color, legacy] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    expect(size.value).toBe('md');
    expect(screen.getByRole('option', { name: 'Destaque' })).toBeInTheDocument();

    fireEvent.change(size, { target: { value: 'lg' } });
    fireEvent.change(color, { target: { value: 'accent' } });
    fireEvent.change(legacy, { target: { value: 'b' } });

    expect(seen[seen.length - 1]).toEqual({ size: 'lg', color: 'accent', legacy: 'b' });
  });

  it('coerces number fields (invalid input becomes 0) and toggles boolean fields', () => {
    const seen: Record<string, unknown>[] = [];
    render(
      <Host
        onValues={(v) => seen.push(v)}
        propConfigs={[
          { name: 'max', label: 'Maximo', type: 'number', default: 3 },
          { name: 'visible', label: 'Visivel', type: 'boolean' },
        ]}
      />,
    );

    const number = screen.getByRole('spinbutton') as HTMLInputElement;
    expect(number.value).toBe('3');
    fireEvent.change(number, { target: { value: '7.5' } });
    expect(seen[seen.length - 1]).toEqual({ max: 7.5 });
    fireEvent.change(number, { target: { value: '' } });
    expect(seen[seen.length - 1]).toEqual({ max: 0 });

    const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(seen[seen.length - 1]).toMatchObject({ visible: true });
    expect(checkbox.checked).toBe(true);
  });

  it('re-syncs the form when the parent supplies new values', () => {
    const configs: ModPropConfig[] = [
      { name: 'title', label: 'Titulo', type: 'string', placeholder: 'titulo' },
    ];
    const { rerender } = render(
      <DynamicModForm
        modId="M"
        propConfigs={configs}
        values={{ title: 'A' }}
        onChange={() => {}}
      />,
    );
    expect(screen.getByPlaceholderText('titulo')).toHaveValue('A');

    rerender(
      <DynamicModForm
        modId="M"
        propConfigs={configs}
        values={{ title: 'B' }}
        onChange={() => {}}
      />,
    );
    expect(screen.getByPlaceholderText('titulo')).toHaveValue('B');
  });

  it('uses defaultValue and falls back to empty string when no value exists', () => {
    render(
      <Host
        propConfigs={[
          { name: 'a', label: 'A', type: 'string', defaultValue: 'padrao', placeholder: 'a' },
          { name: 'b', label: 'B', type: 'string', placeholder: 'b' },
        ]}
      />,
    );
    expect(screen.getByPlaceholderText('a')).toHaveValue('padrao');
    expect(screen.getByPlaceholderText('b')).toHaveValue('');
  });

  it('edits paragraphs, buttons and html fields through their dedicated editors', () => {
    const seen: Record<string, unknown>[] = [];
    render(
      <Host
        onValues={(v) => seen.push(v)}
        initial={{ paragraphs: ['Primeiro'], buttons: [] }}
        propConfigs={[
          { name: 'paragraphs', label: 'Paragrafos', type: 'paragraphs-editor' },
          { name: 'buttons', label: 'Botoes', type: 'buttons-editor' },
          { name: 'html', label: 'HTML', type: 'html-editor', placeholder: 'Escreva html' },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Adicionar Par/i }));
    expect((seen[seen.length - 1].paragraphs as string[]).length).toBe(2);

    const buttonsBefore = screen.queryAllByTitle('Remover botão').length;
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Bot/i }));
    expect((seen[seen.length - 1].buttons as unknown[]).length).toBe(buttonsBefore + 1);
    expect(screen.getAllByTitle('Remover botão')).toHaveLength(buttonsBefore + 1);

    fireEvent.change(screen.getByPlaceholderText('Escreva html'), {
      target: { value: '<p>oi</p>' },
    });
    expect(seen[seen.length - 1].html).toBe('<p>oi</p>');
  });

  it('adds items in the sections, pillars and infographic cards editors and keeps non-array values safe', () => {
    const seen: Record<string, unknown>[] = [];
    render(
      <Host
        onValues={(v) => seen.push(v)}
        initial={{ pillars: 'invalido' }}
        propConfigs={[
          { name: 'pillars', label: 'Pilares', type: 'pillars-editor' },
          { name: 'sections', label: 'Secoes', type: 'sections-editor' },
          { name: 'cards', label: 'Cards', type: 'infographic-cards-editor' },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));
    expect((seen[seen.length - 1].pillars as unknown[]).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Adicionar Se/i }));
    expect((seen[seen.length - 1].sections as unknown[]).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect((seen[seen.length - 1].cards as unknown[]).length).toBeGreaterThanOrEqual(1);
  });
});
