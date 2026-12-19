import { describe, expect, it } from 'vitest';
import { createCsv } from './exportService';

describe('exportService', () => {
  it('creates CSV for normal rows', () => {
    expect(createCsv([{ team: 'A', points: 2 }, { team: 'B', points: 1 }]))
      .toContain('"A","2"');
  });

  it('returns empty CSV for an empty result', () => {
    expect(createCsv([])).toBe('');
  });
});
