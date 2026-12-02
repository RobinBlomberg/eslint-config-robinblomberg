import { CONSTANT_NAME_REGEXP } from './module-declarations.js';

export const COMPONENT_GROUP_NAMES = [
  '',
  'input',
  'ref',
  'state',
  'derived value',
  'function',
  'effect',
];

/**
 * The order of the statement groups in a component or hook. Rendering, e.g. early
 * returns and the final `return`, comes last on its own, since hooks can't follow
 * it.
 */
export const COMPONENT_GROUPS = {
  derivedValue: 4,
  effect: 6,
  function: 5,
  input: 1,
  ref: 2,
  state: 3,
};

/**
 * @typedef {import('./module-declarations.js').Declaration} ComponentStatement
 */

const COMPONENT_NAME_REGEXP = /^\p{Lu}/u;
const COMPONENT_WRAPPER_NAMES = new Set(['forwardRef', 'memo']);
const DERIVED_VALUE_HOOK_NAMES = new Set(['useDeferredValue', 'useMemo']);
const FUNCTION_HOOK_NAMES = new Set(['useCallback', 'useEffectEvent']);

/**
 * Built-in hooks that only read, so moving them can't change what runs when.
 */
const PURE_INPUT_HOOK_NAMES = new Set([
  'use',
  'useContext',
  'useId',
  'useSyncExternalStore',
]);

const STATE_HOOK_NAMES = new Set([
  'useActionState',
  'useOptimistic',
  'useReducer',
  'useState',
  'useTransition',
]);

const EFFECT_FREE_HOOK_NAMES = new Set([
  ...DERIVED_VALUE_HOOK_NAMES,
  ...FUNCTION_HOOK_NAMES,
  ...PURE_INPUT_HOOK_NAMES,
  ...STATE_HOOK_NAMES,
  'useRef',
]);

const FUNCTION_TYPES = new Set([
  'ArrowFunctionExpression',
  'FunctionDeclaration',
  'FunctionExpression',
]);

const HOOK_NAME_REGEXP = /^use(?:\p{Lu}|$)/u;

/**
 * Returns the name of the function that a call calls, e.g. `memo` for `memo()`
 * or `React.memo()`.
 *
 * @param {any} call
 * @return {string | undefined}
 */
const getCalleeName = (call) => {
  const { callee } = call;

  return callee.type === 'MemberExpression' ? callee.property.name : callee.name;
};

/**
 * Returns the body of a function if it's a component or a hook, judging by its
 * name, e.g. `const App = () => {}`, `function useCount() {}` or
 * `const Input = forwardRef(() => {})`.
 *
 * @param {any} node
 * @return {any[] | undefined}
 */
export const getComponentBody = (node) => {
  if (!FUNCTION_TYPES.has(node.type) || node.body.type !== 'BlockStatement') {
    return undefined;
  }

  let wrapper = node;

  while (
    wrapper.parent?.type === 'CallExpression' &&
    wrapper.parent.arguments.includes(wrapper) &&
    COMPONENT_WRAPPER_NAMES.has(getCalleeName(wrapper.parent) ?? '')
  ) {
    wrapper = wrapper.parent;
  }

  const name =
    node.id?.name ??
    (wrapper.parent?.type === 'VariableDeclarator'
      ? wrapper.parent.id.name
      : undefined);

  // Constants like `VALUES = list.map(() => {})` aren't components:
  return typeof name === 'string' &&
    ((COMPONENT_NAME_REGEXP.test(name) && !CONSTANT_NAME_REGEXP.test(name)) ||
      HOOK_NAME_REGEXP.test(name))
    ? node.body.body
    : undefined;
};

/**
 * Returns a statement of a component or hook with its group, or `undefined` for
 * statements that keep their place, e.g. `let` declarations, conditions and
 * returns.
 *
 * @param {any} statement
 * @param {Set<string>} parameterNames
 * @return {ComponentStatement | undefined}
 */
export const getComponentStatement = (statement, parameterNames) => {
  if (statement.type === 'FunctionDeclaration' && statement.id) {
    return {
      group: COMPONENT_GROUPS.function,
      name: statement.id.name,
      node: statement,
      statement,
    };
  }

  if (statement.type === 'ExpressionStatement') {
    const hookName = getHookName(statement.expression);

    return hookName
      ? {
          group: COMPONENT_GROUPS.effect,
          name: `${hookName}()`,
          node: statement,
          statement,
        }
      : undefined;
  }

  if (
    statement.type !== 'VariableDeclaration' ||
    statement.kind !== 'const' ||
    statement.declarations.length !== 1
  ) {
    return undefined;
  }

  const [declarator] = statement.declarations;
  const group = getValueGroup(unwrapExpression(declarator.init), parameterNames);
  const name = getPatternNames(declarator.id)[0];

  return group && name ? { group, name, node: statement, statement } : undefined;
};

/**
 * Returns the name of the hook that an expression calls, e.g. `useState` for
 * `useState(0)` or `React.useState(0)`.
 *
 * @param {any} expression
 * @return {string | undefined}
 */
const getHookName = (expression) => {
  const name =
    expression?.type === 'CallExpression'
      ? getCalleeName(expression)
      : undefined;

  return typeof name === 'string' && HOOK_NAME_REGEXP.test(name)
    ? name
    : undefined;
};

/**
 * Returns the names of the hooks that an expression calls while rendering, e.g.
 * `useTheme` for `useTheme() ?? DEFAULT_THEME`, but not in functions it defines.
 *
 * @param {any} node
 * @return {string[]}
 */
const getHookNames = (node) => {
  if (typeof node?.type !== 'string' || FUNCTION_TYPES.has(node.type)) {
    return [];
  }

  const hookName = getHookName(node);

  const childHookNames = Object.entries(node).flatMap(([key, value]) => {
    return key === 'parent'
      ? []
      : [value].flat().flatMap((child) => {
          return getHookNames(child);
        });
  });

  return hookName ? [hookName, ...childHookNames] : childHookNames;
};

/**
 * Returns the names of the parameters of a function, e.g. `title` for
 * `({ title }) => {}`.
 *
 * @param {any} node
 * @return {Set<string>}
 */
export const getParameterNames = (node) => {
  return new Set(
    node.params.flatMap((/** @type {any} */ parameter) => {
      return getPatternNames(parameter);
    }),
  );
};

/**
 * Returns the names that a pattern declares, e.g. `value` and `setValue` for
 * `[value, setValue]`.
 *
 * @param {any} pattern
 * @return {string[]}
 */
const getPatternNames = (pattern) => {
  switch (pattern?.type) {
    case 'ArrayPattern': {
      return pattern.elements.flatMap((/** @type {any} */ element) => {
        return getPatternNames(element);
      });
    }
    case 'AssignmentPattern': {
      return getPatternNames(pattern.left);
    }
    case 'Identifier': {
      return [pattern.name];
    }
    case 'ObjectPattern': {
      return pattern.properties.flatMap((/** @type {any} */ property) => {
        return getPatternNames(
          property.type === 'RestElement' ? property : property.value,
        );
      });
    }
    case 'RestElement': {
      return getPatternNames(pattern.argument);
    }
    default: {
      return [];
    }
  }
};

/**
 * Returns the group of a `const` with a value, e.g. a ref for `useRef()`, or
 * `undefined` without a value.
 *
 * @param {any} value
 * @param {Set<string>} parameterNames
 * @return {number | undefined}
 */
const getValueGroup = (value, parameterNames) => {
  if (!value) {
    return undefined;
  }

  if (FUNCTION_TYPES.has(value.type)) {
    return COMPONENT_GROUPS.function;
  }

  const hookName = getHookName(value);

  if (hookName === 'useRef') {
    return COMPONENT_GROUPS.ref;
  }

  if (hookName && STATE_HOOK_NAMES.has(hookName)) {
    return COMPONENT_GROUPS.state;
  }

  if (hookName && DERIVED_VALUE_HOOK_NAMES.has(hookName)) {
    return COMPONENT_GROUPS.derivedValue;
  }

  if (hookName && FUNCTION_HOOK_NAMES.has(hookName)) {
    return COMPONENT_GROUPS.function;
  }

  // Props and what other hooks return, e.g. `const { title } = props`:
  const object = value.type === 'MemberExpression' ? value.object : value;

  return getHookNames(value).length > 0 ||
    (object.type === 'Identifier' && parameterNames.has(object.name))
    ? COMPONENT_GROUPS.input
    : COMPONENT_GROUPS.derivedValue;
};

/**
 * Returns whether a statement can run effects, so it keeps its order relative to
 * other such statements, e.g. a custom hook and `useEffect()`.
 *
 * @param {ComponentStatement} componentStatement
 * @return {boolean}
 */
export const hasEffects = (componentStatement) => {
  const { group, statement } = componentStatement;

  return (
    group === COMPONENT_GROUPS.effect ||
    getHookNames(statement.declarations?.[0]?.init).some((hookName) => {
      return !EFFECT_FREE_HOOK_NAMES.has(hookName);
    })
  );
};

/**
 * Returns an expression without type assertions around it, e.g. `value` for
 * `value as number`.
 *
 * @param {any} node
 * @return {any}
 */
const unwrapExpression = (node) => {
  let expression = node;

  while (
    expression?.type === 'TSAsExpression' ||
    expression?.type === 'TSNonNullExpression' ||
    expression?.type === 'TSSatisfiesExpression'
  ) {
    expression = expression.expression;
  }

  return expression;
};
