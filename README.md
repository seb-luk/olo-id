# olo-id

Define what identifies a thing, and compare, parse and format such ids. It has no dependencies and runs in Node and the browser.

> [!NOTE]
> This repository is a public distribution mirror of `olo-id`. Core development takes place in a private monorepo; commits here correspond to tagged releases and verified syncs.

## Installation

```sh
npm install olo-id
```

The package is ESM only.

## Define an id

A thing can often be identified in more than one way, for example by an `id`, or by a `universe` and a `name` together. Each of these ways is a key. List them in order of priority:

```ts
import { defineId, type IdData } from 'olo-id';

export class OloId extends defineId({
  keys: [['id'], ['universe', 'name']],
  separator: '/', // the default
}) {}

export type OloIdData = IdData<typeof OloId>;
```

The separator is used in the text form. It is one ASCII character that is not a letter, a digit or `%`.

Values are strings or numbers. `undefined`, `null`, `''`, `NaN` and infinite numbers count as missing.

## Use it without an instance

The static methods work on plain objects:

```ts
OloId.from({ universe: 'lotr', name: 'sam', title: 'Sam' }); // { universe: 'lotr', name: 'sam' }
OloId.from('lotr/sam'); // { universe: 'lotr', name: 'sam' }
OloId.from({ universe: 'lotr' }); // undefined

OloId.isSame({ universe: 'lotr', name: 'sam' }, 'lotr/sam'); // true
OloId.format({ universe: 'lotr', name: 'sam' }); // 'lotr/sam'
```

| Method | Result |
| --- | --- |
| `from(raw)` | The plain id from an object, a string or an instance, or `undefined` if no key is complete. Other fields are dropped. |
| `parse(text, key?)` | The plain id from its text form, or `undefined` |
| `format(id)` | The text form of the first complete key |
| `isSame(a, b)` | Whether two ids mean the same thing. Takes plain ids, instances and strings. |
| `is(value)` | Type guard for plain ids. One complete key is enough, and the fields of other keys are not checked. |

`OloId.keys` returns the keys of the definition, `[['id'], ['universe', 'name']]`. Code that works with any id class can use it, for example to create an index for each key in a database.

## Use an instance

```ts
const id = new OloId('lotr/sam');

id.data; // { universe: 'lotr', name: 'sam' }
id.isSame({ universe: 'lotr', name: 'sam' }); // true
`${id}`; // 'lotr/sam'
JSON.stringify(id); // '{"universe":"lotr","name":"sam"}'
```

The constructor accepts the same input as `from`, but throws a `TypeError` if no key is complete.

## Compare ids

The first key that is complete on both sides decides:

```ts
const a = { id: 1, universe: 'lotr', name: 'sam' };

OloId.isSame(a, { id: 2, universe: 'lotr', name: 'sam' }); // false, the ids differ
OloId.isSame(a, { universe: 'lotr', name: 'sam' }); // true, only the second key is on both sides
OloId.isSame(a, { id: '1' }); // true, values compare by their text
```

If no key is complete on both sides, the ids are not the same.

Two ids that are the same can have different text forms, because `format` uses the first complete key of each. Compare with `isSame`, not with the text.

## Text form

`parse` reverses `format`, but numbers become strings. The separator and `%` are encoded inside values:

```ts
OloId.format({ universe: 'a/b', name: 'c' }); // 'a%2Fb/c'
```

The number of parts decides which key a text belongs to. If several keys have the same number of fields, name the key:

```ts
class UserId extends defineId({ keys: [['id'], ['email']] }) {}

UserId.parse('sam@example.com'); // undefined
UserId.parse('sam@example.com', ['email']); // { email: 'sam@example.com' }
```

An id with a single key of one field uses the text as it is, so it can be a URL:

```ts
class PageId extends defineId({ keys: [['url']] }) {}

PageId.from('https://example.com/a'); // { url: 'https://example.com/a' }
```

## Moving from 0.1 to 0.2

| 0.1 | 0.2 |
| --- | --- |
| `OloId`, `OloIdSet` | A class from `defineId` |
| `OloIdSyntax` and the syntaxes registered with it | The `keys` and the `separator` of the class |
| `'UNDEFINED'` for a missing value | The key is incomplete and never matches |
| Two ids are the same if any syntax matches | The first key that is complete on both sides decides |
| `OloIdSet.toString()` joins all ids | `format` and `toString` use the first complete key |
| Values are joined as they are | The separator and `%` are encoded inside values |
| `OloUri` | `IdData` |
| `OloIdentifier`, `OloDataClass`, `IdentifiableEntity` | Removed |
| `OloDescriptor`, `OloReference`, `OloResource` and their types | Removed |

## Development

```sh
npm install
npm test
npm run typecheck
npm run build
```
