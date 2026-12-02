import commentStyle from './comment-style.js';
import descriptiveValueNames from './descriptive-value-names.js';
import paddingLines from './padding-lines.js';
import preferArrowFunctions from './prefer-arrow-functions.js';
import sortComponentStatements from './sort-component-statements.js';
import sortDeclarations from './sort-declarations.js';
import sortTests from './sort-tests.js';
import testImportsSource from './test-imports-source.js';

/**
 * The rules that no published plugin has.
 *
 * @type {import('eslint').ESLint.Plugin}
 */
const plugin = {
  meta: {
    name: 'robinblomberg',
  },
  rules: {
    'comment-style': commentStyle,
    'descriptive-value-names': descriptiveValueNames,
    'padding-lines': paddingLines,
    'prefer-arrow-functions': preferArrowFunctions,
    'sort-component-statements': sortComponentStatements,
    'sort-declarations': sortDeclarations,
    'sort-tests': sortTests,
    'test-imports-source': testImportsSource,
  },
};

export default plugin;
