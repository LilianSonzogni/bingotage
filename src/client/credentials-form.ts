// The form of an identifier and a password, for the login and for a new account (R1, R29): the
// fields of a new account follow the format of the server.
import { t } from "../shared/i18n.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { messageOf } from "./errors.ts";

export interface CredentialsForm {
  readonly form: HTMLFormElement;
  readonly identifier: HTMLInputElement;
  readonly password: HTMLInputElement;
  readonly submit: HTMLButtonElement;
  readonly error: HTMLElement;
}

export function credentialsForm(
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

export function onSubmit(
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
