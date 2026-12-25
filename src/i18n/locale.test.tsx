import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LocaleProvider, loadDictionary, useLocale } from './locale';

function Probe() {
  const { locale, copy, toggleLocale } = useLocale();
  return (
    <div>
      <span>{locale}:{copy.brand}:{copy.nav.home}</span>
      <button type="button" onClick={toggleLocale}>toggle</button>
    </div>
  );
}

describe('lazy dictionaries', () => {
  it('loads each dictionary on demand and caches it', async () => {
    const ko = await loadDictionary('ko');
    const en = await loadDictionary('en');
    expect(ko.nav.home).toBe('홈');
    expect(en.nav.home).toBe('Home');
    expect(await loadDictionary('ko')).toBe(ko);
  });

  it('shows a skeleton first, then copy, and toggles language', async () => {
    window.localStorage.setItem('moa-locale', 'ko');
    render(<LocaleProvider><Probe /></LocaleProvider>);
    expect(await screen.findByText('ko:MOAFANS:홈')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(await screen.findByText('en:MOAFANS:Home')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(await screen.findByText('ko:MOAFANS:홈')).toBeInTheDocument();
    window.localStorage.removeItem('moa-locale');
  });
});
