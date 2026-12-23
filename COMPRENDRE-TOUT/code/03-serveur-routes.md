# Code 3 : les routes de l'API (dossier `backend/core/vues/`)

Une **vue** reçoit une demande et renvoie une réponse. Dans une classe `APIView`, la méthode `get` répond à GET, `post` à POST, etc. Presque toutes suivent le même plan :

1. vérifier les données reçues avec un *serializer* ;
2. faire le travail ;
3. renvoyer un `Response`, transformé en JSON.

## Fichiers de cette partie

- [backend/core/vues/compte.py](#f-backend-core-vues-compte-py)
- [backend/core/vues/diagnostics.py](#f-backend-core-vues-diagnostics-py)
- [backend/core/vues/maladies.py](#f-backend-core-vues-maladies-py)
- [backend/core/vues/signalements.py](#f-backend-core-vues-signalements-py)
- [backend/core/vues/alertes.py](#f-backend-core-vues-alertes-py)
- [backend/core/vues/statistiques.py](#f-backend-core-vues-statistiques-py)
- [backend/core/vues/meteo.py](#f-backend-core-vues-meteo-py)

<a id="f-backend-core-vues-compte-py"></a>

## `backend/core/vues/compte.py`

**Rôle.** Tout ce qui concerne le compte. Écran correspondant : `Compte.js`, `Profil.js`, `Zone.js`, `Comptes.js`.

```python
 1  """Inscription, connexion, déconnexion, profil et gestion des comptes (F1, F2, F12)."""
 2  import logging
 3
 4  from django.conf import settings
 5  from django.contrib.auth import authenticate
 6  from django.contrib.auth.password_validation import validate_password
 7  from django.core.exceptions import ValidationError as ErreurDjango
 8  from django.db import transaction
 9  from django.shortcuts import get_object_or_404
10  from rest_framework import serializers
11  from rest_framework.permissions import AllowAny
12  from rest_framework.response import Response
13  from rest_framework.views import APIView
14  from rest_framework_simplejwt.exceptions import TokenError
15  from rest_framework_simplejwt.tokens import RefreshToken
16
17  from ..bases import cache
18  from ..champs import Latitude, Longitude
19  from ..droits import EstAdministrateur
20  from ..erreurs import PANNE_REDIS, ErreurApi
21  from ..jetons import est_revoque, revoquer
22  from ..models import Outbox, Utilisateur
23
24  journal = logging.getLogger("core")
```

Imports. `..bases` : les deux points signifient « remonter d'un dossier ».

```python
27  class ProfilSerializer(serializers.ModelSerializer):
28      latitude = Latitude(required=False, allow_null=True)
29      longitude = Longitude(required=False, allow_null=True)
```

`ProfilSerializer` traduit un utilisateur en JSON et vérifie ce qu'on veut modifier.

```python
31      class Meta:
32          model = Utilisateur
33          fields = [
34              "id", "nom", "email", "role", "latitude", "longitude",
35              "consentement_localisation", "date_inscription",
36          ]
37          read_only_fields = ["email", "role", "date_inscription"]
```

Champs montrés. `read_only_fields` : l'email et surtout le **rôle** ne peuvent pas être changés par l'utilisateur. Sinon, il se nommerait administrateur.

```python
39      def validate(self, donnees):
40          if ("latitude" in donnees) != ("longitude" in donnees) or (
41              donnees.get("latitude") is None
42          ) != (donnees.get("longitude") is None):
43              raise serializers.ValidationError("Latitude et longitude vont ensemble.")
```

Une latitude sans longitude n'a pas de sens : les deux ou aucune.

```python
44          consentement = donnees.get(
45              "consentement_localisation", self.instance.consentement_localisation
46          )
47          if not consentement:
48              # Sans consentement, aucune position n'est conservée.
49              donnees |= {"latitude": None, "longitude": None}
50          return donnees
```

Sans consentement, on efface la position, même si elle a été envoyée. Le serveur ne fait pas confiance à l'application.

```python
53  class InscriptionSerializer(serializers.Serializer):
54      nom = serializers.CharField(max_length=100)
55      email = serializers.EmailField()
56      mot_de_passe = serializers.CharField(max_length=128, trim_whitespace=False)
```

Données de l'inscription. `trim_whitespace=False` : on ne retire pas les espaces d'un mot de passe.

```python
58      def validate_email(self, email):
59          email = email.lower()
60          if Utilisateur.objects.filter(email=email).exists():
61              raise serializers.ValidationError("Un compte existe déjà avec cet email.")
62          return email
```

Une méthode nommée `validate_<champ>` est appelée automatiquement. Ici : email déjà pris.

```python
64      def validate_mot_de_passe(self, valeur):
65          try:
66              validate_password(valeur)
67          except ErreurDjango as e:
68              raise serializers.ValidationError(e.messages) from e
69          return valeur
```

Applique les règles de mot de passe de Django et transmet leur message.

```python
72  def nouvelle_session(utilisateur):
73      refresh = RefreshToken.for_user(utilisateur)
74      return {
75          "access": str(refresh.access_token),
76          "refresh": str(refresh),
77          "utilisateur": ProfilSerializer(utilisateur).data,
78      }
```

Fabrique une session : deux jetons et le profil.

```python
81  class Inscription(APIView):
82      permission_classes = [AllowAny]
83      authentication_classes = []
```

Inscription. `AllowAny` : route publique, exception à la règle générale.

```python
85      def post(self, request):
86          formulaire = InscriptionSerializer(data=request.data)
87          formulaire.is_valid(raise_exception=True)
88          d = formulaire.validated_data
89          # Le rôle n'est pas lu dans la demande : tout nouveau compte est agriculteur.
90          utilisateur = Utilisateur.objects.create_user(d["email"], d["mot_de_passe"], nom=d["nom"])
91          return Response(nouvelle_session(utilisateur), status=201)
```

Vérifie, crée le compte, répond **201** (« créé »). Le rôle n'est même pas lu.

```python
94  class ConnexionSerializer(serializers.Serializer):
95      email = serializers.CharField(max_length=254)
96      mot_de_passe = serializers.CharField(max_length=128, trim_whitespace=False)
```

Données de la connexion.

```python
 99  def compter_tentative(cle):
100      """Ajoute une tentative et bloque au-delà de la limite. L'opération est atomique."""
101      try:
102          lot = cache().pipeline(transaction=True)
103          lot.incr(cle)
104          # nx : la durée est fixée à la première tentative et n'est pas prolongée ensuite.
105          lot.expire(cle, settings.TENTATIVES_CONNEXION_SECONDES, nx=True)
106          nombre = lot.execute()[0]
```

Compte les essais dans Redis. Le `pipeline` envoie deux commandes ensemble, sans que rien ne s'intercale. `INCR` ajoute 1. `EXPIRE … NX` fixe la durée de 15 minutes seulement la première fois : sinon, chaque essai prolongerait le blocage.

```python
107      except PANNE_REDIS:
108          journal.warning("Redis en panne : tentatives de connexion non comptées.")
109          return
```

Redis en panne : on ne compte pas, mais on laisse se connecter.

```python
110      if nombre > settings.TENTATIVES_CONNEXION_MAX:
111          raise ErreurApi(429, "trop_de_tentatives", "Trop de tentatives. Réessayez plus tard.")
```

Plus de 5 essais : code **429**, « trop de demandes ».

```python
114  class Connexion(APIView):
115      permission_classes = [AllowAny]
116      authentication_classes = []
117
118      def post(self, request):
119          formulaire = ConnexionSerializer(data=request.data)
120          formulaire.is_valid(raise_exception=True)
121          email = formulaire.validated_data["email"].strip().lower()
122          cle = f"login:{email}"
123          compter_tentative(cle)
124          utilisateur = authenticate(
125              request, username=email, password=formulaire.validated_data["mot_de_passe"]
126          )
```

Connexion. On compte **avant** de vérifier le mot de passe. `authenticate` compare l'empreinte.

```python
127          if utilisateur is None:
128              # Même message si l'email n'existe pas : on ne révèle pas qui a un compte.
129              raise ErreurApi(401, "identifiants_invalides", "Email ou mot de passe incorrect.")
```

Même message dans les deux cas : un curieux ne peut pas découvrir qui possède un compte.

```python
130          try:
131              cache().delete(cle)
132          except PANNE_REDIS:
133              pass  # le compteur expirera seul
134          return Response(nouvelle_session(utilisateur))
```

Réussite : on remet le compteur à zéro et on ouvre la session.

```python
137  def lire_refresh(request):
138      try:
139          return RefreshToken(str(request.data.get("refresh", "")))
140      except TokenError as e:
141          raise ErreurApi(401, "jeton_invalide", "Session expirée.") from e
```

Lit le jeton de renouvellement et vérifie sa signature.

```python
144  class Renouvellement(APIView):
145      permission_classes = [AllowAny]
146      authentication_classes = []
147
148      def post(self, request):
149          refresh = lire_refresh(request)
150          # Ici, une panne de Redis donne une erreur 503 : on ne prolonge jamais une session
151          # sans être sûr qu'elle n'a pas été fermée. L'application réessaiera.
152          if est_revoque(refresh):
153              raise ErreurApi(401, "jeton_invalide", "Session terminée.")
154          return Response({"access": str(refresh.access_token)})
```

Donne un nouveau jeton d'accès. Ici, une panne de Redis **bloque** (503), contrairement à `jetons.py`. Raison : on ne prolonge jamais une session sans être sûr qu'elle n'a pas été fermée.

```python
157  class Deconnexion(APIView):
158      def post(self, request):
159          refresh = lire_refresh(request)
160          if str(refresh["user_id"]) != str(request.user.id):
161              raise ErreurApi(403, "interdit", "Ce jeton ne vous appartient pas.")
162          revoquer(refresh)
163          revoquer(request.auth)
164          return Response(status=204)
```

Déconnexion : vérifie que le jeton appartient bien à la personne, puis annule les deux jetons. **204** : réussi, rien à renvoyer.

```python
167  class MonCompte(APIView):
168      def get(self, request):
169          return Response(ProfilSerializer(request.user).data)
```

Lire son profil.

```python
171      def patch(self, request):
172          formulaire = ProfilSerializer(request.user, data=request.data, partial=True)
173          formulaire.is_valid(raise_exception=True)
174          with transaction.atomic():
175              # Les deux écritures réussissent ensemble ou échouent ensemble.
176              utilisateur = formulaire.save()
177              Outbox.objects.create(
178                  type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": utilisateur.id}
179              )
180          return Response(formulaire.data)
```

Modifier son profil. `partial=True` : on peut n'envoyer qu'un champ. `transaction.atomic()` : le profil et le travail de la boîte d'envoi sont écrits **ensemble ou pas du tout**.

```python
182      def delete(self, request):
183          if not request.user.check_password(str(request.data.get("mot_de_passe", ""))):
184              raise ErreurApi(403, "mot_de_passe_incorrect", "Mot de passe incorrect.")
```

Supprimer son compte : le mot de passe est redemandé.

```python
185          with transaction.atomic():
186              diagnostics = list(request.user.diagnostics.values_list("id", "chemin_image"))
187              Outbox.objects.create(
188                  type=Outbox.Type.COMPTE_SUPPRIME,
189                  charge_utile={
190                      "utilisateur_id": request.user.id,
191                      "diagnostics": [str(id) for id, _ in diagnostics],
192                      "images": [chemin for _, chemin in diagnostics],
193                  },
194              )
195              request.user.delete()  # supprime aussi ses diagnostics
196          return Response(status=204)
```

Note tout ce qu'il faudra effacer ailleurs (alertes, journaux, photos), puis efface le compte. Le worker fera le reste.

```python
199  class Comptes(APIView):
200      """Administration : liste des comptes et changement de rôle."""
201
202      permission_classes = [EstAdministrateur]
```

Gestion des comptes, réservée à l'administrateur.

```python
204      def get(self, request):
205          comptes = Utilisateur.objects.order_by("nom", "id")
206          if recherche := request.query_params.get("q"):
207              comptes = comptes.filter(email__icontains=recherche)
208          return Response(list(comptes.values("id", "nom", "email", "role")[:100]))
```

Liste, avec recherche facultative. `icontains` : contient, sans tenir compte des majuscules. 100 résultats au plus.

```python
210      def patch(self, request, id):
211          if id == request.user.id:
212              # Évite que le dernier administrateur se retire ses propres droits.
213              raise ErreurApi(400, "interdit", "Vous ne pouvez pas changer votre propre rôle.")
```

On ne peut pas changer son propre rôle : le dernier administrateur se bloquerait lui-même.

```python
214          role = request.data.get("role")
215          if role not in Utilisateur.Role.values:
216              raise ErreurApi(400, "role_invalide", "Rôle inconnu.")
217          compte = get_object_or_404(Utilisateur, id=id)
218          with transaction.atomic():
219              compte.role = role
220              compte.save(update_fields=["role"])
221              # Seuls les agriculteurs reçoivent des alertes : Redis doit être mis à jour.
222              Outbox.objects.create(
223                  type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": compte.id}
224              )
225          return Response({"id": compte.id, "nom": compte.nom, "email": compte.email, "role": role})
```

Vérifie le rôle, l'enregistre, et prévient le worker, car seuls les agriculteurs reçoivent des alertes.

<a id="f-backend-core-vues-diagnostics-py"></a>

## `backend/core/vues/diagnostics.py`

**Rôle.** Le cœur du projet : recevoir une photo, la faire analyser, garder le résultat. Écrans : `Scan.js`, `Resultat.js`, `Historique.js`.

```python
 1  """Envoi d'une photo et historique des diagnostics (F3, F4, F7)."""
 2  import logging
 3  import time
 4  import uuid
 5  from datetime import timedelta
 6
 7  from django.conf import settings
 8  from django.db import IntegrityError, transaction
 9  from django.http import FileResponse, Http404
10  from django.shortcuts import get_object_or_404
11  from django.utils import timezone
12  from PIL import Image, ImageOps, UnidentifiedImageError
13  from pymongo.errors import PyMongoError
14  from rest_framework import serializers
15  from rest_framework.pagination import PageNumberPagination
16  from rest_framework.parsers import MultiPartParser
17  from rest_framework.response import Response
18  from rest_framework.views import APIView
19
20  from .. import expert, ia
21  from ..bases import mongo
22  from ..champs import Latitude, Longitude, langue_demandee
23  from ..erreurs import ErreurApi
24  from ..fiches import lire_fiche
25  from ..models import Culture, Diagnostic, Maladie, ModeleIA, Outbox
26
27  journal = logging.getLogger("core")
```

Imports.

```python
30  class DemandeSerializer(serializers.Serializer):
31      id = serializers.UUIDField(required=False)
32      image = serializers.FileField()
33      date = serializers.DateTimeField(required=False)
34      latitude = Latitude(required=False)
35      longitude = Longitude(required=False)
```

Données attendues. Seule la photo est obligatoire.

```python
37      def validate_image(self, fichier):
38          if fichier.size > settings.TAILLE_IMAGE_MAX:
39              raise serializers.ValidationError("Image trop lourde (5 Mo au maximum).")
```

Refuse plus de 5 Mo.

```python
40          try:
41              # Le contenu est vérifié : l'extension du fichier ne prouve rien.
42              image = Image.open(fichier, formats=["JPEG", "PNG", "WEBP"])
```

Ouvre vraiment l'image. Un virus renommé `photo.jpg` échoue ici.

```python
43              if image.width * image.height > 40_000_000:
44                  raise serializers.ValidationError("Image trop grande.")
```

Refuse les images géantes : un petit fichier peut contenir une image énorme et saturer la mémoire.

```python
45              image = ImageOps.exif_transpose(image).convert("RGB")
```

Remet la photo dans le bon sens (le téléphone note seulement l'orientation) et la convertit en couleurs rouge, vert, bleu.

```python
46          except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as e:
47              raise serializers.ValidationError("Ce fichier n'est pas une image lisible.") from e
48          image.thumbnail((1024, 1024))
49          return image
```

Toute erreur de lecture devient un message clair. L'image est réduite à 1 024 pixels au plus.

```python
51      def validate(self, donnees):
52          if ("latitude" in donnees) != ("longitude" in donnees):
53              raise serializers.ValidationError("Latitude et longitude vont ensemble.")
54          return donnees
```

Position complète ou absente.

```python
57  def en_json(d):
58      return {
59          "id": str(d.id),
60          "resultat": d.resultat,
61          "maladie": d.maladie and {"id": d.maladie_id, "nom": d.maladie.nom},
62          "culture": (d.maladie.culture.nom if d.maladie else d.culture and d.culture.nom),
63          "confiance": round(d.confiance, 4),
64          "possibles": d.possibles,
65          "latitude": d.latitude,
66          "longitude": d.longitude,
67          "date": d.date.isoformat(),
68          "modele": d.modele.version,
69          # L'application doit afficher clairement qu'un résultat est simulé.
70          "simulation": d.modele.version == ia.VERSION_SIMULATION,
71          "complet_disponible": expert.disponible(),
72      }
```

Traduit un diagnostic en JSON. `d.maladie and {...}` : s'il n'y a pas de maladie, la valeur reste vide. `simulation` oblige l'application à dire quand le résultat est fictif.

```python
75  def avec_fiche(d, langue):
76      donnees = en_json(d)
77      if d.maladie_id:
78          try:
79              donnees["fiche"] = lire_fiche(d.maladie_id, langue)[0]
80          except PyMongoError:
81              # Le diagnostic est déjà enregistré : on le renvoie même sans la fiche.
82              journal.warning("MongoDB en panne : diagnostic renvoyé sans fiche.")
83              donnees["fiche"] = None
84      return donnees
```

Ajoute la fiche de la maladie. Si MongoDB est en panne, on renvoie quand même le diagnostic : il est déjà enregistré.

```python
87  def maladie_reconnue(document):
88      """Maladie de nos fiches reconnue par le diagnostic complet, ou None."""
89      if not document or document["certitude"] == "faible":
90          return None
91      # .get : les documents plus anciens n'ont pas ce champ.
92      return Maladie.objects.filter(code_classe=document.get("maladie_connue")).first()
```

Fait le lien entre la réponse de Gemini et nos 14 fiches. Si la certitude est faible, on répond « aucune » : un doute ne doit pas inquiéter les voisins.

```python
 95  def avec_resumes(donnees, langue):
 96      """Ajoute à chaque diagnostic le nom trouvé par le diagnostic complet, s'il existe."""
 97      try:
 98          documents = list(mongo().diagnostics_complets.find(
 99              {"diagnostic_id": {"$in": [d["id"] for d in donnees]}},
100              {"diagnostic_id": 1, "langue": 1, "plante": 1, "probleme": 1, "est_une_plante": 1},
101          ))
102      except PyMongoError:
103          return donnees  # l'historique reste lisible, sans ces noms
```

Cherche les diagnostics complets de toute la page **en une seule requête**, avec `$in`. Une requête par ligne serait lente.

```python
104      # La langue demandée passe en dernier : elle remplace l'autre.
105      documents.sort(key=lambda x: x["langue"] == langue)
106      resumes = {
107          x["diagnostic_id"]: {"plante": x["plante"], "probleme": x["probleme"]}
108          for x in documents if x["est_une_plante"]
109      }
110      return [d | {"complet": resumes.get(d["id"])} for d in donnees]
```

Garde le nom dans la langue demandée si elle existe, sinon dans l'autre, et l'ajoute à chaque diagnostic.

```python
113  def mes_diagnostics(request):
114      # Chacun ne voit que ses propres diagnostics.
115      return Diagnostic.objects.filter(utilisateur=request.user).select_related(
116          "maladie__culture", "culture", "modele"
117      )
```

**Règle de sécurité** : tous les accès passent par cette fonction, qui filtre par utilisateur. `select_related` fait la jointure tout de suite, pour éviter une requête par ligne.

```python
120  class Page(PageNumberPagination):
121      page_size = 50
```

50 diagnostics par page.

```python
124  class Diagnostics(APIView):
125      parser_classes = [MultiPartParser]
126
127      def get(self, request):
128          pagination = Page()
129          page = pagination.paginate_queryset(mes_diagnostics(request), request)
130          return pagination.get_paginated_response(
131              avec_resumes([en_json(d) for d in page], langue_demandee(request)))
```

Liste. `MultiPartParser` est le format des envois de fichiers.

```python
133      def post(self, request):
134          formulaire = DemandeSerializer(data=request.data)
135          formulaire.is_valid(raise_exception=True)
136          d = formulaire.validated_data
137          identifiant = d.get("id") or uuid.uuid4()
138          if existant := self._deja_recu(request, identifiant):
139              return existant
```

Envoi d'une photo. Si cet identifiant a déjà été reçu, on renvoie le résultat existant. C'est l'**idempotence** : refaire ne change rien.

```python
141          cultures = {c.code_classe_saine: c for c in Culture.objects.all()}
142          maladies = {m.code_classe: m for m in Maladie.objects.all()}
143          debut = time.perf_counter()
144          prediction = ia.predire(d["image"], [*cultures, *maladies])
145          duree_ms = round((time.perf_counter() - debut) * 1000)
```

Charge les correspondances entre classes de l'IA et tables, puis lance l'IA en mesurant sa durée.

```python
147          maladie = maladies.get(prediction.code_classe)
148          culture = cultures.get(prediction.code_classe)
149          resultat = "malade" if maladie else "saine" if culture else "incertain"
150          modele, _ = ModeleIA.objects.get_or_create(
151              version=prediction.version, defaults={"precision_test": prediction.precision_test}
152          )
```

Traduit la réponse : une maladie, une culture saine, ou rien (incertain). Enregistre la version du modèle si elle est nouvelle.

```python
154          # Nouveau fichier JPEG : les métadonnées de la photo (dont le GPS) disparaissent.
155          chemin = f"scans/{request.user.id}/{identifiant}.jpg"
156          fichier = settings.MEDIA_ROOT / chemin
157          fichier.parent.mkdir(parents=True, exist_ok=True)
158          d["image"].save(fichier, "JPEG", quality=85)
```

Enregistre une **nouvelle** image JPEG. Les informations cachées de la photo, dont la position GPS, disparaissent.

```python
159          try:
160              with transaction.atomic():
161                  diagnostic = Diagnostic.objects.create(
162                      id=identifiant, utilisateur=request.user, resultat=resultat,
163                      maladie=maladie, culture=culture, modele=modele, chemin_image=chemin,
164                      confiance=prediction.confiance, latitude=d.get("latitude"),
165                      possibles=[{"id": maladies[c].id, "nom": maladies[c].nom}
166                                 for c in prediction.possibles if c in maladies],
167                      longitude=d.get("longitude"),
168                      date=min(d.get("date") or timezone.now(), timezone.now()),
169                  )
```

Écrit le diagnostic dans une transaction. `min(...)` : une date dans le futur est ramenée à maintenant.

```python
170                  Outbox.objects.create(
171                      type=Outbox.Type.JOURNAL_INFERENCE,
172                      charge_utile={
173                          "diagnostic_id": str(identifiant), "scores": prediction.scores,
174                          "duree_ms": duree_ms, "version": prediction.version,
175                          "date": timezone.now().isoformat(),
176                      },
177                  )
```

Dans la même transaction, demande au worker d'écrire le journal dans MongoDB.

```python
178          except IntegrityError:
179              # Le même envoi est arrivé deux fois en même temps.
180              if existant := self._deja_recu(request, identifiant):
181                  return existant
182              raise
```

Si deux envois identiques arrivent au même instant, la base refuse le second. On renvoie alors le premier.

```python
183          diagnostic = mes_diagnostics(request).get(id=diagnostic.id)
184          return Response(avec_fiche(diagnostic, langue_demandee(request)), status=201)
```

Répond 201 avec la fiche.

```python
186      def _deja_recu(self, request, identifiant):
187          existant = Diagnostic.objects.filter(id=identifiant).only("utilisateur_id").first()
188          if existant is None:
189              return None
190          if existant.utilisateur_id != request.user.id:
191              raise ErreurApi(409, "conflit", "Cet identifiant est déjà utilisé.")
192          diagnostic = mes_diagnostics(request).get(id=identifiant)
193          return Response(avec_fiche(diagnostic, langue_demandee(request)))
```

Cherche un envoi déjà reçu. S'il appartient à quelqu'un d'autre : **409**, conflit.

```python
196  class DetailDiagnostic(APIView):
197      def get(self, request, id):
198          diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
199          return Response(avec_fiche(diagnostic, langue_demandee(request)))
```

Détail d'un diagnostic. S'il n'est pas à vous, réponse 404 : on ne révèle même pas qu'il existe.

```python
202  class ImageDiagnostic(APIView):
203      def get(self, request, id):
204          diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
205          fichier = settings.MEDIA_ROOT / diagnostic.chemin_image
206          if not fichier.is_file():
207              raise Http404
208          return FileResponse(fichier.open("rb"), content_type="image/jpeg")
```

Envoie la photo, après la même vérification.

```python
211  class DiagnosticComplet(APIView):
212      """Diagnostic complet de n'importe quelle plante (F16).
213
214      Le document est gardé dans MongoDB : sa forme suit la réponse de l'IA, et une même photo
215      n'est envoyée qu'une fois par langue.
216      """
```

Diagnostic complet par Gemini.

```python
218      def post(self, request, id):
219          diagnostic = get_object_or_404(mes_diagnostics(request), id=id)
220          langue = langue_demandee(request)
221          cle = {"diagnostic_id": str(id), "langue": langue}
222          documents = mongo().diagnostics_complets
223          if existant := documents.find_one(cle):
224              return Response(self._en_json(existant))
```

Si le document existe déjà pour cette photo et cette langue, on le renvoie sans rappeler Gemini.

```python
226          # L'accord est demandé par l'application, puis vérifié ici : la photo va chez un tiers.
227          if request.data.get("accord") is not True:
228              raise ErreurApi(400, "accord_requis", "L'accord de l'utilisateur est nécessaire.")
```

Vérifie l'accord. `is not True` : seul un vrai « oui » compte.

```python
229          depuis = timezone.now() - timedelta(days=1)
230          recents = documents.count_documents(
231              {"utilisateur_id": request.user.id, "date": {"$gte": depuis}})
232          if recents >= settings.EXPERT_MAX_PAR_JOUR:
233              raise ErreurApi(429, "complet_quota", "Limite de la journée atteinte.")
```

Limite de 20 par jour et par personne.

```python
234          fichier = settings.MEDIA_ROOT / diagnostic.chemin_image
235          if not fichier.is_file():
236              raise Http404
237          contenu, modele = expert.diagnostiquer(fichier.read_bytes(), langue)
```

Lit la photo et appelle Gemini.

```python
238          document = cle | contenu | {
239              "utilisateur_id": request.user.id, "modele": modele,
240              "date": timezone.now(),
241          }
242          # upsert : deux demandes simultanées ne créent qu'un document.
243          documents.update_one(cle, {"$setOnInsert": document}, upsert=True)
244          return Response(self._en_json(documents.find_one(cle)), status=201)
```

Assemble le document et l'enregistre. `upsert` avec `$setOnInsert` : créer s'il n'existe pas, sinon ne rien changer.

```python
246      @staticmethod
247      def _en_json(document):
248          caches = {"_id", "utilisateur_id", "maladie_connue"}
249          maladie = maladie_reconnue(document)
250          return {c: v for c, v in document.items() if c not in caches} | {
251              "maladie": maladie and {"id": maladie.id, "nom": maladie.nom}}
```

Retire les champs internes avant de répondre, et ajoute la maladie de nos fiches quand Gemini l'a reconnue.

<a id="f-backend-core-vues-maladies-py"></a>

## `backend/core/vues/maladies.py`

**Rôle.** Liste des maladies et fiches. Écran : `Fiche.js`.

```python
 1  """Fiches maladies (F5)."""
 2  from django.http import Http404
 3  from django.shortcuts import get_object_or_404
 4  from rest_framework import serializers
 5  from rest_framework.permissions import IsAuthenticated
 6  from rest_framework.response import Response
 7  from rest_framework.views import APIView
 8
 9  from ..bases import mongo
10  from ..champs import langue_demandee
11  from ..droits import EstAdministrateur
12  from ..fiches import lire_fiche, modifier_fiche
13  from ..models import Maladie
```

Imports.

```python
16  class Maladies(APIView):
17      def get(self, request):
18          fiches = mongo().fiches_maladies.find(
19              {"langue": langue_demandee(request)}, {"maladie_id": 1, "nom": 1}
20          )
21          noms = {f["maladie_id"]: f["nom"] for f in fiches}
```

Lit les noms dans la bonne langue dans MongoDB. `{… for …}` construit un dictionnaire.

```python
22          maladies = Maladie.objects.select_related("culture").order_by("culture__nom", "nom")
23          return Response([
24              {"id": m.id, "nom": noms.get(m.id, m.nom), "culture_id": m.culture_id,
25               "culture": m.culture.nom, "code_classe": m.code_classe}
26              for m in maladies
27          ])
```

Lit les maladies dans PostgreSQL et assemble les deux. `noms.get(m.id, m.nom)` : le nom traduit, sinon le nom de base.

```python
30  def liste_de_textes():
31      texte = serializers.CharField(max_length=500)
32      return serializers.ListField(child=texte, max_length=20, required=False)
```

Une liste de 20 textes au plus, de 500 caractères.

```python
35  class FicheSerializer(serializers.Serializer):
36      symptomes = liste_de_textes()
37      causes = liste_de_textes()
38      traitements = liste_de_textes()
```

Champs modifiables d'une fiche.

```python
41  class DetailMaladie(APIView):
42      def get_permissions(self):
43          lecture = self.request.method == "GET"
44          return [IsAuthenticated() if lecture else EstAdministrateur()]
```

Droits selon la méthode : lire demande d'être connecté, modifier demande d'être administrateur.

```python
46      def get(self, request, id):
47          maladie = get_object_or_404(Maladie.objects.select_related("culture"), id=id)
48          fiche, source = lire_fiche(id, langue_demandee(request))
49          if fiche is None:
50              raise Http404
51          return Response({**fiche, "culture": maladie.culture.nom, "source": source})
```

Lecture. `source` indique si la fiche vient de Redis ou de MongoDB : utile pour la démonstration. `**fiche` recopie tous ses champs.

```python
53      def patch(self, request, id):
54          formulaire = FicheSerializer(data=request.data)
55          formulaire.is_valid(raise_exception=True)
56          if not formulaire.validated_data:
57              raise serializers.ValidationError("Aucune modification reçue.")
58          if not modifier_fiche(id, langue_demandee(request), formulaire.validated_data):
59              raise Http404
60          return self.get(request, id)
```

Modification, puis renvoi de la fiche à jour.

<a id="f-backend-core-vues-signalements-py"></a>

## `backend/core/vues/signalements.py`

**Rôle.** Signaler un foyer, afficher la carte, confirmer ou rejeter. Écrans : `Signalement.js`, `CarteFoyers.js`.

```python
 1  """Signalement, carte et validation des foyers (F8, F9, F11)."""
 2  import logging
 3  import uuid
 4
 5  from django.conf import settings
 6  from django.http import Http404
 7  from django.shortcuts import get_object_or_404
 8  from django.utils import timezone
 9  from pymongo import ReturnDocument
10  from pymongo.errors import DuplicateKeyError
11  from rest_framework import serializers
12  from rest_framework.response import Response
13  from rest_framework.views import APIView
14
15  from ..bases import GEO_FOYERS, cache, mongo
16  from ..champs import Latitude, Longitude
17  from ..droits import EstTechnicien
18  from ..erreurs import PANNE_REDIS, ErreurApi
19  from ..foyers import limite_activite, publier
20  from ..models import Diagnostic, Maladie, Utilisateur
21  from .diagnostics import maladie_reconnue
22
23  journal = logging.getLogger("core")
```

Imports.

```python
25  # Un diagnostic donne au plus un signalement : l'uuid du signalement est calculé à partir
26  # de celui du diagnostic. Un renvoi retombe donc sur le même signalement.
27  ESPACE = uuid.UUID("6f0a4c52-7a0f-4d0e-9d57-3c1f0a5be001")
```

Constante servant à calculer un identifiant de signalement à partir de celui du diagnostic.

```python
30  class NouveauSerializer(serializers.Serializer):
31      diagnostic_id = serializers.UUIDField()
32      latitude = Latitude()
33      longitude = Longitude()
34      commentaire = serializers.CharField(max_length=500, allow_blank=True, default="")
```

Données d'un nouveau signalement. Le commentaire est facultatif.

```python
37  class FiltreSerializer(serializers.Serializer):
38      latitude = Latitude()
39      longitude = Longitude()
40      rayon_km = serializers.FloatField(
41          min_value=0.1, max_value=1000, default=settings.RAYON_ALERTE_KM
42      )
43      maladie_id = serializers.IntegerField(required=False)
44      statut = serializers.ChoiceField(["en_attente", "confirme", "rejete"], required=False)
```

Filtres de la carte : centre, rayon, maladie, statut.

```python
47  def en_json(s, noms, utilisateur, distance=None):
48      longitude, latitude = s["position"]["coordinates"]
49      return {
50          "id": s["uuid"],
51          "maladie": {"id": s["maladie_id"], "nom": noms.get(s["maladie_id"], "")},
52          "latitude": latitude,
53          "longitude": longitude,
54          "commentaire": s.get("commentaire", ""),
55          "statut": s["statut"],
56          "date": s["date"].isoformat(),
57          "distance_m": distance,
58          # L'identité de l'auteur n'est jamais envoyée.
59          "est_le_mien": s.get("utilisateur_id") == utilisateur.id,
60      }
```

Traduit un foyer en JSON. L'auteur n'est **jamais** envoyé ; on dit seulement « c'est le mien » ou non. Attention à la ligne 47 : longitude d'abord.

```python
63  def noms_maladies():
64      return dict(Maladie.objects.values_list("id", "nom"))
```

Dictionnaire numéro → nom de maladie.

```python
67  def avec_redis(filtre, zone):
68      """GEOSEARCH donne les foyers actifs proches ; MongoDB donne leurs détails."""
69      proches = cache().geosearch(
70          GEO_FOYERS, longitude=zone["longitude"], latitude=zone["latitude"],
71          radius=zone["rayon_km"], unit="km", withdist=True, sort="ASC", count=500,
72      )
```

`GEOSEARCH` : Redis donne les foyers proches, du plus près au plus loin, 500 au plus.

```python
73      distances = {identifiant: round(km * 1000) for identifiant, km in proches}
74      filtre = filtre | {"uuid": {"$in": list(distances)}}
75      trouves = [(s, distances[s["uuid"]]) for s in mongo().signalements.find(filtre)]
76      return sorted(trouves, key=lambda couple: couple[1])
```

MongoDB donne leurs détails. On réunit les deux et on trie par distance.

```python
79  def avec_mongodb(filtre, zone):
80      """Même recherche sans Redis, avec l'index géographique de MongoDB."""
81      resultats = mongo().signalements.aggregate([
82          {"$geoNear": {
83              "near": {"type": "Point", "coordinates": [zone["longitude"], zone["latitude"]]},
84              "distanceField": "distance", "maxDistance": zone["rayon_km"] * 1000,
85              "query": filtre,
86          }},
87          {"$limit": 500},
88      ])
89      return [(s, round(s["distance"])) for s in resultats]
```

Plan B sans Redis : `$geoNear` fait la même recherche dans MongoDB.

```python
 92  class Signalements(APIView):
 93      def get(self, request):
 94          formulaire = FiltreSerializer(data=request.query_params)
 95          formulaire.is_valid(raise_exception=True)
 96          zone = formulaire.validated_data
 97          filtre = {"date": {"$gte": limite_activite()}, "statut": {"$ne": "rejete"}}
 98          if "maladie_id" in zone:
 99              filtre["maladie_id"] = zone["maladie_id"]
100          if "statut" in zone:
101              filtre["statut"] = zone["statut"]
```

Carte. Par défaut : foyers de moins de 30 jours et non rejetés.

```python
102          source = "redis"
103          if zone.get("statut") == "rejete":
104              if request.user.role == Utilisateur.Role.AGRICULTEUR:
105                  raise ErreurApi(403, "interdit", "Réservé aux techniciens.")
106              source = "mongodb"  # les foyers rejetés ne sont plus dans Redis
```

Les foyers rejetés sont réservés aux techniciens. Ils ne sont pas dans Redis.

```python
107          else:
108              try:
109                  resultats = avec_redis(filtre, zone)
110              except PANNE_REDIS:
111                  journal.warning("Redis en panne : carte lue dans MongoDB.")
112                  source = "mongodb"
113          if source == "mongodb":
114              resultats = avec_mongodb(filtre, zone)
```

Essaie Redis, sinon MongoDB. L'utilisateur ne voit aucune différence.

```python
115          noms = noms_maladies()
116          return Response({
117              "source": source,
118              "foyers": [en_json(s, noms, request.user, distance) for s, distance in resultats],
119          })
```

Répond avec la source et les foyers.

```python
121      def post(self, request):
122          formulaire = NouveauSerializer(data=request.data)
123          formulaire.is_valid(raise_exception=True)
124          d = formulaire.validated_data
125          # Vérification dans PostgreSQL avant d'écrire dans MongoDB (références croisées).
126          diagnostic = get_object_or_404(
127              Diagnostic, id=d["diagnostic_id"], utilisateur=request.user
128          )
```

Nouveau signalement. On vérifie dans PostgreSQL que le diagnostic existe **et** appartient à la personne.

```python
129          maladie = diagnostic.maladie
130          if diagnostic.resultat == Diagnostic.Resultat.INCERTAIN:
131              # Notre modèle a hésité, mais le diagnostic complet a pu reconnaître la maladie.
132              maladie = maladie_reconnue(mongo().diagnostics_complets.find_one(
133                  {"diagnostic_id": str(diagnostic.id)}))
134          if maladie is None:
```

Si notre modèle a hésité, on regarde si le diagnostic complet a reconnu une de nos maladies.

```python
135              raise ErreurApi(400, "plante_non_malade", "Seule une plante malade se signale.")
136          signalement = {
```

Seule une plante malade peut être signalée. Une plante sans maladie reconnue ne déclenche jamais d'alerte.

```python
137              "uuid": str(uuid.uuid5(ESPACE, str(diagnostic.id))),
138              "utilisateur_id": request.user.id,
139              "maladie_id": maladie.id,
140              "position": {"type": "Point", "coordinates": [d["longitude"], d["latitude"]]},
141              "commentaire": d["commentaire"],
142              "statut": "en_attente",
143              "alertes_creees": False,
144              "date": timezone.now(),
145          }
```

Prépare le document. `uuid5` calcule toujours le même identifiant pour le même diagnostic. La maladie vient du diagnostic, pas de la demande : on ne peut pas mentir.

```python
146          collection = mongo().signalements
147          try:
148              collection.insert_one(signalement)
149              nouveau = True
150          except DuplicateKeyError:
151              signalement = collection.find_one({"uuid": signalement["uuid"]})
152              nouveau = False
```

Insère. S'il existe déjà, l'index unique lève une erreur et on relit l'existant.

```python
153          if nouveau:
154              try:
155                  publier(signalement["uuid"], "nouveau")
156              except PANNE_REDIS:
157                  journal.warning("Redis en panne : le rattrapage créera les alertes.")
```

Prévient le worker. Si Redis est en panne, le rattrapage s'en chargera.

```python
158          reponse = en_json(signalement, noms_maladies(), request.user)
159          return Response(reponse, status=201 if nouveau else 200)
```

201 si nouveau, 200 sinon.

```python
162  class DecisionSerializer(serializers.Serializer):
163      statut = serializers.ChoiceField(["confirme", "rejete"])
```

Décision possible : confirmer ou rejeter.

```python
166  class DetailSignalement(APIView):
167      permission_classes = [EstTechnicien]
168
169      def patch(self, request, id):
170          formulaire = DecisionSerializer(data=request.data)
171          formulaire.is_valid(raise_exception=True)
172          statut = formulaire.validated_data["statut"]
173          signalement = mongo().signalements.find_one_and_update(
174              {"uuid": str(id)}, {"$set": {"statut": statut}},
175              return_document=ReturnDocument.AFTER,
176          )
177          if signalement is None:
178              raise Http404
```

Réservé au technicien. `find_one_and_update` modifie et renvoie le document après modification.

```python
179          try:
180              publier(str(id), statut)
181          except PANNE_REDIS:
182              journal.warning("Redis en panne : le worker appliquera la décision plus tard.")
183          return Response(en_json(signalement, noms_maladies(), request.user))
```

Prévient le worker, qui retirera un foyer rejeté de la carte.

<a id="f-backend-core-vues-alertes-py"></a>

## `backend/core/vues/alertes.py`

**Rôle.** Alertes reçues. Écran : `Alertes.js`.

```python
 1  """Alertes reçues par un agriculteur (F10)."""
 2  from bson import ObjectId
 3  from bson.errors import InvalidId
 4  from django.http import Http404
 5  from rest_framework import serializers
 6  from rest_framework.response import Response
 7  from rest_framework.views import APIView
 8
 9  from ..bases import mongo
10  from .signalements import en_json as foyer_en_json
11  from .signalements import noms_maladies
```

Imports. `ObjectId` est le type d'identifiant de MongoDB.

```python
14  class Alertes(APIView):
15      def get(self, request):
16          # Le statut du foyer est lu dans « signalements » (équivalent d'une jointure) :
17          # il n'est pas recopié, donc il est toujours à jour.
```

Choix de conception : l'alerte ne recopie pas l'état du foyer, elle le lit à chaque fois.

```python
18          resultats = mongo().alertes.aggregate([
19              {"$match": {"utilisateur_id": request.user.id}},
20              {"$sort": {"date": -1}},
21              {"$limit": 100},
```

Mes alertes, les plus récentes d'abord, 100 au plus.

```python
22              {"$lookup": {"from": "signalements", "localField": "signalement_uuid",
23                           "foreignField": "uuid", "as": "foyer"}},
24              {"$unwind": "$foyer"},
25          ])
```

`$lookup` est la jointure de MongoDB. Elle donne une liste ; `$unwind` la remplace par son seul élément.

```python
26          noms = noms_maladies()
27          return Response([
28              {
29                  "id": str(a["_id"]),
30                  "lue": a["lue"],
31                  "date": a["date"].isoformat(),
32                  "foyer": foyer_en_json(a["foyer"], noms, request.user, round(a["distance"])),
33              }
34              for a in resultats
35          ])
```

Construit la réponse.

```python
38  class LectureSerializer(serializers.Serializer):
39      lue = serializers.BooleanField()
```

Le seul champ modifiable : lue ou non.

```python
42  class DetailAlerte(APIView):
43      def patch(self, request, id):
44          formulaire = LectureSerializer(data=request.data)
45          formulaire.is_valid(raise_exception=True)
46          try:
47              identifiant = ObjectId(id)
48          except InvalidId as e:
49              raise Http404 from e
```

Vérifie que l'identifiant a la bonne forme. `from e` garde la trace de l'erreur d'origine.

```python
50          # Le filtre sur utilisateur_id empêche de modifier l'alerte d'un autre.
51          resultat = mongo().alertes.update_one(
52              {"_id": identifiant, "utilisateur_id": request.user.id},
53              {"$set": {"lue": formulaire.validated_data["lue"]}},
54          )
55          if resultat.matched_count == 0:
56              raise Http404
57          return Response({"id": id, "lue": formulaire.validated_data["lue"]})
```

Met à jour, avec un filtre sur l'utilisateur. Sans ce filtre, on pourrait modifier l'alerte d'un autre.

<a id="f-backend-core-vues-statistiques-py"></a>

## `backend/core/vues/statistiques.py`

**Rôle.** Tableau de bord. Écran : `Statistiques.js`.

```python
 1  """Tableau de bord de l'administrateur (F13) et état du service."""
 2  from datetime import timedelta
 3
 4  from django.utils import timezone
 5  from rest_framework.permissions import AllowAny
 6  from rest_framework.response import Response
 7  from rest_framework.views import APIView
 8
 9  from .. import requetes
10  from ..bases import mongo_lecture
11  from ..droits import EstAdministrateur
```

Imports.

```python
14  class Sante(APIView):
15      """Répond si l'API est démarrée. Ne dit rien sur les bases."""
16
17      permission_classes = [AllowAny]
18      authentication_classes = []
19
20      def get(self, request):
21          return Response({"etat": "ok"})
```

Contrôle de vie, public. Il ne teste pas les bases : il dit seulement que l'API tourne.

```python
24  class Statistiques(APIView):
25      permission_classes = [EstAdministrateur]
26
27      def get(self, request):
28          depuis = timezone.now() - timedelta(weeks=12)
29          statuts = mongo_lecture().signalements.aggregate(
30              [{"$group": {"_id": "$statut", "total": {"$sum": 1}}}]
31          )
```

Réservé à l'administrateur. Compte les foyers par statut dans MongoDB.

```python
32          return Response({
33              "utilisateurs": requetes.sql(
34                  "SELECT role, COUNT(*) AS total FROM utilisateur GROUP BY role ORDER BY role"
35              ),
36              "diagnostics": requetes.sql(
37                  "SELECT resultat, COUNT(*) AS total FROM diagnostic"
38                  " GROUP BY resultat ORDER BY resultat"
39              ),
40              "maladies_par_mois": requetes.sql(requetes.MALADIES_PAR_MOIS),
41              "confiance_par_version": requetes.sql(requetes.CONFIANCE_PAR_VERSION),
42              "foyers_par_statut": {s["_id"]: s["total"] for s in statuts},
43              "foyers_par_semaine": requetes.foyers_par_semaine(depuis),
44          })
```

Assemble des résultats de PostgreSQL et de MongoDB. Remarquez l'utilisation de `requetes.sql`, donc du compte en lecture seule.

<a id="f-backend-core-vues-meteo-py"></a>

## `backend/core/vues/meteo.py`

**Rôle.** Adresse `GET /api/weather`. Tout le calcul est dans `core/meteo.py` ; ici, on vérifie seulement la demande.

```python
1  """Météo de la zone et risque de mildiou (F17)."""
2  from rest_framework import serializers
3  from rest_framework.response import Response
4  from rest_framework.views import APIView
5
6  from ..champs import Latitude, Longitude
7  from ..erreurs import ErreurApi
8  from ..meteo import lire_meteo
```

Imports.

```python
11  class PositionSerializer(serializers.Serializer):
12      latitude = Latitude()
13      longitude = Longitude()
```

La position demandée doit être une vraie latitude et une vraie longitude.

```python
16  class Meteo(APIView):
17      def get(self, request):
18          formulaire = PositionSerializer(data=request.query_params)
19          formulaire.is_valid(raise_exception=True)
20          meteo = lire_meteo(**formulaire.validated_data)
21          if meteo is None:
22              raise ErreurApi(503, "meteo_indisponible", "La météo est indisponible.")
23          return Response(meteo)
```

Vérifie, demande la météo, répond. Si le service extérieur est en panne : erreur 503, et l'application cache la carte météo.
