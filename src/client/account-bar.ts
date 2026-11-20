// The bar of a logged-in creator: who is logged in, and the button to log out.
import type { User } from "../shared/auth.ts";
import { t } from "../shared/i18n.ts";
import type { AuthUI } from "./auth-ui.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { messageOf } from "./errors.ts";

export interface AccountBarDeps {
  readonly user: User;
  readonly auth: AuthUI;
  readonly onLoggedOut: () => void;
}

/** Fill `root` with the identifier of the creator and the logout button. */
export function accountBar(root: HTMLElement, deps: AccountBarDeps): void {
  const logout = h("button", { type: "button" }, t("auth.logout"));
  const error = alertBox();
  logout.addEventListener("click", () => {
    void busy(
      logout,
      async () => {
        await deps.auth.logout();
        deps.onLoggedOut();
      },
      (problem) => {
        error.textContent = messageOf(problem);
      },
    );
  });
  root.replaceChildren(
    h("span", {}, t("auth.loggedAs", { identifier: deps.user.identifier })),
    logout,
    error,
    deletion(deps),
  );
}

/** The deletion of the account, folded: its password again, then at once (R22). */
function deletion(deps: AccountBarDeps): HTMLElement {
  const password = h("input", {
    id: "delete-password",
    type: "password",
    autocomplete: "current-password",
    required: true,
  });
  const submit = h("button", { type: "submit" }, t("account.delete.submit"));
  const error = alertBox();
  const form = h(
    "form",
    { id: "delete-account", novalidate: true },
    h("p", {}, t("account.delete.hint")),
    field(password, t("account.delete.password")),
    error,
    submit,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void busy(
      submit,
      async () => {
        await deps.auth.deleteAccount(password.value);
        deps.onLoggedOut();
      },
      (problem) => {
        error.textContent = messageOf(problem);
      },
    );
  });
  return h("details", {}, h("summary", {}, t("account.delete")), form);
}
