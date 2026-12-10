import { ESLint } from 'eslint';
import assert from 'node:assert/strict';
import { join } from 'node:path';

import config from './index.js';

/**
 * @type {import('eslint').ESLint.Options}
 */
const ESLINT_OPTIONS = {
  overrideConfig: [
    ...config,
    {
      settings: {
        'better-tailwindcss': {
          entryPoint: 'node_modules/tailwindcss/index.css',
        },
      },
    },
    {
      files: ['**/*.ts', '**/*.tsx'],
      // The snippets aren't files of a project, so they get a default one:
      languageOptions: {
        parserOptions: {
          project: false,
          projectService: {
            allowDefaultProject: [
              'example.test.ts',
              'example.ts',
              'example.tsx',
            ],
          },
          tsconfigRootDir: join(import.meta.dirname, '..'),
        },
      },
    },
  ],
  overrideConfigFile: true,
};

const eslint = new ESLint(ESLINT_OPTIONS);
const fixingESLint = new ESLint({ ...ESLINT_OPTIONS, fix: true });

/**
 * Returns the messages of one rule for a TypeScript snippet.
 *
 * @param {string} code
 * @param {string} ruleId
 * @param {string} [filePath]
 * @return {Promise<string[]>}
 */
const getMessages = async (code, ruleId, filePath = 'example.ts') => {
  const [result] = await eslint.lintText(code, { filePath });

  return (result?.messages ?? [])
    .filter((message) => {
      return message.ruleId === ruleId || message.fatal;
    })
    .map((message) => {
      return message.message;
    });
};

// Class members are in the order of the conventions:
assert.deepEqual(
  await getMessages(
    [
      'export class Example {',
      '  static count = 0;',
      '  static create(): void {}',
      '  #secret = 1;',
      "  name = '';",
      '  constructor() {}',
      '  #run(): void {}',
      '  get size(): number {',
      '    return this.#secret;',
      '  }',
      '  [compareSymbol](): number {',
      '    return 0;',
      '  }',
      '  [INSPECT_CUSTOM](): string {',
      "    return '';",
      '  }',
      '  *[Symbol.iterator](): Generator<number> {}',
      '  add(): void {}',
      '}',
    ].join('\n'),
    'perfectionist/sort-classes',
  ),
  [],
);

// Symbol-keyed methods come before the other public methods:
assert.deepEqual(
  await getMessages(
    [
      'export class Example {',
      '  add(): void {}',
      '  *[Symbol.iterator](): Generator<number> {}',
      '}',
    ].join('\n'),
    'perfectionist/sort-classes',
  ),
  [
    'Expected "Symbol.iterator" (symbol-methods) to come before "add" (public-methods).',
  ],
);

// A constant that starts with `_` or `$` is a symbol key too:
assert.deepEqual(
  await getMessages(
    [
      'export class Example {',
      '  add(): void {}',
      '  [_INSPECT](): string {',
      "    return '';",
      '  }',
      '}',
    ].join('\n'),
    'perfectionist/sort-classes',
  ),
  [
    'Expected "_INSPECT" (symbol-methods) to come before "add" (public-methods).',
  ],
);

// Imports are sorted like VS Code's `source.organizeImports`: packages, then a
// blank line and relative imports, with side-effect imports sorted in:
assert.deepEqual(
  await getMessages(
    [
      "import { compare } from '@q0/lib';",
      "import { join } from 'node:path';",
      "import type { ReactElement } from 'react';",
      "import 'reflect-metadata';",
      '',
      "import { add } from '../add';",
      "import './styles.css';",
      "import { subtract } from './subtract';",
    ].join('\n'),
    'perfectionist/sort-imports',
  ),
  [],
);

// Only a blank line between packages and relative imports:
assert.deepEqual(
  await getMessages(
    [
      "import { join } from 'node:path';",
      "import { add } from './add';",
      '',
      "import { subtract } from './subtract';",
    ].join('\n'),
    'perfectionist/sort-imports',
  ),
  [
    'Missed spacing between "node:path" and "./add".',
    'Extra spacing between "./add" and "./subtract".',
  ],
);

// Side-effect imports keep their order, since it's the order they run in:
assert.deepEqual(
  await getMessages(
    ["import './reset.css';", "import './app.css';"].join('\n'),
    'perfectionist/sort-imports',
  ),
  [],
);

// A comment on its own line starts a group too, as in `organizeImports`:
assert.deepEqual(
  await getMessages(
    [
      "import { subtract } from './subtract';",
      '// Arithmetic:',
      "import { add } from './add';",
    ].join('\n'),
    'perfectionist/sort-imports',
  ),
  [],
);

// A comment at the end of a line doesn't start a group, as in `organizeImports`:
assert.deepEqual(
  await getMessages(
    [
      "import { subtract } from './subtract'; // Arithmetic",
      "import { add } from './add';",
    ].join('\n'),
    'perfectionist/sort-imports',
  ),
  ['Expected "./add" to come before "./subtract".'],
);

// Comments start groups that are sorted on their own:
assert.deepEqual(
  await getMessages(
    [
      'export const articles = new Set([',
      '  // English:',
      "  'a',",
      "  'the',",
      '  // French:',
      "  'la',",
      "  'une',",
      "  'le',",
      ']);',
    ].join('\n'),
    'perfectionist/sort-sets',
  ),
  ['Expected "le" to come before "une".'],
);

// Named types come first in intersections:
assert.deepEqual(
  await getMessages(
    [
      "export type Style = CSSProperties & { '--size': string };",
      "export type Swapped = { '--size': string } & CSSProperties;",
    ].join('\n'),
    'perfectionist/sort-intersection-types',
  ),
  [
    'Expected "CSSProperties" (named) to come before "{ \'--size\': string }" (unknown).',
  ],
);

// `null` and `undefined` come last in unions:
assert.deepEqual(
  await getMessages(
    [
      'export type Name = number | string | null | undefined;',
      'export type Swapped = null | string;',
    ].join('\n'),
    'perfectionist/sort-union-types',
  ),
  ['Expected "string" (unknown) to come before "null" (nullish).'],
);

// Identifiers don't end in `_`, except constants, e.g. `__DEV__`:
assert.deepEqual(
  await getMessages(
    [
      'export const MAX_COUNT = 1;',
      'export const __DEV__ = true;',
      'export const _private = 2;',
      'export const index_ = 3;',
    ].join('\n'),
    'id-match',
  ),
  [
    String.raw`Identifier 'index_' does not match the pattern '^[$_]$|^[$_]?[_A-Za-z](?:[A-Za-z0-9_]*[A-Za-z0-9])?$|^[$_]*[A-Z][\dA-Z_]*$'.`,
  ],
);

// Placeholders and conventional one-character names are allowed, e.g. cheerio's `$`:
assert.deepEqual(
  await getMessages(
    [
      'export const values = [[1, 2]].map(([x, y]) => {',
      '  return x + y;',
      '});',
      'export const select = ($: (selector: string) => unknown) => {',
      "  return $('a');",
      '};',
      'export const count = (a: number) => {',
      '  return a;',
      '};',
    ].join('\n'),
    'id-length',
  ),
  ["Identifier name 'a' is too short (< 2)."],
);

// Sorting is case-insensitive, like the `robinblomberg` rules:
assert.deepEqual(
  await getMessages(
    'export const value = { apple: 1, Banana: 2, cherry: 3 };',
    'perfectionist/sort-objects',
  ),
  [],
);

// A RegExp match always has an `index`:
assert.deepEqual(
  await getMessages(
    [
      'export const getIndex = (match: RegExpExecArray) => {',
      '  return match.index!;',
      '};',
      'export const getItem = (items: string[], index: number) => {',
      '  return items[index]!;',
      '};',
    ].join('\n'),
    'no-restricted-syntax',
  ),
  ['A RegExp match always has an `index`, so it needs no `!`.'],
);

// Built-ins instead of reimplementations:
assert.deepEqual(
  await getMessages(
    [
      'export const escape = (text: string) => {',
      "  return text.replaceAll(/[.*]/g, '\\\\$&');",
      '};',
    ].join('\n'),
    'no-restricted-syntax',
  ),
  ['Use `RegExp.escape()` instead of escaping by hand.'],
);

assert.deepEqual(
  await getMessages(
    [
      'export const copy = (value: object): unknown => {',
      '  return JSON.parse(JSON.stringify(value));',
      '};',
    ].join('\n'),
    'unicorn/prefer-structured-clone',
  ),
  [
    'Prefer `structuredClone(…)` over `JSON.parse(JSON.stringify(…))` to create a deep clone.',
  ],
);

// Theme values get named utilities, while calculations and runtime values like Base
// UI's are fine:
assert.deepEqual(
  await getMessages(
    [
      'export const Box = () => {',
      '  return <div className="bg-(--color-surface) w-(--anchor-width)" />;',
      '};',
      "export const PADDING = twMerge('p-[calc(var(--spacing-card)+2px)]');",
    ].join('\n'),
    'no-restricted-syntax',
    'example.tsx',
  ),
  [
    'Define the value as a named theme variable, e.g. `--color-surface`, and use its utility, e.g. `bg-surface`.',
  ],
);

// Tests use the real code, and say why when a mock is necessary:
assert.deepEqual(
  await getMessages(
    [
      "import { add } from './add.js';",
      '',
      "describe('add', () => {",
      "  it('should add', () => {",
      '    mock(() => {',
      '      return add(1, 2);',
      '    });',
      "    spyOn(console, 'log');",
      '  });',
      '});',
    ].join('\n'),
    'no-restricted-syntax',
    'example.test.ts',
  ),
  [
    'Test the real code. If a mock or stub is truly necessary, disable this with a reason.',
    'Test the real code. If a mock or stub is truly necessary, disable this with a reason.',
  ],
);

// Constants are in `SNAKE_CASE` and initialisms in capitals, unless a library's
// own spelling differs, e.g. `Cuid2`:
assert.deepEqual(
  await getMessages(
    [
      'export const maxCount = 1;',
      'export const MAX_COUNT = 2;',
      'export const _MIN_COUNT = 0;',
      'export const __DEV__ = true;',
      "export const $_PREFIX = '$';",
      'export const ITEMS = [1];',
      'export const { a, b } = { a: 1, b: 2 };',
      'export const createCuid2 = () => {',
      "  return '';",
      '};',
      "export type UnicodeTr35Symbol = 'G';",
    ].join('\n'),
    '@typescript-eslint/naming-convention',
  ),
  [
    'Variable name `maxCount` must match one of the following formats: UPPER_CASE',
    'Type Alias name `UnicodeTr35Symbol` must not match the RegExp: /(?:Api|Ascii|Ast|Csp|Css|Csv|Dom|Fsrs|Html|Http|Ip|Iso|Json|Otp|Pdf|Rpc|Sql|Sse|Svg|Tr|Ui|Uri|Url|Utf|Uuid|Xml)(?![a-z])/u',
  ],
);

// Abbreviations are written out:
assert.deepEqual(
  await getMessages(
    'export const cfg = { debug: true };',
    'unicorn/prevent-abbreviations',
  ),
  [
    'The variable `cfg` should be named `config`. A more descriptive name will do too.',
  ],
);

// Test values are named for their role, so their names don't need to say what they
// are:
assert.deepEqual(
  await getMessages(
    "export const expected = 'https://example.com/';",
    'robinblomberg/descriptive-value-names',
    'example.test.ts',
  ),
  [],
);

assert.deepEqual(
  await getMessages(
    "export const EXPECTED = 'https://example.com/';",
    'robinblomberg/descriptive-value-names',
  ),
  [
    'Name `EXPECTED` after what it is, ending with `URL`, e.g. `EXPECTED_URL`.',
  ],
);

// The sorting and padding rules agree, so fixing twice changes nothing more:
{
  const code = [
    'export const App = () => {',
    '  useEffect(() => {}, []);',
    '  const handleZ = () => {};',
    '  const [value] = useState(0);',
    '  const handleA = () => handleZ();',
    '  const inputRef = useRef(null);',
    '  return <input onChange={handleA} ref={inputRef} value={value} />;',
    '};',
  ].join('\n');

  const [fixed] = await fixingESLint.lintText(code, {
    filePath: 'example.tsx',
  });

  const [refixed] = await fixingESLint.lintText(fixed?.output ?? '', {
    filePath: 'example.tsx',
  });

  assert.notEqual(fixed?.output, undefined);
  assert.equal(refixed?.output, undefined);
}

// Tailwind classes are written the way that Tailwind's IntelliSense suggests, in
// class names and class functions alike:
assert.deepEqual(
  [
    await getMessages(
      'export const Spacer = () => <div className="start-2 w-0" />;',
      'better-tailwindcss/enforce-canonical-classes',
      'example.tsx',
    ),
    await getMessages(
      "export const SPACER = twMerge('start-2 w-0');",
      'better-tailwindcss/enforce-canonical-classes',
    ),
    await getMessages(
      "export const SPACER = twMerge('translate-y-[3px] w-0');",
      'better-tailwindcss/enforce-canonical-classes',
    ),
  ],
  [
    ['The class: "start-2" can be simplified to "inset-s-2".'],
    ['The class: "start-2" can be simplified to "inset-s-2".'],
    [
      'The class: "translate-y-[3px]" can be simplified to "translate-y-0.75".',
    ],
  ],
);
