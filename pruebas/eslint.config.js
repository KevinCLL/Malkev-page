// Lint de todo el código JavaScript, TypeScript y Vue del repo (no de la web Jekyll).
// Se lanza con `npm run lint` en pruebas/, que hace `eslint -c pruebas/eslint.config.js .` desde la raíz.
// Los .astro los revisa `astro check` en el CI; los módulos 3D de web/modulos/ los prueba el humo WebGL.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/node_modules/**',
    '**/dist/**',
    '**/.astro/**',
    // Web Jekyll en vivo (master): no se toca desde aquí
    '_site/**',
    'assets/**',
    'js/**',
    // Copias de los módulos de cada sala: los prueba pruebas/modulos (humo WebGL)
    'web/modulos/**',
    'web/public/**',
    // Salidas de las pruebas
    'pruebas/informe/**',
    'pruebas/resultados/**',
    'pruebas/informe-lighthouse/**',
    'pruebas/.lighthouseci/**',
  ]),

  js.configs.recommended,
  tseslint.configs.recommended,
  vue.configs['flat/essential'],

  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    // Errores = fallos probables. Las reglas de estilo que chocan con patrones buscados del código, fuera.
    rules: {
      // `catch {}` vacío es un patrón buscado en este código (p. ej. "si falla, plan B")
      'no-empty': ['error', { allowEmptyCatch: true }],
      // Sin usar a propósito: lo que empieza por _, el `next` de los manejadores de error de Express
      // (necesitan 4 argumentos) y lo que se quita de un objeto con `const { a, ...resto } = x`.
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^(_|next$)', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true,
      }],
      // `cond ? a() : b()` y `x && y()` como sentencia se usan a propósito
      '@typescript-eslint/no-unused-expressions': ['error', { allowTernary: true, allowShortCircuit: true }],
      // Las expresiones regulares que limpian texto buscan justo caracteres de control, BOM y espacios raros
      'no-control-regex': 'off',
      'no-irregular-whitespace': ['error', { skipRegExps: true, skipStrings: true, skipTemplates: true }],
      // Relanzar con un mensaje en castellano sin `cause` es una decisión de cada paquete
      'preserve-caught-error': 'off',
    },
  },

  // Servidores, scripts y pruebas: Node
  {
    files: [
      'packages/**',
      'web/scripts/**', 'web/integraciones/**', 'web/*.mjs',
      'pruebas/**',
    ],
    languageOptions: { globals: globals.node },
  },

  // Código que corre en el navegador
  {
    files: [
      'packages/*/admin/**', 'packages/*/client/**', 'packages/*/demo/**',
      'web/src/**',
    ],
    languageOptions: { globals: globals.browser },
  },

  // sanitizeName() quita caracteres invisibles sueltos y su expresión regular los lista uno a uno a propósito
  {
    files: ['packages/multijugador/src/core.js'],
    rules: { 'no-misleading-character-class': 'off' },
  },

  // Vue: <script setup lang="ts"> con el parser de TypeScript
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: {
      // Las vistas del panel se llaman como su ruta (Bridge, Items, Tags…)
      'vue/multi-word-component-names': 'off',
    },
  },

  // Ficheros CommonJS
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
);
