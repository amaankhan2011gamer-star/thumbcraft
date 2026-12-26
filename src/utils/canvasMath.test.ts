import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canConsumeConcept,
  canConsumeExport,
  clampNormalized,
  computeCoverCrop,
  createFreshUsage,
  getExportDimensions,
  sanitizeFilename,
} from './canvasMath';

describe('ThumbCraft canvas & quota helpers', () => {
  it('maps aspect ratios to crisp YouTube export dimensions', () => {
    assert.deepEqual(getExportDimensions('16:9'), { width: 1280, height: 720 });
    assert.deepEqual(getExportDimensions('1:1'), { width: 1080, height: 1080 });
    assert.deepEqual(getExportDimensions('9:16'), { width: 1080, height: 1920 });
  });

  it('computes centered cover crops without distortion', () => {
    const wideToSquare = computeCoverCrop(1920, 1080, 1080, 1080);
    assert.equal(wideToSquare.sw, 1080);
    assert.equal(wideToSquare.sh, 1080);
    assert.equal(wideToSquare.sx, 420);
    assert.equal(wideToSquare.sy, 0);

    const tallToWide = computeCoverCrop(1080, 1920, 1280, 720);
    assert.equal(tallToWide.sw, 1080);
    assert.equal(tallToWide.sx, 0);
    assert.ok(Math.abs(tallToWide.sh - 607.5) < 0.01);
  });

  it('clamps drag positions cleanly within canvas margins', () => {
    assert.equal(clampNormalized(-0.2), 0.02);
    assert.equal(clampNormalized(1.5), 0.98);
    assert.equal(clampNormalized(0.5), 0.5);
  });

  it('enforces free-tier generation and export limits accurately', () => {
    const fresh = createFreshUsage('2026-12');
    assert.equal(canConsumeConcept(fresh, 10), true);
    assert.equal(canConsumeExport(fresh, 15), true);

    const maxed = { ...fresh, conceptsUsed: 10, exportsUsed: 15 };
    assert.equal(canConsumeConcept(maxed, 10), false);
    assert.equal(canConsumeExport(maxed, 15), false);
  });

  it('sanitizes download filenames safely', () => {
    assert.equal(sanitizeFilename('My Epic Review!! 2026'), 'my-epic-review-2026');
    assert.equal(sanitizeFilename('   '), 'thumbcraft-thumbnail');
  });
});
