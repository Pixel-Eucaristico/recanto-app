'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useEffect, useState } from 'react';
import { useSystemTheme } from './hooks/useSystemTheme';
import { useTheme as useLocalTheme } from './hooks/useTheme';
import { useTheme as useNextTheme } from 'next-themes';

export type PropsNextThemes = React.ComponentProps<typeof NextThemesProvider>;

type Props = {
  lightTheme: string;
  darkTheme: string;
  children: React.ReactNode;
  propsNextThemes?: PropsNextThemes;
} & React.HTMLAttributes<HTMLDivElement>;

export function ThemeProvider({
  children,
  lightTheme,
  darkTheme,
  propsNextThemes,
  ...divProps
}: Props) {
  const [theme] = useLocalTheme();
  const { setTheme } = useNextTheme();
  const systemTheme = useSystemTheme();
  const [resolvedTheme, setResolvedTheme] = useState<string | null>(null);

  useEffect(() => {
    setTheme(theme);
    const selectedTheme = theme === 'system' ? systemTheme : theme;
    const appliedTheme = selectedTheme === 'dark' ? darkTheme : lightTheme;
    setResolvedTheme(appliedTheme);
  }, [theme, systemTheme, darkTheme, lightTheme, setTheme]);

  // Render with the light theme on the server and first client render so the
  // SSR HTML contains the page content (returning null left it empty until hydration).
  const appliedTheme = resolvedTheme ?? lightTheme;

  return (
    <div data-theme={appliedTheme} {...divProps}>
      <NextThemesProvider {...propsNextThemes}>{children}</NextThemesProvider>
    </div>
  );
}
