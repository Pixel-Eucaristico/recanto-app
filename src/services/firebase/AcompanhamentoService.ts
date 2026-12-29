import { BaseFirebaseService } from './BaseFirebaseService';
import { AcompanhamentoServiceCore } from './AcompanhamentoService.core';
import type { AcompanhamentoRecantiano } from '@/types/firebase-entities';

class AcompanhamentoService extends BaseFirebaseService<AcompanhamentoRecantiano> {
  private readonly core = new AcompanhamentoServiceCore({
    queryByField: (field, value) => this.queryByField(field, value),
    queryOrderedByRecantiano: async (recantianoId) => {
      const {
        collection,
        query,
        where,
        orderBy: firestoreOrderBy,
        getDocs,
      } = await import('firebase/firestore');
      const { firestore } = await import('@/domains/auth/services/firebaseClient');
      const q = query(
        collection(firestore, this.collectionName),
        where('recantiano_id', '==', recantianoId),
        firestoreOrderBy('date', 'desc'),
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((item) => item.data() as AcompanhamentoRecantiano);
    },
    queryOrderedByMissionario: async (missionarioId) => {
      const {
        collection,
        query,
        where,
        orderBy: firestoreOrderBy,
        getDocs,
      } = await import('firebase/firestore');
      const { firestore } = await import('@/domains/auth/services/firebaseClient');
      const q = query(
        collection(firestore, this.collectionName),
        where('missionario_id', '==', missionarioId),
        firestoreOrderBy('date', 'desc'),
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((item) => item.data() as AcompanhamentoRecantiano);
    },
  });

  constructor() {
    super('acompanhamentos');
  }

  async getByRecantiano(recantianoId: string): Promise<AcompanhamentoRecantiano[]> {
    return this.core.getByRecantiano(recantianoId);
  }

  async getByMissionario(missionarioId: string): Promise<AcompanhamentoRecantiano[]> {
    return this.core.getByMissionario(missionarioId);
  }

  async getLastAcompanhamento(recantianoId: string): Promise<AcompanhamentoRecantiano | null> {
    return this.core.getLastAcompanhamento(recantianoId);
  }

  async getByTipo(tipo: AcompanhamentoRecantiano['tipo']): Promise<AcompanhamentoRecantiano[]> {
    return this.core.getByTipo(tipo);
  }

  async getByProgresso(
    progresso: AcompanhamentoRecantiano['progresso'],
  ): Promise<AcompanhamentoRecantiano[]> {
    return this.core.getByProgresso(progresso);
  }
}

export const acompanhamentoService = new AcompanhamentoService();
export default acompanhamentoService;
