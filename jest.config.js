const nextJest = require('next/jest');

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
});

const esmPackages = [
  '@t3-oss/env-.*',
  '@ungap/structured-clone',
  'bail',
  'bcp-47-match',
  'ccount',
  'character-entities.*',
  'character-reference-invalid',
  'comma-separated-tokens',
  'decode-named-character-reference',
  'dequal',
  'devlop',
  'direction',
  'echarts',
  'entities',
  'escape-string-regexp',
  'estree-util-is-identifier-name',
  'extend',
  'github-slugger',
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
  'parse-numeric-range',
  'parse5',
  'property-information',
  'react-markdown',
  'refractor',
  'rehype(-.*)?',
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
  'zrender',
  'zwitch',
].join('|');

// Add any custom config to be passed to Jest
const customJestConfig = {
  maxWorkers: 2,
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
      statements: 80.8,
      branches: 69.9,
      functions: 72.3,
      lines: 83.3,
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
