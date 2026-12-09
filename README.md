# Cashback hôtels

Compare chaque jour le cashback iGraal, Widilo et Poulpeo pour Hotels.com, Accor et Marriott, et donne la meilleure option.

Fonctionnement : un relevé automatique quotidien (GitHub Actions) écrit `docs/rates.json`. Une page web installable sur iPhone (PWA) l'affiche. Un widget Scriptable et une notification ntfy sont en option. Aucun Mac n'est nécessaire.

## Mise en route (≈ 20 min, depuis l'iPhone ou un PC)

1. Créer un compte GitHub, puis un dépôt **public** (Pages gratuit) et y envoyer le contenu de ce dossier (« Add file → Upload files »). Le dossier `.github` doit être envoyé aussi.
2. Dépôt → *Settings → Pages* : source = branche `main`, dossier `/docs`.
3. Dépôt → *Settings → Actions → General → Workflow permissions* : « Read and write permissions ».
4. Dépôt → *Actions → Relevé quotidien des taux → Run workflow*. Ouvrir le journal de l'exécution : chaque ligne indique le taux lu ou l'erreur rencontrée.
5. Sur l'iPhone, ouvrir `https://VOTRE-PSEUDO.github.io/VOTRE-DEPOT/` dans **Safari** → Partager → « Sur l'écran d'accueil ».

### Notification quotidienne (option)
1. Installer l'app gratuite **ntfy** (App Store) et s'abonner à un nom de sujet difficile à deviner.
2. Dépôt → *Settings → Secrets and variables → Actions* : secret `NTFY_TOPIC` = ce nom de sujet.

### Widget écran d'accueil (option)
Installer **Scriptable** (App Store, gratuit), y coller `widget/cashback-widget.js`, régler `RATES_URL`, puis ajouter un widget Scriptable à l'écran d'accueil.

## Points à vérifier au premier lancement
- Les pages iGraal, Widilo et Poulpeo peuvent bloquer les requêtes automatiques (erreur 403). Dans ce cas, le journal l'indique et la source apparaît « non relevée » dans l'app. Solution de repli : lecture avec un vrai navigateur (Playwright) dans le même workflow.
- Le lecteur de taux est testé sur des extraits de texte vus sur les pages, pas sur leur HTML réel. Si un taux est faux ou absent, la page de l'app l'indique (⚠ quand plusieurs taux différents sont trouvés).
- URL manquantes dans `scraper/sources.json` : Poulpeo (3) et Widilo/Accor (1). Les renseigner avec l'adresse de la page marchand.
- Joko n'est pas inclus : pas de page web publique identifiée.

## Règle de recommandation
Le taux affiché le plus élevé gagne. À égalité, un taux exact passe avant un taux « jusqu'à ». Le comparateur ne tient pas compte du prix de la chambre, des codes promo (non cumulables avec le cashback sur iGraal/Hotels.com) ni des conditions propres à chaque enseigne.
