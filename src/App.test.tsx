import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { ko } from './i18n/ko';

vi.mock('./lib/supabase/client', () => ({ getSupabaseClient: () => null, supabaseConfig: { configured: false } }));

describe('MOA authenticated app entry', () => {
  beforeEach(() => localStorage.clear());

  it('keeps Korean welcome copy outside challenge features', () => {
    expect(ko.shell.habits).toBe('함께 즐기기');
    expect(ko.shell.habitsBody).toBe('좋아하는 활동을 함께 즐겨보세요.');
    expect(ko.shell.habitsBody).not.toContain('챌린지');
  });

  it('requires account access before opening the private interactive preview', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Find your people.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeDisabled();
    expect(screen.queryByTitle('MOA interactive prototype')).not.toBeInTheDocument();
  });
});

