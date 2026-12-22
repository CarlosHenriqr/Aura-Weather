const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  js.configs.recommended,
  {
    languageOptions: { sourceType: "commonjs", globals: globals.node },
    rules: {
      eqeqeq: "error",
      "prefer-const": "error",
      // "_" descarta um campo; "next" precisa existir na assinatura do errorHandler
      "no-unused-vars": ["error", { argsIgnorePattern: "^next$", varsIgnorePattern: "^_$" }],
    },
  },
];
