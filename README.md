# ESLint config

## Installation

```sh
npm install -D @robinblomberg/eslint-config-robinblomberg
```

## Configuration

Requires ESLint 9.x and Node's `require(esm)`/ESM support.

Create a file called **eslint.config.js** at the project root:

```js
import eslintConfigRobinBlomberg from '@robinblomberg/eslint-config-robinblomberg';

export default [...eslintConfigRobinBlomberg];
```

If your project isn't set up for ESM (no `"type": "module"` in package.json), name the file **eslint.config.mjs** instead.

## Tailwind CSS

In projects with Tailwind CSS, class names are written the way that Tailwind's IntelliSense suggests, e.g. `inset-s-2` instead of `start-2`, and `lint:fix` rewrites them. Point the rule to the CSS file that imports Tailwind, so that it knows the project's theme:

```js
export default [
  ...eslintConfigRobinBlomberg,
  {
    settings: {
      'better-tailwindcss': { entryPoint: 'src/tailwind.css' },
    },
  },
];
```

## NPM scripts

Add the following scripts to your package.json:

```json
{
  "scripts": {
    "lint": "eslint \"**/*.{js,jsx,ts,tsx}\"",
    "lint:fix": "eslint \"**/*.{js,jsx,ts,tsx}\" --fix"
  }
}
```

Adjust the paths according to your project/file structure as necessary (e.g. `"eslint \"lib/**/*.{ts,tsx}\""`).

To run a script, enter the following in your command line:

```sh
npm run lint
```

## Formatting on save

With this knowledge of ESLint messages in mind, we can modify VS Code to tell ESLint to fix any issues (mainly formatting) every time we save. To open the settings menu, click on the gear icon in the lower left, and then choose **Settings**.

Within the settings menu, search for eslint. In the results, you will see a checkbox for **ESLint: Auto Fix on Save**. Make sure this is checked:

![VS Code Settings](./docs/images/mycmb9lgf1joqvp6r9jq.png)

Now, save your JavaScript file. You should see some changes, including fewer squiggles.

## Organizing imports

Imports are sorted like VS Code's **Organize Imports**, but only with the following settings. Add them to **.vscode/settings.json**, or VS Code and ESLint will keep undoing each other's order:

```json
{
  "js/ts.preferences.organizeImports": {
    "caseSensitivity": "caseInsensitive",
    "locale": "en",
    "typeOrder": "inline",
    "unicodeCollation": "unicode"
  }
}
```

A blank line separates packages from relative imports, and no other blank lines go between imports. A comment on its own line starts a group that's sorted on its own. Side-effect imports keep their order relative to each other, since it's the order they run in, e.g. a stylesheet that later ones override:

```js
import './reset.css';
import './app.css';
```
