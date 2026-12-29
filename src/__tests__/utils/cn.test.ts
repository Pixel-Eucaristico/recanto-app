import { cn } from '@/utils/cn';

describe('utils/cn', () => {
  it('merges multiple classes and resolves Tailwind conflicts', () => {
    expect(cn('p-2', 'text-sm', 'p-4')).toBe('text-sm p-4');
  });

  it('ignores falsy and conditional values', () => {
    const show = false as boolean;
    expect(cn('base', undefined, null, show && 'hidden', 'active')).toBe('base active');
  });

  it('returns empty string when called with no classes', () => {
    expect(cn()).toBe('');
  });
});
