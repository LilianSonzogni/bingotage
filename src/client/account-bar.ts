// The profile of a logged-in creator, in the header: who is logged in, the logout, the deletion
// of the account.
import type { User } from "../shared/auth.ts";
import { t } from "../shared/i18n.ts";
import type { AuthUI } from "./auth-ui.ts";
import { alertBox, busy, field, h } from "./dom.ts";
import { messageOf } from "./errors.ts";
import { icon } from "./icons.ts";

export interface AccountBarDeps {
  readonly user: User;
  readonly auth: AuthUI;
  readonly onLoggedOut: () => void;
}

/** Fill `root` with the profile button: it opens the menu of the creator, their identifier,
 * the logout and the deletion of the account. */
export function accountBar(root: HTMLElement, deps: AccountBarDeps): void {
  const logout = h(
    "button",
    { type: "button", id: "logout" },
    t("auth.logout"),
  );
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
  const label = t("profile.open", { identifier: deps.user.identifier });
  const toggle = h("button", {
    type: "button",
    id: "profile",
    class: "icon",
    "aria-label": label,
    title: label,
    "aria-expanded": "false",
    "aria-controls": "profile-menu",
  });
  toggle.append(icon("user"));
  const menu = h(
    "div",
    { id: "profile-menu", class: "menu", hidden: true },
    h(
      "p",
      { class: "menu-name" },
      t("auth.loggedAs", { identifier: deps.user.identifier }),
    ),
    logout,
    error,
    deletion(deps),
  );
  const show = (open: boolean): void => {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => show(menu.hidden === true));
  // The menu closes on Escape, and on a click outside it.
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      show(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (
      !menu.hidden &&
      event.target instanceof Node &&
      !root.contains(event.target)
    )
      show(false);
  });
  root.replaceChildren(h("div", { class: "profile" }, toggle, menu));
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
