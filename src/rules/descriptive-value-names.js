import { CONSTANT_NAME_REGEXP } from './module-declarations.js';

// A name for a regular expression, e.g. `regExp`, `POINT_REGEXP` or `pointRegExp2`:
const REGEXP_NAME_REGEXP = /(?:^regExp|RegExp|REGEXP)\d*$/;

// A name for a URL, e.g. `url`, `API_URL`, `apiURL`, `origin` or `SCHEMA_URI`:
const URL_NAME_REGEXP =
  /(?:^(?:href|origin|uri|url)|Href|HREF|Origin|ORIGIN|URI|URL)\d*$/;

// An absolute HTTP(S) URL on its own, e.g. `https://example.com/`:
const URL_REGEXP = /^https?:\/\/\S+$/;

/**
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  create: (context) => {
    return {
      VariableDeclarator: (/** @type {any} */ node) => {
        if (node.id.type !== 'Identifier') {
          return;
        }

        const { name } = node.id;

        if (isRegExp(node.init) && !REGEXP_NAME_REGEXP.test(name)) {
          context.report({
            data: { name, suggestion: addSuffix(name, 'REGEXP', 'RegExp') },
            messageId: 'regExpName',
            node: node.id,
          });
        }

        const text = getText(node.init);

        if (
          text !== undefined &&
          URL_REGEXP.test(text) &&
          !URL_NAME_REGEXP.test(name)
        ) {
          context.report({
            data: { name, suggestion: addSuffix(name, 'URL', 'URL') },
            messageId: 'urlName',
            node: node.id,
          });
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        'Require names of regular expressions and URLs to say so, so that they are clear without their values.',
    },
    messages: {
      regExpName:
        'Name `{{name}}` after what it is, ending with `REGEXP` or `RegExp`, e.g. `{{suggestion}}`.',
      urlName:
        'Name `{{name}}` after what it is, ending with `URL`, e.g. `{{suggestion}}`.',
    },
    schema: [],
    type: 'suggestion',
  },
};

/**
 * Returns the name with a suffix in its case, e.g. `API_URL` for `API` and `apiURL`
 * for `api`.
 *
 * @param {string} name
 * @param {string} constantSuffix
 * @param {string} suffix
 * @return {string}
 */
const addSuffix = (name, constantSuffix, suffix) => {
  return CONSTANT_NAME_REGEXP.test(name)
    ? `${name}_${constantSuffix}`
    : `${name}${suffix}`;
};

/**
 * Returns the text of a string or template literal, if the node is one, with `x`
 * in place of each expression.
 *
 * @param {any} node
 * @return {string | undefined}
 */
const getText = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  return node?.type === 'TemplateLiteral'
    ? node.quasis
        .map((/** @type {any} */ quasi) => {
          return quasi.value.cooked;
        })
        .join('x')
    : undefined;
};

/**
 * @param {any} node
 * @return {boolean}
 */
const isRegExp = (node) => {
  return (
    (node?.type === 'Literal' && Boolean(node.regex)) ||
    ((node?.type === 'NewExpression' || node?.type === 'CallExpression') &&
      node.callee.type === 'Identifier' &&
      node.callee.name === 'RegExp')
  );
};

export default rule;
