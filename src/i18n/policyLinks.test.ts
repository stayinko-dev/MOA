import { describe, expect, it } from 'vitest';
import { en } from './en';
import { ko } from './ko';

describe('policy links copy', () => {
  it('has policy labels in both locales', () => {
    expect(en.auth.viewCommunityPolicy).toBeTruthy();
    expect(ko.auth.viewCommunityPolicy).toBeTruthy();
    expect(en.profile.policyTerms).toBeTruthy();
    expect(ko.profile.policyTerms).toBeTruthy();
    expect(en.profile.policyPrivacy).toBeTruthy();
    expect(ko.profile.policyPrivacy).toBeTruthy();
    expect(en.profile.policyCommunity).toBeTruthy();
    expect(ko.profile.policyCommunity).toBeTruthy();
  });
});
