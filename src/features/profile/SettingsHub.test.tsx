import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../../i18n/locale';
import { SettingsHub } from './SettingsHub';

describe('batch 188 settings hub', () => {
  it('shows six essential categories only', async () => {
    localStorage.setItem('moa-locale', 'ko');
    render(
      <LocaleProvider>
        <SettingsHub
          onEditProfile={vi.fn()}
          onOpenNotifications={vi.fn()}
          onLogout={vi.fn()}
          safety={<div>차단 목록 자리</div>}
          display={<div>화면 자리</div>}
          support={<div>문의 자리</div>}
          dataRights={<div>데이터 자리</div>}
          deleteAccount={<div>탈퇴 자리</div>}
        />
      </LocaleProvider>,
    );
    for (const title of ['내 프로필', '알림', '화면', '언어', '고객지원', '앱 정보']) {
      expect(await screen.findByText(title)).toBeTruthy();
    }
    expect(screen.getByText(/버전 0\.1\.0/)).toBeTruthy();
    expect(screen.queryByText(/결제|구독|생체/)).toBeNull();
  });
});
