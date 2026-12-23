# Guide d'utilisation

Le résultat de l'application est une aide. Il ne remplace pas l'avis d'un technicien agricole.

## Installer l'application

1. Sur un téléphone Android 10 ou plus récent, ouvrez la page
   [Releases](https://github.com/ribahi-dev/PROJET-DEV-MOBILE-V1/releases) et téléchargez
   `AgriVision-Maroc.apk`.
2. Ouvrez le fichier et acceptez l'installation. Android prévient que l'application ne vient pas du
   Play Store : c'est normal.
3. Sur l'écran de connexion, touchez *Serveur*, tapez l'adresse donnée par votre groupe, par exemple
   `192.168.1.20`, puis *Enregistrer*. L'application se souvient de cette adresse.

## Agriculteur

**Créer un compte.** Au premier lancement, touchez *Commencer*, puis *Créer un compte*. Le mot de
passe doit avoir 8 caractères ou plus.

**Analyser une plante.**

1. Ouvrez *Scanner* et autorisez la caméra, ou choisissez une photo dans la galerie.
2. Cadrez une seule feuille, de près, nette et en plein jour. L'application reconnaît seule la
   tomate, la pomme de terre, le poivron et l'olivier. Pour les autres, voir *Diagnostic complet*.
3. Touchez *Analyser*.

| Résultat | Que faire |
| --- | --- |
| Plante malade | Lire la fiche et les conseils, puis signaler le foyer si vous le souhaitez |
| Aucune maladie détectée | Continuer à surveiller les plants |
| Résultat incertain | Ouvrir les maladies à comparer, lancer le diagnostic complet, ou reprendre la photo, plus près et mieux éclairée |
| Avis provisoire | Il n'y a pas de réseau : le téléphone a répondu seul. Le serveur vérifiera la photo quand vous rouvrirez l'accueil avec du réseau |
| En attente d'envoi | Pas de réseau, et le téléphone n'a pas pu répondre seul : la photo partira plus tard |
| Résultat simulé | Le modèle d'IA n'est pas installé sur le serveur : ne pas en tenir compte |

**Diagnostic complet.** Pour n'importe quelle plante, avec Internet : touchez *Accepter et lancer*.
Une IA en ligne donne le nom de la plante, le problème, les causes, quoi faire et comment l'éviter. La
réponse arrive souvent en moins de 10 secondes, et en moins d'une minute si le service est saturé. La photo est envoyée à Google, sans votre nom ni votre position.
Regardez toujours la *certitude* et les *autres possibilités* : cette IA peut se tromper.
Si le bouton n'apparaît pas, le diagnostic complet n'est pas activé sur votre serveur.

**Suivre la plante.** Sous un résultat *Plante malade*, le *plan d'action* liste les gestes à faire.
Cochez une étape : le suivi commence, et l'application propose un contrôle 7 jours plus tard. Ce jour-là,
reprenez une photo, puis touchez *La plante va mieux* ou *Pas mieux : revoir dans 7 jours*. Les plantes
suivies s'affichent sur l'accueil. *Partager les conseils* les envoie par WhatsApp ou un autre moyen.

**Prévoir le mildiou.** Quand votre zone d'alerte est choisie, l'accueil peut montrer le risque de mildiou
des trois prochains jours. Touchez *Accepter et activer* : votre zone, arrondie à 10 km environ, est
envoyée au service météo Open-Meteo.

**Lire la carte.** Le panneau du bas donne le niveau de risque, le nombre de foyers confirmés et à
vérifier, la distance du plus proche et un conseil. Touchez un foyer pour voir les signes à surveiller.
La flèche réduit le panneau. *Risque faible* veut dire qu'aucun foyer proche n'est signalé, pas que tout
va bien : continuez à surveiller vos plants.

**Écouter les conseils.** Dans une fiche ou un diagnostic complet, touchez *Écouter les conseils*. Le
téléphone lit le texte dans la langue de l'application. S'il n'a pas de voix arabe, ajoutez-la dans ses
réglages. Sur iPhone, vérifiez aussi que le mode silencieux est coupé.

**Signaler un foyer.** Depuis un résultat *Plante malade*, ou un diagnostic complet qui reconnaît une
maladie de nos fiches, touchez *Signaler ce foyer* et corrigez la
position sur la carte si besoin. Les voisins voient la position et le commentaire, jamais votre nom.

**Recevoir des alertes.** Sur l'accueil ou dans *Profil*, ouvrez *Zone d'alerte*, touchez le centre de vos parcelles et
acceptez l'utilisation de cette zone. Vous verrez dans *Alertes* les foyers signalés à moins de
10 km. Les alertes s'affichent dans l'application : il n'y a pas de notification quand elle est
fermée.

**Sans réseau.** L'historique et les fiches restent lisibles, et l'analyse donne un avis provisoire.
Pour cela, il faut avoir ouvert l'accueil une première fois avec du réseau. La carte demande Internet.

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
