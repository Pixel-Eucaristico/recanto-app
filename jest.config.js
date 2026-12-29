const nextJest = require('next/jest');

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
});

const esmPackages = [
  '@t3-oss/env-.*',
  '@ungap/structured-clone',
  'bail',
  'ccount',
  'character-entities.*',
  'character-reference-invalid',
  'comma-separated-tokens',
  'decode-named-character-reference',
  'dequal',
  'devlop',
  'entities',
  'escape-string-regexp',
  'estree-util-is-identifier-name',
  'extend',
  'hast-util-.*',
  'hastscript',
  'html-url-attributes',
  'html-void-elements',
  'inline-style-parser',
  'is-alphabetical',
  'is-alphanumerical',
  'is-decimal',
  'is-hexadecimal',
  'is-plain-obj',
  'longest-streak',
  'markdown-table',
  'mdast-util-.*',
  'micromark.*',
  'parse-entities',
  'parse5',
  'property-information',
  'react-markdown',
  'rehype-raw',
  'remark-.*',
  'space-separated-tokens',
  'stringify-entities',
  'style-to-js',
  'style-to-object',
  'trim-lines',
  'trough',
  'unified',
  'unist-util-.*',
  'vfile.*',
  'web-namespaces',
  'zwitch',
].join('|');

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: ['<rootDir>/.next/', '<rootDir>/node_modules/', '<rootDir>/tests/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/__tests__/**',
    '!src/types/**',
    '!src/styles/variants/**',
    '!src/**/types.ts',
    '!src/**/index.ts',
    '!src/app/**/layout.tsx',
    '!src/app/**/loading.tsx',
    '!src/app/**/not-found.tsx',
    '!src/app/**/error.tsx',
    '!src/app/**/global-error.tsx',
  ],
  coverageThreshold: {
    global: {
      statements: 24,
      branches: 23,
      functions: 20,
      lines: 24,
    },
  },
};

// next/jest wraps transformIgnorePatterns, so override it on the resolved config
// so ESM-only markdown packages (react-markdown + unified/remark/rehype) compile in Jest.
const resolvedNextJestConfig = createJestConfig(customJestConfig);

module.exports = async () => {
  const config = await resolvedNextJestConfig();
  config.transformIgnorePatterns = [
    `/node_modules/(?!(${esmPackages})/)`,
    '^.+\\.module\\.(css|sass|scss)$',
  ];
  return config;
};
