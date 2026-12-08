import {
  getComponentBody,
  getComponentStatement,
  getParameterNames,
} from './component-statements.js';
import { getDeclaration } from './module-declarations.js';

const ABOVE_ONLY_TYPES = new Set(['ReturnStatement', 'ThrowStatement']);

const DECLARATION_TYPES = new Set([
  'ClassDeclaration',
  'FunctionDeclaration',
  'TSDeclareFunction',
  'TSEnumDeclaration',
  'TSInterfaceDeclaration',
  'TSModuleDeclaration',
  'TSTypeAliasDeclaration',
  'VariableDeclaration',
]);

/**
 * Matches the text of a comment that doesn't describe the code below it, e.g. a
 * directive or a type annotation.
 */
const NON_DESCRIPTIVE_COMMENT_REGEXP =
  /^[\s*]*(?:@satisfies\b|@ts-|@type\b|cspell:|eslint-|prettier-ignore)/;

const PADDED_TYPES = new Set([
  'ClassDeclaration',
  'DoWhileStatement',
  'ExportDefaultDeclaration',
  'ForInStatement',
  'ForOfStatement',
  'ForStatement',
  'FunctionDeclaration',
  'IfStatement',
  'SwitchStatement',
  'TryStatement',
  'TSExportAssignment',
  'WhileStatement',
]);

const TYPE_DECLARATION_TYPES = new Set([
  'TSEnumDeclaration',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
]);

/**
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  create: (context) => {
    const { sourceCode } = context;

    /**
     * Checks that no blank line separates the cases of a `switch`.
     *
     * @param {any[]} cases
     */
    const checkCases = (cases) => {
      for (const [index, previous] of cases.slice(0, -1).entries()) {
        const { previousEnd } = getGap(previous);
        const nextCase = cases[index + 1];

        // Comments between the cases must not be separated by blank lines either:
        const tokens = [
          previousEnd,
          ...sourceCode.getTokensBetween(previousEnd, nextCase, {
            includeComments: true,
          }),
          sourceCode.getFirstToken(nextCase),
        ];

        for (const [tokenIndex, next] of tokens.slice(1).entries()) {
          const before = tokens[tokenIndex];

          if (next.loc.start.line - before.loc.end.line < 2) {
            continue;
          }

          reportBlankLine(before, next, 'unexpectedBlankLineBetweenCases');
        }
      }
    };

    /**
     * Checks that a blank line separates each pair of statements that needs one,
     * and that one is above each comment on its own line between statements.
     *
     * @param {any[]} statements
     * @param {(statement: any) => number | undefined} [getGroup] Returns the group
     * of a statement, e.g. of a top-level declaration, which needs a blank line
     * between it and statements of other groups.
     */
    const checkStatements = (statements, getGroup = () => {return undefined}) => {
      for (const [index, statement] of statements.entries()) {
        const previous = statements[index - 1];

        // Imports and re-exports stay in one block, even with comments between:
        if (
          !previous ||
          (isImportOrReExport(previous) && isImportOrReExport(statement))
        ) {
          continue;
        }

        const { lineGap, next, previousEnd } = getGap(previous);
        const isComment = next.type === 'Block' || next.type === 'Line';

        // A comment above a declaration would seem to describe the next one too:
        const isRequired =
          isComment ||
          needsBlankLine(previous, statement, getGroup) ||
          (hasCommentAbove(previous) &&
            isDeclaration(previous) &&
            isDeclaration(statement) &&
            !isOverloadOf(previous, statement));

        if (
          lineGap >= 2 &&
          !isRequired &&
          !endsCommentedGroup(statements, index - 1)
        ) {
          reportBlankLine(previousEnd, next, 'unexpectedBlankLine');
        } else if (lineGap < 2 && isRequired) {
          context.report({
            fix: (fixer) => {
              return fixer.insertTextAfter(
                previousEnd,
                '\n'.repeat(2 - lineGap),
              );
            },
            loc: next.loc,
            messageId: 'missingBlankLine',
          });
        }
      }
    };

    /**
     * Returns whether a statement ends a group of statements without blank lines
     * between them that starts with a comment above it. The blank line after the
     * group stays, since it ends what the comment describes.
     *
     * @param {any[]} statements
     * @param {number} index
     * @return {boolean}
     */
    const endsCommentedGroup = (statements, index) => {
      for (let groupIndex = index; groupIndex >= 0; groupIndex--) {
        if (hasCommentAbove(statements[groupIndex])) {
          return true;
        }

        if (
          groupIndex === 0 ||
          getGap(statements[groupIndex - 1]).lineGap >= 2
        ) {
          return false;
        }
      }

      return false;
    };

    /**
     * Returns where a node ends, including a comment after it on its last line,
     * which belongs to it, and the token or comment after that.
     *
     * @param {any} node
     */
    const getGap = (node) => {
      const trailingComment = sourceCode
        .getCommentsAfter(node)
        .findLast((comment) => {
          return comment.loc?.start.line === node.loc.end.line;
        });

      /** @type {any} */
      const previousEnd = trailingComment ?? sourceCode.getLastToken(node);

      /** @type {any} */
      const next = sourceCode.getTokenAfter(previousEnd, {
        includeComments: true,
      });

      return {
        lineGap: next.loc.start.line - previousEnd.loc.end.line,
        next,
        previousEnd,
      };
    };

    /**
     * Returns whether a comment that describes a statement is on its own line right
     * above it, unlike a comment after the code before it on the same line, or a
     * directive or type annotation, e.g. `// eslint-disable-next-line`.
     *
     * @param {any} statement
     * @return {boolean}
     */
    const hasCommentAbove = (statement) => {
      const comment = sourceCode.getCommentsBefore(statement).at(-1);
      const tokenBefore = sourceCode.getTokenBefore(statement);

      return (
        comment?.loc?.end.line === statement.loc.start.line - 1 &&
        comment.loc.start.line !== tokenBefore?.loc.end.line &&
        !NON_DESCRIPTIVE_COMMENT_REGEXP.test(comment.value)
      );
    };

    /**
     * Reports the blank lines between two tokens or comments, with a fix that
     * removes them.
     *
     * @param {any} before
     * @param {any} next
     * @param {'unexpectedBlankLine' | 'unexpectedBlankLineBetweenCases'} messageId
     */
    const reportBlankLine = (before, next, messageId) => {
      context.report({
        fix: (fixer) => {
          /** @type {[number, number]} */
          const range = [before.range[1], next.range[0]];
          const whitespace = sourceCode.text.slice(...range);

          // Keeps the first line break, which can be `\r\n`, and the indent:
          return fixer.replaceTextRange(
            range,
            whitespace.slice(0, whitespace.indexOf('\n') + 1) +
              whitespace.slice(whitespace.lastIndexOf('\n') + 1),
          );
        },
        loc: next.loc,
        messageId,
      });
    };

    return {
      BlockStatement: (/** @type {any} */ node) => {
        if (!getComponentBody(node.parent)) {
          checkStatements(node.body);

          return;
        }

        const parameterNames = getParameterNames(node.parent);

        checkStatements(node.body, (statement) => {
          return getComponentStatement(statement, parameterNames)?.group;
        });
      },
      Program: (/** @type {any} */ node) => {
        checkStatements(node.body, (statement) => {
          return getDeclaration(statement)?.group;
        });
      },
      'StaticBlock, TSModuleBlock': (/** @type {any} */ node) => {
        checkStatements(node.body);
      },
      SwitchCase: (/** @type {any} */ node) => {
        checkStatements(node.consequent);
      },
      SwitchStatement: (/** @type {any} */ node) => {
        checkCases(node.cases);
      },
    };
  },
  meta: {
    docs: {
      description:
        'Require blank lines around multiline statements, control statements, functions, exported declarations, default exports, runs of variable declarations and runs of `expect()` calls, between declarations of types, interfaces and enums, after imports and directives, between groups of top-level declarations and of the statements of components and hooks, and above `return`, `throw` and comments between statements. Remove other blank lines between statements, except between imports and re-exports and after a group of statements that a comment describes, and between the cases of a `switch`.',
    },
    fixable: 'whitespace',
    messages: {
      missingBlankLine: 'Add a blank line above this line.',
      unexpectedBlankLine:
        'Remove the blank line above this line. Blank lines only go where this rule requires them.',
      unexpectedBlankLineBetweenCases:
        'Remove the blank line above this line. The cases of a `switch` stay together.',
    },
    schema: [],
    type: 'layout',
  },
};

/**
 * Returns whether a statement declares something, e.g. a variable or a type,
 * exported or not.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isDeclaration = (statement) => {
  return DECLARATION_TYPES.has(unwrapExport(statement)?.type);
};

/**
 * Returns whether a statement checks an expectation in a test, e.g.
 * `expect(value).toBe(1)`, `await expect(promise).rejects.toThrow()` or
 * `expect.assertions(1)`.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isExpectation = (statement) => {
  if (statement.type !== 'ExpressionStatement') {
    return false;
  }

  let node =
    statement.expression.type === 'AwaitExpression'
      ? statement.expression.argument
      : statement.expression;

  while (node?.type === 'CallExpression' || node?.type === 'MemberExpression') {
    node = node.type === 'CallExpression' ? node.callee : node.object;
  }

  return node?.type === 'Identifier' && node.name === 'expect';
};

/**
 * Returns whether an expression is a function, ignoring type assertions around it.
 *
 * @param {any} node
 * @return {boolean}
 */
const isFunction = (node) => {
  let expression = node;

  while (
    expression?.type === 'TSAsExpression' ||
    expression?.type === 'TSNonNullExpression' ||
    expression?.type === 'TSSatisfiesExpression'
  ) {
    expression = expression.expression;
  }

  return (
    expression?.type === 'ArrowFunctionExpression' ||
    expression?.type === 'FunctionExpression'
  );
};

/**
 * Returns whether a statement imports or re-exports, which stays in a block of
 * imports or exports without blank lines, even when it spans multiple lines.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isImportOrReExport = (statement) => {
  return (
    statement.type === 'ExportAllDeclaration' ||
    statement.type === 'ImportDeclaration' ||
    statement.type === 'TSImportEqualsDeclaration' ||
    (statement.type === 'ExportNamedDeclaration' && Boolean(statement.source))
  );
};

/**
 * Returns whether a statement is an overload signature of the function after it,
 * which stays next to it.
 *
 * @param {any} previous
 * @param {any} statement
 * @return {boolean}
 */
const isOverloadOf = (previous, statement) => {
  const previousDeclaration = unwrapExport(previous);
  const declaration = unwrapExport(statement);

  return (
    previousDeclaration.type === 'TSDeclareFunction' &&
    (declaration.type === 'FunctionDeclaration' ||
      declaration.type === 'TSDeclareFunction') &&
    previousDeclaration.id?.name === declaration.id?.name
  );
};

/**
 * Returns whether a statement needs a blank line both above and below it.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isPadded = (statement) => {
  const declaration = unwrapExport(statement);

  if (isImportOrReExport(statement)) {
    return false;
  }

  return (
    statement.loc.start.line !== statement.loc.end.line ||
    (statement.type === 'ExportNamedDeclaration' &&
      Boolean(statement.declaration)) ||
    PADDED_TYPES.has(statement.type) ||
    PADDED_TYPES.has(declaration.type) ||
    (declaration.type === 'VariableDeclaration' &&
      declaration.declarations.some((/** @type {any} */ declarator) => {
        return isFunction(declarator.init);
      }))
  );
};

/**
 * Returns whether a statement declares a type, an interface or an enum, exported or
 * not.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isTypeDeclaration = (statement) => {
  return TYPE_DECLARATION_TYPES.has(unwrapExport(statement)?.type);
};

/**
 * Returns whether a statement declares variables, exported or not.
 *
 * @param {any} statement
 * @return {boolean}
 */
const isVariableDeclaration = (statement) => {
  return unwrapExport(statement)?.type === 'VariableDeclaration';
};

/**
 * Returns whether two consecutive statements need a blank line between them, e.g.
 * after imports and directives, and between groups of statements that the sorting
 * rules separate, e.g. a type and a constant.
 *
 * @param {any} previous
 * @param {any} statement
 * @param {(statement: any) => number | undefined} getGroup
 * @return {boolean}
 */
const needsBlankLine = (previous, statement, getGroup) => {
  const previousGroup = getGroup(previous);
  const group = getGroup(statement);

  return (
    !isOverloadOf(previous, statement) &&
    (isPadded(previous) ||
      isPadded(statement) ||
      ABOVE_ONLY_TYPES.has(statement.type) ||
      isImportOrReExport(previous) ||
      (isTypeDeclaration(previous) && isTypeDeclaration(statement)) ||
      Boolean(previous.directive && !statement.directive) ||
      Boolean(previousGroup && group && previousGroup !== group) ||
      isVariableDeclaration(previous) !== isVariableDeclaration(statement) ||
      isExpectation(previous) !== isExpectation(statement))
  );
};

/**
 * Returns the declaration that a statement exports, or the statement itself.
 *
 * @param {any} statement
 * @return {any}
 */
const unwrapExport = (statement) => {
  return statement.type === 'ExportDefaultDeclaration' ||
    (statement.type === 'ExportNamedDeclaration' && statement.declaration)
    ? statement.declaration
    : statement;
};

export default rule;
