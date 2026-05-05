export default {
  testEnvironment: 'node',
  transform: {},
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: [
    '*.js',
    '!jest.config.js',
    '!coverage/**',
    '!server.js',
    '!constants.js',
    '!utils.js',
  ],
  
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 100,
      lines: 85,
      statements: 85,
    },
  },
  testMatch: ['**/__tests__/**/*.test.js'],
  coverageDirectory: 'coverage',
};
