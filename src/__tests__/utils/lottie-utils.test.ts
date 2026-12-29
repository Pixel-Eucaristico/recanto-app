import { getLottieUrl } from '@/utils/lottie-utils';

describe('utils/lottie-utils', () => {
  it('returns empty string for null, undefined, empty string, or "none"', () => {
    expect(getLottieUrl(null)).toBe('');
    expect(getLottieUrl(undefined)).toBe('');
    expect(getLottieUrl('')).toBe('');
    expect(getLottieUrl('none')).toBe('');
  });

  it('preserves existing animation proxy URLs untouched', () => {
    const proxied = '/api/animations/proxy?url=https%3A%2F%2Fcdn.example.com%2Fa.json';
    expect(getLottieUrl(proxied)).toBe(proxied);
  });

  it('wraps http and https external URLs through the CORS proxy', () => {
    const url = 'https://r2.example.com/animations/cross.json?v=1';
    expect(getLottieUrl(url)).toBe(`/api/animations/proxy?url=${encodeURIComponent(url)}`);
  });

  it('prefixes bare filenames with /animations/ and preserves rooted paths', () => {
    expect(getLottieUrl('welcome.json')).toBe('/animations/welcome.json');
    expect(getLottieUrl('/custom/anim.json')).toBe('/custom/anim.json');
  });
});
