import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HeroStructure } from '@/components/mods/HeroStructure/HeroStructure';
import HeroWithAnimation from '@/components/mods/HeroWithAnimation/HeroWithAnimation';
import { PillarsGrid } from '@/components/mods/PillarsGrid/PillarsGrid';
import VocationalContactForm from '@/components/mods/VocationalContactForm/VocationalContactForm';
import TextImageAnimation from '@/components/mods/TextImageAnimation/TextImageAnimation';
import ContactSection from '@/components/mods/ContactSection/ContactSection';
import FormationStages from '@/components/mods/FormationStages/FormationStages';
import VocationalBanner from '@/components/mods/VocationalBanner/VocationalBanner';
import { TextWithAnimation } from '@/components/mods/TextWithAnimation/TextWithAnimation';
import { InfographicGrid } from '@/components/mods/InfographicGrid/InfographicGrid';
import LocationSection from '@/components/mods/LocationSection/LocationSection';
import { SectionsGrid } from '@/components/mods/SectionsGrid/SectionsGrid';
import ProjectsShowcase from '@/components/mods/ProjectsShowcase/ProjectsShowcase';
import EvangelizationActions from '@/components/mods/EvangelizationActions/EvangelizationActions';
import SocialLinksSection from '@/components/mods/SocialLinksSection/SocialLinksSection';
import { OurLadyHeader } from '@/components/mods/OurLadyHeader/OurLadyHeader';
import PixMod from '@/components/mods/PixMod/PixMod';
import { LazyModComponents } from '@/components/mods/lazy';

class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  if (!globalThis.IntersectionObserver) {
    Object.assign(globalThis, { IntersectionObserver: NoopIntersectionObserver });
  }
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  }
});

describe('Public CMS Mods remaining coverage', () => {
  it('renderiza HeroStructure, HeroWithAnimation, VocationalBanner, TextImageAnimation e TextWithAnimation', () => {
    const { container } = render(
      <div>
        <HeroStructure
          title="Recanto Misericórdia"
          description="Mensagem institucional"
          animationUrl="none"
          quote="Sede misericordiosos"
          quoteReference="Lc 6,36"
        />
        <HeroWithAnimation
          title="Vida Consagrada"
          subtitle="Acolhimento"
          lottieUrl=""
          icon="Heart"
          variant="compact"
        />
        <VocationalBanner
          title="Chamado Vocacional"
          subtitle="Vem e vê"
          backgroundImage="/bg.jpg"
        />
        <TextImageAnimation
          title="Nossa História"
          paragraphs={['Primeiro parágrafo', 'Segundo parágrafo']}
          image="/foto.jpg"
          imageAlt="Comunidade"
          layout="text-right"
        />
        <TextWithAnimation title="Carisma" paragraphs={['Amor que restaura']} animation="none" />
      </div>,
    );

    expect(container).not.toBeEmptyDOMElement();
    expect(screen.getByText('Recanto Misericórdia')).toBeInTheDocument();
    expect(screen.getByText('Vida Consagrada')).toBeInTheDocument();
    expect(screen.getByText('Chamado Vocacional')).toBeInTheDocument();
    expect(screen.getByText('Nossa História')).toBeInTheDocument();
    expect(screen.getByText('Carisma')).toBeInTheDocument();
  });

  it('renderiza PillarsGrid, SectionsGrid, InfographicGrid, OurLadyHeader e FormationStages', () => {
    render(
      <div>
        <PillarsGrid
          title="Pilares"
          pillars={[
            {
              icon: 'Heart',
              title: 'Oração',
              description: 'Vida interior',
              actionType: 'url',
              buttonText: 'Saiba mais',
              buttonLink: '/oracao',
            },
            {
              icon: 'Sparkles',
              title: 'Missão',
              description: 'Saída missionária',
              actionType: 'modal_block',
              buttonText: 'Detalhes',
              modalBlock: { modId: 'TextIntro', props: { content: 'Conteúdo do modal' } },
            },
          ]}
        />
        <SectionsGrid
          columns="2"
          sections={[
            { icon: 'BookOpen', title: 'Formação', content: 'Trilhas formativas' },
            { icon: 'InvalidIcon', title: 'Comunidade', content: 'Vida fraterna' },
          ]}
        />
        <InfographicGrid
          columns={2}
          cards={[
            {
              id: 'c1',
              title: 'Fidelidade',
              body: 'Caminho mariano',
              imagePosition: 'float-start',
              iconName: 'Heart',
            },
          ]}
        />
        <OurLadyHeader
          header={{
            title: 'Nossa Senhora',
            subtitle: 'Mãe da Misericórdia',
            imageUrl: '/maria.png',
          }}
        />
        <FormationStages
          title="Etapas"
          stages={[{ title: 'Postulantado', description: 'Discernimento inicial' }]}
        />
      </div>,
    );

    expect(screen.getByText('Pilares')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Detalhes/i }));
    expect(screen.getByText('Conteúdo do modal')).toBeInTheDocument();
    expect(screen.getByText('Trilhas formativas')).toBeInTheDocument();
    expect(screen.getByText(/Fidelidade/)).toBeInTheDocument();
    expect(screen.getByText('Nossa Senhora')).toBeInTheDocument();
    expect(screen.getByText('Postulantado')).toBeInTheDocument();
  });

  it('renderiza ProjectsShowcase, EvangelizationActions, LocationSection, SocialLinksSection e PixMod', async () => {
    render(
      <div>
        <ProjectsShowcase
          title="Projetos"
          subtitle="Nossas frentes"
          projects={JSON.stringify([
            {
              title: 'Retiro',
              description: 'Fim de semana',
              image: '/r.jpg',
              category: 'retiro',
              link: '/retiro',
            },
          ])}
        />
        <EvangelizationActions
          title="Evangelização"
          subtitle="Presença viva"
          ctaText="Participar"
          ctaLink="/contatos"
          actions={JSON.stringify([
            { title: 'Células', description: 'Grupos de oração', icon: 'Users', audience: 'Todos' },
          ])}
        />
        <LocationSection
          title="Onde Estamos"
          address="Rua Central, 100"
          visitInfo="Visite-nos"
          mapEmbedUrl="https://maps.app.goo.gl/abc"
        />
        <SocialLinksSection
          title="Redes Sociais"
          instagramUrl="https://instagram.com/recanto"
          youtubeUrl="https://youtube.com/@recanto"
          whatsappUrl="https://wa.me/5511999999999"
        />
        <PixMod pixKey="" name="Recanto" city="São Paulo" />
        <PixMod
          title="Doe via Pix"
          pixKey="pix@recanto.org.br"
          name="Recanto"
          city="São Paulo"
          amount="50.00"
          description="Manutenção da missão"
        />
      </div>,
    );

    expect(screen.getByText('Retiro')).toBeInTheDocument();
    expect(screen.getByText('Células')).toBeInTheDocument();
    expect(screen.getByText('Onde Estamos')).toBeInTheDocument();
    expect(screen.getByLabelText('Instagram')).toHaveAttribute(
      'href',
      'https://instagram.com/recanto',
    );
    expect(screen.getByText('Configure o Bloco Pix no editor')).toBeInTheDocument();
    expect(screen.getByText('Doe via Pix')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Editar valor'));
    const input = screen.getByDisplayValue('50.00');
    fireEvent.change(input, { target: { value: '100.00' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('R$ 100.00')).toBeInTheDocument();
  });

  it('VocationalContactForm e ContactSection submetem formulários e expõem LazyModComponents', async () => {
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({ sent: true }),
    })) as unknown as typeof fetch;

    try {
      render(
        <div>
          <VocationalContactForm
            title="Desperta"
            subtitle="Preencha abaixo"
            buttonText="Enviar vocação"
          />
          <ContactSection title="Contato Geral" whatsappLink="https://wa.me/5511999999999" />
        </div>,
      );

      const submitBtn = screen.getByRole('button', { name: /Enviar vocação/i });
      fireEvent.submit(submitBtn.closest('form')!);
      const contactBtn = screen.getByRole('button', { name: /Enviar Mensagem/i });
      fireEvent.submit(contactBtn.closest('form')!);

      await waitFor(() => expect(LazyModComponents.Hero).toBeDefined());
      expect(Object.keys(LazyModComponents)).toContain('PixMod');
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
