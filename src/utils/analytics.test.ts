import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BACKEND_URL,
  computeSuccessRate,
  getPeakBucketTotal,
  isAllowedBackendUrl,
  normalizeBackendUrl,
  resolveBackendUrl,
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

  it('resolves default hosted backend URL with safe dev override precedence', () => {
    assert.equal(DEFAULT_BACKEND_URL, 'https://thumbcraft-s17f.onrender.com');
    assert.equal(resolveBackendUrl('', ''), 'https://thumbcraft-s17f.onrender.com');
    assert.equal(
      resolveBackendUrl('', 'https://staging.example.com/'),
      'https://staging.example.com'
    );
    assert.equal(
      resolveBackendUrl('http://localhost:4000/', 'https://staging.example.com/'),
      'http://localhost:4000'
    );
    assert.equal(
      resolveBackendUrl('http://insecure.example.com', ''),
      'https://thumbcraft-s17f.onrender.com'
    );
    assert.equal(
      resolveBackendUrl('javascript:alert(1)', 'http://bad.example.com'),
      'https://thumbcraft-s17f.onrender.com'
    );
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
