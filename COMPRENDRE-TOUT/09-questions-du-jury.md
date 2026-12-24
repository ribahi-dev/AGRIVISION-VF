# 9. Les questions du jury

Répondez **d'abord à voix haute**, puis comparez. Une bonne réponse tient en trois phrases : l'idée, la raison, un exemple du projet. Si vous ne savez pas : « Nous ne l'avons pas testé, mais voici comment je le vérifierais. »

## Le projet

**Présentez votre projet en 30 secondes.**

Une application Android qui donne un premier avis sur la maladie d'une plante à partir d'une photo, même sans réseau. Si la plante est malade, l'agriculteur signale un foyer et ses voisins à moins de 10 km sont alertés. Elle existe en français et en arabe.

**Qu'est-ce qui la distingue d'une application qui appelle simplement une IA ?**

Trois choses : notre propre modèle, mesuré ; le fonctionnement hors ligne sans perte ni doublon ; et les alertes entre voisins, qui demandent trois bases bien coordonnées.

**Quelle a été la plus grande difficulté ?**

Préparez une réponse **personnelle**. Exemples réels du projet : cinq défauts visibles seulement sur l'émulateur Android, ou le modèle qui risquait d'apprendre le fond des photos au lieu de la feuille.

**Avez-vous utilisé une IA pour programmer ?**

Répondez la vérité. Dites ce qu'elle a produit, comment vous l'avez relu, testé et compris, puis proposez d'expliquer n'importe quel fichier. Cacher cette aide serait bien plus risqué que la dire.

## Développement mobile

**Pourquoi React Native et pas Kotlin ou Flutter ?**

Un seul code JavaScript, des éléments natifs, et la demande du module. Kotlin reste utilisé là où il est nécessaire : l'exécution du modèle dans le téléphone.

**Pourquoi Redux alors que `useState` existe ?**

L'historique est lu par l'accueil, l'historique et le résultat. Redux donne une source unique. Ce qui concerne un seul écran reste dans `useState`.

**Expliquez le cycle d'une action.**

`dispatch`, puis `pending`, puis `fulfilled` ou `rejected`. Le reducer change l'état et les écrans abonnés se redessinent.

**Comment gérez-vous l'absence de réseau ?**

On enregistre avant d'envoyer. La photo attend dans SQLite, le téléphone donne un avis provisoire, puis la synchronisation envoie avec le même identifiant.

**Où sont rangés les jetons ?**

Dans SecureStore, chiffré par Android. Pas dans SQLite, qui n'est pas chiffré.

**Pourquoi la carte est-elle une page web ?**

Leaflet et OpenStreetMap ne demandent ni clé ni carte bancaire. L'inconvénient : la carte a besoin d'Internet.

**Comment fonctionne l'arabe ?**

Deux dictionnaires avec les mêmes clés, un test qui vérifie qu'aucune ne manque, et `I18nManager` pour la lecture de droite à gauche, ce qui demande un redémarrage de l'application.

**Que se passe-t-il si l'utilisateur refuse la caméra ?**

Un message explique son utilité, et la galerie reste possible. Après un refus définitif, un bouton ouvre les réglages.

**L'application marche-t-elle sur iPhone ?**

Oui, elle a été essayée sur un iPhone avec Expo Go. Le diagnostic hors ligne n'existe que sur Android.

**Pourquoi pas de notifications ?**

Il faut un service comme Firebase et un compte. Aujourd'hui, les alertes s'affichent quand on ouvre l'application. C'est notre première amélioration.

## Bases de données et NoSQL

**Pourquoi trois bases ? N'est-ce pas trop ?**

PostgreSQL pour les règles et les liens, MongoDB pour les documents et la géographie, Redis pour la vitesse et les durées de vie. Pour une petite application réelle, PostgreSQL seul pourrait suffire. Ici, le but est aussi de montrer quand chaque modèle convient.

**Comment garantissez-vous la cohérence entre les bases ?**

Pas par une transaction commune, elle n'existe pas ici. L'outbox garde le travail à faire dans la même transaction que la donnée ; le worker l'exécute et recommence si nécessaire. C'est une cohérence à terme.

**Que se passe-t-il si Redis tombe ?**

Aucune donnée importante n'est perdue. Fiches et carte sont lues dans MongoDB. Le renouvellement du jeton est refusé, car on ne peut plus vérifier qu'il n'est pas annulé.

**Pourquoi Pub/Sub, alors qu'il perd des messages ?**

Il est simple et immédiat. La perte est compensée par `alertes_creees = false` et un rattrapage chaque minute. Redis Streams ou Kafka garderaient les messages, avec plus de complexité.

**Expliquez le théorème CAP avec votre projet.**

Si MongoDB est coupé en deux, le côté sans majorité n'accepte plus d'écritures : il préfère la cohérence. Redis avec Sentinel préfère revenir vite, au risque de perdre une écriture très récente.

**Pourquoi trois nœuds MongoDB et pas deux ?**

L'élection demande une majorité. Avec deux nœuds, le survivant est seul : 1 sur 2 n'est pas une majorité.

**Avez-vous vraiment testé les pannes ?**

Oui, sur un PC avec Docker : le primaire MongoDB arrêté brutalement, retour en 8,6 à 10,5 s sans erreur ; le maître Redis, 6,5 à 6,6 s avec 4 à 5 appels en erreur. Limite : tout est sur la même machine.

**Quel index avez-vous créé, et qu'apporte-t-il ?**

(utilisateur, date) pour l'historique : 1,93 ms sans, 0,05 ms avec, sur 10 000 diagnostics. Pour une requête qui lit toute la table, l'index n'apporte presque rien.

**Imbriquer ou référencer dans MongoDB ?**

Les symptômes sont imbriqués dans la fiche, car on les lit toujours ensemble. L'alerte **référence** le signalement, car son statut change : une copie deviendrait fausse.

**Est-ce du Big Data ?**

Par le volume, non : 10 000 lignes de test. Le projet montre des techniques utiles quand le volume grandit. Dites-le honnêtement, puis expliquez ce que vous changeriez pour des millions de photos.

**Et l'injection SQL ?**

L'ORM et les requêtes paramétrées séparent le code des données. Pour MongoDB, les serializers imposent des types, donc on ne peut pas glisser un opérateur `$ne`.

## Intelligence artificielle

**Quelle est la précision ?**

98,71 % sur 3 805 photos de laboratoire jamais vues. **Ajoutez tout de suite :** sur 200 photos trouvées sur Internet, 54 % en première position et 86 % parmi les trois premières. C'est ce second chiffre qui ressemble à la réalité.

**99 %, n'est-ce pas suspect ?**

Bonne question. PlantVillage est facile : une feuille, un fond uni. Nous avons évité deux pièges : les photos d'une même feuille restent ensemble, et le fond est changé pour une partie des photos.

**Comment avez-vous amélioré le modèle ?**

En testant avec des photos de Google, il répondait presque toujours « incertain ». Nous avons ajouté de vraies photos (collection PlantDoc) à l'apprentissage. La bonne réponse en premier est passée de 25,5 % à 54 %, sur des photos mises de côté. En échange, il perd 0,3 point en laboratoire.

**Pourquoi un seuil de 0,75 ?**

C'est le plus petit seuil qui donne 99 % de bonnes réponses en laboratoire et 75 % sur Internet, sur la partie validation. Sous le seuil, l'application montre les maladies les plus probables à comparer.

**Que répond-il devant un pommier ?**

Normalement « incertain ». Mais 16 % des feuilles d'espèces inconnues, photographiées en laboratoire, reçoivent encore une réponse fausse (2,5 % sur les photos d'Internet). C'est pourquoi l'application permet de vérifier avec Gemini et affiche toujours un avertissement.

**Pourquoi garder votre modèle si Gemini existe ?**

Hors ligne, rapide, gratuit, mesuré, et la photo reste chez nous. Gemini complète pour les autres plantes.

**Gemini est-il fiable ?**

Sur notre petit essai, 8 bons résultats sur 11. Il s'est trompé en se disant très sûr. Ce n'est pas assez de photos pour conclure, et c'est une raison de montrer sa certitude et les autres possibilités.

**Quelle est l'erreur la plus grave ?**

Annoncer saine une plante malade. Sur le test : 4 sur 3 213 en laboratoire, et 0 sur 176 sur les photos d'Internet.

**Avez-vous le droit d'utiliser ces photos ?**

PlantVillage est une collection publique, que nous citons. PlantDoc est sous licence CC BY 4.0 : on peut l'utiliser en citant les auteurs. Les photos d'olivier n'ont **aucune licence indiquée** : nous citons les auteurs et ne les publions pas. Il faudrait leur accord avant un usage autre que ce projet d'études.

**Et après le diagnostic ?**

L'application propose un plan d'action à cocher, rappelle le contrôle 7 jours plus tard, et montre sur la carte le risque autour du champ. Elle annonce aussi les jours favorables au mildiou, avant que la maladie n'apparaisse.

**D'où vient le risque météo ?**

Des critères de Hutton : deux jours de suite à 10 °C ou plus, avec au moins 6 heures très humides. Ils ont été établis au Royaume-Uni pour la pomme de terre. Leur valeur au Maroc n'est pas vérifiée : c'est une aide à la vigilance.

## Sécurité et vie privée

**Que se passe-t-il si quelqu'un vole la base PostgreSQL ?**

Les mots de passe sont hachés. Les emails et les zones, eux, seraient lisibles : il faudrait chiffrer le disque du serveur.

**Pourquoi un compte par programme ?**

C'est le moindre privilège. Le worker n'a pas besoin des emails, il ne peut donc pas les lire. `test_securite.py` le prouve.

**La position des agriculteurs est-elle publique ?**

Non. La zone demande un consentement et n'est envoyée à personne. Un foyer montre sa position, jamais son auteur.

**HTTP n'est-il pas dangereux ?**

Si. Il n'est accepté que vers une adresse locale, pour le développement. Sur Internet, l'application exige HTTPS, fourni par Caddy.

## Limites et suite

**Que feriez-vous avec trois mois de plus ?**

D'abord des essais avec de vrais agriculteurs et de vraies photos, puis la relecture des fiches par un agronome, les notifications, et enfin de nouvelles plantes comme les agrumes et le blé.

**Et avec 100 000 utilisateurs ?**

Plusieurs copies de l'API derrière un répartiteur, plusieurs workers, les photos dans un stockage dédié, et une vraie file de messages. L'API n'a presque pas d'état en mémoire, donc la copier est possible.

## Un guide par module

Minutage, démonstration et questions propres à chaque enseignant : [NoSQL & Big Data](../soutenance/nosql/GUIDE.md), [Développement mobile](../soutenance/mobile/GUIDE.md).

## Quels passages montrer selon le module

| Module | À développer | À passer vite |
| --- | --- | --- |
| Développement mobile | Écrans, Redux, hors ligne, Kotlin, essais | Réplication, index |
| NoSQL & Big Data | Trois bases, outbox, pannes, index, requêtes | Design, animations |

Le détail et le minutage sont dans les notes de la présentation.

## Trois pièges à éviter

1. **Dire « 99 % » sans dire « en laboratoire ».** Le jury posera la question.
2. **Dire « ça marche sur tous les téléphones ».** L'essai a été fait sur un iPhone et sur un émulateur Android. Essayez un vrai Android avant la soutenance.
3. **Réciter.** Montrez un fichier et expliquez-le : c'est bien plus convaincant.
