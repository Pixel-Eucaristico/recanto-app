import { useState, useEffect } from 'react';
import { User } from '@/entities/User';
import type { FirebaseUser } from '@/types/firebase-entities';
import { useToast } from '@/components/ui/use-toast';

export function useAdminUsers(
  userEntity: Pick<typeof User, 'list' | 'delete' | 'update' | 'create'> = User,
) {
  const { toast } = useToast();
  const [users, setUsers] = useState<FirebaseUser[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<FirebaseUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const userList = await userEntity.list('name');
      setUsers(userList);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    let filtered = users;
    if (searchQuery) {
      filtered = filtered.filter(
        (u) =>
          u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(searchQuery.toLowerCase()),
      );
    }
    if (roleFilter !== 'all') {
      filtered = filtered.filter((u) => u.role === roleFilter);
    }
    setFilteredUsers(filtered);
  }, [users, searchQuery, roleFilter]);

  const deleteUser = async (id: string) => {
    try {
      await userEntity.delete(id);
      toast({ title: 'Sucesso!', description: 'Usuário removido.' });
      loadUsers();
      return true;
    } catch (error) {
      toast({ title: 'Erro', description: 'Falha ao remover usuário.' });
      return false;
    }
  };

  const saveUser = async (id: string | undefined, data: Partial<FirebaseUser>) => {
    try {
      if (id) {
        await userEntity.update(id, data);
        toast({ title: 'Sucesso!', description: 'Usuário atualizado.' });
      } else {
        await userEntity.create({
          ...data,
          name: data.name ?? '',
          email: data.email ?? '',
        });
        toast({ title: 'Sucesso!', description: 'Usuário criado.' });
      }
      loadUsers();
      return true;
    } catch (error) {
      toast({ title: 'Erro', description: 'Falha ao salvar usuário.' });
      return false;
    }
  };

  return {
    users: filteredUsers,
    isLoading,
    searchQuery,
    setSearchQuery,
    roleFilter,
    setRoleFilter,
    deleteUser,
    saveUser,
    refresh: loadUsers,
  };
}
