import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import OurLadyPage from '@/features/our-lady/OurLadyPage';
import AboutPage from '@/features/about/AboutPage';
import SpiritualityAndCharismaPage from '@/features/spirituality/SpiritualityAndCharismaPage';
import ActionsProjectsPage from '@/features/actions-projects/ActionsProjectsPage';
import DonationsPage from '@/features/donations/DonationsPage';
import VocationalPage from '@/features/vocations/VocationalPage';
import StructureLifePage from '@/features/structure-live/StructureLifePage';
import ContactPage from '@/features/contact/ContactPage';
import { MainPage } from '@/features/main/MainPage';

describe('Public Pages & Main Features', () => {
  it('OurLadyPage renderiza infográfico e alterna entre 1 e 2 colunas', () => {
    render(<OurLadyPage />);
    expect(
      screen.getByRole('heading', { name: /Nossa Senhora Mãe do Amor Misericordioso/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Ver em 1 coluna'));
    fireEvent.click(screen.getByTitle('Ver em 2 colunas'));
    expect(screen.getByTitle('Ver em 2 colunas')).toHaveClass('btn-primary');
  });

  it('renderiza páginas públicas institucionais sem erros', () => {
    render(
      <div>
        <AboutPage />
        <SpiritualityAndCharismaPage />
        <ActionsProjectsPage />
        <DonationsPage />
        <VocationalPage />
        <StructureLifePage />
        <ContactPage />
        <MainPage loadEvents={async () => []} />
      </div>,
    );

    expect(screen.getByText(/Nossa História/i, { selector: 'h2' })).toBeInTheDocument();
    expect(screen.getByText(/Espiritualidade e Carisma/i)).toBeInTheDocument();
    expect(screen.getByText(/Nossa Missão em Ação/i)).toBeInTheDocument();
    expect(screen.getByText(/Doe Sentido/i)).toBeInTheDocument();
    expect(screen.getByText(/Vocacional: Acolha o Chamado/i)).toBeInTheDocument();
    expect(screen.getByText(/Nosso Recanto: Amor, Compaixão e Serviço/i)).toBeInTheDocument();
    expect(screen.getByText(/Contatos: Estenda a Mão/i)).toBeInTheDocument();
  });
});
