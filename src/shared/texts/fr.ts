// The texts of the interface in French, the language of v1 (R13). Another language is another
// table of the same keys (`Texts`), named in LANGUAGES of i18n.ts: no screen changes.
// A `{name}` in a text is replaced by the value of that name (`t` of i18n.ts).

export const fr = {
  "app.name": "Bingotage",
  "app.tagline": "Transformez votre temps perdu en partie gagnée",
  "app.tagline2": "L'art de survivre aux discours interminables",
  "app.loading": "Chargement…",
  "theme.toDark": "Thème sombre",
  "theme.toLight": "Thème clair",

  "auth.login.title": "Se connecter",
  "auth.login.submit": "Se connecter",
  "auth.register.title": "Créer un compte",
  "auth.register.submit": "Créer le compte",
  "auth.toRegister": "Créer un compte",
  "auth.toLogin": "Me connecter",
  "auth.noAccount": "Pas encore de compte ?",
  "auth.haveAccount": "Déjà un compte ?",
  "auth.registrationClosed":
    "Les inscriptions sont fermées sur cette instance : demandez un compte à la personne qui l'héberge.",
  "auth.pitch":
    "Des grilles de bingo pour vos réunions, conférences et cours, jouées en direct.",
  "auth.identifier": "Identifiant",
  "auth.password": "Mot de passe",
  "auth.identifier.hint":
    "3 à 20 caractères : lettres sans accent, chiffres, tiret (-) et tiret bas (_).",
  "auth.password.hint": "8 caractères au moins.",
  "auth.noRecovery":
    "Sans adresse e-mail, un mot de passe oublié ne peut pas être récupéré : notez-le.",
  "auth.sessionLost": "Votre session a pris fin : reconnectez-vous.",
  "auth.loggedAs": "Connecté : {identifier}",
  "auth.logout": "Se déconnecter",
  "profile.open": "Profil : {identifier}",
  "account.delete": "Supprimer mon compte",
  "account.delete.hint":
    "Votre compte et toutes vos parties sont supprimés tout de suite, sans retour possible.",
  "account.delete.password": "Votre mot de passe, pour confirmer",
  "account.delete.submit": "Supprimer définitivement",

  "common.yes": "oui",
  "common.no": "non",

  "home.title": "Vos parties",
  "home.empty":
    "Aucune partie pour l'instant : créez la première avec « Nouvelle partie ».",
  "home.new": "Nouvelle partie",
  "create.close": "Fermer",
  "home.game": "Grilles de {size}×{size} : {grids} grilles, {words} mots",
  "home.reserved": "{count} sur {grids} réservées",

  "status.VIEWING": "Étape 1 : les joueurs voient les grilles",
  "status.RESERVING": "Étape 2 : les joueurs réservent leur grille",
  "status.PLAYING": "Étape 3 : les joueurs cochent leurs cases",
  "status.CLOSED": "Partie close",

  "create.title": "Nouvelle partie",
  "create.name": "Nom de la partie",
  "create.name.hint": "De 1 à {max} caractères ; les joueurs le voient.",
  "create.size": "Taille de la grille (cases de côté)",
  "create.size.hint": "De 1 à {max}.",
  "create.freeCenter": "Case libre au centre",
  "create.freeCenter.hint": "Seulement pour une taille impaire.",
  "create.grids": "Nombre de grilles",
  "create.grids.hint": "De 1 à {max} : une grille par joueur.",
  "create.words": "Les mots, un par ligne",
  "create.words.hint": "{max} mots au plus, de {length} caractères au plus.",
  "create.count": "{count} mots ; il en faut {required} au moins.",
  "create.submit": "Créer la partie",

  "invalid.name.empty": "Donnez un nom à la partie.",
  "invalid.name.long": "Un nom de partie a {max} caractères au plus.",
  "invalid.name.control":
    "Un nom de partie ne peut pas contenir de caractère de contrôle.",
  "invalid.size": "La taille va de 1 à {max}.",
  "invalid.freeCenter": "Une case libre au centre demande une taille impaire.",
  "invalid.grids": "Le nombre de grilles va de 1 à {max}.",
  "invalid.tooFew": "Il faut {required} mots au moins : il y en a {count}.",
  "invalid.tooMany": "{max} mots au plus : il y en a {count}.",
  "invalid.wordLength": "Un mot a de 1 à {max} caractères : « {word} ».",
  "invalid.control": "Un mot ne peut pas contenir de caractère de contrôle.",
  "invalid.usedWord":
    "Le mot « {word} » est sur une grille : changez-le sans le vider.",
  "invalid.noChange": "Aucun changement à enregistrer.",

  "game.back": "← Vos parties",
  "game.title": "Partie de {size}×{size}",
  "name.title": "Le nom de la partie",
  "name.submit": "Renommer",
  "name.saved": "Nom enregistré.",
  "game.settings": "{grids} grilles, case libre au centre : {free}.",
  "game.share": "Le lien des joueurs",
  "game.share.hint": "Les joueurs l'ouvrent dans leur navigateur, sans compte.",
  "game.share.copy": "Copier le lien",
  "game.share.copied": "Lien copié.",
  "game.share.send": "Partager",
  "game.share.qr": "Afficher le QR code",
  "game.share.qrTitle": "Scannez pour rejoindre la partie",
  "game.share.qrImage": "QR code du lien des joueurs",
  "game.share.qrClose": "Fermer",

  "game.delete": "Supprimer la partie",
  "game.delete.hint":
    "La partie, ses grilles, ses joueurs et ses résultats sont supprimés tout de suite.",
  "game.delete.confirm": "Confirmer la suppression",

  "steps.title": "Les étapes",
  "steps.current": "(en cours)",
  "steps.next.RESERVING": "Ouvrir la réservation des grilles",
  "steps.next.PLAYING": "Commencer à cocher",
  "steps.next.CLOSED": "Clore la partie",

  "words.title": "Les mots",
  "words.hint":
    "Un mot modifié change sur toutes les grilles ; les cases cochées restent cochées.",
  "words.word": "Mot {n}",
  "words.add": "Ajouter un mot",
  "words.remove": "Retirer « {word} »",
  "words.save": "Enregistrer les mots",
  "words.saved": "Mots enregistrés.",
  "words.count": "{count} mots ; {required} au moins, {max} au plus.",
  "words.closed": "La partie est close : ses mots ne changent plus.",
  "words.added":
    "{count} mots ajoutés depuis « {file} », sans ceux déjà dans la liste. Enregistrez pour les garder.",

  "wordFile.import": "Importer une liste",
  "wordFile.export": "Exporter la liste",
  "wordFile.hint": "Un fichier texte, un mot par ligne.",
  "wordFile.imported": "{count} mots repris de « {file} ».",
  "wordFile.tooBig": "Ce fichier est trop lourd : {max} Ko au plus.",
  "wordFile.notText": "Ce fichier n'est pas un texte lisible (UTF-8).",
  "wordFile.empty": "Ce fichier n'a aucun mot.",
  "wordFile.tooMany": "Ce fichier a {count} mots : {max} au plus.",

  "join.title": "Rejoindre la partie",
  "join.pseudo": "Votre pseudo",
  "join.pseudo.hint":
    "30 caractères au plus : lettres (accents compris), chiffres, espace, - _ . et '.",
  "join.submit": "Rejoindre",
  "join.as": "Vous jouez sous le pseudo « {pseudo} ».",
  "join.closed": "Cette partie est close : on ne peut plus la rejoindre.",
  "invalid.pseudo.empty": "Choisissez un pseudo.",
  "invalid.pseudo.long": "Un pseudo a 30 caractères au plus.",
  "invalid.pseudo.characters":
    "Un pseudo n'a que des lettres, des chiffres, des espaces et - _ . '.",

  "grids.title": "Les grilles",
  "grids.grid": "Grille {n}",
  "grids.free": "libre",
  "grids.reservedBy": "réservée par {pseudo}",
  "grids.mine": "Votre grille",
  "grids.reserve": "Prendre la grille {n}",
  "grids.close": "Fermer",
  "grids.legend.free": "libre",
  "grids.legend.taken": "prise",
  "grids.legend.mine": "la vôtre",
  "grids.freeCell": "★",
  "grids.freeCell.label": "Case libre, toujours cochée",
  "grids.hint.VIEWING":
    "Regardez les grilles : les réservations ouvrent à l'étape suivante.",
  "grids.hint.RESERVING": "Prenez une grille libre : une par joueur.",
  "grids.hint.PLAYING": "Touchez une case de votre grille pour la cocher.",
  "grids.hint.CLOSED": "La partie est close : plus rien ne change.",
  "grids.wait": "Le créateur lance bientôt le jeu : votre grille est prête.",
  "grids.lines": "Bingo ! {count} ligne(s) complète(s).",
  "grids.creator": "Retour au suivi de la partie",

  "live.offline": "Connexion perdue : reconnexion…",

  "tracking.title": "Le suivi",
  "tracking.grid": "Grille",
  "tracking.player": "Joueur",
  "tracking.marks": "Cases cochées",
  "tracking.lines": "Lignes",
  "tracking.free": "libre",
  "tracking.reserved": "{count} grilles réservées sur {grids}.",
  "tracking.bingo": "Bingo ! {pseudo}, grille {n} : {lines} ligne(s).",
  "tracking.announce":
    "L'annonce du gagnant vous revient : les joueurs ne voient pas ces alertes.",
  "tracking.play": "Jouer aussi : ouvrir la page des joueurs",

  "error.identifierTaken": "Cet identifiant est déjà pris.",
  "error.registrationClosed":
    "Les inscriptions sont fermées sur cette instance : demandez un compte à la personne qui l'héberge.",
  "error.invalidCredentials": "Identifiant ou mot de passe incorrect.",
  "error.identifierFormat":
    "L'identifiant a 3 à 20 caractères : lettres sans accent, chiffres, - et _.",
  "error.passwordShort": "Le mot de passe a 8 caractères au moins.",
  "error.tooManyAttempts":
    "Trop d'essais pour cet identifiant : réessayez dans {seconds} s.",
  "error.notLoggedIn": "Connectez-vous d'abord.",
  "error.name": "Un nom de partie a de 1 à 60 caractères.",
  "error.noGame": "Cette partie n'existe pas.",
  "error.notCreator": "Seul le créateur de la partie peut faire cela.",
  "error.closed": "La partie est close.",
  "error.tooFewWords": "Il faut {count} mots au moins.",
  "error.tooManyWords": "{count} mots au plus.",
  "error.wordLength": "Un mot a de 1 à {max} caractères.",
  "error.wordUsed": "Ce mot est sur une grille : il ne peut pas être retiré.",
  "error.joinFirst": "Rejoignez d'abord la partie avec un pseudo.",
  "error.alreadyJoined": "Vous avez déjà rejoint cette partie.",
  "error.notReserving": "Les réservations ne sont pas ouvertes.",
  "error.notPlaying": "Le jeu n'a pas encore commencé.",
  "error.notYourGrid": "Ce n'est pas votre grille.",
  "error.gridTaken":
    "Cette grille vient d'être prise : choisissez-en une autre.",
  "error.allTaken": "Toutes les grilles sont prises.",
  "error.oneGrid": "Vous avez déjà une grille.",
  "error.tooManyMessages": "Trop d'actions d'un coup : attendez un instant.",
  "error.step": "Cette étape n'est pas la suivante : rechargez la page.",
  "error.network": "Le serveur ne répond pas : vérifiez la connexion.",
  "error.unknown": "La demande a été refusée.",
} as const;

/** A key of the texts of the interface. */
export type TextKey = keyof typeof fr;

/** The texts of one language: every key of the French table. */
export type Texts = Readonly<Record<TextKey, string>>;
