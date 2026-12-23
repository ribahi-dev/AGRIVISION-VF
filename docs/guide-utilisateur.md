# Guide d'utilisation

Le résultat de l'application est une aide. Il ne remplace pas l'avis d'un technicien agricole.

## Agriculteur

**Créer un compte.** Au premier lancement, touchez *Commencer*, puis *Créer un compte*. Le mot de
passe doit avoir 8 caractères ou plus.

**Analyser une plante.**

1. Ouvrez *Scanner* et autorisez la caméra, ou choisissez une photo dans la galerie.
2. Cadrez une seule feuille, de près, nette et en plein jour. Les plantes reconnues sont la tomate,
   la pomme de terre et le poivron.
3. Touchez *Analyser*.

| Résultat | Que faire |
| --- | --- |
| Plante malade | Lire la fiche et les conseils, puis signaler le foyer si vous le souhaitez |
| Aucune maladie détectée | Continuer à surveiller les plants |
| Résultat incertain | Reprendre la photo, plus près et mieux éclairée |
| En attente d'envoi | Il n'y a pas de réseau : la photo partira quand vous rouvrirez l'accueil avec du réseau |
| Résultat simulé | Le modèle d'IA n'est pas installé sur le serveur : ne pas en tenir compte |

**Signaler un foyer.** Depuis un résultat *Plante malade*, touchez *Signaler ce foyer* et corrigez la
position sur la carte si besoin. Les voisins voient la position et le commentaire, jamais votre nom.

**Recevoir des alertes.** Dans *Profil*, puis *Zone d'alerte*, touchez le centre de vos parcelles et
acceptez l'utilisation de cette zone. Vous verrez dans *Alertes* les foyers signalés à moins de
10 km. Les alertes s'affichent dans l'application : il n'y a pas de notification quand elle est
fermée.

**Sans réseau.** L'historique et les fiches déjà ouvertes restent lisibles. La carte et l'analyse
demandent Internet.

**Changer de langue, supprimer son compte.** Dans *Profil*. La suppression efface les diagnostics, les
photos et les alertes. Les signalements restent, sans votre nom ni votre commentaire.

## Technicien agricole

Un administrateur donne ce rôle. Ouvrez *Carte*, touchez un foyer, puis *Confirmer le foyer* ou
*Rejeter*. Un foyer rejeté disparaît de la carte, et les voisins alertés voient qu'il a été rejeté.
Un foyer disparaît aussi au bout de 30 jours.

## Administrateur

Depuis *Profil* :

- *Statistiques* : comptes, maladies les plus détectées, foyers par semaine, confiance du modèle ;
- *Comptes* : chercher un email et changer un rôle.

Le bouton *Modifier* d'une fiche maladie change son texte dans la langue affichée.

Le premier administrateur se crée sur le serveur (voir le [README](../README.md)).
