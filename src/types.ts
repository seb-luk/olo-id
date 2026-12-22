/** The value of a field. */
export type IdValue = string | number;

/** One or more fields that together identify a thing. */
export type Key = readonly [string, ...string[]];

/** The keys of a definition, in order of priority. */
export type Keys = readonly [Key, ...Key[]];

/** The plain id of a definition: all fields of one key, and any fields of the others. */
export type DataOf<K extends Keys> = {
  [I in keyof K]: Readonly<Record<K[I][number], IdValue> & Partial<Record<K[number][number], IdValue>>>;
}[number];

/** An instance of a class that `defineId` creates. */
export interface Id<Data> {
  /** The plain id. */
  readonly data: Data;

  /** Checks if this and another id mean the same thing. */
  isSame(other: Data | Id<Data> | string): boolean;

  /** The text form of the first complete key. */
  toString(): string;

  /** The plain id. */
  toJSON(): Data;
}

/** A class that `defineId` creates. */
export interface IdClass<Data, K> {
  /**
   * The keys of the definition, in order of priority. For code that works with any id class, such as a database that
   * needs an index for each key.
   */
  readonly keys: readonly K[];

  /** Creates an id from an object, a string or an instance. Throws a `TypeError` if no key is complete. */
  new (raw: unknown): Id<Data>;

  /**
   * The plain id from an object, a string or an instance, or `undefined` if no key is complete.
   * Fields that don't belong to a complete key are dropped.
   */
  from(raw: unknown): Data | undefined;

  /**
   * The plain id from its text form, or `undefined` if the text doesn't fit.
   * The key is only needed if several keys have the same number of fields.
   */
  parse(text: string, key?: K): Data | undefined;

  /** The text form of the first complete key. */
  format(id: Data | Id<Data>): string;

  /** Checks if two ids mean the same thing. The first key that is complete on both sides decides. */
  isSame(a: Data | Id<Data> | string, b: Data | Id<Data> | string): boolean;

  /**
   * Checks if a value is a plain id, which needs one complete key. Strings and instances are not plain ids.
   * Fields of other keys are not checked. Use `from` to drop the invalid ones.
   */
  is(value: unknown): value is Data;
}

/**
 * The plain id of a class that `defineId` creates.
 *
 * @example
 * type OloIdData = IdData<typeof OloId>;
 */
export type IdData<Class extends new (raw: never) => { readonly data: unknown }> = InstanceType<Class>['data'];
