import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSuccessRate,
  getPeakBucketTotal,
  isAllowedBackendUrl,
  normalizeBackendUrl,
  summarizeStyleCounts,
} from './analytics';

describe('ThumbCraft analytics helpers', () => {
  it('computes success rate safely including zero totals', () => {
    assert.equal(computeSuccessRate(0, 0), 0);
    assert.equal(computeSuccessRate(9, 1), 90);
    assert.equal(computeSuccessRate(2, 1), 66.7);
  });

  it('validates backend API URLs strictly (HTTPS or localhost only)', () => {
    assert.equal(isAllowedBackendUrl('https://api.thumbcraft.example.com/'), true);
    assert.equal(isAllowedBackendUrl('http://localhost:4000'), true);
    assert.equal(isAllowedBackendUrl('http://127.0.0.1:4000'), true);
    assert.equal(isAllowedBackendUrl('http://insecure-host.com'), false);
    assert.equal(isAllowedBackendUrl('javascript:alert(1)'), false);
    assert.equal(normalizeBackendUrl('https://api.example.com///'), 'https://api.example.com');
  });

  it('calculates peak bucket height with safe minimum of 1', () => {
    assert.equal(getPeakBucketTotal([]), 1);
    assert.equal(
      getPeakBucketTotal([
        { key: '1', label: 'Mon', total: 4, success: 4, failed: 0 },
        { key: '2', label: 'Tue', total: 11, success: 9, failed: 2 },
      ]),
      11
    );
  });

  it('summarizes popular styles from successful generations only', () => {
    const stats = summarizeStyleCounts([
      { style: 'Gaming', status: 'success' },
      { style: 'Gaming', status: 'success' },
      { style: 'Technology', status: 'success' },
      { style: 'Football', status: 'failed' },
    ]);
    assert.deepEqual(stats, [
      { style: 'Gaming', count: 2, sharePct: 67 },
      { style: 'Technology', count: 1, sharePct: 33 },
    ]);
  });
});
