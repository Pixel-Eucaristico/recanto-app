export interface Event {
  id?: string;
  title: string;
  description?: string;
  date: string;
  location?: string;
  created_at?: string;
}

export const Event = {
  async list(orderBy?: string): Promise<Event[]> {
    return [];
  },

  async create(data: Partial<Event>): Promise<Event> {
    return { ...data, id: Date.now().toString() } as Event;
  },

  async update(id: string, data: Partial<Event>): Promise<Event> {
    return { ...data, id } as Event;
  },

  async delete(id: string): Promise<void> {},
};
