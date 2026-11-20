import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  eslint.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/server/**", "tests/**"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/client/**", "tests/client/**"],
    languageOptions: { globals: globals.browser },
  },
);
