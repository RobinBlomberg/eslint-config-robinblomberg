/**
 * Returns items, e.g. declarations, in their expected order: by `compare()`, then
 * by their current order, except that what an item uses comes right before it.
 * Items that use each other keep the usual order, since at least one of them can
 * only use the other lazily.
 *
 * @template T
 * @param {T[]} items
 * @param {Map<T, Set<T>>} dependencies
 * @param {(first: T, second: T) => number} compare
 * @return {T[]}
 */
export const getExpectedOrder = (items, dependencies, compare) => {
  /** @type {T[]} */
  const sorted = [];
  const visited = new Set();

  const compareItems = (/** @type {T} */ first, /** @type {T} */ second) => {
    return compare(first, second) || items.indexOf(first) - items.indexOf(second);
  };

  const visit = (/** @type {T} */ item) => {
    if (visited.has(item)) {
      return;
    }

    visited.add(item);

    const ownDependencies = [...(dependencies.get(item) ?? [])]
      .filter((dependency) => {
        return !dependencies.get(dependency)?.has(item);
      })
      .toSorted(compareItems);

    for (const dependency of ownDependencies) {
      visit(dependency);
    }

    sorted.push(item);
  };

  for (const item of items.toSorted(compareItems)) {
    visit(item);
  }

  return sorted;
};

/**
 * Returns where a statement ends, including comments after it on its last line,
 * e.g. `const MAX = 3; // The most`.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {any} statement
 * @return {number}
 */
const getStatementEnd = (sourceCode, statement) => {
  const trailingComments = sourceCode
    .getCommentsAfter(statement)
    .filter((comment) => {
      return (
        /** @type {any} */ (comment).loc.start.line === statement.loc.end.line
      );
    });

  return (
    /** @type {any} */ (trailingComments.at(-1))?.range[1] ?? statement.range[1]
  );
};

/**
 * Returns the text of each statement with its leading comments, and whether a
 * blank line separated it from the one before.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {any[]} statements
 */
const getStatementPieces = (sourceCode, statements) => {
  return statements.map((statement, index) => {
    const previous = statements[index - 1];
    const tokenBefore = sourceCode.getTokenBefore(statement);

    // Comments on the line where the code before ends belong to that code, e.g.
    // the previous statement or the opening brace of the block:
    const firstComment = sourceCode
      .getCommentsBefore(statement)
      .find((comment) => {
        return (
          !tokenBefore ||
          /** @type {any} */ (comment).loc.start.line > tokenBefore.loc.end.line
        );
      });

    const start =
      /** @type {any} */ (firstComment)?.range[0] ?? statement.range[0];

    const end = getStatementEnd(sourceCode, statement);

    const separator = previous
      ? sourceCode.text.slice(getStatementEnd(sourceCode, previous), start)
      : '';

    return {
      end,
      hasBlankLineBefore: /\n[^\S\n]*\n/.test(separator),
      start,
      statement,
      text: sourceCode.text.slice(start, end),
    };
  });
};

/**
 * Returns a fix that rewrites a run of consecutive statements in the expected
 * order, moving each with its comments. A statement keeps whether a blank line
 * comes before it, the first one taking the spacing after it, and
 * `needsBlankLine()` can add one, e.g. between groups.
 *
 * @param {import('eslint').Rule.RuleFixer} fixer
 * @param {import('eslint').SourceCode} sourceCode
 * @param {any[]} statements
 * @param {any[]} expectedStatements
 * @param {(previous: any, statement: any) => boolean} [needsBlankLine]
 * @return {import('eslint').Rule.Fix | null}
 */
export const reorderStatements = (
  fixer,
  sourceCode,
  statements,
  expectedStatements,
  needsBlankLine = () => {
    return false;
  },
) => {
  const pieces = getStatementPieces(sourceCode, statements);
  const [firstPiece] = pieces;
  const lastPiece = pieces.at(-1);

  if (!firstPiece || !lastPiece) {
    return null;
  }

  // The statements of a run share the indentation of their block:
  const indentation =
    /^\s*/.exec(
      sourceCode.lines[firstPiece.statement.loc.start.line - 1] ?? '',
    )?.[0] ?? '';

  const replacement = expectedStatements
    .map((statement, position) => {
      const piece = pieces.find((candidate) => {
        return candidate.statement === statement;
      });

      const previous = expectedStatements[position - 1];

      if (!piece || !previous) {
        return piece?.text ?? '';
      }

      // The first piece has no spacing of its own, so it takes the spacing after
      // it:
      const ownSpacing =
        piece === firstPiece
          ? (pieces[1]?.hasBlankLineBefore ?? true)
          : piece.hasBlankLineBefore;

      const hasBlankLine = needsBlankLine(previous, statement) || ownSpacing;

      return `${hasBlankLine ? '\n\n' : '\n'}${indentation}${piece.text}`;
    })
    .join('');

  return fixer.replaceTextRange([firstPiece.start, lastPiece.end], replacement);
};
