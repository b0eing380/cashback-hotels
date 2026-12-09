# Cashback hôtels

Compare chaque jour le cashback iGraal et Widilo pour Hotels.com, Accor (France et Belgique) et Marriott, et affiche le meilleur taux.

Fonctionnement : un relevé automatique quotidien (GitHub Actions) écrit `docs/rates.json`. Une page web installable sur iPhone (PWA) l'affiche. Un widget Scriptable et une notification ntfy sont en option. Aucun Mac n'est nécessaire.

## Mise en route
1. Dépôt GitHub public contenant ce dossier (le dossier `.github` doit y être).
2. *Settings → Pages* : branche `main`, dossier `/docs`.
3. *Settings → Actions → General → Workflow permissions* : « Read and write permissions ».
4. *Actions → Relevé quotidien des taux → Run workflow* pour le premier relevé.
5. Sur l'iPhone, ouvrir la page du site dans Safari → Partager → « Sur l'écran d'accueil ».

## Widget écran d'accueil (Scriptable)
1. Installer l'app gratuite **Scriptable** (App Store).
2. Scriptable → **+** → coller le contenu de `widget/cashback-widget.js` → nommer le script « Cashback ».
3. Écran d'accueil : appui long → **+** → **Scriptable** → choisir petit ou moyen widget → Ajouter.
4. Appui long sur le widget → **Modifier le widget** → *Script* : « Cashback ».

## Logos
La page prend les logos des enseignes et des sites sur l'icône publique de leur domaine. Pour imposer un logo : déposer un fichier `docs/logos/<domaine>.png` (ex. `docs/logos/igraal.com.png`). Domaines utilisés : hotels.com, accor.com, marriott.com, igraal.com, widilo.fr.

## Apparence
Écran sombre de type cockpit (toujours sombre, pas de mode clair) : grand taux, « UPD hh:mmZ » = heure du dernier relevé en UTC (la date s'ajoute si le relevé n'est pas du jour), et une ligne ambre « RATES OLDER THAN 24H » si le relevé a plus de 24 h. Le widget Scriptable reprend le même style.

## Bouton ACTIVATE
Il clignote (noir sur cyan, puis cyan sur noir) et ouvre la page de l'enseigne chez le site de cashback retenu. L'application iGraal déclare gérer les adresses en `/codes-promo/*` et celle de Widilo gère tous les chemins sauf sept exclus (fichiers `apple-app-site-association` des deux sites, consultés le 9 décembre 2026). L'iPhone doit donc ouvrir l'application si elle est installée. Non vérifié sur un iPhone : à tester (un appui long sur le bouton propose « Ouvrir dans … » si c'est pris en charge). Depuis une application ajoutée à l'écran d'accueil, l'ouverture peut se faire dans le navigateur ; le widget Scriptable passe par le système et doit ouvrir l'application. Pour forcer un lien d'application précis, renseigner `"app_url"` sur la source dans `scraper/sources.json`.

## Limites connues
- Taux Accor : ce sont des maximums par famille de marques, pas le taux de chaque hôtel. L'affichage ne le précise plus (choix de l'utilisateur).
- Le script lit les pages comme un visiteur non connecté. Un taux réservé aux membres ou personnalisé peut différer.
- Poulpeo n'est pas lisible automatiquement (blocage 403 des serveurs GitHub) et a été retiré.
- Le comparateur ne tient pas compte du prix de la chambre ni des codes promo (non cumulables avec le cashback chez Hotels.com).

## Règle de recommandation
Le taux affiché le plus élevé gagne. À égalité, un taux exact passe avant un taux « jusqu'à ».
