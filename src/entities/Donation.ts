export interface Donation {
  id?: string;
  value: number;
  method: 'pix' | 'transferencia' | 'outro';
  donor_name: string;
  donor_email: string;
  date: string;
  status: 'pendente' | 'confirmado';
  notes?: string;
}

export const Donation = {
  async list(orderBy?: string): Promise<Donation[]> {
    return [];
  },

  async filter(query: Partial<Donation>): Promise<Donation[]> {
    return [];
  },

  async create(data: Partial<Donation>): Promise<Donation> {
    return { ...data, id: Date.now().toString() } as Donation;
  },

  async update(id: string, data: Partial<Donation>): Promise<Donation> {
    return { ...data, id } as Donation;
  },

  async delete(id: string): Promise<void> {},
};
