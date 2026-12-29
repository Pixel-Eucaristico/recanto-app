import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Dock, DockIcon, DockItem, DockLabel } from '@/components/ui/dock';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui/toaster';
import { reducer, toast } from '@/components/ui/use-toast';

describe('UI primitives remaining coverage', () => {
  it('reducer e Toaster gerenciam ciclo de vida de notificações', () => {
    const added = reducer(
      { toasts: [] },
      { type: 'ADD_TOAST', toast: { id: '1', title: 'Aviso', description: 'Salvo' } },
    );
    expect(added.toasts).toHaveLength(1);

    const updated = reducer(added, {
      type: 'UPDATE_TOAST',
      toast: { id: '1', title: 'Atualizado' },
    });
    expect(updated.toasts[0]?.title).toBe('Atualizado');

    const dismissed = reducer(updated, { type: 'DISMISS_TOAST', toastId: '1' });
    expect((dismissed.toasts[0] as { open?: boolean })?.open).toBe(false);

    const removed = reducer(dismissed, { type: 'REMOVE_TOAST', toastId: '1' });
    expect(removed.toasts).toEqual([]);
    expect(reducer(added, { type: 'REMOVE_TOAST' }).toasts).toEqual([]);

    render(<Toaster />);
    let ctrl: ReturnType<typeof toast> | undefined;
    act(() => {
      ctrl = toast({ title: 'Sucesso', description: 'Operação concluída' });
      ctrl.update({ id: ctrl.id, title: 'Concluído' });
    });
    expect(screen.getByText('Concluído')).toBeInTheDocument();
    act(() => {
      ctrl?.dismiss();
    });
  });

  it('renderiza Dialog, AlertDialog, Sheet, Accordion, ScrollArea, Tabs, Select, NavigationMenu, Table e Dock', () => {
    render(
      <div>
        <Accordion type="single" collapsible>
          <AccordionItem value="item-1">
            <AccordionTrigger>Pergunta 1</AccordionTrigger>
            <AccordionContent>Resposta detalhada</AccordionContent>
          </AccordionItem>
        </Accordion>

        <AlertDialog defaultOpen>
          <AlertDialogTrigger asChild>
            <button type="button">Abrir alerta</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar ação</AlertDialogTitle>
              <AlertDialogDescription>Tem certeza?</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction>Confirmar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog defaultOpen>
          <DialogTrigger asChild>
            <button type="button">Abrir diálogo</button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Título modal</DialogTitle>
              <DialogDescription>Descrição modal</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <span>Rodapé</span>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Sheet defaultOpen>
          <SheetTrigger asChild>
            <button type="button">Abrir sheet</button>
          </SheetTrigger>
          <SheetContent side="left">
            <SheetHeader>
              <SheetTitle>Menu lateral</SheetTitle>
              <SheetDescription>Links principais</SheetDescription>
            </SheetHeader>
            <SheetFooter>
              <span>Fim do menu</span>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <ScrollArea className="h-20 w-40">
          <div>Conteúdo rolável</div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <Tabs defaultValue="tab-a">
          <TabsList>
            <TabsTrigger value="tab-a">Aba A</TabsTrigger>
            <TabsTrigger value="tab-b">Aba B</TabsTrigger>
          </TabsList>
          <TabsContent value="tab-a">Painel A</TabsContent>
          <TabsContent value="tab-b">Painel B</TabsContent>
        </Tabs>

        <Select defaultValue="opt-1">
          <SelectTrigger aria-label="Escolha uma opção">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Grupo</SelectLabel>
              <SelectItem value="opt-1">Opção 1</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Comunidade</NavigationMenuTrigger>
              <NavigationMenuContent>
                <NavigationMenuLink href="/sobre">Sobre</NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>

        <Table>
          <TableCaption>Resumo mensal</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Maria</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total: 1</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>,
    );

    fireEvent.click(screen.getByText('Pergunta 1'));
    expect(screen.getByText('Resposta detalhada')).toBeInTheDocument();
    expect(screen.getByText('Confirmar ação')).toBeInTheDocument();
    expect(screen.getByText('Título modal')).toBeInTheDocument();
    expect(screen.getByText('Menu lateral')).toBeInTheDocument();
    expect(screen.getByText('Painel A')).toBeInTheDocument();
    expect(screen.getByText('Resumo mensal')).toBeInTheDocument();
    expect(screen.getByText('Maria')).toBeInTheDocument();

    render(
      <Dock>
        <DockItem>
          <DockLabel>Início</DockLabel>
          <DockIcon>
            <span>Icon</span>
          </DockIcon>
        </DockItem>
      </Dock>,
    );
    expect(screen.getByRole('toolbar', { name: 'Application dock' })).toBeInTheDocument();
  });
});
