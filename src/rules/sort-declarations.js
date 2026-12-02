import {
  compareNames,
  getDeclaration,
  getDeclarationRuns,
  getLoadTimeDependencies,
  GROUP_NAMES,
  GROUPS,
} from './module-declarations.js';
import { getExpectedOrder, reorderStatements } from './reorder-statements.js';

/**
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  create: (context) => {
    const { sourceCode } = context;

    /**
     * Checks the runs of consecutive local function definitions in a block. Other
     * local declarations keep their order, since it can matter when they run.
     *
     * @param {any} block
     */
    const checkLocalFunctions = (block) => {
      for (const declarations of getLocalFunctionRuns(block.body)) {
        const expected = declarations.toSorted((first, second) => {
          return compareNames(first.name, second.name);
        });

        reportMisplaced(declarations, expected, 'misplacedLocalFunction');
      }
    };

    /**
     * Reports the first declaration that isn't in its expected place, with a fix
     * that moves every declaration of the run, with its comments, into place.
     *
     * @param {Declaration[]} declarations
     * @param {Declaration[]} expected
     * @param {'misplaced' | 'misplacedLocalFunction'} messageId
     */
    const reportMisplaced = (declarations, expected, messageId) => {
      const index = expected.findIndex((declaration, position) => {
        return declaration !== declarations[position];
      });

      const misplaced = expected[index];
      const displaced = declarations[index];

      if (!misplaced || !displaced) {
        return;
      }

      context.report({
        data: {
          displaced: displaced.name,
          displacedGroup: GROUP_NAMES[displaced.group] ?? '',
          misplaced: misplaced.name,
          misplacedGroup: GROUP_NAMES[misplaced.group] ?? '',
        },
        fix: (fixer) => {
          const groups = new Map(
            declarations.map((declaration) => {
              return [declaration.statement, declaration.group];
            }),
          );

          // Groups are separated by a blank line:
          return reorderStatements(
            fixer,
            sourceCode,
            declarations.map((declaration) => {
              return declaration.statement;
            }),
            expected.map((declaration) => {
              return declaration.statement;
            }),
            (previous, statement) => {
              return groups.get(previous) !== groups.get(statement);
            },
          );
        },
        messageId,
        node: misplaced.statement,
      });
    };

    return {
      BlockStatement: checkLocalFunctions,
      'Program:exit': (/** @type {any} */ program) => {
        for (const declarations of getDeclarationRuns(program.body)) {
          const dependencies = getLoadTimeDependencies(
            sourceCode,
            declarations,
          );

          reportMisplaced(
            declarations,
            getExpectedOrder(declarations, dependencies, (first, second) => {
              return (
                first.group - second.group ||
                compareNames(first.name, second.name)
              );
            }),
            'misplaced',
          );
        }
      },
      StaticBlock: checkLocalFunctions,
    };
  },
  meta: {
    docs: {
      description:
        'Sort top-level declarations by group (types, constants, variables, classes, functions), then alphabetically with capitalized names last, ignoring `export`, and consecutive local function definitions by name too.',
    },
    fixable: 'code',
    messages: {
      misplaced:
        'Expected {{misplacedGroup}} `{{misplaced}}` before {{displacedGroup}} `{{displaced}}`. Sort declarations by group (types, constants, variables, classes, functions), then alphabetically with capitalized names last, ignoring `export`. Only a declaration that another one uses while the module loads may come out of order, since it must come first.',
      misplacedLocalFunction:
        'Expected local function `{{misplaced}}` before `{{displaced}}`. Sort consecutive local function definitions alphabetically, with capitalized names last. Other local declarations keep the order they need to run in.',
    },
    schema: [],
    type: 'suggestion',
  },
};

/**
 * @typedef {import('./module-declarations.js').Declaration} Declaration
 */

/**
 * Returns the runs of consecutive local function definitions in a block, e.g.
 * `const add = () => {}`, which other statements separate.
 *
 * @param {any[]} statements
 * @return {Declaration[][]}
 */
const getLocalFunctionRuns = (statements) => {
  /** @type {Declaration[][]} */
  const runs = [[]];

  for (const statement of statements) {
    const declaration = getDeclaration(statement);

    if (declaration?.group === GROUPS.function) {
      runs.at(-1)?.push(declaration);
    } else {
      runs.push([]);
    }
  }

  return runs.filter((declarations) => {
    return declarations.length > 1;
  });
};

export default rule;
