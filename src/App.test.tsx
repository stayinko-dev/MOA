import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

describe('MOA guest-first app entry', () => {
  beforeEach(() => localStorage.clear());

  it('opens the interactive guest prototype before asking visitors to log in', async () => {
    render(<App />);
    const prototype = await screen.findByTitle('MOA interactive prototype');
    expect(prototype).toHaveAttribute('src', `${import.meta.env.BASE_URL}moa-prototype.html?v=2`);
    expect(screen.queryByRole('button', { name: /start demo/i })).not.toBeInTheDocument();
  });
});
