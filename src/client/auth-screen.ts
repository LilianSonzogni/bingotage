// The screen of a creator without a session: log in, or create an account then log in
// (R1, R21, R29, R32). Neither e-mail nor age: an identifier and a password (R21, R26).
import type { User } from "../shared/auth.ts";
import { t } from "../shared/i18n.ts";
import type { AuthUI } from "./auth-ui.ts";
import { credentialsForm, onSubmit } from "./credentials-form.ts";
import { h } from "./dom.ts";

export interface AuthScreenDeps {
  readonly auth: AuthUI;
  /** Called once logged in, with the creator. */
  readonly onLoggedIn: (user: User) => void;
  /** Why the creator is asked to log in again, when the session was lost (R32). */
  readonly notice?: string;
  /** Whether a new account may be created (REGISTRATION): true unless given. */
  readonly registration?: boolean;
}

type Mode = "login" | "register";

/** A side of the screen: its title, its form, and the button to the other side, if any. */
function panel(
  mode: Mode,
  form: HTMLFormElement,
  other: HTMLButtonElement | null,
  lead: string,
  note?: string,
): HTMLElement {
  return h(
    "section",
    {
      id: `${mode}-panel`,
      class: "auth-panel",
      "aria-labelledby": `${mode}-title`,
    },
    h("h2", { id: `${mode}-title` }, t(`auth.${mode}.title`)),
    note === undefined ? null : h("p", {}, note),
    form,
    other === null
      ? h("p", { class: "auth-switch", id: "registration-closed" }, lead)
      : h("p", { class: "auth-switch" }, lead, " ", other),
  );
}

/** The coloured side: the name of the game and its pitch. */
function brand(): HTMLElement {
  return h(
    "div",
    { class: "auth-brand", "aria-hidden": "true" },
    h("p", { class: "auth-name" }, t("app.name")),
    h("p", { class: "auth-pitch" }, t("auth.pitch")),
  );
}

/** Why the creator is asked to log in again, if the session was lost. */
function notice(deps: AuthScreenDeps): HTMLElement | string {
  return deps.notice === undefined
    ? ""
    : h("p", { class: "notice", role: "status" }, deps.notice);
}

/** The login form: once logged in, the creator goes on. */
function loginForm(deps: AuthScreenDeps): ReturnType<typeof credentialsForm> {
  const login = credentialsForm("login", t("auth.login.submit"), false);
  onSubmit(login, async (identifier, password) => {
    deps.onLoggedIn(await deps.auth.login(identifier, password));
  });
  return login;
}

/** Fill `root` with the login form and the form of a new account, one of them at a time: the
 * coloured side of the screen covers the other, and slides when the creator switches. When the
 * registration is closed, the login alone, and why there is no new account. */
export function authScreen(root: HTMLElement, deps: AuthScreenDeps): void {
  if (deps.registration === false) {
    closedScreen(root, deps);
    return;
  }
  const login = loginForm(deps);
  const register = credentialsForm("register", t("auth.register.submit"), true);
  onSubmit(register, async (identifier, password) => {
    await deps.auth.register(identifier, password);
    deps.onLoggedIn(await deps.auth.login(identifier, password));
  });
  const toRegister = h(
    "button",
    { type: "button", class: "link" },
    t("auth.toRegister"),
  );
  const toLogin = h(
    "button",
    { type: "button", class: "link" },
    t("auth.toLogin"),
  );
  const panels: Record<Mode, HTMLElement> = {
    login: panel("login", login.form, toRegister, t("auth.noAccount")),
    register: panel(
      "register",
      register.form,
      toLogin,
      t("auth.haveAccount"),
      t("auth.noRecovery"),
    ),
  };
  const shell = h(
    "div",
    { class: "auth" },
    brand(),
    h("div", { class: "auth-track" }, panels.login, panels.register),
  );
  const show = (mode: Mode, focus: boolean): void => {
    shell.dataset.mode = mode;
    for (const [name, side] of Object.entries(panels)) {
      const active = name === mode;
      side.inert = !active;
      if (active) side.removeAttribute("aria-hidden");
      else side.setAttribute("aria-hidden", "true");
    }
    if (focus) (mode === "login" ? login : register).identifier.focus();
  };
  toRegister.addEventListener("click", () => show("register", true));
  toLogin.addEventListener("click", () => show("login", true));
  show("login", false);
  root.replaceChildren(notice(deps), shell);
}

/** The login alone: the registration of the instance is closed. */
function closedScreen(root: HTMLElement, deps: AuthScreenDeps): void {
  const login = loginForm(deps);
  const shell = h(
    "div",
    { class: "auth", "data-mode": "login" },
    brand(),
    h(
      "div",
      { class: "auth-track" },
      panel("login", login.form, null, t("auth.registrationClosed")),
    ),
  );
  root.replaceChildren(notice(deps), shell);
}
