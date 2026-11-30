// A name for a regular expression, e.g. `regExp`, `POINT_REGEXP` or `pointRegExp`:
const REGEXP_NAME_REGEXP = /(?:^regExp|RegExp|REGEXP)$/;

// A name for a URL, e.g. `url`, `API_URL` or `apiURL`:
const URL_NAME_REGEXP = /(?:^url|URL)$/;

// An absolute HTTP(S) URL, e.g. `https://example.com/`:
const URL_REGEXP = /^https?:\/\//;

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
            data: { name },
            messageId: 'regExpName',
            node: node.id,
          });
        }

        const startText = getStartText(node.init);

        if (
          startText !== undefined &&
          URL_REGEXP.test(startText) &&
          !URL_NAME_REGEXP.test(name)
        ) {
          context.report({ data: { name }, messageId: 'urlName', node: node.id });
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
        'Name `{{name}}` after what it is, ending with `REGEXP` or `RegExp`, e.g. `POINT_REGEXP` or `pointRegExp`.',
      urlName:
        'Name `{{name}}` after what it is, ending with `URL`, e.g. `WIKIDATA_API_URL` or `apiURL`.',
    },
    schema: [],
    type: 'suggestion',
  },
};

/**
 * Returns the text that a string or template literal starts with, if the node is
 * one.
 *
 * @param {any} node
 * @return {string | undefined}
 */
const getStartText = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  return node?.type === 'TemplateLiteral'
    ? node.quasis[0]?.value.cooked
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
