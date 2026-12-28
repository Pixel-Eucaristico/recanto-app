export interface ForumTopic {
  id?: string;
  title: string;
  description?: string;
  author_id: string;
  created_at?: string;
  updated_at?: string;
}

export const ForumTopic = {
  async list(orderBy?: string): Promise<ForumTopic[]> {
    return [];
  },

  async create(data: Partial<ForumTopic>): Promise<ForumTopic> {
    return { ...data, id: Date.now().toString() } as ForumTopic;
  },

  async delete(id: string): Promise<void> {},
};
