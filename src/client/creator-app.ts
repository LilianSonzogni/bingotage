// The pages of the creator: the login screen without a session, the account bar and the home
// of the creator with one; back to the login screen when the session is lost (R32).
import type { User } from "../shared/auth.ts";
import { t } from "../shared/i18n.ts";
import { accountBar } from "./account-bar.ts";
import { authScreen } from "./auth-screen.ts";
import type { AuthUI } from "./auth-ui.ts";
import { h } from "./dom.ts";
import { messageOf } from "./errors.ts";

export interface CreatorAppDeps {
  readonly auth: AuthUI;
  /** The place of the account bar. */
  readonly bar: HTMLElement;
  /** What the creator sees once logged in, in `root`; `sessionLost` brings back the login. */
  readonly home: (
    root: HTMLElement,
    user: User,
    sessionLost: () => void,
  ) => void;
}

/** Fill `root` with the screen of the creator, after asking the server who is logged in. */
export async function creatorApp(
  root: HTMLElement,
  deps: CreatorAppDeps,
): Promise<void> {
  // Whether a new account may be created is asked first; unknown, the screen offers it and
  // the server still refuses it when the registration is closed.
  const showLogin = (notice?: string): void => {
    deps.bar.replaceChildren();
    const show = (registration: boolean): void =>
      authScreen(root, {
        auth: deps.auth,
        onLoggedIn: showHome,
        registration,
        ...(notice === undefined ? {} : { notice }),
      });
    const asked = deps.auth.registrationOpen?.();
    if (asked === undefined) show(true);
    else asked.then(show, () => show(true));
  };
  function showHome(user: User): void {
    accountBar(deps.bar, {
      user,
      auth: deps.auth,
      onLoggedOut: () => showLogin(),
    });
    deps.home(root, user, () => showLogin(t("auth.sessionLost")));
  }
  root.replaceChildren(h("p", { role: "status" }, t("app.loading")));
  try {
    const user = await deps.auth.getCurrentUser();
    if (user === null) showLogin();
    else showHome(user);
  } catch (error) {
    root.replaceChildren(
      h("p", { class: "error", role: "alert" }, messageOf(error)),
    );
  }
}
