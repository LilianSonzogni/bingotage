# Contribuer à Bingotage

Merci de votre intérêt pour Bingotage ! Les signalements de bogues, les idées et les
contributions de code sont les bienvenus. En participant, vous acceptez de respecter le
[code de conduite](CODE_OF_CONDUCT.md).

Une faille de sécurité ne se signale pas dans une issue publique : suivez
[SECURITY.md](SECURITY.md).

## Signaler un bogue, proposer une idée

Ouvrez une issue avec le modèle « Bogue » ou « Idée ». Pour un bogue, donnez les étapes pour
le reproduire, ce que vous attendiez et ce qui s'est passé, avec votre navigateur et votre
système. Avant un changement important, ouvrez d'abord une issue pour en discuter.

## Installation locale

Il faut Node.js 26 ou plus récent (le serveur utilise `node:sqlite` et exécute le TypeScript
tel quel) et npm.

```sh
git clone https://github.com/LilianSonzogni/bingotage.git
cd bingotage
npm ci
npm run build
DATABASE=./local.sqlite npm start
```

Ouvrez ensuite <http://localhost:8080>. Le cookie de session est `Secure` : les navigateurs ne
l'envoient qu'en HTTPS ou à `localhost`, utilisez donc bien `localhost`. Les inscriptions sont
fermées par défaut, seul le premier compte peut être créé : pour essayer avec plusieurs comptes,
ajoutez `REGISTRATION=open` à la commande. Les fichiers
`*.sqlite` sont ignorés par Git. Les autres réglages (`PORT`, `HOST`, `INACTIVITY_HOURS`, …)
sont décrits dans le [README](README.md#installation-and-deployment).

Après une modification de l'interface (`src/client`), relancez `npm run build` puis le
serveur.

## Commandes de vérification

Ce sont les étapes de l'intégration continue (`.github/workflows/ci.yml`) : une pull request
doit les passer toutes.

| Commande               | Rôle                                                                    |
| ---------------------- | ----------------------------------------------------------------------- |
| `npm run check:format` | format du code (Prettier) ; `npm run format:write` le corrige           |
| `npm run check:lint`   | règles ESLint                                                           |
| `npm run check:types`  | types TypeScript du serveur et de l'interface, et imports               |
| `npm test`             | tests unitaires et tests de l'interface (Vitest), avec la couverture    |
| `npm run test:e2e`     | construit l'interface puis lance les tests de bout en bout (Playwright) |

Avant les premiers tests de bout en bout, installez leur navigateur :
`npx playwright install chromium` (sous Linux, `npx playwright install --with-deps chromium`
installe aussi ses dépendances système). Ils tournent sur deux formats d'écran, ordinateur et
téléphone, et démarrent leur propre serveur sur une base neuve (port `E2E_PORT`, 4173 par
défaut).

Un changement de comportement s'accompagne de ses tests ; un changement visible dans
l'interface, d'un test de bout en bout. Les textes de l'interface sont dans
`src/shared/texts/fr.ts`, les règles du jeu dans `src/shared/rules.ts`.

## Style des commits

- Un commit = un changement cohérent, qui passe toutes les vérifications.
- Messages en anglais, comme l'historique. Le titre résume le changement en une ligne
  (72 caractères au plus), sans point final, éventuellement précédé de la partie touchée :
  `Game page: a panel of 400 px at most, the words in columns`.
- Le corps, séparé du titre par une ligne vide et coupé à 72 caractères, explique le pourquoi
  plutôt que le comment.
- Chaque commit est signé avec `git commit -s` : la ligne `Signed-off-by` atteste que vous avez
  le droit de soumettre ce code sous la licence du projet
  ([Developer Certificate of Origin](https://developercertificate.org/)).

## Pull requests

1. Forkez le dépôt et créez une branche à partir de `main`.
2. Faites vos changements, avec leurs tests, et passez les commandes de vérification.
3. Ouvrez la pull request en décrivant le changement et la raison ; liez l'issue concernée.

## Licence

Bingotage est sous licence [AGPL-3.0-or-later](LICENSE). En contribuant, vous acceptez que
votre contribution soit publiée sous cette même licence.
