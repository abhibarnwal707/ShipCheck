import { expect, it, vi } from 'vitest';

vi.mock('@forge/api', () => ({ default: {}, route: () => '' }));
const { buildCql, releaseLabel } = await import('../src/engine/gather/confluence.js');

it('makes a label Confluence accepts', () => {
  expect(releaseLabel('PAY', '2.4')).toBe('pay-2-4');
  expect(releaseLabel('PAY', 'Q1 "big" release')).toBe('pay-q1-big-release');
});

it('searches by label and issue keys', () => {
  expect(buildCql('PAY', '2.4', ['PAY-8'])).toBe('type = page AND (label = "pay-2-4" OR text ~ "\\"PAY-8\\"")');
});
