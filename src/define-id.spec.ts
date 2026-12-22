import { describe, expect, expectTypeOf, it } from 'vitest';
import { defineId, type Id, type IdClass, type IdData, type IdValue } from './index.js';

class OloId extends defineId({ keys: [['id'], ['universe', 'name']] }) {}
type OloIdData = IdData<typeof OloId>;

class PhraseId extends defineId({ keys: [['type', 'domain', 'locale']], separator: '_' }) {}
class UserId extends defineId({ keys: [['id'], ['email']] }) {}
class PageId extends defineId({ keys: [['url']] }) {}

const sam = { universe: 'lotr', name: 'sam' };

describe('defineId', () => {
  it('rejects a definition without keys or with an empty key', () => {
    // @ts-expect-error There has to be a key.
    expect(() => defineId({ keys: [] })).toThrow(TypeError);
    // @ts-expect-error A key has to have a field.
    expect(() => defineId({ keys: [['id'], []] })).toThrow(TypeError);
  });

  it.each(['', '//', 'a', 'Z', '0', '%', 'ü', '–', '😀'])('rejects the separator "%s"', (separator) => {
    expect(() => defineId({ keys: [['a', 'b']], separator })).toThrow(TypeError);
  });

  it('tells its keys, in order of priority', () => {
    expect(OloId.keys).toEqual([['id'], ['universe', 'name']]);
    expect(PageId.keys).toEqual([['url']]);
    expectTypeOf(OloId.keys).toEqualTypeOf<readonly (readonly ['id'] | readonly ['universe', 'name'])[]>();
  });

  it("can't be changed through its keys", () => {
    const keys: [[string], [string, string]] = [['id'], ['universe', 'name']];
    class Other extends defineId({ keys }) {}
    keys[1][1] = 'title';
    expect(Other.keys).toEqual([['id'], ['universe', 'name']]);
    expect(Other.from(sam)).toEqual(sam);
    expect(Object.isFrozen(Other.keys)).toBe(true);
    expect(Other.keys.every((key) => Object.isFrozen(key))).toBe(true);
  });

  it('keeps definitions apart', () => {
    class Other extends defineId({ keys: [['name']] }) {}

    expect(Other.from({ id: 1, ...sam })).toEqual({ name: 'sam' });
    expect(OloId.from({ id: 1, ...sam })).toEqual({ id: 1, ...sam });
  });

  it('does not accept an instance of another definition', () => {
    class Other extends defineId({ keys: [['id']] }) {}

    expect(OloId.from(new Other({ id: 1 }))).toBeUndefined();
    expect(OloId.isSame({ id: 1 }, new Other({ id: 1 }))).toBe(false);
  });
});

describe('from', () => {
  it('reads objects, strings and instances', () => {
    expect(OloId.from(sam)).toEqual(sam);
    expect(OloId.from('lotr/sam')).toEqual(sam);
    expect(OloId.from(new OloId(sam))).toEqual(sam);
  });

  it('drops fields that do not belong to a complete key', () => {
    expect(OloId.from({ ...sam, title: 'Sam' })).toEqual(sam);
    expect(OloId.from({ id: 1, universe: 'lotr' })).toEqual({ id: 1 });
  });

  it('keeps 0', () => {
    expect(OloId.from({ id: 0 })).toEqual({ id: 0 });
  });

  it.each([undefined, null, '', Number.NaN, Number.POSITIVE_INFINITY, true, {}, ['a']])(
    'treats %s as missing',
    (id) => {
      expect(OloId.from({ id })).toBeUndefined();
      expect(OloId.from({ id, ...sam })).toEqual(sam);
    },
  );

  it.each([undefined, null, 1, true, '', [], {}, { universe: 'lotr' }])('returns undefined for %s', (raw) => {
    expect(OloId.from(raw)).toBeUndefined();
  });

  it('ignores inherited fields', () => {
    class Odd extends defineId({ keys: [['constructor']] }) {}

    expect(Odd.from({})).toBeUndefined();
    expect(OloId.from(Object.create({ id: 1 }))).toBeUndefined();
  });

  it('does not return the object it was given', () => {
    expect(OloId.from(sam)).not.toBe(sam);
  });
});

describe('parse and format', () => {
  it('use the first complete key', () => {
    expect(OloId.format({ id: 1, ...sam })).toBe('1');
    expect(OloId.format(sam)).toBe('lotr/sam');
    expect(OloId.format(new OloId(sam))).toBe('lotr/sam');
  });

  it('use the separator of the definition', () => {
    const id = { type: 'term', domain: 'common', locale: 'de-DE' };

    expect(PhraseId.format(id)).toBe('term_common_de-DE');
    expect(PhraseId.parse('term_common_de-DE')).toEqual(id);
  });

  it('encode the separator and % inside values', () => {
    expect(OloId.format({ universe: 'a/b', name: 'c' })).toBe('a%2Fb/c');
    expect(OloId.format({ universe: 'a', name: 'b/c' })).toBe('a/b%2Fc');
    expect(OloId.format({ id: '100%' })).toBe('100%25');
  });

  it.each(['/', '_', '-', '.', '$', '^', '\\', '|', ' ', '\t'])(
    'restore every value with the separator "%s"',
    (separator) => {
      class Pair extends defineId({ keys: [['a', 'b']], separator }) {}
      const code = `%${separator.charCodeAt(0).toString(16).padStart(2, '0')}`;

      for (const value of [
        separator,
        '%',
        code,
        code.toUpperCase(),
        `%25${code}`,
        '%2525',
        `x${separator}${separator}y`,
      ]) {
        const id = { a: value, b: 'ü 😀' };
        expect(Pair.parse(Pair.format(id))).toEqual(id);
      }
    },
  );

  it('decode lower case codes, and leave other codes as they are', () => {
    expect(OloId.parse('a%2fb/c%20d')).toEqual({ universe: 'a/b', name: 'c%20d' });
  });

  it('turn numbers into strings', () => {
    expect(OloId.parse(OloId.format({ id: 1 }))).toEqual({ id: '1' });
  });

  it.each(['', '/', 'a/', '/b', 'a/b/c'])('cannot read "%s"', (text) => {
    expect(OloId.parse(text)).toBeUndefined();
  });

  it('need the key if several keys have the same length', () => {
    expect(UserId.parse('a@b.c')).toBeUndefined();
    expect(UserId.from('a@b.c')).toBeUndefined();
    expect(UserId.parse('a@b.c', ['email'])).toEqual({ email: 'a@b.c' });
  });

  it('cannot read a text that does not fit the given key', () => {
    expect(OloId.parse('lotr/sam', ['id'])).toBeUndefined();
  });

  it('leave the text as it is if there is only one field', () => {
    const url = 'https://example.com/a%2Fb?c=%25';

    expect(PageId.parse(url)).toEqual({ url });
    expect(PageId.format({ url })).toBe(url);
    expect(PageId.parse('')).toBeUndefined();
  });

  it('format rejects an id without a complete key', () => {
    expect(() => OloId.format({ universe: 'lotr', name: '' })).toThrow(TypeError);
  });
});

describe('isSame', () => {
  it('compares plain ids, strings and instances', () => {
    expect(OloId.isSame(sam, 'lotr/sam')).toBe(true);
    expect(OloId.isSame(new OloId(sam), sam)).toBe(true);
    expect(OloId.isSame(sam, 'lotr/frodo')).toBe(false);
  });

  it('lets the first key that is complete on both sides decide', () => {
    expect(OloId.isSame({ id: 1, ...sam }, { id: 2, ...sam })).toBe(false);
    expect(OloId.isSame({ id: 1, ...sam }, { id: 1, universe: 'lotr', name: 'frodo' })).toBe(true);
    expect(OloId.isSame({ id: 1, ...sam }, sam)).toBe(true);
  });

  it('is not transitive, and the text forms can differ', () => {
    const first = { id: 1, ...sam };
    const second = { id: 2, ...sam };

    expect(OloId.isSame(first, sam)).toBe(true);
    expect(OloId.isSame(sam, second)).toBe(true);
    expect(OloId.isSame(first, second)).toBe(false);
    expect(OloId.format(first)).not.toBe(OloId.format(sam));
  });

  it('is false if no key is complete on both sides', () => {
    expect(OloId.isSame({ id: 1 }, sam)).toBe(false);
    expect(OloId.isSame({ id: '' }, { id: '' })).toBe(false);
    expect(OloId.isSame('', '')).toBe(false);
  });

  it('compares values by their text', () => {
    expect(OloId.isSame({ id: 1 }, { id: '1' })).toBe(true);
    expect(OloId.isSame({ id: 1 }, '1')).toBe(true);
    expect(OloId.isSame({ id: 'a' }, { id: 'A' })).toBe(false);
  });
});

describe('is', () => {
  it('accepts plain ids, also with other fields', () => {
    expect(OloId.is({ id: 1 })).toBe(true);
    expect(OloId.is({ ...sam, title: 'Sam' })).toBe(true);
    expect(OloId.is({ ...sam, id: undefined })).toBe(true);
  });

  it.each([undefined, null, 'lotr/sam', 1, {}, { universe: 'lotr' }, { id: '' }])('rejects %s', (value) => {
    expect(OloId.is(value)).toBe(false);
  });

  it('rejects instances', () => {
    expect(OloId.is(new OloId(sam))).toBe(false);
  });

  it('ignores invalid fields of other keys', () => {
    expect(OloId.is({ ...sam, id: null })).toBe(true);
    expect(OloId.is({ id: 1, universe: {} })).toBe(true);
  });
});

describe('instances', () => {
  it('have the plain id and the tools', () => {
    const id = new OloId({ ...sam, title: 'Sam' });

    expect(id).toBeInstanceOf(OloId);
    expect(id.data).toEqual(sam);
    expect(id.isSame('lotr/sam')).toBe(true);
    expect(`${id}`).toBe('lotr/sam');
  });

  it('survive JSON as plain data', () => {
    const id = new OloId({ id: 1, ...sam });

    expect(JSON.parse(JSON.stringify(id))).toEqual(id.data);
    expect(new OloId(id.toJSON()).data).toEqual(id.data);
  });

  it('cannot be created without a complete key', () => {
    expect(() => new OloId({ universe: 'lotr' })).toThrow(
      new TypeError("The id is incomplete or can't be read. It needs id, or universe + name."),
    );
    expect(() => new OloId('a/b/c')).toThrow(TypeError);
  });

  it('can have more tools', () => {
    class LinkedId extends defineId({ keys: [['universe', 'name']] }) {
      get path(): string {
        return `/wiki/${this}`;
      }
    }

    expect(new LinkedId(sam).path).toBe('/wiki/lotr/sam');
  });
});

it('static methods work without the class', () => {
  const { from, parse, format, isSame, is } = OloId;

  expect(['lotr/sam'].map(from)).toEqual([sam]);
  expect([sam].map(format)).toEqual(['lotr/sam']);
  expect([sam, {}].filter(is)).toEqual([sam]);
  expect(parse('lotr/sam')).toEqual(sam);
  expect(isSame(sam, sam)).toBe(true);
});

// These specs check types only. A wrong type fails the typecheck target, not the test run.
describe('types', () => {
  it('IdData needs one complete key', () => {
    expectTypeOf<{ id: number }>().toExtend<OloIdData>();
    expectTypeOf<{ universe: string; name: string }>().toExtend<OloIdData>();
    expectTypeOf<{ id: string; universe: string }>().toExtend<OloIdData>();
    expectTypeOf<{ universe: string }>().not.toExtend<OloIdData>();
    expectTypeOf<{ id: null }>().not.toExtend<OloIdData>();
  });

  it('optional fields can be read without narrowing', () => {
    expectTypeOf<OloIdData['id']>().toEqualTypeOf<IdValue | undefined>();
    expectTypeOf<IdData<typeof PageId>['url']>().toEqualTypeOf<IdValue>();
  });

  it('IdData is read-only', () => {
    const { data } = new PageId('a');
    // @ts-expect-error Data isn't changed in place.
    data.url = 'b';
  });

  it('a subclass keeps its types', () => {
    expectTypeOf(OloId).toExtend<IdClass<OloIdData, readonly ['id'] | readonly ['universe', 'name']>>();
    expectTypeOf<OloId>().toExtend<Id<OloIdData>>();
    expectTypeOf(OloId.from).returns.toEqualTypeOf<OloIdData | undefined>();
  });

  it('parse accepts only keys of the definition', () => {
    // @ts-expect-error `name` alone is not a key.
    OloId.parse('sam', ['name']);
    // @ts-expect-error `map` would pass the index as the key.
    ['1'].map(OloId.parse);
  });
});
