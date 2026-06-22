import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ErrorBoundary } from '../ErrorBoundary';

// Mock i18n so the component can call i18n.t(...)
vi.mock('../../../i18n/config', () => ({
  default: {
    t: (key: string) => key,
  },
}));

// A child that throws on demand
function BrokenChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('Test render error');
  return <div>Healthy child</div>;
}

describe('ErrorBoundary', () => {
  // Suppress the expected console.error from React for caught errors
  const suppressError = () => vi.spyOn(console, 'error').mockImplementation(() => {});

  it('renders children when there is no error', () => {
    render(
      <ErrorBoundary>
        <BrokenChild shouldThrow={false} />
      </ErrorBoundary>
    );
    expect(screen.getByText('Healthy child')).toBeDefined();
  });

  it('renders the error UI when a child throws', () => {
    const spy = suppressError();
    render(
      <ErrorBoundary>
        <BrokenChild shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(screen.getByText('errorBoundary.title')).toBeDefined();
    expect(screen.getByRole('button', { name: 'errorBoundary.retry' })).toBeDefined();
    spy.mockRestore();
  });

  it('hides children when in error state', () => {
    const spy = suppressError();
    render(
      <ErrorBoundary>
        <BrokenChild shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(screen.queryByText('Healthy child')).toBeNull();
    spy.mockRestore();
  });

  it('resets to children when the retry button is clicked', () => {
    const spy = suppressError();
    const { rerender } = render(
      <ErrorBoundary>
        <BrokenChild shouldThrow={true} />
      </ErrorBoundary>
    );

    // Update the child to no longer throw BEFORE clicking retry, so when the boundary
    // resets hasError and re-renders, the child renders successfully.
    rerender(
      <ErrorBoundary>
        <BrokenChild shouldThrow={false} />
      </ErrorBoundary>
    );

    // The boundary still shows error UI at this point (hasError is still true)
    expect(screen.getByRole('button', { name: 'errorBoundary.retry' })).toBeDefined();

    // Click retry — hasError resets to false; child now renders without throwing
    fireEvent.click(screen.getByRole('button', { name: 'errorBoundary.retry' }));
    expect(screen.getByText('Healthy child')).toBeDefined();
    spy.mockRestore();
  });
});
