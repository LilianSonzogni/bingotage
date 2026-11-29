# Politique de sécurité

## Versions suivies

Seule la dernière version de la branche `main` reçoit des correctifs de sécurité.

## Signaler une vulnérabilité

**N'ouvrez pas d'issue publique, de discussion ni de pull request pour une faille de
sécurité** : elle serait visible de tous avant d'être corrigée.

Signalez-la en privé avec la fonction « Private vulnerability reporting » de GitHub :

1. ouvrez l'onglet **Security** du dépôt ;
2. cliquez sur **Report a vulnerability**
   (lien direct : <https://github.com/LilianSonzogni/bingotage/security/advisories/new>) ;
3. remplissez le formulaire.

Le signalement n'est visible que des mainteneurs du dépôt et de vous. Indiquez si possible :

- la partie touchée (serveur, interface, WebSocket, déploiement Docker…) et la version ou le
  commit ;
- les étapes pour reproduire le problème, ou une preuve de concept ;
- l'impact possible (données exposées, prise de contrôle d'une partie ou d'un compte, arrêt du
  service…).

## Après le signalement

Vous recevrez une réponse dans le fil du signalement. Le problème y est confirmé ou non, puis
corrigé ; la correction est publiée avec un avis de sécurité, qui vous crédite si vous le
souhaitez. Merci de ne pas divulguer la faille avant la publication du correctif.

## Hors du périmètre

- Les failles d'une instance déployée par quelqu'un d'autre : contactez la personne qui
  l'héberge.
- Un déploiement sans proxy HTTPS devant l'application, contraire au
  [README](README.md#installation-and-deployment).
- Les attaques par déni de service volumétrique et l'ingénierie sociale.
