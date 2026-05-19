/** @type {import('jest').Config} */
export default {
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  moduleNameMapper: {
    '\\.(css|less|scss|svg|png)$': 'identity-obj-proxy',
    '^@/(.*)$': '<rootDir>/src/$1',
    // Stub out Vite env
    '^/src/(.*)$': '<rootDir>/src/$1',
  },
  setupFilesAfterFramework: undefined,
  setupFiles: ['<rootDir>/src/setupTests.js'],
  testMatch: ['<rootDir>/src/__tests__/**/*.test.{js,jsx}'],
  // Transform ESM packages
  transformIgnorePatterns: [
    'node_modules/(?!(axios|@tanstack|zustand|react-hook-form)/)',
  ],
};
