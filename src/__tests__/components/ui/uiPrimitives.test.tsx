import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { Home } from 'lucide-react';
import { Alert as DaisyAlert } from '@/components/ui/daisyui/alert';
import { Button as DaisyButton } from '@/components/ui/daisyui/button';
import { Card as DaisyCard, CardActions, CardBody, CardTitle } from '@/components/ui/daisyui/card';
import { Checkbox as DaisyCheckbox } from '@/components/ui/daisyui/checkbox';
import { Fieldset, FieldsetLabel, FieldsetLegend } from '@/components/ui/daisyui/fieldset';
import { Input as DaisyInput } from '@/components/ui/daisyui/input';
import { Modal } from '@/components/ui/daisyui/modal';
import { Radio } from '@/components/ui/daisyui/radio';
import { Select as DaisySelect } from '@/components/ui/daisyui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/daisyui/tabs';
import { Textarea as DaisyTextarea } from '@/components/ui/daisyui/textarea';
import { Toggle } from '@/components/ui/daisyui/toggle';
import ThemeController from '@/components/ui/daisyui/theme-controller/theme';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Hover3DCard, Hover3DImageCard } from '@/components/ui/Hover3DCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { Textarea } from '@/components/ui/textarea';
import { SidebarFooter, SidebarMenu, SidebarQuote } from '@/components/ui/sidebar/SidebarFooter';
import { SidebarMenuItem } from '@/components/ui/sidebar/SidebarMenuItem';
import { SidebarThemeToggle } from '@/components/ui/sidebar/SidebarThemeToggle';

beforeAll(() => {
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  }
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        matches: false,
        media: '(prefers-color-scheme: dark)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    });
  }
});

describe('DaisyUI & shadcn UI primitives', () => {
  it('renders DaisyUI form controls, alerts, cards and interactive tabs', () => {
    const tabChanges: string[] = [];

    render(
      <div>
        <DaisyAlert variant="success">Salvo com sucesso</DaisyAlert>
        <DaisyButton variant="primary" size="sm" loading>
          Enviar
        </DaisyButton>
        <DaisyCard variant="bordered" bg="base-200">
          <CardBody>
            <CardTitle>Titulo Card</CardTitle>
            <CardActions>
              <button type="button">Acao</button>
            </CardActions>
          </CardBody>
        </DaisyCard>
        <Fieldset size="sm">
          <FieldsetLegend size="sm">Dados</FieldsetLegend>
          <DaisyInput aria-label="Nome Daisy" variant="primary" size="sm" />
          <DaisyTextarea aria-label="Bio Daisy" variant="secondary" />
          <DaisySelect aria-label="Opcao Daisy" defaultValue="a">
            <option value="a">Opcao A</option>
          </DaisySelect>
          <DaisyCheckbox aria-label="Aceite Daisy" variant="accent" />
          <Radio aria-label="Escolha Radio" name="r" variant="info" />
          <Toggle aria-label="Ativo Toggle" variant="success" />
          <FieldsetLabel>Obrigatorio</FieldsetLabel>
        </Fieldset>
        <Tabs defaultValue="t1" variant="boxed" onValueChange={(v) => tabChanges.push(v)}>
          <TabsList>
            <TabsTrigger value="t1">Aba 1</TabsTrigger>
            <TabsTrigger value="t2">Aba 2</TabsTrigger>
            <TabsTrigger value="t3" disabled>
              Aba Desabilitada
            </TabsTrigger>
          </TabsList>
          <TabsContent value="t1">Conteudo 1</TabsContent>
          <TabsContent value="t2">Conteudo 2</TabsContent>
        </Tabs>
      </div>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Salvo com sucesso');
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    expect(screen.getByText('Titulo Card')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome Daisy')).toHaveClass('input-bordered');
    expect(screen.getByLabelText('Ativo Toggle')).toHaveClass('toggle-success');

    expect(screen.getByText('Conteudo 1')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Aba Desabilitada'));
    expect(tabChanges).toEqual([]);
    fireEvent.click(screen.getByText('Aba 2'));
    expect(tabChanges).toEqual(['t2']);
    expect(screen.getByText('Conteudo 2')).toBeInTheDocument();
  });

  it('opens and closes DaisyUI Modal cleanly', () => {
    let closed = 0;
    const { rerender } = render(
      <Modal isOpen={true} onClose={() => closed++} title="Detalhes">
        <span>Corpo modal</span>
      </Modal>,
    );

    expect(screen.getByText('Detalhes')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(closed).toBe(1);

    rerender(
      <Modal isOpen={false} onClose={() => closed++} title="Detalhes">
        <span>Corpo modal</span>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('unset');
  });

  it('renders shadcn Alert, Badge, Input, Label, Textarea, Checkbox, MarkdownRenderer and Hover3DCard', () => {
    render(
      <div>
        <Alert variant="destructive">
          <AlertTitle>Aviso</AlertTitle>
          <AlertDescription>Mensagem de erro</AlertDescription>
        </Alert>
        <Badge variant="secondary">Novo</Badge>
        <Label htmlFor="campo">Campo</Label>
        <Input id="campo" placeholder="Digite" />
        <Textarea placeholder="Texto longo" />
        <Checkbox aria-label="Concordo" />
        <MarkdownRenderer content="**Negrito** e _italico_" />
        <MarkdownRenderer content="Inline **texto**" inline as="span" />
        <MarkdownRenderer content="" />
        <Hover3DCard as="a" href="/destino">
          <span>Card 3D</span>
        </Hover3DCard>
        <Hover3DImageCard src="/foto.jpg" alt="Imagem 3D" />
      </div>,
    );

    expect(screen.getByText('Mensagem de erro')).toBeInTheDocument();
    expect(screen.getByText('Novo')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Digite')).toBeInTheDocument();
    expect(screen.getByText('Negrito').tagName).toBe('STRONG');
    expect(screen.getByRole('link', { name: 'Card 3D' })).toHaveAttribute('href', '/destino');
    expect(screen.getByAltText('Imagem 3D')).toHaveAttribute('src', '/foto.jpg');
  });

  it('renders Sidebar primitives and toggles themes via ThemeController and SidebarThemeToggle', () => {
    let clicked = 0;
    render(
      <Provider>
        <ThemeController />
        <SidebarFooter>
          <SidebarQuote quote="Servir com alegria" author="Recanto" />
          <SidebarMenu>
            <SidebarMenuItem icon={Home} label="Inicio" href="/app/dashboard" />
            <SidebarMenuItem icon={Home} label="Acao" onClick={() => clicked++} />
            <SidebarThemeToggle />
          </SidebarMenu>
        </SidebarFooter>
      </Provider>,
    );

    expect(screen.getByText('Servir com alegria')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/app/dashboard');

    fireEvent.click(screen.getByRole('button', { name: 'Acao' }));
    expect(clicked).toBe(1);

    const themeCheckbox = document.querySelector('input.theme-controller') as HTMLInputElement;
    expect(themeCheckbox.checked).toBe(false);
    fireEvent.click(themeCheckbox);
    expect(themeCheckbox.checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Alterar Tema/i }));
    expect(themeCheckbox.checked).toBe(false);
  });
});
