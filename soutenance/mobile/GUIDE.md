# Guide de soutenance : Développement mobile

La présentation finale dure **10 à 15 minutes**. La nôtre en prend 13 : 1 minute 30 pour le besoin, 4 minutes de démonstration, 6 minutes pour l’application, 1 minute 30 pour le bilan. Le sujet interdit le code non compris : attendez-vous à devoir ouvrir et expliquer un fichier.

## Ce qu’il faut rendre

| Livrable demandé | Où il est | État |
| --- | --- | --- |
| 1. Cahier des charges | [Version 2.1](../cahier-des-charges/Cahier-des-charges-v2.1.pdf) | Prêt |
| 2. Dépôt GitHub | `ribahi-dev/AGRIVISION-VF` | Prêt |
| 3. Documentation utilisateur et technique | Dossier `docs` du dépôt | Prête |
| 4. Rapport de tests | `docs/rapport-de-tests.md` | Prêt |
| 5. Présentation finale | Présentation Développement mobile | Noms à compléter |
| Fiche des tâches par étudiant | Annexe du rapport | **À remplir** |
| Comptes rendus de réunions | Annexe du rapport | **À remplir** |

Remplissez les deux derniers avec ce qui s’est vraiment passé. L’enseignant peut comparer avec l’historique GitHub.

## Le déroulé, minute par minute

Voici un partage pour quatre personnes. Remplacez les lettres par vos noms, et donnez à chacun la partie qu’il connaît le mieux.

| Temps | Qui | Diapositive | Ce qui se passe |
| --- | --- | --- | --- |
| 0:00 à 1:30 | A | 1 à 3 | Le problème de l’agriculteur, puis la solution |
| 1:30 à 5:30 | B, avec A | 4 | Démonstration en direct |
| 5:30 à 7:15 | C | 5 et 6 | L’architecture, puis les notions du module |
| 7:15 à 9:00 | C | 7 et 8 | Le jeton renouvelé, puis le mode sans réseau |
| 9:00 à 10:30 | D | 9 et 10 | Les deux IA et leurs vrais résultats |
| 10:30 à 11:15 | D | 11 | Les tests |
| 11:15 à 12:15 | Tous | 12 | Chacun dit sa partie en une phrase |
| 12:15 à 13:00 | A | 13 et 14 | Limites, suite, conclusion |

Le texte à dire est dans les notes sous chaque diapositive.

## Préparer la démonstration

1. Double-cliquez sur `LANCER.bat` et attendez le code QR.
2. Créez trois comptes : un agriculteur, un voisin et un technicien. Donnez une zone d’alerte proche aux deux premiers.
3. Copiez dans la galerie `tomate-mildiou-2.jpg` et `tomate-saine-1.jpg`, du dossier `photos-de-test/1-laboratoire`, et une photo d’une autre plante, comme un pommier.
4. Installez l’APK sur un téléphone **Android**. Le diagnostic sans réseau n’existe que là : ni sur iPhone, ni dans le navigateur.
5. Faites à l’avance un diagnostic complet avec Gemini. S’il est lent ou si le quota est atteint, ouvrez-le depuis l’historique.

## La démonstration, étape par étape

| Durée | Geste | Phrase à dire |
| --- | --- | --- |
| 0:40 | Scanner la tomate malade, ouvrir le plan d’action | « L’anneau montre la confiance. Le plan se coche étape par étape. » |
| 0:40 | Scanner le pommier, puis accepter le diagnostic complet | « Notre modèle ne connaît pas cette plante. Avec accord, Gemini l’examine. » |
| 0:50 | Mode avion, scanner, couper le mode avion | « Le modèle tourne dans le téléphone. La photo partira seule, sans doublon. » |
| 0:50 | Signaler le foyer, montrer le téléphone du voisin | « Seuls les voisins à moins de 10 km sont prévenus, sans voir de nom. » |
| 0:30 | Confirmer avec le compte du technicien | « Les écrans changent selon le rôle. » |
| 0:30 | Passer en arabe | « Tout l’écran se retourne. » |

Sans téléphone Android, remplacez le mode avion par la diapositive 8 et dites-le franchement.

## Le code à savoir montrer

Préparez ces cinq fichiers dans VS Code, déjà ouverts. Chaque membre en choisit au moins un.

| Notion du module | Fichier | Ce qu’il faut expliquer |
| --- | --- | --- |
| Composants et hooks | `mobile/src/ecrans/Resultat.js` | Les props, `useState`, `useEffect` et les états affichés |
| Navigation | `mobile/src/navigation/index.js` | Les écrans privés n’existent pas sans session |
| État partagé | `mobile/src/store/session.js` | `dispatch`, puis `pending`, `fulfilled` ou `rejected` |
| API REST | `mobile/src/api/client.js` | L’intercepteur : erreur 401, un seul renouvellement, demande rejouée |
| Stockage local | `mobile/src/stockage/baseLocale.js` | La photo est écrite avant l’envoi |

L’explication ligne par ligne est dans `COMPRENDRE-TOUT/code`, pages 07 à 10.

## Les questions probables

**Pourquoi React Native ?**\
Un seul code JavaScript donne de vrais éléments Android et iOS, et le module le demande. Kotlin sert seulement à exécuter notre modèle dans le téléphone.

**Pourquoi Redux et pas seulement `useState` ?**\
L’historique est lu par trois écrans. Redux donne une seule source. Ce qui concerne un seul écran reste dans `useState`.

**Props ou state ?**\
Les props viennent du parent et ne se modifient pas. Le state appartient au composant ; le changer redessine l’écran.

**À quoi sert `useEffect` ?**\
À faire une action après l’affichage, par exemple charger des données. Son tableau de dépendances dit quand recommencer.

**Où sont gardés les jetons ?**\
Dans SecureStore, qui les chiffre. SQLite n’est pas chiffré, il garde seulement l’historique et les photos en attente.

**Comment évitez-vous les doublons hors ligne ?**\
Le téléphone crée un identifiant unique avant l’envoi. Si la photo part deux fois, le serveur reconnaît l’identifiant.

**Que se passe-t-il si l’utilisateur refuse la caméra ?**\
Un message explique pourquoi elle est utile, et la galerie reste possible.

**L’application marche-t-elle sur iPhone ?**\
Oui, essayée avec Expo Go. Le diagnostic sans réseau n’existe que sur Android.

**Pourquoi pas de notifications quand l’application est fermée ?** Il faut un service comme Firebase et un compte. Les alertes s’affichent à l’ouverture. C’est une suite prévue.

**Votre IA est-elle fiable ?**\
En laboratoire, 98,71 %. Sur 200 photos d’Internet, 54 % en première réponse et 86 % parmi les trois premières. C’est pourquoi l’application sait dire « résultat incertain ».

**Pourquoi votre modèle si Gemini existe ?**\
Il est gratuit, il marche sans réseau et la photo reste chez nous. Gemini complète pour les autres plantes.

**Comment avez-vous testé ?**\
57 tests pour l’application et 69 pour le serveur, lancés par GitHub à chaque proposition de code. L’APK est aussi essayé sur un émulateur Android.

**Avez-vous utilisé une IA pour programmer ?**\
Dites la vérité : ce qu’elle a produit, ce que vous avez relu et testé. Puis proposez d’expliquer un fichier au choix de l’enseignant.

## Si quelque chose ne marche pas

| Problème | Que faire |
| --- | --- |
| Le Wi-Fi de la salle bloque | Partage de connexion d’un téléphone, puis relancer `LANCER.bat` |
| Gemini ne répond pas | Ouvrir le diagnostic complet déjà fait, dans l’historique |
| Le téléphone ne s’affiche pas sur l’écran | Montrer l’application dans le navigateur du PC |
| Rien ne démarre | Passer la vidéo de secours et continuer |
| Vous ne savez pas répondre | « Nous ne l’avons pas testé, mais voici comment je le vérifierais. » |

## La veille

- [ ] Noms, encadrant, tâches et réunions sont remplis dans la présentation et le rapport
- [ ] L’APK est installé et essayé sur un vrai téléphone Android
- [ ] Chaque membre a expliqué un fichier à voix haute, sans notes
- [ ] Deux répétitions chronométrées, entre 12 et 14 minutes
- [ ] Une vidéo de secours et le PDF de la présentation sont sur une clé USB
- [ ] Les téléphones sont chargés, et un câble HDMI est prêt

## Les fichiers de ce dossier

- [Rapport en PDF](Rapport-Developpement-mobile.pdf) et [en Word](Rapport-Developpement-mobile.docx), à compléter
- [Présentation en PDF](Presentation-Developpement-mobile.pdf)
