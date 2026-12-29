import { loginSchema, registerSchema } from '@/lib/validations';

describe('lib/validations', () => {
  describe('loginSchema', () => {
    it('accepts valid email and password with 6+ characters', () => {
      const parsed = loginSchema.safeParse({
        email: 'membro@recanto.org.br',
        password: 'secret123',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects invalid email and short password', () => {
      const parsed = loginSchema.safeParse({
        email: 'invalid-email',
        password: '123',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const messages = parsed.error.issues.map((i) => i.message);
        expect(messages).toContain('Email inválido');
        expect(messages).toContain('A senha deve ter pelo menos 6 caracteres');
      }
    });
  });

  describe('registerSchema', () => {
    it('accepts valid registration data with matching passwords', () => {
      const parsed = registerSchema.safeParse({
        name: 'Ana',
        email: 'ana@recanto.org.br',
        password: 'password1',
        confirmPassword: 'password1',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects short name and mismatched password confirmation', () => {
      const parsed = registerSchema.safeParse({
        name: 'A',
        email: 'ana@recanto.org.br',
        password: 'password1',
        confirmPassword: 'different',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((i) => i.path.includes('confirmPassword'))).toBe(true);
        expect(parsed.error.issues.some((i) => i.message.includes('2 caracteres'))).toBe(true);
      }
    });
  });
});
