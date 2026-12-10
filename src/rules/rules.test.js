import typescriptEslintParser from '@typescript-eslint/parser';
import { RuleTester } from 'eslint';

import commentStyle from './comment-style.js';
import descriptiveValueNames from './descriptive-value-names.js';
import paddingLines from './padding-lines.js';
import preferArrowFunctions from './prefer-arrow-functions.js';
import sortComponentStatements from './sort-component-statements.js';
import sortDeclarations from './sort-declarations.js';
import sortTests from './sort-tests.js';
import testImportsSource from './test-imports-source.js';

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: typescriptEslintParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
    sourceType: 'module',
  },
});

ruleTester.run('comment-style', commentStyle, {
  invalid: [
    {
      code: '// Adds one.\nconst value = 1;',
      errors: [{ messageId: 'missingColon' }],
    },
    {
      code: '/** Adds one. */\nconst value = 1;',
      errors: [{ messageId: 'singleLineBlock' }],
    },
    {
      code: '// Adds one:\nconst add = (value: number) => {\n  return value + 1;\n};',
      errors: [{ messageId: 'functionNeedsJSDoc' }],
    },
    {
      code: `// ${'a'.repeat(83)}:\nconst value = 1;`,
      errors: [{ messageId: 'tooLong' }],
    },
    {
      code: `// eslint-disable-next-line no-var -- ${'a'.repeat(60)}\nvar value = 1;`,
      errors: [{ messageId: 'tooLong' }],
    },
    {
      code: '// --- Types ---\n\ntype A = 1;',
      errors: [{ messageId: 'sectionDivider' }],
    },
    {
      code: '// Calls run() first:\nrun();',
      errors: [
        { data: { name: 'run()' }, messageId: 'identifierWithoutBackticks' },
      ],
    },
    {
      code: '/**\n * Uses items.at() and `ok()`.\n */\nconst value = 1;',
      errors: [
        {
          column: 9,
          data: { name: 'items.at()' },
          line: 2,
          messageId: 'identifierWithoutBackticks',
        },
      ],
    },
  ],
  valid: [
    '// Adds one:\nconst value = 1;',
    // A comment that isn't attached to the code below:
    '// Values\n\nconst value = 1;',
    '// @ts-expect-error - The reason.\n// More about the reason.\nconst value = 1;',
    "// 'rule': 'warn',\nconst value = 1;",
    'const value = /** @type {any} */ (1);',
    'const element = <div>{/* A comment */}</div>;',
    'add(/* isFinal */ true);',
    "const THEME = {\n  // Extra components:\n  badge: () => {\n    return '';\n  },\n};",
    '// TODO: Remove this\nconst value = 1;',
    `/**\n * @example\n * \`\`\`ts\n * ${'a'.repeat(90)}\n * \`\`\`\n */\nconst value = 1;`,
    '/**\n * Adds one.\n */\nconst add = (value: number) => {\n  return value + 1;\n};',
    `// ${'a'.repeat(81)}:\nconst value = 1;`,
    // A long directive wraps as a block comment, and a reason as more lines:
    `/* eslint-disable-next-line no-var -- ${'a'.repeat(40)}\n   ${'a'.repeat(40)} */\nvar value = 1;`,
    `// @ts-expect-error - ${'a'.repeat(60)}\n// ${'a'.repeat(60)}\nconst value = 1;`,
    '// Calls `run()` first:\nrun();',
    '// Turns -> into an arrow:\nrun();',
    '/**\n * @example\n * ```ts\n * run();\n * ```\n */\nconst value = 1;',
  ],
});

ruleTester.run('descriptive-value-names', descriptiveValueNames, {
  invalid: [
    {
      code: 'const POINT = /^Point\\((\\S+) (\\S+)\\)$/;',
      errors: [
        {
          data: { name: 'POINT', suggestion: 'POINT_REGEXP' },
          messageId: 'regExpName',
        },
      ],
    },
    {
      code: "const pattern = new RegExp('a+');",
      errors: [
        {
          data: { name: 'pattern', suggestion: 'patternRegExp' },
          messageId: 'regExpName',
        },
      ],
    },
    {
      code: "const pattern = RegExp('a+');",
      errors: [
        {
          data: { name: 'pattern', suggestion: 'patternRegExp' },
          messageId: 'regExpName',
        },
      ],
    },
    {
      code: "const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';",
      errors: [
        {
          data: { name: 'WIKIDATA_API', suggestion: 'WIKIDATA_API_URL' },
          messageId: 'urlName',
        },
      ],
    },
    {
      code: 'const endpoint = `http://localhost:${port}/`;',
      errors: [
        {
          data: { name: 'endpoint', suggestion: 'endpointURL' },
          messageId: 'urlName',
        },
      ],
    },
  ],
  valid: [
    'const POINT_REGEXP = /^Point/;',
    'const pointRegExp = /^Point/;',
    'const regExp = /a/;',
    'const regExp2 = /a/;',
    "const WIKIDATA_API_URL = 'https://www.wikidata.org/w/api.php';",
    "const apiURL = 'https://example.com/';",
    "const fallbackURL2 = 'https://example.com/';",
    'const url = `https://${host}/`;',
    // Standard names for URLs:
    "const href = 'https://example.com/a';",
    "const origin = 'https://example.com';",
    "const SCHEMA_URI = 'https://json-schema.org/draft/2020-12/schema';",
    "const SITE_ORIGIN = 'https://example.com';",
    // Not a URL on its own:
    "const COMMONS_HOST = 'commons.wikimedia.org';",
    "const message = 'https://example.com is down';",
    'const message = `https://${host} returned ${status}`;',
    // Destructuring names come from the source:
    'const { pattern } = /a/;',
  ],
});

ruleTester.run('padding-lines', paddingLines, {
  invalid: [
    {
      code: 'setUp();\nif (value) {\n  run();\n} else {\n  stop();\n}\ntearDown();',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 7, messageId: 'missingBlankLine' },
      ],
      output:
        'setUp();\n\nif (value) {\n  run();\n} else {\n  stop();\n}\n\ntearDown();',
    },
    {
      code: 'const MAX = 1;\nconst add = (value: number) => {};',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'const MAX = 1;\n\nconst add = (value: number) => {};',
    },
    {
      code: 'export type Point = { x: number };\ninterface Size { width: number }\ntype Value = number;',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 3, messageId: 'missingBlankLine' },
      ],
      output:
        'export type Point = { x: number };\n\ninterface Size { width: number }\n\ntype Value = number;',
    },
    {
      code: 'const run = () => {\n  type Value = number;\n  enum Mode { A }\n};',
      errors: [{ line: 3, messageId: 'missingBlankLine' }],
      output: 'const run = () => {\n  type Value = number;\n\n  enum Mode { A }\n};',
    },
    {
      code: 'export const MAX = 1;\nconst MID = 0.5;\nexport let count = 0;\nexport declare function run(): void;\nexport declare function stop(): void;',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 3, messageId: 'missingBlankLine' },
        { line: 4, messageId: 'missingBlankLine' },
        { line: 5, messageId: 'missingBlankLine' },
      ],
      output:
        'export const MAX = 1;\n\nconst MID = 0.5;\n\nexport let count = 0;\n\nexport declare function run(): void;\n\nexport declare function stop(): void;',
    },
    {
      code: "export type Id = string;\nexport type { Value } from 'a';",
      errors: [{ line: 2, messageId: 'missingBlankLine' }],
      output: "export type Id = string;\n\nexport type { Value } from 'a';",
    },
    {
      code: "declare module 'a' {\n  export const a: string;\n  export function b(): void;\n}",
      errors: [{ line: 3, messageId: 'missingBlankLine' }],
      output:
        "declare module 'a' {\n  export const a: string;\n\n  export function b(): void;\n}",
    },
    {
      code: 'const MAX = 1;\nconst add = function () {} as () => void;',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'const MAX = 1;\n\nconst add = function () {} as () => void;',
    },
    {
      code: 'const MAX = 1;\nexport function add() {}',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'const MAX = 1;\n\nexport function add() {}',
    },
    {
      code: 'const run = () => {\n  const value = 1;\n  return value;\n};',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'const run = () => {\n  const value = 1;\n\n  return value;\n};',
    },
    {
      code: 'const run = () => {\n  check();\n  throw new Error();\n};',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'const run = () => {\n  check();\n\n  throw new Error();\n};',
    },
    {
      code: 'const MAX = 1;\nconst options = {\n  max: MAX,\n};\nrun(options);',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 5, messageId: 'missingBlankLine' },
      ],
      output:
        'const MAX = 1;\n\nconst options = {\n  max: MAX,\n};\n\nrun(options);',
    },
    {
      code: 'setUp();\n// Then run:\nrun();',
      errors: [{ line: 2, messageId: 'missingBlankLine' }],
      output: 'setUp();\n\n// Then run:\nrun();',
    },
    {
      // The blank line goes above the comment that belongs to the statement:
      code: 'setUp(); // Prepares\n// Runs twice:\nfor (const value of values) {}',
      errors: [{ line: 2, messageId: 'missingBlankLine' }],
      output:
        'setUp(); // Prepares\n\n// Runs twice:\nfor (const value of values) {}',
    },
    {
      code: 'do {\n  run();\n} while (value);\nrun();',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'do {\n  run();\n} while (value);\n\nrun();',
    },
    {
      code: "switch (value) {\n  case 'a':\n    run();\n    return;\n}",
      errors: [{ messageId: 'missingBlankLine' }],
      output: "switch (value) {\n  case 'a':\n    run();\n\n    return;\n}",
    },
    {
      code: "switch (value) {\n  case 'a': {\n    return 1;\n  }\n\n  case 'b': {\n    return 2;\n  }\n}",
      errors: [{ line: 6, messageId: 'unexpectedBlankLineBetweenCases' }],
      output:
        "switch (value) {\n  case 'a': {\n    return 1;\n  }\n  case 'b': {\n    return 2;\n  }\n}",
    },
    {
      // The comment after a case on its last line stays with it:
      code: "switch (value) {\n  case 'a':\n    return 1; // First\n\n\n  // Second:\n  case 'b':\n    return 2;\n}",
      errors: [{ line: 6, messageId: 'unexpectedBlankLineBetweenCases' }],
      output:
        "switch (value) {\n  case 'a':\n    return 1; // First\n  // Second:\n  case 'b':\n    return 2;\n}",
    },
    {
      code: "switch (value) {\n  case 'a':\n    run();\n    // Note\n\n  case 'b':\n    return 2;\n}",
      errors: [{ line: 6, messageId: 'unexpectedBlankLineBetweenCases' }],
      output:
        "switch (value) {\n  case 'a':\n    run();\n    // Note\n  case 'b':\n    return 2;\n}",
    },
    {
      code: "switch (value) {\n  case 'a':\n    run();\n\n  // Second:\n\n  case 'b':\n    return 2;\n}",
      errors: [
        { line: 5, messageId: 'unexpectedBlankLineBetweenCases' },
        { line: 7, messageId: 'unexpectedBlankLineBetweenCases' },
      ],
      output:
        "switch (value) {\n  case 'a':\n    run();\n  // Second:\n  case 'b':\n    return 2;\n}",
    },
    {
      code: "switch (value) {\n  case 'a':\n\n  case 'b':\n    return 2;\n}",
      errors: [{ line: 4, messageId: 'unexpectedBlankLineBetweenCases' }],
      output: "switch (value) {\n  case 'a':\n  case 'b':\n    return 2;\n}",
    },
    {
      code: "switch (value) {\n  case 'a': {\n    return 1;\n  }\n\n  default: {\n    return 2;\n  }\n}",
      errors: [{ line: 6, messageId: 'unexpectedBlankLineBetweenCases' }],
      output:
        "switch (value) {\n  case 'a': {\n    return 1;\n  }\n  default: {\n    return 2;\n  }\n}",
    },
    {
      code: "switch (value) {\r\n  case 'a':\r\n    run();\r\n\r\n  case 'b':\r\n    return 2;\r\n}",
      errors: [{ line: 5, messageId: 'unexpectedBlankLineBetweenCases' }],
      output:
        "switch (value) {\r\n  case 'a':\r\n    run();\r\n  case 'b':\r\n    return 2;\r\n}",
    },
    {
      code: 'run(); while (value) {}',
      errors: [{ messageId: 'missingBlankLine' }],
      output: 'run();\n\n while (value) {}',
    },
    {
      code: 'const run = () => {\n  setUp();\n\n\n  tearDown();\n};',
      errors: [{ line: 5, messageId: 'unexpectedBlankLine' }],
      output: 'const run = () => {\n  setUp();\n  tearDown();\n};',
    },
    {
      code: 'const MAX = 1;\n\nconst MIN = 0;',
      errors: [{ messageId: 'unexpectedBlankLine' }],
      output: 'const MAX = 1;\nconst MIN = 0;',
    },
    {
      code: 'setUp(); // Prepares\n\nrun();',
      errors: [{ messageId: 'unexpectedBlankLine' }],
      output: 'setUp(); // Prepares\nrun();',
    },
    {
      code: 'setUp();\r\n\r\nrun();',
      errors: [{ messageId: 'unexpectedBlankLine' }],
      output: 'setUp();\r\nrun();',
    },
    {
      // A blank line separates the comment, so it doesn't describe a group:
      code: '// cspell:ignore setUp\n\nsetUp();\n\nrun();',
      errors: [{ line: 5, messageId: 'unexpectedBlankLine' }],
      output: '// cspell:ignore setUp\n\nsetUp();\nrun();',
    },
    {
      // Only the blank line that ends the commented group stays:
      code: '// First:\nsetUp();\n\nrun();\n\nstop();',
      errors: [{ line: 6, messageId: 'unexpectedBlankLine' }],
      output: '// First:\nsetUp();\n\nrun();\nstop();',
    },
    {
      code: 'type Value = number;\nconst MAX = 1;\nlet count = 0;',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 3, messageId: 'missingBlankLine' },
      ],
      output: 'type Value = number;\n\nconst MAX = 1;\n\nlet count = 0;',
    },
    {
      code: "import a from 'a';\nrun(a);",
      errors: [{ messageId: 'missingBlankLine' }],
      output: "import a from 'a';\n\nrun(a);",
    },
    {
      code: 'const meta = {};\nexport default meta;\ntype Story = typeof meta;',
      errors: [
        { line: 2, messageId: 'missingBlankLine' },
        { line: 3, messageId: 'missingBlankLine' },
      ],
      output:
        'const meta = {};\n\nexport default meta;\n\ntype Story = typeof meta;',
    },
    {
      code: '// The most:\nconst MAX = 1;\nconst MIN = 0;',
      errors: [{ line: 3, messageId: 'missingBlankLine' }],
      output: '// The most:\nconst MAX = 1;\n\nconst MIN = 0;',
    },
    {
      code: 'const App = () => {\n  const inputRef = useRef(null);\n  const [value] = useState(0);\n\n  const [other] = useState(1);\n};',
      errors: [
        { line: 3, messageId: 'missingBlankLine' },
        { line: 5, messageId: 'unexpectedBlankLine' },
      ],
      output:
        'const App = () => {\n  const inputRef = useRef(null);\n\n  const [value] = useState(0);\n  const [other] = useState(1);\n};',
    },
    {
      code: 'const run = () => {\n  const value = 1;\n  use(value);\n  let count = 0;\n};',
      errors: [
        { line: 3, messageId: 'missingBlankLine' },
        { line: 4, messageId: 'missingBlankLine' },
      ],
      output:
        'const run = () => {\n  const value = 1;\n\n  use(value);\n\n  let count = 0;\n};',
    },
    {
      code: 'const run = async () => {\n  run();\n  expect(a).toBe(1);\n  await expect(b).rejects.toThrow();\n  stop();\n};',
      errors: [
        { line: 3, messageId: 'missingBlankLine' },
        { line: 5, messageId: 'missingBlankLine' },
      ],
      output:
        'const run = async () => {\n  run();\n\n  expect(a).toBe(1);\n  await expect(b).rejects.toThrow();\n\n  stop();\n};',
    },
    {
      code: "'use client';\nrun();",
      errors: [{ messageId: 'missingBlankLine' }],
      output: "'use client';\n\nrun();",
    },
  ],
  valid: [
    'setUp();\n\nif (value) {\n  run();\n} else if (other) {\n  stop();\n}\n\ntearDown();',
    'const run = () => {\n  const max = 1;\n  let count = 0;\n\n  use(count);\n};',
    // The blank lines between imports start separately sorted groups:
    "import a from 'a';\n\nimport b from './b';",
    "'use client';\n'use strict';",
    // The blank line ends what the comment describes:
    'const run = () => {\n  // No-op changes:\n  items.push();\n  items.unshift();\n\n  items.push(1);\n};',
    '/**\n * The most.\n */\nconst MAX = 1;\n\nconst MIN = 0;',
    '/** @type {number[]} */\nconst values = [];\nconst other = values;',
    '// eslint-disable-next-line no-var\nvar value = 1;\nvar other = value;',
    'const run = () => {\n  return 1;\n};',
    'const run = () => {\n  // First:\n  setUp();\n};',
    "switch (value) {\n  case 'a':\n    return 1;\n}",
    "switch (value) {\n  case 'a':\n  case 'b': {\n    return 1;\n  }\n  default: {\n    return 2;\n  }\n}",
    'setUp();\n\n// First line\n// Second line\nrun();',
    'setUp(); // Prepares\nrun();',
    'const value = /** @type {number} */ (input);\nconst other = value;',
    "import {\n  a,\n  b,\n} from 'a';\n// @ts-expect-error - No types:\nimport c from 'c';\nexport {\n  d,\n  e,\n} from 'd';",
    'export function add(value: number): number;\nexport function add(value: string): string;\nexport function add(value: any) {\n  return value;\n}',
    'const options = {\n  // Extra:\n  max: 1,\n};',
    'type Value = number;\n\nenum Mode { A }',
    "export * from 'a';\nexport { b } from 'b';\n\nexport { c };\nexport { d };",
    'export const MAX = 1;\n\nexport const MIN = 0;',
    'export declare function add(value: number): number;\nexport declare function add(value: string): string;',
  ],
});

ruleTester.run('prefer-arrow-functions', preferArrowFunctions, {
  invalid: [
    {
      code: 'export async function add(value: number): Promise<number> {\n  return value + 1;\n}',
      errors: [{ messageId: 'preferArrowFunction' }],
      output:
        'export const add = async (value: number): Promise<number> => {\n  return value + 1;\n};',
    },
    {
      code: 'function identity<T>(value: T): T {\n  return value;\n}',
      errors: [{ messageId: 'preferArrowFunction' }],
      filename: 'identity.tsx',
      output: 'const identity = <T,>(value: T): T => {\n  return value;\n};',
    },
    {
      // Only used lazily, so it doesn't need hoisting:
      code: 'const HANDLERS = { add: () => add(1) };\nfunction add(value: number): number {\n  return value + 1;\n}',
      errors: [{ messageId: 'preferArrowFunction' }],
      output:
        'const HANDLERS = { add: () => add(1) };\nconst add = (value: number): number => {\n  return value + 1;\n};',
    },
    {
      code: 'const add = function (value: number) {\n  return value + 1;\n};',
      errors: [{ messageId: 'preferArrowFunction' }],
    },
    {
      // Only used in a type, which doesn't run:
      code: 'type Add = typeof add;\nfunction add(value: number): number {\n  return value + 1;\n}',
      errors: [{ messageId: 'preferArrowFunction' }],
      output:
        'type Add = typeof add;\nconst add = (value: number): number => {\n  return value + 1;\n};',
    },
  ],
  valid: [
    'function* range() {\n  yield 1;\n}',
    'function getThis() {\n  return this;\n}',
    'function add(value: number): number;\nfunction add(value: string): string;\nfunction add(value: any) {\n  return value;\n}',
    // Nested functions that run before their declarations, directly or not:
    'const run = () => {\n  outer();\n  function outer() {\n    inner();\n  }\n  function inner() {}\n};',
    // Used while the module loads, before its declaration:
    'const VALUE = add(1);\nfunction add(value: number): number {\n  return value + 1;\n}',
    // Used in a callback, which can run while the module loads:
    'const VALUES = [1].map((value) => add(value));\nfunction add(value: number): number {\n  return value + 1;\n}',
    // Used through another function that runs while the module loads:
    'const VALUE = double(1);\nfunction double(value: number): number {\n  return add(value) * 2;\n}\nfunction add(value: number): number {\n  return value + 1;\n}',
  ],
});

ruleTester.run('sort-component-statements', sortComponentStatements, {
  invalid: [
    {
      code: 'const App = () => {\n  const [value] = useState(0);\n  const inputRef = useRef(null);\n  return null;\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const App = () => {\n  const inputRef = useRef(null);\n\n  const [value] = useState(0);\n  return null;\n};',
    },
    {
      code: 'const App = (props: Props) => {\n  const [value] = useState(0);\n  const { title } = props;\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const App = (props: Props) => {\n  const { title } = props;\n\n  const [value] = useState(0);\n};',
    },
    {
      code: 'const useCount = () => {\n  const total = sum(values);\n  const theme = useTheme();\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const useCount = () => {\n  const theme = useTheme();\n\n  const total = sum(values);\n};',
    },
    {
      code: 'const App = () => {\n  useEffect(() => {}, []);\n  const handleClick = useCallback(() => {}, []);\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const App = () => {\n  const handleClick = useCallback(() => {}, []);\n\n  useEffect(() => {}, []);\n};',
    },
    {
      // The function only uses the state when it's called, after rendering:
      code: 'function App() {\n  const handleClick = () => setValue(1);\n  const [value, setValue] = useState(0);\n}',
      errors: [{ messageId: 'misplaced' }],
      output:
        'function App() {\n  const [value, setValue] = useState(0);\n\n  const handleClick = () => setValue(1);\n}',
    },
    {
      code: 'const Item = memo(forwardRef(() => {\n  const [value] = useState(0);\n  const boxRef = useRef(null);\n}));',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const Item = memo(forwardRef(() => {\n  const boxRef = useRef(null);\n\n  const [value] = useState(0);\n}));',
    },
    {
      code: 'const Input = forwardRef((props, ref) => {\n  const [value] = React.useState(0);\n  const boxRef = React.useRef(null);\n});',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const Input = forwardRef((props, ref) => {\n  const boxRef = React.useRef(null);\n\n  const [value] = React.useState(0);\n});',
    },
  ],
  valid: [
    'const App = () => {\n  const theme = useTheme();\n\n  const inputRef = useRef(null);\n\n  const [value] = useState(0);\n\n  const total = useMemo(() => value * 2, [value]);\n\n  const handleClick = () => {};\n\n  useEffect(() => {}, []);\n\n  return null;\n};',
    // The derived value comes right before the state that uses it while rendering:
    'const App = () => {\n  const [count] = useState(0);\n  const total = sum(values);\n  const [selected] = useState(() => total);\n};',
    // Effects, also those of custom hooks, keep their order:
    'const App = () => {\n  useEffect(() => {}, []);\n  const value = useStore();\n};',
    // A custom hook keeps its order with effects, even inside an expression:
    'const App = () => {\n  useEffect(() => {}, []);\n  const theme = useTheme() ?? DEFAULT_THEME;\n};',
    // Callbacks of constants aren't components:
    'const VALUES = list.map(() => {\n  const double = () => {};\n  const offset = 1;\n});',
    'const DEFAULTS = (() => {\n  const build = () => {};\n  const base = 1;\n})();',
    // Other statements separate the runs that are sorted:
    'const App = () => {\n  const [value] = useState(0);\n  let count = 0;\n  const inputRef = useRef(null);\n};',
    // Only components and hooks are sorted:
    'const run = () => {\n  const [value] = useState(0);\n  const inputRef = useRef(null);\n};',
  ],
});

ruleTester.run('sort-declarations', sortDeclarations, {
  invalid: [
    {
      code: 'const run = () => {\n  const b = () => {};\n  const a = () => {};\n};',
      errors: [{ messageId: 'misplacedLocalFunction' }],
      output:
        'const run = () => {\n  const a = () => {};\n  const b = () => {};\n};',
    },
    {
      code: 'const run = () => {\n  const Item = () => {};\n  const handleClick = () => {};\n};',
      errors: [{ messageId: 'misplacedLocalFunction' }],
      output:
        'const run = () => {\n  const handleClick = () => {};\n  const Item = () => {};\n};',
    },
    {
      // Capitalized names come after other names, e.g. components after helpers:
      code: 'export const App = () => {};\nconst createCardState = () => {};',
      errors: [{ messageId: 'misplaced' }],
      output: 'const createCardState = () => {};\nexport const App = () => {};',
    },
    {
      code: 'const add = () => {};\nconst _reset = () => {};',
      errors: [{ messageId: 'misplaced' }],
      output: 'const _reset = () => {};\nconst add = () => {};',
    },
    {
      // A constant can start with `_` or `$`:
      code: 'let count = 0;\n\nconst _MAX = 1;',
      errors: [{ messageId: 'misplaced' }],
      output: 'const _MAX = 1;\n\nlet count = 0;',
    },
    {
      code: 'let Store = 1;\nlet count = 0;',
      errors: [{ messageId: 'misplaced' }],
      output: 'let count = 0;\nlet Store = 1;',
    },
    {
      // Classes come before functions:
      code: 'const add = () => {};\n\nclass Item {}',
      errors: [{ messageId: 'misplaced' }],
      output: 'class Item {}\n\nconst add = () => {};',
    },
    {
      // A function moves above a class that uses it while the module loads:
      code: 'class Item {\n  static {\n    register(this);\n  }\n}\n\nconst register = (value: unknown) => {};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const register = (value: unknown) => {};\n\nclass Item {\n  static {\n    register(this);\n  }\n}',
    },
    {
      code: 'class Item extends createBase() {}\n\nconst createBase = () => {\n  return class {};\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const createBase = () => {\n  return class {};\n};\n\nclass Item extends createBase() {}',
    },
    {
      code: "class Item {\n  [getKey()]() {}\n}\n\nconst getKey = () => {\n  return 'key';\n};",
      errors: [{ messageId: 'misplaced' }],
      output:
        "const getKey = () => {\n  return 'key';\n};\n\nclass Item {\n  [getKey()]() {}\n}",
    },
    {
      code: '@register\nclass Item {}\n\nconst register = (value: unknown) => {};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const register = (value: unknown) => {};\n\n@register\nclass Item {}',
    },
    {
      code: 'class Item {\n  @log\n  run() {}\n}\n\nconst log = (value: unknown) => {};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const log = (value: unknown) => {};\n\nclass Item {\n  @log\n  run() {}\n}',
    },
    {
      code: 'export const b = () => {};\nconst a = () => {};',
      errors: [{ messageId: 'misplaced' }],
      output: 'const a = () => {};\nexport const b = () => {};',
    },
    {
      code: 'const run = () => {};\n\nconst MAX = 1;',
      errors: [{ messageId: 'misplaced' }],
      output: 'const MAX = 1;\n\nconst run = () => {};',
    },
    {
      code: 'const B = 1; // Why B\nconst A = 2; // Why A',
      errors: [{ messageId: 'misplaced' }],
      output: 'const A = 2; // Why A\nconst B = 1; // Why B',
    },
    {
      // A function declaration moves above a constant that uses it while the module
      // loads, so that it doesn't need hoisting:
      code: 'const VALUE = add(1);\n\nfunction add(value: number): number {\n  return value + 1;\n}',
      errors: [{ messageId: 'misplaced' }],
      output:
        'function add(value: number): number {\n  return value + 1;\n}\n\nconst VALUE = add(1);',
    },
    {
      // `Z` is used while `A_VALUE` loads, through `getValue()`:
      code: 'const Z = 1;\nconst A_VALUE = getValue();\n\nconst getValue = (): number => {\n  return Z;\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const Z = 1;\n\nconst getValue = (): number => {\n  return Z;\n};\n\nconst A_VALUE = getValue();',
    },
    {
      // `f()` is used while `A` loads, through `x`, so both come right before `A`:
      code: 'const A = x + 1;\nconst B = 2;\n\nlet other = 0;\n\nconst x = f();\n\nconst f = () => {\n  return 1;\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const f = () => {\n  return 1;\n};\n\nconst x = f();\n\nconst A = x + 1;\nconst B = 2;\n\nlet other = 0;',
    },
    {
      // Only what `B` uses moves, so `C` stays below `B`:
      code: 'const C = 1;\nconst B = format();\n\nconst format = () => {\n  return 1;\n};',
      errors: [{ messageId: 'misplaced' }],
      output:
        'const format = () => {\n  return 1;\n};\n\nconst B = format();\nconst C = 1;',
    },
    {
      code: 'type B = 1;\n\n/**\n * The first.\n */\ntype A = 2;',
      errors: [{ messageId: 'misplaced' }],
      output: '/**\n * The first.\n */\ntype A = 2;\n\ntype B = 1;',
    },
  ],
  valid: [
    'type A = 1;\n\nconst MAX = 1;\n\nlet count = 0;\n\nclass Item {}\n\nconst add = () => {};',
    // A function stays above a class that uses it while the module loads:
    'const add = () => {\n  return 1;\n};\n\nclass Item {\n  static VALUE = add();\n}',
    'export const a = () => {};\nconst b = () => {};\nexport const c = () => {};',
    'const createCardState = () => {};\nexport const App = () => {};\nconst Card = () => {};',
    // Names that start with `_` or `$` come first, and aren't capitalized:
    'type _TypeC = 1;\ntype TypeA = 1;\ntype TypeB = 1;\n\nconst _VARIABLE_K = 1;\nconst VARIABLE_I = 1;\nconst VARIABLE_J = 1;\n\nconst _ = 1;\nconst _variableF = 1;\nconst _variableG = 1;\nconst $ = 1;\nconst $variableE = 1;\nconst variableC = 1;\nconst variableD = 1;\n\nconst _VariableA = () => {};\nconst VariableA = () => {};',
    'const _App = () => {};\nconst add = () => {};\nconst App = () => {};',
    // A function before a constant that uses it while the module loads:
    'const add = () => {\n  return 1;\n};\n\nconst VALUE = add();',
    // `style()` is used while `defaultTheme` loads, so it comes first:
    'const style = () => {\n  return 1;\n};\n\nexport const defaultTheme = style();\n\nconst render = () => {};',
    // `SURFACES` is used while `COLORS` loads:
    'const SURFACES = 1;\nconst COLORS = SURFACES + 1;',
    // A callback can run while the module loads, so what it uses comes first:
    'const format = (value: number) => {\n  return value;\n};\n\nconst VALUES = [1].map((value) => format(value));',
    // Declarations that use each other, one of them lazily, keep the usual order:
    'const makeA = () => {\n  return { b: () => B };\n};\nconst makeB = () => {\n  return { a: () => A };\n};\n\nconst A = makeA();\nconst B = makeB();',
    // A function that's only used lazily stays with the functions:
    'const HANDLERS = { add: () => add(1) };\n\nconst add = () => {};',
    // A class stays above a constant that uses it while the module loads:
    'class Item {}\n\nconst ITEM = new Item();',
    // Types don't run, so they don't change the order:
    'type Theme = ReturnType<typeof createTheme>;\n\nconst createTheme = () => {\n  return 1;\n};',
    'class A {\n  b?: B;\n}\nclass B {}',
    // Other local declarations keep the order that they run in:
    'const run = () => {\n  const startedAt = now();\n  const result = work();\n};',
    // Local functions are only sorted within a run of consecutive ones:
    'const run = () => {\n  const b = () => {};\n  setUp();\n  const a = () => {};\n};',
  ],
});

ruleTester.run('sort-tests', sortTests, {
  invalid: [
    {
      code: "describe('a', () => {\n  it('should b', () => {});\n  it('should a', () => {});\n});",
      errors: [{ messageId: 'unsorted' }],
      output:
        "describe('a', () => {\n  it('should a', () => {});\n  it('should b', () => {});\n});",
    },
    {
      // Capitalized titles come last:
      code: "describe('App', () => {});\ndescribe('createCardState', () => {});",
      errors: [{ messageId: 'unsorted' }],
      output:
        "describe('createCardState', () => {});\ndescribe('App', () => {});",
    },
    {
      // Sorts the whole run at once, even past the first misplaced test:
      code: "it('c', () => {});\nit('a', () => {});\nit('b', () => {});",
      errors: [{ messageId: 'unsorted' }],
      output: "it('a', () => {});\nit('b', () => {});\nit('c', () => {});",
    },
    {
      // Moves the tests with their comments and keeps the blank lines:
      code: "describe('a', () => {\n  it('should b', () => {\n    run();\n  }); // Trailing b\n\n  // Leading a:\n  it('should a', () => {\n    run();\n  });\n});",
      errors: [{ messageId: 'unsorted' }],
      output:
        "describe('a', () => {\n  // Leading a:\n  it('should a', () => {\n    run();\n  });\n\n  it('should b', () => {\n    run();\n  }); // Trailing b\n});",
    },
    {
      // Leaves comments on the line of the code before the run in place:
      code: "describe('a', () => { // Header\n  it('should b', () => {});\n  it('should a', () => {});\n});",
      errors: [{ messageId: 'unsorted' }],
      output:
        "describe('a', () => { // Header\n  it('should a', () => {});\n  it('should b', () => {});\n});",
    },
    {
      code: "beforeEach(() => {}); // Setup\nit('b', () => {});\nit('a', () => {});",
      errors: [{ messageId: 'unsorted' }],
      output:
        "beforeEach(() => {}); // Setup\nit('a', () => {});\nit('b', () => {});",
    },
    {
      // Only sorts the tests between other statements:
      code: "it('b', () => {});\nit('a', () => {});\nconst value = 1;\nit('d', () => {});\nit('c', () => {});",
      errors: [{ messageId: 'unsorted' }, { messageId: 'unsorted' }],
      output:
        "it('a', () => {});\nit('b', () => {});\nconst value = 1;\nit('c', () => {});\nit('d', () => {});",
    },
    {
      // Sorts the parents first, and `eslint --fix` sorts their tests in a later
      // pass, since the fixes overlap:
      code: "describe('b', () => {\n  it('should b', () => {});\n  it('should a', () => {});\n});\n\ndescribe('a', () => {});",
      errors: [{ messageId: 'unsorted' }, { messageId: 'unsorted' }],
      output:
        "describe('a', () => {});\n\ndescribe('b', () => {\n  it('should b', () => {});\n  it('should a', () => {});\n});",
    },
  ],
  valid: [
    "describe('a', () => {\n  it('should a', () => {});\n  it('should b', () => {});\n});",
    "describe('b', () => {});\nconst value = 1;\ndescribe('a', () => {});",
    "describe('createCardState', () => {});\ndescribe('App', () => {});",
  ],
});

ruleTester.run('test-imports-source', testImportsSource, {
  invalid: [
    {
      code: "describe('add', () => {});",
      errors: [{ messageId: 'missingSourceImport' }],
    },
    {
      code: "import { setUp } from './add.test.js';",
      errors: [{ messageId: 'missingSourceImport' }],
    },
  ],
  valid: [
    "import { add } from './add.js';",
    "import { add } from '../add';",
    // A test of types, e.g. with `expectTypeOf()`:
    "import type { Add } from './add.js';",
    "const { add } = await import('./add.js');",
  ],
});
