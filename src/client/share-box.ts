// The link the players join with, and the buttons to pass it on (R47): copy it, or share it
// from a browser that can.
import { t } from "../shared/i18n.ts";
import { h } from "./dom.ts";

/** The box of the link `url`. */
export function shareBox(url: string): HTMLElement {
  const status = h("p", { role: "status" });
  const copy = h(
    "button",
    { type: "button", id: "share-copy" },
    t("game.share.copy"),
  );
  copy.addEventListener("click", () => {
    // No clipboard outside HTTPS: the link stays shown, to copy by hand.
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(() => {
        status.textContent = t("game.share.copied");
      })
      .catch(() => undefined);
  });
  const buttons: Node[] = [copy];
  if (typeof navigator.share === "function") {
    const send = h("button", { type: "button" }, t("game.share.send"));
    send.addEventListener("click", () => {
      void navigator
        .share({ title: t("app.name"), url })
        .catch(() => undefined);
    });
    buttons.push(send);
  }
  return h(
    "section",
    { id: "share", "aria-labelledby": "share-title" },
    h("h2", { id: "share-title" }, t("game.share")),
    h("p", {}, t("game.share.hint")),
    h("p", {}, h("a", { id: "share-link", href: url }, url)),
    h("p", { class: "buttons" }, ...buttons),
    status,
  );
}
