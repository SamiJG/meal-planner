const nextJest = require('next/jest')

// Loads next.config.js and .env files so tests see the same setup as the app
const createJestConfig = nextJest({ dir: './' })

/** Frontend tests (React Testing Library). Backend tests live in server/. */
module.exports = createJestConfig({
  testEnvironment: 'jest-environment-jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/.next/',
    '<rootDir>/server/',
  ],
})
