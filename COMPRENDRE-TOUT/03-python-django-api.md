# 3. Python, Django et l'API

## Partie A. Python en dix minutes

```python
nom = "Tomate"                        # pas de const ni de point-virgule
liste = [1, 2, 3]
fiche = {"nom": "Mildiou", "id": 4}   # dictionnaire
fiche["nom"]

def doubler(x):                       # les blocs sont marqués par l'indentation
    return x * 2

if x > 3:
    print("grand")
else:
    print("petit")

for d in liste:
    print(d)

carres = [x * x for x in liste if x > 1]   # liste construite en une ligne
```

| Écriture | Sens |
| --- | --- |
| `f"Bonjour {nom}"` | Texte avec une variable |
| `None` | Rien |
| `a or b` | b si a est vide |
| `if m := chercher():` | Range **et** teste |
| `with ouvrir() as f:` | Ferme automatiquement à la fin |
| `try / except E as e` | Attrape une erreur |
| `raise Erreur()` | Provoque une erreur |
| `*liste`, `**dico` | Déplie |
| `@quelque_chose` | Décorateur : ajoute un comportement à la fonction |
| `a \| b` (dictionnaires) | Fusionne |

### Les classes

```python
class Fiche:
    def __init__(self, nom):
        self.nom = nom          # self : l'objet lui-même
    def titre(self):
        return self.nom.upper()

class FicheArabe(Fiche):        # hérite : reprend tout de Fiche
    pass
```

## Partie B. Une API, c'est quoi ?

Une **API** est une liste d'adresses auxquelles un programme peut envoyer des demandes. La nôtre suit le style **REST** : l'adresse désigne une chose, la méthode dit ce qu'on en fait.

| Méthode | Sens | Exemple |
| --- | --- | --- |
| `GET` | Lire | `GET /api/scans` |
| `POST` | Créer | `POST /api/reports` |
| `PATCH` | Modifier une partie | `PATCH /api/alerts/12` |
| `DELETE` | Supprimer | `DELETE /api/me` |

Les réponses sont en **JSON**, un format de texte :

```json
{ "resultat": "malade", "maladie": { "id": 6, "nom": "Mildiou de la tomate" }, "confiance": 0.95 }
```

### Les codes HTTP

| Code | Sens | Dans notre projet |
| --- | --- | --- |
| 200, 201 | Réussi, créé | Diagnostic enregistré |
| 204 | Réussi, rien à renvoyer | Déconnexion |
| 400 | Demande incorrecte | Fichier qui n'est pas une image |
| 401 | Qui êtes-vous ? | Jeton absent ou expiré |
| 403 | Vous n'avez pas le droit | Agriculteur qui confirme un foyer |
| 404 | Introuvable | Diagnostic d'une autre personne |
| 409 | Conflit | Identifiant déjà pris par quelqu'un d'autre |
| 429 | Trop de demandes | 5 mots de passe faux |
| 502 | Un service extérieur a échoué | Gemini n'a pas répondu |
| 503 | Une base est en panne | Redis arrêté |

Pourquoi 404 et pas 403 pour le diagnostic d'un autre ? Pour ne pas révéler qu'il existe.

## Partie C. Django et Django REST Framework

**Django** est un ensemble d'outils pour faire un serveur en Python. **DRF** y ajoute ce qu'il faut pour une API.

Une demande traverse toujours les mêmes étapes :

```mermaid
flowchart LR
    D[Demande] --> U[urls.py<br/>quelle classe ?]
    U --> J[Jeton<br/>qui ?]
    J --> P[Permission<br/>droit ?]
    P --> S[Serializer<br/>données correctes ?]
    S --> V[Vue<br/>travail]
    V --> R[Réponse JSON]
```

### Le modèle

Une classe Python devient une table SQL. C'est l'**ORM**.

```python
class Maladie(models.Model):
    culture = models.ForeignKey(Culture, on_delete=models.PROTECT)
    nom = models.CharField(max_length=100)

Maladie.objects.filter(culture__nom="Tomate")
# SELECT … FROM maladie JOIN culture … WHERE culture.nom = 'Tomate'
```

### La migration

Une **migration** est un fichier qui décrit un changement de la base. Tout le monde obtient ainsi les mêmes tables, dans le même ordre.

### Le serializer

Il vérifie ce qui arrive. Sans lui, on pourrait envoyer une latitude de 5000 ou un texte à la place d'un nombre.

### La vue

```python
class MesAlertes(APIView):
    def get(self, request):
        return Response([...])
```

Une méthode par verbe HTTP. `request.user` est la personne connectée.

## Partie D. La sécurité

### Le mot de passe

Il n'est jamais enregistré. On garde son **hachage** : un calcul facile dans un sens et pratiquement impossible à inverser. À la connexion, on refait le calcul et on compare.

### Le jeton JWT

Après la connexion, le serveur donne un **jeton** signé, comme un bracelet de festival. Il contient l'identifiant et une date de fin. Le serveur vérifie la signature sans rien chercher en base.

| Jeton | Durée | Sert à |
| --- | --- | --- |
| `access` | 15 minutes | Accompagner chaque demande |
| `refresh` | 7 jours | Obtenir un nouvel `access` |

Si l'`access` est volé, il devient vite inutile. Le `refresh`, plus précieux, voyage rarement.

**Et la déconnexion ?** Un jeton signé reste valable jusqu'à sa fin. On note donc son numéro dans Redis, avec une durée de vie égale au temps restant.

### Les autres protections

- 5 échecs, puis 15 minutes d'attente ;
- même message pour un email inconnu et un mauvais mot de passe ;
- photo vérifiée et réenregistrée : la position cachée dans le fichier disparaît ;
- chaque programme a son compte de base de données, avec le minimum de droits ;
- l'auteur d'un foyer n'est jamais envoyé aux voisins.

## Partie E. Le worker

Le **worker** est le même code Django, lancé par une autre commande, qui tourne en boucle. Il fait ce qui ne doit pas faire attendre l'utilisateur : créer les alertes, écrire les journaux, nettoyer.

Il n'a pas d'adresse et ne répond à personne. Il écoute Redis et regarde régulièrement la table `outbox`. Voir [les parcours](08-parcours-complets.md).

## Vérifiez-vous

1. Quelle différence entre 401 et 403 ?
2. À quoi sert un serializer ?
3. Pourquoi deux jetons ?
4. Pourquoi la création des alertes n'est-elle pas faite dans la vue ?

<details><summary>Réponses</summary>

1. 401 : le serveur ne sait pas qui vous êtes. 403 : il le sait, mais refuse.
2. À vérifier et convertir les données reçues.
3. Un court pour limiter les dégâts d'un vol, un long pour ne pas se reconnecter toutes les 15 minutes.
4. L'agriculteur attendrait la fin du travail, et une panne de Redis ferait échouer son signalement.

</details>

Suite : [Les bases de données](04-bases-de-donnees.md).
