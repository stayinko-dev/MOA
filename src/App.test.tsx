import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./lib/supabase/client', () => ({ getSupabaseClient: () => null, supabaseConfig: { configured: false } }));

describe('MOA authenticated app entry', () => {
  beforeEach(() => localStorage.clear());

  it('requires account access before opening the private interactive preview', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Find your people.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeDisabled();
    expect(screen.queryByTitle('MOA interactive prototype')).not.toBeInTheDocument();
  });
});
