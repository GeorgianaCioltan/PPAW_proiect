import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { ValidationError } from '../infrastructure/errors';
import {
  parseBooleanFlag,
  parseNonNegativeNumber,
  parseOptionalNonNegativeNumber,
  parsePositiveInt,
  parseRequiredString,
  parseTurneuStatus
} from '../infrastructure/validation';

describe('Validation helpers', () => {
  it('parsePositiveInt acceptă doar întregi pozitivi stricți', () => {
    assert.equal(parsePositiveInt('42', 'id'), 42);
    assert.equal(parsePositiveInt(7, 'id'), 7);
    assert.throws(() => parsePositiveInt('12abc', 'id'), ValidationError);
    assert.throws(() => parsePositiveInt('abc', 'id'), ValidationError);
    assert.throws(() => parsePositiveInt('0', 'id'), ValidationError);
    assert.throws(() => parsePositiveInt('-5', 'id'), ValidationError);
  });

  it('parseNonNegativeNumber respinge NaN și numere negative', () => {
    assert.equal(parseNonNegativeNumber('0', 'Taxa'), 0);
    assert.equal(parseNonNegativeNumber('49.995', 'Taxa'), 50);
    assert.throws(() => parseNonNegativeNumber('-10', 'Taxa'), ValidationError);
    assert.throws(() => parseNonNegativeNumber('abc', 'Taxa'), ValidationError);
    assert.throws(() => parseNonNegativeNumber('', 'Taxa'), ValidationError);
  });

  it('parseOptionalNonNegativeNumber păstrează null pentru valori goale și 0 pentru "0"', () => {
    assert.equal(parseOptionalNonNegativeNumber('', 'SumaOferita'), null);
    assert.equal(parseOptionalNonNegativeNumber(null, 'SumaOferita'), null);
    assert.equal(parseOptionalNonNegativeNumber('0', 'SumaOferita'), 0);
    assert.throws(() => parseOptionalNonNegativeNumber('abc', 'SumaOferita'), ValidationError);
  });

  it('parseRequiredString și parseTurneuStatus validează strict limitele', () => {
    assert.equal(parseRequiredString('  Turneu Test  ', 'NumeTurneu', 100), 'Turneu Test');
    assert.throws(() => parseRequiredString('   ', 'NumeTurneu', 100), ValidationError);
    assert.equal(parseTurneuStatus(undefined, 'Programat'), 'Programat');
    assert.equal(parseTurneuStatus('Finalizat'), 'Finalizat');
    assert.throws(() => parseTurneuStatus('InvalidStatus'), ValidationError);
  });

  it('parseBooleanFlag interpretează corect valorile din formulare și API', () => {
    assert.equal(parseBooleanFlag(undefined, false), false);
    assert.equal(parseBooleanFlag(undefined, true), true);
    assert.equal(parseBooleanFlag('true', false), true);
    assert.equal(parseBooleanFlag('on', false), true);
    assert.equal(parseBooleanFlag('false', true), false);
    assert.throws(() => parseBooleanFlag('poate', false), ValidationError);
  });
});

describe('MemoryCacheService', () => {
  it('stochează, returnează, șterge după pattern și golește cheile', () => {
    const cache = new MemoryCacheService({ isolated: true, cacheTime: 10 });
    cache.set('turnee_all', [{ Id: 1 }]);
    cache.set('turneu_1', { Id: 1 });
    assert.equal(cache.isSet('turnee_all'), true);
    assert.deepEqual(cache.get('turnee_all'), [{ Id: 1 }]);

    cache.removeByPattern('turnee_');
    assert.equal(cache.isSet('turnee_all'), false);
    assert.equal(cache.isSet('turneu_1'), true);

    cache.clear();
    assert.equal(cache.isSet('turneu_1'), false);
  });

  it('ignoră TTL <= 0 și aplică limita maxEntries', () => {
    const cache = new MemoryCacheService({ isolated: true, cacheTime: 10, maxEntries: 2 });
    cache.set('k1', { v: 1 }, 0);
    assert.equal(cache.isSet('k1'), false);

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.isSet('a'), false);
    assert.equal(cache.isSet('b'), true);
    assert.equal(cache.isSet('c'), true);
  });
});
