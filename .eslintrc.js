module.exports = {
  env: {
    browser: true,
    es2021: true,
    webextensions: true,
    jest: true,
    node: true
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'script'
  },
  rules: {
    'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-console': ['warn', { allow: ['warn', 'error', 'log'] }],
    'prefer-const': 'error',
    'no-var': 'error'
  },
  globals: {
    chrome: 'readonly',
    importScripts: 'readonly',
    StorageManager: 'readonly',
    OpenAIService: 'readonly',
    TagAnalyzer: 'readonly',
    CacheManager: 'readonly',
    BatchProcessor: 'readonly',
    ErrorHandler: 'readonly',
    DOMManager: 'readonly',
    UIInjector: 'readonly',
    MessageManager: 'readonly',
    FlomoExtensionState: 'readonly',
    FlomoPageDetector: 'readonly',
    ExtensionInitializer: 'readonly'
  }
};