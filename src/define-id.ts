import type { DataOf, Id, IdClass, IdValue, Key, Keys } from './types.js';

type Fields = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;

/** An empty string and a number that isn't finite don't identify anything. */
const isPresent = (value: unknown): value is IdValue =>
  typeof value === 'number' ? Number.isFinite(value) : typeof value === 'string' && value !== '';

/** Only own fields count. Otherwise a field named `constructor` would always have a value. */
const getField = (fields: Fields, name: string): unknown => (Object.hasOwn(fields, name) ? fields[name] : undefined);

const isSeparator = (text: string): boolean => text.length === 1 && text.charCodeAt(0) < 128 && !/[a-z\d%]/i.test(text);

/**
 * Creates a class for ids with the given keys. The first key has the highest priority.
 *
 * The static methods work on plain ids, the instance methods on the id of the instance.
 *
 * @example
 * class OloId extends defineId({ keys: [['id'], ['universe', 'name']] }) {}
 *
 * OloId.from('lotr/sam'); // { universe: 'lotr', name: 'sam' }
 * new OloId({ universe: 'lotr', name: 'sam' }).isSame('lotr/sam'); // true
 */
export function defineId<const K extends Keys>(definition: {
  readonly keys: K;
  /** One ASCII character that is not a letter, a digit or `%`. The default is `/`. */
  readonly separator?: string;
}): IdClass<DataOf<K>, K[number]> {
  type Data = DataOf<K>;

  const { separator = '/' } = definition;
  // A copy, because everybody can read it, and a change would change how ids compare.
  const keys: readonly Key[] = Object.freeze(definition.keys.map((key) => Object.freeze([...key]) as unknown as Key));

  if (keys.length === 0 || keys.some((key) => key.length === 0)) {
    throw new TypeError('An id needs at least one key, and every key needs at least one field.');
  }
  if (!isSeparator(separator)) {
    throw new TypeError(`The separator "${separator}" is not one ASCII character other than a letter, a digit or %.`);
  }

  // A single value needs no separator, so its text stays as it is.
  const isSingleValue = keys.length === 1 && keys[0].length === 1;
  const separatorCode = `%${separator.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`;
  const codes = new RegExp(`%25|${separatorCode}`, 'gi');

  const encode = (value: string): string =>
    isSingleValue ? value : value.replaceAll('%', '%25').replaceAll(separator, separatorCode);

  // One pass, so that the `%` from `%25` isn't read as the start of another code.
  const decode = (text: string): string =>
    isSingleValue ? text : text.replace(codes, (code) => (code === '%25' ? '%' : separator));

  const getCompleteKeys = (fields: Fields): readonly Key[] =>
    keys.filter((key) => key.every((name) => isPresent(getField(fields, name))));

  const parse = (text: string, key?: Key): Data | undefined => {
    const parts = isSingleValue ? [text] : text.split(separator);
    const matches = (key ? [key] : keys).filter(({ length }) => length === parts.length);
    if (matches.length !== 1 || parts.includes('')) {
      return undefined;
    }
    return Object.fromEntries(matches[0].map((name, index) => [name, decode(parts[index])])) as Data;
  };

  const from = (raw: unknown): Data | undefined => {
    if (raw instanceof DefinedId) {
      return raw.data;
    }
    if (typeof raw === 'string') {
      return parse(raw);
    }
    if (!isObject(raw)) {
      return undefined;
    }
    const names = getCompleteKeys(raw).flat();
    return names.length > 0 ? (Object.fromEntries(names.map((name) => [name, raw[name]])) as Data) : undefined;
  };

  const format = (id: Data | Id<Data>): string => {
    const fields = toData(id) as Fields;
    const key = getCompleteKeys(fields)[0];
    return key.map((name) => encode(String(fields[name]))).join(separator);
  };

  const isSame = (a: Data | Id<Data> | string, b: Data | Id<Data> | string): boolean => {
    const first: Fields | undefined = from(a);
    const second: Fields | undefined = from(b);
    if (!first || !second) {
      return false;
    }
    const secondKeys = getCompleteKeys(second);
    const key = getCompleteKeys(first).find((candidate) => secondKeys.includes(candidate));
    return key?.every((name) => String(first[name]) === String(second[name])) ?? false;
  };

  const is = (value: unknown): value is Data =>
    isObject(value) && !(value instanceof DefinedId) && getCompleteKeys(value).length > 0;

  /** `from` for input that has to be an id. */
  const toData = (raw: unknown): Data => {
    const data = from(raw);
    if (!data) {
      const names = keys.map((key) => key.join(' + ')).join(', or ');
      throw new TypeError(`The id is incomplete or can't be read. It needs ${names}.`);
    }
    return data;
  };

  class DefinedId implements Id<Data> {
    static readonly keys = keys as readonly K[number][];
    static readonly from = from;
    static readonly parse = parse;
    static readonly format = format;
    static readonly isSame = isSame;
    static readonly is = is;

    readonly data: Data;

    constructor(raw: unknown) {
      this.data = toData(raw);
    }

    isSame(other: Data | Id<Data> | string): boolean {
      return isSame(this, other);
    }

    toString(): string {
      return format(this);
    }

    toJSON(): Data {
      return this.data;
    }
  }

  return DefinedId;
}
