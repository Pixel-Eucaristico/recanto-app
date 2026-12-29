import type { Desafio, DesafioRegistro } from '@/types/firebase-entities';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class DesafioServiceCore {
  constructor(
    protected readonly store: Pick<FirebaseServiceStore<Desafio>, 'queryByField' | 'get'>,
  ) {}

  async getByCategory(category: Desafio['category']): Promise<Desafio[]> {
    return this.store.queryByField('category', category);
  }

  async getByDifficulty(difficulty: Desafio['difficulty']): Promise<Desafio[]> {
    return this.store.queryByField('difficulty', difficulty);
  }

  async get(id: string): Promise<Desafio | null> {
    return this.store.get(id);
  }
}

export class DesafioRegistroServiceCore {
  constructor(
    protected readonly store: Pick<
      FirebaseServiceStore<DesafioRegistro>,
      'queryByField' | 'update'
    >,
    private readonly nowIso: () => string = () => new Date().toISOString(),
  ) {}

  async getByRecantiano(recantianoId: string): Promise<DesafioRegistro[]> {
    return this.store.queryByField('recantiano_id', recantianoId);
  }

  async getByDesafio(desafioId: string): Promise<DesafioRegistro[]> {
    return this.store.queryByField('desafio_id', desafioId);
  }

  async getCompletedByRecantiano(recantianoId: string): Promise<DesafioRegistro[]> {
    const registros = await this.getByRecantiano(recantianoId);
    return registros.filter((r) => r.completed);
  }

  async hasCompleted(recantianoId: string, desafioId: string): Promise<boolean> {
    const registros = await this.getByRecantiano(recantianoId);
    return registros.some((r) => r.desafio_id === desafioId && r.completed);
  }

  async completeDesafio(registroId: string, reflection?: string): Promise<DesafioRegistro | null> {
    return this.store.update(registroId, {
      completed: true,
      completion_date: this.nowIso(),
      reflection,
    } as Partial<DesafioRegistro>);
  }

  async getTotalPoints(
    recantianoId: string,
    desafioReader: Pick<DesafioServiceCore, 'get'>,
  ): Promise<number> {
    const registros = await this.getCompletedByRecantiano(recantianoId);
    let total = 0;

    for (const registro of registros) {
      const desafio = await desafioReader.get(registro.desafio_id);
      if (desafio?.points) {
        total += desafio.points;
      }
    }

    return total;
  }
}
