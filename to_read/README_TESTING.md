# Testing Guide

## Overview

This project has comprehensive test coverage for both frontend and backend.

## Frontend Tests (Vitest)

### Setup
```bash
cd frontend
npm install
```

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with UI
npm run test:ui

# Generate coverage report
npm run test:coverage
```

### Test Structure
- **Unit Tests**: `src/**/__tests__/*.test.ts(x)`
- **Test Setup**: `src/test/setup.ts`
- **Coverage**: Configured in `vitest.config.ts`

### What's Tested
- ✅ Rate limiting utilities
- ✅ Theme configurations
- ✅ React components
- ✅ Chrome extension APIs (mocked)

### Coverage Goals
- Branches: 70%
- Functions: 70%
- Lines: 80%
- Statements: 80%

## Backend Tests (Jest)

### Setup
```bash
cd backend
npm install
```

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

### Test Structure
- **Unit Tests**: `__tests__/**/*.test.js`
- **Test Config**: `jest.config.js`

### What's Tested
- ✅ Image service (Pexels API)
- ✅ Prompt generation
- ✅ Rate limiting logic
- ✅ Presentation storage
- ✅ Error handling
- ✅ MongoDB operations (mocked)

### Coverage Goals
- Branches: 60%
- Functions: 60%
- Lines: 70%
- Statements: 70%

## CI/CD

Tests run automatically on:
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop`

See `.github/workflows/test.yml` for CI configuration.

## Writing New Tests

### Frontend Example
```typescript
import { describe, it, expect } from 'vitest';

describe('MyComponent', () => {
  it('should render correctly', () => {
    // Test implementation
  });
});
```

### Backend Example
```javascript
import { describe, it, expect } from '@jest/globals';

describe('MyFunction', () => {
  it('should return correct value', () => {
    // Test implementation
  });
});
```

## Mocking

### Frontend
- Chrome APIs are mocked in `src/test/setup.ts`
- Use `vi.mock()` for module mocks

### Backend
- MongoDB is mocked using Jest
- HTTP requests are mocked with `jest.fn()`

## Best Practices

1. **Write tests first** (TDD when possible)
2. **Test behavior, not implementation**
3. **Keep tests simple and readable**
4. **Mock external dependencies**
5. **Aim for high coverage** but prioritize critical paths
6. **Run tests before committing**

## Debugging Tests

### Frontend
```bash
# Debug in VS Code
npm test -- --inspect-brk

# View coverage HTML report
open coverage/index.html
```

### Backend
```bash
# Debug specific test
npm test -- --testNamePattern="your test name"

# View coverage HTML report
open coverage/lcov-report/index.html
```

## Common Issues

### Issue: Tests fail with "Cannot find module"
**Solution**: Ensure all dependencies are installed with `npm install`

### Issue: Chrome API errors
**Solution**: Chrome APIs are mocked in test setup. Check `src/test/setup.ts`

### Issue: MongoDB connection errors
**Solution**: MongoDB is fully mocked in tests. No real database needed.

### Issue: Coverage too low
**Solution**: Add more test cases for edge cases and error paths

## Additional Resources

- [Vitest Documentation](https://vitest.dev/)
- [Jest Documentation](https://jestjs.io/)
- [Testing Library](https://testing-library.com/)
