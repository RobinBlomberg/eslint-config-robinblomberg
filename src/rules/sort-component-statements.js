import {
  COMPONENT_GROUP_NAMES,
  COMPONENT_GROUPS,
  getComponentBody,
  getComponentStatement,
  getParameterNames,
  hasEffects,
} from './component-statements.js';
import { getLoadTimeDependencies } from './module-declarations.js';
import { getExpectedOrder, reorderStatements } from './reorder-statements.js';

/**
 * @import { ComponentStatement } from './component-statements.js'
 */

/**
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  create: (context) => {
    const { sourceCode } = context;

    /**
     * Checks the runs of statements in the body of a component or hook.
     *
     * @param {any} node
     */
    const checkFunction = (node) => {
      const body = getComponentBody(node);

      if (!body) {
        return;
      }

      const parameterNames = getParameterNames(node);

      for (const run of getRuns(body, parameterNames)) {
        const dependencies = getLoadTimeDependencies(sourceCode, run, {
          getVariables: (componentStatement) => {
            return sourceCode.getDeclaredVariables(componentStatement.node);
          },
          isCallable: (componentStatement) => {
            return componentStatement.group === COMPONENT_GROUPS.function;
          },
        });

        // Effects, also those of custom hooks, run in the order they are called:
        const effectfulStatements = run.filter(hasEffects);

        for (const [index, componentStatement] of effectfulStatements.entries()) {
          for (const earlier of effectfulStatements.slice(0, index)) {
            dependencies.get(componentStatement)?.add(earlier);
          }
        }

        const expected = getExpectedOrder(run, dependencies, (first, second) => {
          return first.group - second.group;
        });

        reportMisplaced(run, expected);
      }
    };

    /**
     * Reports the first statement that isn't in its expected place, with a fix that
     * moves every statement of the run, with its comments, into place.
     *
     * @param {ComponentStatement[]} run
     * @param {ComponentStatement[]} expected
     */
    const reportMisplaced = (run, expected) => {
      const index = expected.findIndex((componentStatement, position) => {
        return componentStatement !== run[position];
      });

      const misplaced = expected[index];
      const displaced = run[index];

      if (!misplaced || !displaced) {
        return;
      }

      context.report({
        data: {
          displaced: displaced.name,
          displacedGroup: COMPONENT_GROUP_NAMES[displaced.group] ?? '',
          misplaced: misplaced.name,
          misplacedGroup: COMPONENT_GROUP_NAMES[misplaced.group] ?? '',
        },
        fix: (fixer) => {
          const groups = new Map(
            run.map((componentStatement) => {
              return [componentStatement.statement, componentStatement.group];
            }),
          );

          // Groups are separated by a blank line:
          return reorderStatements(
            fixer,
            sourceCode,
            run.map((componentStatement) => {
              return componentStatement.statement;
            }),
            expected.map((componentStatement) => {
              return componentStatement.statement;
            }),
            (previous, statement) => {
              return groups.get(previous) !== groups.get(statement);
            },
          );
        },
        messageId: 'misplaced',
        node: misplaced.statement,
      });
    };

    return {
      'ArrowFunctionExpression, FunctionDeclaration, FunctionExpression':
        checkFunction,
    };
  },
  meta: {
    docs: {
      description:
        'Sort the statements of components and hooks by group: inputs (props and hooks that read, e.g. `useContext()` and custom hooks), refs, state, derived values (e.g. `useMemo()`), functions (e.g. `useCallback()`), effects, then rendering. A statement still comes after what it uses while rendering, and effects keep their order.',
    },
    fixable: 'code',
    messages: {
      misplaced:
        'Expected {{misplacedGroup}} `{{misplaced}}` before {{displacedGroup}} `{{displaced}}`. Sort the statements of components and hooks by group: inputs, refs, state, derived values, functions, effects, then rendering. Only a statement that another one uses while rendering may come out of order, since it must come first.',
    },
    schema: [],
    type: 'suggestion',
  },
};

/**
 * Returns the runs of consecutive statements of a component or hook that have a
 * group, which other statements, e.g. conditions, separate.
 *
 * @param {any[]} body
 * @param {Set<string>} parameterNames
 * @return {ComponentStatement[][]}
 */
const getRuns = (body, parameterNames) => {
  /** @type {ComponentStatement[][]} */
  const runs = [[]];

  for (const statement of body) {
    const componentStatement = getComponentStatement(statement, parameterNames);

    if (componentStatement) {
      runs.at(-1)?.push(componentStatement);
    } else {
      runs.push([]);
    }
  }

  return runs.filter((run) => {
    return run.length > 1;
  });
};

export default rule;
