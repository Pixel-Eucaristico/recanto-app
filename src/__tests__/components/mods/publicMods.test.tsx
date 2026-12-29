import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { ActionsGrid } from '@/components/mods/ActionsGrid/ActionsGrid';
import { CallToAction } from '@/components/mods/CallToAction/CallToAction';
import EventsSection from '@/components/mods/EventsSection/EventsSection';
import Hero from '@/components/mods/Hero/Hero';
import HeroMission from '@/components/mods/HeroMission/HeroMission';
import QualitiesList from '@/components/mods/QualitiesList/QualitiesList';
import Testimonials from '@/components/mods/Testimonials/Testimonials';
import { TextIntro } from '@/components/mods/TextIntro/TextIntro';
import TextWithQuote from '@/components/mods/TextWithQuote/TextWithQuote';
import type { Event } from '@/types/firebase-entities';

class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (!globalThis.IntersectionObserver) {
    Object.assign(globalThis, { IntersectionObserver: NoopIntersectionObserver });
  }
});

describe('Public CMS mods components', () => {
  it('renders Hero and HeroMission with props and returns null when empty', () => {
    const { container, rerender } = render(<Hero />);
    expect(container).toBeEmptyDOMElement();

    rerender(
      <Hero
        title="Recanto"
        subtitle="Amor **Misericordioso**"
        imageUrl="/hero.jpg"
        ctaText="Conhecer"
        ctaLink="/sobre"
      />,
    );
    expect(screen.getByText('Recanto')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conhecer' })).toHaveAttribute('href', '/sobre');

    const { container: missionContainer, rerender: rerenderMission } = render(<HeroMission />);
    expect(missionContainer).toBeEmptyDOMElement();

    rerenderMission(
      <HeroMission
        title="Nossa Missao"
        description="Acolher e evangelizar"
        buttonText="Participar"
        buttonLink="/contatos"
        backgroundImage="/bg.jpg"
      />,
    );
    expect(screen.getByText('Nossa Missao')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Participar' })).toHaveAttribute('href', '/contatos');
  });

  it('renders ActionsGrid, CallToAction, QualitiesList and TextWithQuote', () => {
    render(
      <div>
        <ActionsGrid
          title="Frentes"
          columns="2"
          actions={[
            { title: 'Evangelizacao', description: 'Encontros semanais', image: '/ev.jpg' },
          ]}
        />
        <CallToAction
          title="Faca parte"
          description="Venha conhecer"
          buttons={[{ text: 'Inscrever', url: '/app/register', style: 'primary' }]}
        />
        <QualitiesList title="Valores" items={['Oracao', 'Servico']} />
        <TextWithQuote
          title="Carisma"
          content="Vivencia comunitaria"
          quoteText="Sede misericordiosos"
          quoteReference="Lc 6,36"
          afterQuote="Chamado diario"
        />
        <TextIntro content="Bem-vindo ao **Recanto**." />
      </div>,
    );

    expect(screen.getByText('Evangelizacao')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inscrever' })).toHaveAttribute(
      'href',
      '/app/register',
    );
    expect(screen.getByText('Oracao')).toBeInTheDocument();
    expect(screen.getByText(/Sede misericordiosos/)).toBeInTheDocument();
    expect(screen.getByText('Recanto')).toBeInTheDocument();
  });

  it('renders Testimonials from JSON prop without hitting network', async () => {
    const items = JSON.stringify([
      {
        id: 't1',
        name: 'Maria',
        role: 'Missionaria',
        message: 'Transformou minha vida',
        avatar: '/maria.jpg',
      },
      {
        id: 't2',
        name: 'Pedro',
        role: 'Benfeitor',
        message: 'Obra abencoada',
      },
    ]);

    render(<Testimonials title="Testemunhos" testimonials={items} />);

    expect(await screen.findByText('Testemunhos')).toBeInTheDocument();
    expect(screen.getByText('Maria')).toBeInTheDocument();
    expect(screen.getByText('P')).toBeInTheDocument();
  });

  it('renders EventsSection via injected loadEvents and hides when empty', async () => {
    const sampleEvents: Event[] = [
      {
        id: 'ev1',
        title: 'Missa da Misericordia',
        description: 'Celebracao comunitaria',
        type: 'celebracao',
        start: '2026-06-15T19:00:00Z',
        end: '2026-06-15T20:30:00Z',
        location: 'Capela Central',
        target_audience: [null],
        is_public: true,
        created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    const { rerender, container } = render(
      <EventsSection
        title="Proximos Eventos"
        subtitle="Participe"
        ctaText="Ver agenda"
        ctaLink="/agenda"
        loadEvents={async () => sampleEvents}
      />,
    );

    expect(await screen.findByText('Missa da Misericordia')).toBeInTheDocument();
    expect(screen.getByText('Capela Central')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver agenda' })).toHaveAttribute('href', '/agenda');

    rerender(<EventsSection title="Sem eventos" loadEvents={async () => []} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
