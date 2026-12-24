# Guide de soutenance : NoSQL et Big Data

Vous avez **10 minutes strictes** devant Mme Mouttalib : 2 minutes de contexte, 4 de démonstration, 3 de technique, 1 de synthèse. Elle note surtout ce qu’elle voit marcher : trois bases, des droits limités et une panne en direct.

## Ce qu’il faut rendre, et quand

| Quoi | Quand | État |
| --- | --- | --- |
| Formulaire d’inscription du groupe | Dès que possible | À faire par le groupe |
| Présentation en PPT ou PDF | Une semaine avant (formulaire ouvert à J-7, fermé 12 h avant) | Prête : noms à compléter |
| Vidéo de démonstration technique | En même temps que la présentation | **À filmer** (plan plus bas) |
| Rapport | Non demandé par l’énoncé | Prêt : à donner en plus |

L’énoncé propose deux options pour les 3 minutes techniques. Nous avons pris l’**option B, Sécurité et Résilience**, parce qu’elle se prouve en direct. L’option A, Données, reste couverte par les annexes de la présentation et par les chapitres 2 et 3 du rapport.

## Le déroulé, minute par minute

Le temps de parole doit être partagé. Voici un partage pour quatre personnes ; mettez vos noms à la place des lettres.

| Temps | Qui | Diapositive | Ce qui se passe |
| --- | --- | --- | --- |
| 0:00 à 2:00 | A | 1 à 4 | L’application en une phrase, les trois sortes de données, le choix des bases, l’architecture |
| 2:00 à 4:00 | B | 5 | Sur le téléphone : analyser, lire la fiche, signaler ; l’alerte arrive chez le voisin |
| 4:00 à 6:00 | C | 5 | Sur le PC : le trajet du foyer dans les trois bases, puis une console |
| 6:00 à 6:45 | B | 6 | Les droits : choix 2 du menu, sept refus |
| 6:45 à 7:30 | C | 7 | Qui prend le relais dans chaque base |
| 7:30 à 9:00 | D | 8 | La panne de MongoDB : choix 4 du menu |
| 9:00 à 9:30 | A | 9 | Acquis et limites |
| 9:30 à 10:00 | D, puis tous | 9 | Première question |

Le texte à dire est dans les notes sous chaque diapositive.

## Préparer le PC

1. Double-cliquez sur `DEMO-NOSQL.bat`. Il démarre les bases répliquées, l’application et le menu. La première fois demande plusieurs minutes et Internet.
2. Notez les trois comptes affichés et leur mot de passe : `agriculteur@demo.ma`, `voisin@demo.ma` et `technicien@demo.ma`. Le choix 9 donne de nouveaux mots de passe.
3. Scannez le code QR avec deux téléphones. Connectez l’agriculteur sur l’un, le voisin sur l’autre.
4. Mettez la photo `photos-de-test/1-laboratoire/tomate-mildiou-2.jpg` dans la galerie du premier téléphone.
5. Faites une fois tout le parcours, puis laissez tout ouvert.

Gardez environ 1 Go de mémoire libre : fermez le navigateur et les jeux. Les comptes créés avec `LANCER.bat` n’existent pas ici, car les deux modes ont des bases séparées.

## La démonstration, étape par étape

### Sur le téléphone (B, 2 minutes)

1. **Scanner**, puis choisir la photo dans la galerie, puis **Analyser**. Dites : « PostgreSQL enregistre le diagnostic et le travail à faire dans une seule transaction. »
2. Ouvrez la **fiche** du mildiou. Dites : « La fiche vient de MongoDB. Redis en garde une copie pendant une heure. »
3. **Signalez le foyer**. Dites : « MongoDB enregistre la position, Redis trouve les voisins à moins de 10 km. »
4. Le voisin ouvre l’onglet **Accueil**, ou tire l’écran vers le bas. L’alerte apparaît.

### Sur le PC (C, 2 minutes)

1. Tapez **3** : le même foyer s’affiche dans les trois bases.
2. Tapez **7** pour la console MongoDB, puis collez une commande :

```javascript
db.signalements.find().sort({ date: -1 }).limit(1)
```

3. Montrez `position` (longitude d’abord) et `alertes_creees: true`. Tapez `exit` pour revenir au menu.

### Les droits (B, 45 secondes)

Tapez **2**. Sept actions interdites sont essayées avec les comptes de l’application. Les bases refusent les sept.

### La panne (D, 1 minute 30)

Tapez **4**. L’application est appelée deux fois par seconde, puis le primaire de MongoDB s’arrête. Pendant l’attente, d’environ 10 secondes, expliquez : « Les deux nœuds restants votent et élisent un nouveau primaire. » À la fin, montrez que le nom du primaire a changé.

Le choix 5 fait la même chose pour Redis. Gardez-le pour une question.

## La vidéo à envoyer avant

Visez 5 à 6 minutes, filmées avec l’enregistreur d’écran de Windows (**Windows + Maj + S**, puis l’icône vidéo) et l’enregistrement d’écran du téléphone. L’énoncé demande quatre choses, dans cet ordre conseillé :

| Durée | À montrer | Comment |
| --- | --- | --- |
| 1:30 | L’application en action | Connexion, photo, fiche, signalement, alerte du voisin |
| 1:30 | Les consoles des trois bases | Choix 3, puis 6, 7 et 8 avec les commandes ci-dessous |
| 1:00 | Les rôles et les droits | Choix 2, puis `ACL LIST` dans Redis |
| 1:30 | La réplication | Choix 1, puis 4, puis encore 1 |

Regardez la vidéo avant l’envoi : aucun mot de passe ni clé Gemini ne doit apparaître. Commencez l’enregistrement après l’affichage des comptes, ou utilisez le choix 9 après le tournage. `ACL LIST` montre des mots de passe hachés : coupez cette commande si vous préférez, le choix 2 suffit.

### Commandes à coller

PostgreSQL (choix 6) :

```sql
SELECT resultat, COUNT(*) FROM diagnostic GROUP BY resultat;
SELECT client_addr, state, sync_state FROM pg_stat_replication;
SET ROLE agri_readonly;
SELECT email FROM utilisateur;
```

La dernière ligne doit être refusée. Tapez `\q` pour sortir.

MongoDB (choix 7) :

```javascript
rs.status().members.map(m => m.name + " " + m.stateStr)
db.signalements.getIndexes()
```

Redis (choix 8) :

```text
INFO replication
GEOSEARCH geo:foyers FROMLONLAT -7.58 33.26 BYRADIUS 10 km ASC WITHDIST
ACL DRYRUN agri_app FLUSHALL
```

## Les questions probables

**Pourquoi trois bases ? PostgreSQL seul ne suffirait pas ?** Pour une petite application, il pourrait suffire. Nous avons séparé trois besoins : l’exactitude, les documents et la vitesse. Le coût est la synchronisation, réglée par la boîte d’envoi.

**Comment garantissez-vous la cohérence entre les trois ?** Le diagnostic et le travail à faire sont écrits dans une même transaction PostgreSQL. Le worker exécute ce travail plus tard, et peut le refaire sans créer de doublon. C’est une cohérence à terme.

**Pourquoi trois nœuds MongoDB et pas deux ?** Pour élire un primaire, il faut une majorité. Avec deux nœuds, le survivant a 1 voix sur 2 : ce n’est pas une majorité.

**Pourquoi PostgreSQL ne bascule-t-il pas tout seul ?** Avec deux nœuds, le réplica ne sait pas si le primaire est mort ou si le réseau est coupé. Deux primaires en même temps abîmeraient les données. Un outil comme Patroni, avec un troisième vote, le ferait.

**Que se passe-t-il si Redis tombe ?** Rien d’important n’est perdu : les fiches et les foyers sont dans MongoDB. Le renouvellement d’un jeton est refusé pendant la coupure.

**Réplication ou sharding ?** La réplication copie les mêmes données sur plusieurs nœuds, pour survivre à une panne. Le sharding partage les données entre les nœuds, pour le volume. Nous avons la première, pas le second.

**La réplication remplace-t-elle une sauvegarde ?** Non. Une suppression par erreur est copiée partout. Il faut aussi des sauvegardes ; le projet contient les scripts.

**Où est le théorème CAP ?** Pendant une coupure, MongoDB préfère la cohérence : sans majorité, il n’accepte plus d’écriture. Redis avec Sentinel préfère revenir vite, au risque de perdre une écriture très récente.

**Est-ce du Big Data ?** Par le volume, non : 10 000 diagnostics fictifs. Par les techniques, oui en partie : cache, index, agrégation, traitement en arrière-plan. Pour des millions de photos, nous ajouterions le sharding, Kafka et Spark.

**Que prouve un index ?** L’historique d’un compte passe de 1,93 ms à 0,05 ms. Pour une statistique qui lit presque toute la table, l’index n’apporte presque rien.

**Imbriquer ou référencer ?** Les symptômes sont imbriqués dans la fiche, car on les lit ensemble. L’alerte référence le foyer, car son statut change.

**Et l’injection ?** Les requêtes sont paramétrées. Pour MongoDB, l’API vérifie les types : un utilisateur ne peut pas glisser un opérateur comme `$ne`.

**Avez-vous utilisé une IA pour programmer ?** Dites la vérité, dites ce que vous avez vérifié, puis proposez d’expliquer un fichier.

## Si quelque chose ne marche pas

| Problème | Que faire |
| --- | --- |
| Pas d’Internet dans la salle | Partage de connexion d’un téléphone, ou montrer l’application dans le navigateur du PC |
| Le téléphone ne s’ouvre pas | Passer la vidéo pendant les 2 minutes de B, garder le menu en direct |
| La panne dure plus de 20 secondes | Continuer à parler ; montrer la capture de la diapositive 8 |
| Une base ne démarre pas | Choix 0, puis relancer `DEMO-NOSQL.bat` |
| Il reste moins d’une minute | Passer directement à la diapositive 9 |

## La veille

- [ ] Les noms sont écrits dans la présentation et le rapport
- [ ] La vidéo et la présentation sont envoyées par le formulaire
- [ ] La panne de MongoDB a été essayée sur le PC de la soutenance
- [ ] Deux répétitions chronométrées, moins de 10 minutes
- [ ] Chaque membre sait expliquer sa partie sans lire
- [ ] La vidéo et le PDF de la présentation sont aussi sur une clé USB
- [ ] Le chargeur, un câble HDMI et les deux téléphones sont dans le sac

## Les fichiers de ce dossier

- [Rapport en PDF](Rapport-NoSQL-Big-Data.pdf) et [en Word](Rapport-NoSQL-Big-Data.docx), à compléter
- [Présentation en PDF](Presentation-NoSQL-Big-Data.pdf)
