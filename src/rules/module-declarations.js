/**
 * A constant's name in `SNAKE_CASE`, which can start with `_` or `$`, e.g. `MAX`,
 * `_MAX` or `__DEV__`.
 */
export const CONSTANT_NAME_REGEXP = /^[$_]*[A-Z][\dA-Z_]*$/;

const FUNCTION_TYPES = new Set([
  'ArrowFunctionExpression',
  'FunctionDeclaration',
  'FunctionExpression',
]);

export const GROUP_NAMES = [
  '',
  'type',
  'constant',
  'variable',
  'class',
  'function',
];

/**
 * @typedef {{
 *   group: number;
 *   name: string;
 *   node: any;
 *   statement: any;
 * }} Declaration
 */

/**
 * The order of the top-level declaration groups.
 */
export const GROUPS = {
  class: 4,
  constant: 2,
  function: 5,
  type: 1,
  variable: 3,
};

/**
 * Compares names case-insensitively in the `en-US` locale, like the
 * `perfectionist` rules with the shared settings of this config, except that names
 * that start with an uppercase letter, e.g. components and classes, come last, e.g.
 * `createCardState` before `App`. A name that starts with `_` or `$` isn't
 * capitalized, so it comes first, e.g. `_App` before `add`.
 *
 * @param {string} first
 * @param {string} second
 * @return {number}
 */
export const compareNames = (first, second) => {
  return (
    Number(isCapitalized(first)) - Number(isCapitalized(second)) ||
    first.toLowerCase().localeCompare(second.toLowerCase(), 'en-US')
  );
};

/**
 * Returns the declaration that a top-level statement makes, or `undefined` for
 * other statements, e.g. imports, re-exports and expressions.
 *
 * @param {any} statement
 * @return {Declaration | undefined}
 */
export const getDeclaration = (statement) => {
  const node =
    statement.type === 'ExportNamedDeclaration'
      ? statement.declaration
      : statement;

  switch (node?.type) {
    case 'ClassDeclaration': {
      return node.id
        ? { group: GROUPS.class, name: node.id.name, node, statement }
        : undefined;
    }
    case 'FunctionDeclaration':
    case 'TSDeclareFunction': {
      return node.id && !node.declare
        ? { group: GROUPS.function, name: node.id.name, node, statement }
        : undefined;
    }
    case 'TSInterfaceDeclaration':
    case 'TSTypeAliasDeclaration': {
      return { group: GROUPS.type, name: node.id.name, node, statement };
    }
    case 'VariableDeclaration': {
      const [declarator] = node.declarations;

      if (
        node.declare ||
        node.declarations.length !== 1 ||
        declarator.id.type !== 'Identifier'
      ) {
        return undefined;
      }

      const { name } = declarator.id;

      if (FUNCTION_TYPES.has(declarator.init?.type)) {
        return { group: GROUPS.function, name, node, statement };
      }

      const isConstant =
        node.kind === 'const' && CONSTANT_NAME_REGEXP.test(name);

      return {
        group: isConstant ? GROUPS.constant : GROUPS.variable,
        name,
        node,
        statement,
      };
    }
    default: {
      return undefined;
    }
  }
};

/**
 * Returns the runs of consecutive top-level declarations, which imports and other
 * statements separate.
 *
 * @param {any[]} statements
 * @return {Declaration[][]}
 */
export const getDeclarationRuns = (statements) => {
  /** @type {Declaration[][]} */
  const runs = [];

  /** @type {Declaration[]} */
  let run = [];

  for (const statement of statements) {
    const declaration = getDeclaration(statement);

    if (declaration) {
      run.push(declaration);
    } else {
      runs.push(run);
      run = [];
    }
  }

  runs.push(run);

  return runs.filter((declarations) => {
    return declarations.length > 0;
  });
};

/**
 * Returns the declarations of a run that each declaration uses while the module
 * loads, directly or indirectly, ignoring type references. A function or class that
 * runs while the module loads also runs what it uses, so that counts too, e.g. `Z`
 * for `const VALUE = getValue()` where `getValue()` returns `Z`. The options let
 * other runs of statements use it too, e.g. those of a function body.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {Declaration[]} declarations
 * @param {{
 *   getVariables?: (declaration: Declaration) => import('eslint').Scope.Variable[];
 *   isCallable?: (declaration: Declaration) => boolean;
 * }} [options]
 * @return {Map<Declaration, Set<Declaration>>}
 */
export const getLoadTimeDependencies = (
  sourceCode,
  declarations,
  {
    getVariables = (declaration) => {
      const variable = getModuleVariable(sourceCode, declaration.name);

      return variable ? [variable] : [];
    },
    isCallable = (declaration) => {
      return (
        declaration.group === GROUPS.class ||
        declaration.group === GROUPS.function
      );
    },
  } = {},
) => {
  /** @type {Map<Declaration, Set<Declaration>>} */
  const allReferences = new Map();

  /** @type {Map<Declaration, Set<Declaration>>} */
  const loadTimeReferences = new Map();

  for (const declaration of declarations) {
    allReferences.set(declaration, new Set());
    loadTimeReferences.set(declaration, new Set());
  }

  for (const dependency of declarations) {
    const references = getVariables(dependency).flatMap((variable) => {
      return variable.references;
    });

    for (const reference of references) {
      if (/** @type {any} */ (reference).isValueReference === false) {
        continue;
      }

      const identifier = /** @type {any} */ (reference.identifier);

      const user = declarations.find((declaration) => {
        return (
          declaration !== dependency &&
          declaration.name !== dependency.name &&
          identifier.range[0] >= declaration.statement.range[0] &&
          identifier.range[1] <= declaration.statement.range[1]
        );
      });

      if (!user) {
        continue;
      }

      allReferences.get(user)?.add(dependency);

      if (isLoadTimeReference(sourceCode, identifier, user.statement)) {
        loadTimeReferences.get(user)?.add(dependency);
      }
    }
  }

  return new Map(
    declarations.map((declaration) => {
      /** @type {Set<Declaration>} */
      const dependencies = new Set();
      const queue = [...(loadTimeReferences.get(declaration) ?? [])];

      while (queue.length > 0) {
        const dependency = queue.shift();

        if (
          !dependency ||
          dependency === declaration ||
          dependencies.has(dependency)
        ) {
          continue;
        }

        dependencies.add(dependency);

        const references = isCallable(dependency)
          ? allReferences
          : loadTimeReferences;

        queue.push(...(references.get(dependency) ?? []));
      }

      return [declaration, dependencies];
    }),
  );
};

/**
 * Returns the module's top-level variable of a name.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {string} name
 * @return {import('eslint').Scope.Variable | undefined}
 */
export const getModuleVariable = (sourceCode, name) => {
  const { globalScope } = sourceCode.scopeManager;

  const moduleScope =
    globalScope?.childScopes.find((scope) => {
      return scope.type === 'module';
    }) ?? globalScope;

  return moduleScope?.set.get(name);
};

/**
 * Returns whether a name starts with an uppercase letter.
 *
 * @param {string} name
 * @return {boolean}
 */
const isCapitalized = (name) => {
  return /^\p{Lu}/u.test(name);
};

/**
 * Returns whether a reference runs while its top-level statement runs, i.e. not
 * inside a type, a function body or an instance field initializer. A function that
 * is called or passed to a call counts as running, since a callback can run right
 * away, e.g. in `VALUES.map((value) => format(value))`.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {any} identifier
 * @param {any} statement
 * @return {boolean}
 */
export const isLoadTimeReference = (sourceCode, identifier, statement) => {
  const ancestors = /** @type {any[]} */ (sourceCode.getAncestors(identifier));

  for (const ancestor of ancestors.toReversed()) {
    if (ancestor === statement) {
      return true;
    }

    if (ancestor.type === 'TSTypeQuery') {
      return false;
    }

    if (
      FUNCTION_TYPES.has(ancestor.type) &&
      ancestor.parent.type !== 'CallExpression' &&
      ancestor.parent.type !== 'NewExpression'
    ) {
      return false;
    }

    const isInstanceFieldValue =
      (ancestor.type === 'PropertyDefinition' ||
        ancestor.type === 'AccessorProperty') &&
      !ancestor.static &&
      ancestor.value &&
      identifier.range[0] >= ancestor.value.range[0] &&
      identifier.range[1] <= ancestor.value.range[1];

    if (isInstanceFieldValue) {
      return false;
    }
  }

  return true;
};
