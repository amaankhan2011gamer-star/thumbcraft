import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateLocalConcepts, isValidOptionalEndpoint } from './conceptEngine';

describe('ThumbCraft client concept engine', () => {
  it('generates 3 distinct layout variations without requiring an API key', () => {
    const concepts = generateLocalConcepts(
      'I reviewed a $999 gaming laptop vs desktop PC',
      'Technology',
      '16:9'
    );
    assert.equal(concepts.length, 3);
    assert.deepEqual(
      concepts.map((c) => c.layoutPreset),
      ['split-left', 'center-impact', 'editorial-lower']
    );
    for (const c of concepts) {
      assert.ok(c.headline.length > 0);
      assert.ok(c.headline.length <= 24);
      assert.ok(c.compositionNote.length > 10);
      assert.ok(c.visualPrompt.length > 10);
    }
  });

  it('adapts headlines for price review prompts', () => {
    const concepts = generateLocalConcepts('Honest review of the $1,299 camera worth it', 'Technology', '16:9');
    assert.ok(concepts[0].headline.includes('$1,299'));
  });

  it('adapts composition note for vertical Shorts aspect ratio', () => {
    const concepts = generateLocalConcepts('Last minute football goal', 'Football', '9:16');
    assert.ok(concepts[0].compositionNote.toLowerCase().includes('shorts'));
  });

  it('validates optional HTTPS backend proxy URLs strictly', () => {
    assert.equal(isValidOptionalEndpoint('https://my-worker.example.com/concepts'), true);
    assert.equal(isValidOptionalEndpoint('http://localhost:8787/concepts'), true);
    assert.equal(isValidOptionalEndpoint('http://insecure.example.com/concepts'), false);
    assert.equal(isValidOptionalEndpoint('not-a-url'), false);
    assert.equal(isValidOptionalEndpoint(''), false);
  });
});
