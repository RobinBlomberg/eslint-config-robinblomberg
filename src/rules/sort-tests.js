import { compareNames } from './module-declarations.js';
import { reorderStatements } from './reorder-statements.js';

const TEST_FUNCTION_NAMES = new Set(['describe', 'it', 'test']);

/**
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  create: (context) => {
    /**
     * Reports the first test that comes before a title it should follow, with a
     * fix that sorts the whole run, moving each test with its comments.
     *
     * @param {{ statement: any; title: string }[]} tests
     */
    const checkRun = (tests) => {
      const sortedTests = tests.toSorted((first, second) => {
        return compareNames(first.title, second.title);
      });

      for (const [index, test] of tests.entries()) {
        const previous = tests[index - 1];

        if (previous && compareNames(previous.title, test.title) > 0) {
          context.report({
            data: { previous: previous.title, title: test.title },
            fix: (fixer) => {
              return reorderStatements(
                fixer,
                context.sourceCode,
                tests.map(({ statement }) => {
                  return statement;
                }),
                sortedTests.map(({ statement }) => {
                  return statement;
                }),
              );
            },
            messageId: 'unsorted',
            node: test.statement,
          });

          break;
        }
      }
    };

    const checkStatements = (/** @type {any[]} */ statements) => {
      /** @type {{ statement: any; title: string }[]} */
      let run = [];

      for (const statement of statements) {
        const title = getTestTitle(statement);

        if (title === undefined) {
          checkRun(run);
          run = [];
        } else {
          run.push({ statement, title });
        }
      }

      checkRun(run);
    };

    return {
      BlockStatement: (/** @type {any} */ node) => {
        checkStatements(node.body);
      },
      Program: (/** @type {any} */ node) => {
        checkStatements(node.body);
      },
    };
  },
  meta: {
    docs: {
      description:
        'Sort sibling `describe()`, `it()` and `test()` blocks alphabetically by title, with capitalized titles last.',
    },
    fixable: 'code',
    messages: {
      unsorted:
        'Sort tests alphabetically, with capitalized titles last: "{{title}}" should come before "{{previous}}".',
    },
    schema: [],
    type: 'suggestion',
  },
};

/**
 * Returns the title of a `describe()`, `it()` or `test()` call statement, including
 * e.g. `it.skip()`, or `undefined` for other statements and dynamic titles.
 *
 * @param {any} statement
 * @return {string | undefined}
 */
const getTestTitle = (statement) => {
  const call =
    statement.type === 'ExpressionStatement' ? statement.expression : undefined;

  if (call?.type !== 'CallExpression') {
    return undefined;
  }

  const { callee } = call;

  const name =
    callee.type === 'MemberExpression' ? callee.object.name : callee.name;

  if (!TEST_FUNCTION_NAMES.has(name)) {
    return undefined;
  }

  const [title] = call.arguments;

  if (title?.type === 'Literal' && typeof title.value === 'string') {
    return title.value;
  }

  if (title?.type === 'TemplateLiteral' && title.expressions.length === 0) {
    return title.quasis[0]?.value.cooked ?? undefined;
  }

  return undefined;
};

export default rule;
