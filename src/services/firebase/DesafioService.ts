import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { DesafioRegistroServiceCore, DesafioServiceCore } from './DesafioService.core';
import type { Desafio, DesafioRegistro } from '@/types/firebase-entities';

export class DesafioService extends BaseFirebaseService<Desafio> {
  private readonly core = new DesafioServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('desafios', ops);
  }

  async getByCategory(category: Desafio['category']): Promise<Desafio[]> {
    return this.core.getByCategory(category);
  }

  async getByDifficulty(difficulty: Desafio['difficulty']): Promise<Desafio[]> {
    return this.core.getByDifficulty(difficulty);
  }
}

export class DesafioRegistroService extends BaseFirebaseService<DesafioRegistro> {
  private readonly core = new DesafioRegistroServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('desafio_registros', ops);
  }

  async getByRecantiano(recantianoId: string): Promise<DesafioRegistro[]> {
    return this.core.getByRecantiano(recantianoId);
  }

  async getByDesafio(desafioId: string): Promise<DesafioRegistro[]> {
    return this.core.getByDesafio(desafioId);
  }

  async getCompletedByRecantiano(recantianoId: string): Promise<DesafioRegistro[]> {
    return this.core.getCompletedByRecantiano(recantianoId);
  }

  async hasCompleted(recantianoId: string, desafioId: string): Promise<boolean> {
    return this.core.hasCompleted(recantianoId, desafioId);
  }

  async completeDesafio(registroId: string, reflection?: string): Promise<DesafioRegistro | null> {
    return this.core.completeDesafio(registroId, reflection);
  }

  async getTotalPoints(
    recantianoId: string,
    targetDesafioService: DesafioService,
  ): Promise<number> {
    return this.core.getTotalPoints(recantianoId, targetDesafioService);
  }
}

export const desafioService = new DesafioService();
export const desafioRegistroService = new DesafioRegistroService();
