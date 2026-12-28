export interface Desafio {
  id?: string;
  title: string;
  description?: string;
  pontos?: number;
}

export const Desafio = {
  async list(orderBy?: string): Promise<Desafio[]> {
    return [];
  },

  async create(data: Partial<Desafio>): Promise<Desafio> {
    return { ...data, id: Date.now().toString() } as Desafio;
  },

  async update(id: string, data: Partial<Desafio>): Promise<Desafio> {
    return { ...data, id } as Desafio;
  },

  async delete(id: string): Promise<void> {},
};
