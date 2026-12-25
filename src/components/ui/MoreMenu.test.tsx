import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MoreMenu } from './MoreMenu';

describe('batch 187 more menu', () => {
  it('shows only the given items and selects one', () => {
    const onSelect = vi.fn();
    render(<MoreMenu label="더보기" items={[
      { label: '내 정보', onSelect }, { label: '설정', onSelect }, { label: '로그아웃', onSelect },
    ]} />);
    expect(screen.getByText('☰')).toBeTruthy();
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    fireEvent.click(screen.getByText('설정'));
    expect(onSelect).toHaveBeenCalledOnce();
  });
  it('signed-out menu holds login and sign up only', () => {
    render(<MoreMenu label="더보기" items={[
      { label: '로그인', onSelect: vi.fn() }, { label: '가입하기', onSelect: vi.fn() },
    ]} />);
    expect(screen.getAllByRole('menuitem').map((el) => el.textContent))
      .toEqual(['로그인', '가입하기']);
  });
});
