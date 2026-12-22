import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

const STORAGE_MESSAGE = "Tokens e dados do usuário não vão para o armazenamento do navegador.";

export default [
  { ignores: ["dist/", "coverage/"] },
  js.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      eqeqeq: "error",
      "prefer-const": "error",
      "no-restricted-globals": [
        "error",
        { name: "localStorage", message: STORAGE_MESSAGE },
        { name: "sessionStorage", message: STORAGE_MESSAGE },
      ],
      "no-restricted-properties": [
        "error",
        { property: "localStorage", message: STORAGE_MESSAGE },
        { property: "sessionStorage", message: STORAGE_MESSAGE },
      ],
    },
  },
];
