import type { AcompanhamentoRecantiano } from '@/types/firebase-entities';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export interface AcompanhamentoServiceStore extends Pick<
  FirebaseServiceStore<AcompanhamentoRecantiano>,
  'queryByField'
> {
  queryOrderedByRecantiano(recantianoId: string): Promise<AcompanhamentoRecantiano[]>;
  queryOrderedByMissionario(missionarioId: string): Promise<AcompanhamentoRecantiano[]>;
}

export class AcompanhamentoServiceCore {
  constructor(private readonly store: AcompanhamentoServiceStore) {}

  async getByRecantiano(recantianoId: string): Promise<AcompanhamentoRecantiano[]> {
    return this.store.queryOrderedByRecantiano(recantianoId);
  }

  async getByMissionario(missionarioId: string): Promise<AcompanhamentoRecantiano[]> {
    return this.store.queryOrderedByMissionario(missionarioId);
  }

  async getLastAcompanhamento(recantianoId: string): Promise<AcompanhamentoRecantiano | null> {
    const acompanhamentos = await this.getByRecantiano(recantianoId);
    return acompanhamentos.length > 0 ? acompanhamentos[0] : null;
  }

  async getByTipo(tipo: AcompanhamentoRecantiano['tipo']): Promise<AcompanhamentoRecantiano[]> {
    return this.store.queryByField('tipo', tipo);
  }

  async getByProgresso(
    progresso: AcompanhamentoRecantiano['progresso'],
  ): Promise<AcompanhamentoRecantiano[]> {
    return this.store.queryByField('progresso', progresso);
  }
}
