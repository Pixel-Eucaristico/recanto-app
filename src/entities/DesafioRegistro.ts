export interface DesafioRegistro {
  id?: string;
  recantiano_id: string;
  desafio_id: string;
  diario?: string;
  created_date?: string;
}

export const DesafioRegistro = {
  async list(userId: string): Promise<DesafioRegistro[]> {
    return [];
  },

  async filter(query: Partial<DesafioRegistro>): Promise<DesafioRegistro[]> {
    return [];
  },

  async create(data: Partial<DesafioRegistro>): Promise<DesafioRegistro> {
    return {
      ...data,
      id: Date.now().toString(),
      created_date: new Date().toISOString(),
    } as DesafioRegistro;
  },

  async update(id: string, data: Partial<DesafioRegistro>): Promise<DesafioRegistro> {
    return { ...data, id } as DesafioRegistro;
  },
};
