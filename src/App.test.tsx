import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

describe('MOA app shell', () => {
  beforeEach(() => localStorage.clear());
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

  it('starts the browser demo and exits back to the auth screen', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /start demo/i }));
    expect(await screen.findByText(/demo mode · browser-only/i)).toBeInTheDocument();
    expect(screen.getByText(/morning walk along the han river/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Exit demo' }));
    expect(await screen.findByRole('button', { name: /start demo/i })).toBeInTheDocument();
  });
});

