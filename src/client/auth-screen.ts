// The screen of a creator without a session: log in, or create an account then log in
// (R1, R21, R29, R32). Neither e-mail nor age: an identifier and a password (R21, R26).
import type { User } from "../shared/auth.ts";
import { t } from "../shared/i18n.ts";
import type { AuthUI } from "./auth-ui.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { messageOf } from "./errors.ts";

export interface AuthScreenDeps {
  readonly auth: AuthUI;
  /** Called once logged in, with the creator. */
  readonly onLoggedIn: (user: User) => void;
  /** Why the creator is asked to log in again, when the session was lost (R32). */
  readonly notice?: string;
}

interface CredentialsForm {
  readonly form: HTMLFormElement;
  readonly identifier: HTMLInputElement;
  readonly password: HTMLInputElement;
  readonly submit: HTMLButtonElement;
  readonly error: HTMLElement;
}

function credentialsForm(
  prefix: string,
  submitLabel: string,
  hints: boolean,
): CredentialsForm {
  const identifier = h("input", {
    id: `${prefix}-identifier`,
    name: "identifier",
    autocomplete: "username",
    autocapitalize: "none",
    spellcheck: "false",
    required: true,
    ...(hints
      ? { minlength: 3, maxlength: 20, pattern: "[A-Za-z0-9_\\-]+" }
      : {}),
  });
  const password = h("input", {
    id: `${prefix}-password`,
    name: "password",
    type: "password",
    autocomplete: hints ? "new-password" : "current-password",
    required: true,
    ...(hints ? { minlength: 8 } : {}),
  });
  const submit = h("button", { type: "submit" }, submitLabel);
  const error = alertBox();
  const form = h(
    "form",
    { id: `${prefix}-form`, novalidate: !hints },
    field(
      identifier,
      t("auth.identifier"),
      hints ? t("auth.identifier.hint") : undefined,
    ),
    field(
      password,
      t("auth.password"),
      hints ? t("auth.password.hint") : undefined,
    ),
    error,
    submit,
  );
  return { form, identifier, password, submit, error };
}

function onSubmit(
  target: CredentialsForm,
  work: (identifier: string, password: string) => Promise<void>,
): void {
  target.form.addEventListener("submit", (event) => {
    event.preventDefault();
    target.error.textContent = "";
    void busy(
      target.submit,
      () => work(target.identifier.value, target.password.value),
      (error) => {
        target.error.textContent = messageOf(error);
      },
    );
  });
}

/** Fill `root` with the login form and the form of a new account. */
export function authScreen(root: HTMLElement, deps: AuthScreenDeps): void {
  const login = credentialsForm("login", t("auth.login.submit"), false);
  const register = credentialsForm("register", t("auth.register.submit"), true);
  onSubmit(login, async (identifier, password) => {
    deps.onLoggedIn(await deps.auth.login(identifier, password));
  });
  onSubmit(register, async (identifier, password) => {
    await deps.auth.register(identifier, password);
    deps.onLoggedIn(await deps.auth.login(identifier, password));
  });
  root.replaceChildren(
    deps.notice === undefined
      ? ""
      : h("p", { class: "notice", role: "status" }, deps.notice),
    h(
      "section",
      { "aria-labelledby": "login-title" },
      h("h2", { id: "login-title" }, t("auth.login.title")),
      login.form,
    ),
    h(
      "section",
      { "aria-labelledby": "register-title" },
      h("h2", { id: "register-title" }, t("auth.register.title")),
      h("p", {}, t("auth.noRecovery")),
      register.form,
    ),
  );
}
