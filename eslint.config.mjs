import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['static/ui/**', 'node_modules/**'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node, sourceType: 'module' } },
  { files: ['**/*.js'], languageOptions: { sourceType: 'module' } },
];
