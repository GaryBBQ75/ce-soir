# Mimo TV pour Android

Une enveloppe très fine (Trusted Web Activity) qui ouvre l'app en ligne en plein écran, sans barre d'adresse.
Une mise à jour du site arrive dans l'app sans repasser par Google.

- Identifiant : `com.garylegrill.mimotv`.
- Adresse du site : `host.txt` (domaine) et `path.txt` (chemin, vide si l'app a son propre domaine).
- Icônes : `store/icon-512.png` (fiche Play) et les déclinaisons dans `app/src/main/res/`, tirées de `public/icon.svg`.
- Fabrication : automatique sur GitHub à chaque changement de ce dossier (workflow « Mimo TV Android »).
  `MimoTV.aab`, `MimoTV.apk` et `journal.txt` arrivent dans « Releases ».
- Signature : secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

Pour que la barre d'adresse disparaisse, `https://garybbq75.github.io/.well-known/assetlinks.json` doit contenir
l'empreinte de la clé de signature du Play Store (Play Console > Intégrité de l'application) et celle de la clé d'envoi.

La clé d'envoi est aussi rangée sur le Drive de Gary, dossier « Mimo TV - clé Android ».
