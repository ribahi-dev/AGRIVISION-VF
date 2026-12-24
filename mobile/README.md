# Application mobile

React Native avec Expo, en JavaScript.

## Lancer sur un téléphone Android

1. Démarrer le serveur (voir le README principal), avec l'adresse IP du PC dans `infra/.env`.
2. Brancher le PC et le téléphone sur le **même Wi-Fi**.
3. Installer l'application **Expo Go** sur le téléphone. Elle doit accepter le SDK 58.
4. Dans ce dossier :

   ```bash
   npm install
   npx expo start
   ```

5. Scanner le QR code avec Expo Go.

L'application trouve seule l'adresse du PC. Si cela échoue, copier `.env.example` en `.env`, y
écrire l'adresse et relancer.

| Problème | Solution |
| --- | --- |
| « Pas de connexion au serveur » | Ouvrir `http://IP_DU_PC:8000/api/health` dans le navigateur du téléphone |
| Cette page ne répond pas | Autoriser le port 8000 dans le pare-feu Windows |
| Erreur 400 sur cette page | Ajouter l'IP à `DJANGO_ALLOWED_HOSTS` dans `infra/.env`, puis relancer Docker Compose |
| Carte grise | La carte a besoin d'Internet, pas seulement du Wi-Fi local |

## Version pour navigateur

`LANCER.bat` construit cette version avec `mobile/Dockerfile` et affiche un code QR. Caddy sert la page et
l'API à la même adresse, car l'API refuse les autres sites. Les fichiers `*.web.js` remplacent ce qui n'existe
pas dans un navigateur :

| Téléphone | Navigateur |
| --- | --- |
| SQLite | IndexedDB |
| Coffre chiffré | localStorage |
| Caméra dans l'écran | Appareil photo du téléphone |
| Diagnostic sans réseau | Non disponible : utiliser l'APK |

## Vérifier

```bash
npm run lint
npm test
```
