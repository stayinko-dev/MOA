import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('MOA app shell', () => {
  it('renders the MOA brand and primary navigation', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /moa/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary/i })).toBeInTheDocument();
    for (const label of ['Home', 'Explore', 'Create', 'Activities', 'Profile']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
  });

  it('switches the mobile navigation language to Korean', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /change language/i }));
    expect(screen.getByRole('link', { name: '홈' })).toBeInTheDocument();
  });
});

