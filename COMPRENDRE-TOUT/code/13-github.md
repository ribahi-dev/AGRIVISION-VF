# Code 13 : GitHub et l'automatisation

GitHub Actions exécute ces fichiers à chaque proposition de changement : c'est l'**intégration continue** (CI). Un `workflow` contient des `jobs`, qui contiennent des `steps`. L'indentation du YAML compte : deux espaces de plus signifient « à l'intérieur de ».

## Fichiers de cette partie

- [.github/workflows/ci.yml](#f-github-workflows-ci-yml)
- [.github/workflows/android.yml](#f-github-workflows-android-yml)
- [.github/actions/construire-apk/action.yml](#f-github-actions-construire-apk-action-yml)
- [.gitattributes](#f-gitattributes)
- [.gitignore](#f-gitignore)
- [mobile/.gitignore](#f-mobile-gitignore)

<a id="f-github-workflows-ci-yml"></a>

## `.github/workflows/ci.yml`

**Rôle.** Vérifie le serveur et l'application.

```yaml
1  name: Vérifications
2  on:
3    pull_request:
4    push:
5      branches: [main, develop]
6
7  permissions:
8    contents: read
```

Déclencheurs et droit de lecture seule.

```yaml
10  jobs:
11    serveur:
12      runs-on: ubuntu-latest
13      steps:
14        - uses: actions/checkout@v4
15        - run: python3 infra/generer_env.py
```

Machine Ubuntu neuve, copie du code et mots de passe au hasard.

```yaml
16        - name: Démarrer les bases, l'API et le worker
17          working-directory: infra
18          run: docker compose --profile simple up -d --build --wait-timeout 180
```

Démarre les bases, l'API et le worker.

```yaml
19        - name: Style, migrations et tests
20          working-directory: infra
21          run: docker compose --profile simple --profile tests run --rm tests
```

Contrôle le style, les migrations et les tests.

```yaml
22        - name: L'API répond
23          run: curl --fail --retry 10 --retry-all-errors --retry-delay 2 http://localhost:8000/api/health
24        - if: failure()
25          working-directory: infra
26          run: docker compose --profile simple logs --tail 100
```

Vérifie que l'API répond. En cas d'échec, affiche les journaux.

```yaml
28    mobile:
29      runs-on: ubuntu-latest
30      defaults:
31        run:
32          working-directory: mobile
33      steps:
34        - uses: actions/checkout@v4
35        - uses: actions/setup-node@v4
36          with:
37            node-version: 22
38            cache: npm
39            cache-dependency-path: mobile/package-lock.json
```

Prépare Node.js 22.

```yaml
40        - run: npm ci
41        - run: npm run lint
42        - run: npm test
43        - name: L'application Android se construit
44          run: npx expo export --platform android --output-dir /tmp/android
```

Installe, contrôle le code, teste, puis prépare le code Android.

```yaml
46    # Comme un membre du groupe : un dossier neuf, un seul script, puis l'application répond.
47    lanceur:
48      runs-on: ubuntu-latest
49      timeout-minutes: 30
50      steps:
51        - uses: actions/checkout@v4
52        - name: Lancer le projet avec le script
53          shell: pwsh
54          run: ./infra/lancer.ps1 -SansQuestion -WifiSeulement
55        - name: La page et le code QR existent
56          run: |
57            curl --fail --silent http://localhost:8080/ | grep "AgriVision"
58            curl --fail --silent http://localhost:8080/api/health
59            grep "<svg" infra/code-qr.html > /dev/null
60        - name: Relancer ne casse rien
61          shell: pwsh
62          run: ./infra/lancer.ps1 -SansQuestion -WifiSeulement
63        - name: Arrêter
64          shell: pwsh
65          run: |
66            ./infra/lancer.ps1 -Arreter
67            if (docker ps -q) { throw 'Des conteneurs tournent encore.' }
```

Lance le projet avec le script, sur une machine neuve, puis vérifie la page et le code QR. Le relance et l'arrête.

```yaml
69    # La démonstration NoSQL : bases répliquées, droits refusés, pannes de MongoDB et de Redis.
70    demo-nosql:
71      runs-on: ubuntu-latest
72      timeout-minutes: 30
73      steps:
74        - uses: actions/checkout@v4
75        - name: Tout le menu, sans question
76          shell: pwsh
77          run: ./infra/lancer.ps1 -NoSQL -SansQuestion -WifiSeulement | Tee-Object -FilePath $env:GITHUB_WORKSPACE/demo.txt
78        - name: Les deux bascules ont eu lieu
79          run: |
80            test "$(grep --count 'de nouveau accepté' demo.txt)" -ge 2
81            test "$(grep --count 'refusé$' demo.txt)" -ge 7
```

Joue tout le menu de `DEMO-NOSQL.bat` : il faut deux bascules réussies et sept refus.

```yaml
83    # Le script doit être compris par la version de PowerShell livrée avec Windows (5.1).
84    lanceur-windows:
85      runs-on: windows-latest
86      steps:
87        - uses: actions/checkout@v4
88        - shell: powershell
89          run: |
90            $erreurs = $null
91            $script = (Resolve-Path infra/lancer.ps1).Path
92            [void][Management.Automation.Language.Parser]::ParseFile($script, [ref]$null, [ref]$erreurs)
93            $erreurs
94            exit $erreurs.Count
```

Vérifie que le script est compris par le PowerShell de Windows.

<a id="f-github-workflows-android-yml"></a>

## `.github/workflows/android.yml`

**Rôle.** Fabrique l'APK, l'essaie et le publie.

```yaml
1  # Fabrique l'APK, l'essaie sur un émulateur, puis le publie quand on pose une étiquette « v… ».
2  name: Android
3  on:
4    pull_request:
5      paths: ["mobile/**", "ml/modele/**", ".github/workflows/android.yml", ".github/actions/**"]
6    push:
7      tags: ["v*"]
```

Se lance si le mobile ou le modèle change, ou sur une étiquette `v…`.

```yaml
 9  permissions:
10    contents: read
11
12  concurrency:
13    group: android-${{ github.ref }}
14    cancel-in-progress: true
```

Lecture seule ; une nouvelle version annule l'essai précédent.

```yaml
16  jobs:
17    # Presque tous les téléphones ont un processeur ARM ; l'émulateur de GitHub, un x86_64.
18    apk:
19      runs-on: ubuntu-latest
20      timeout-minutes: 60
21      steps:
22        - uses: actions/checkout@v4
23        - uses: ./.github/actions/construire-apk
24          with: { nom: telephone, processeurs: "arm64-v8a,armeabi-v7a", adresse: "${{ vars.API_URL }}" }
25        - run: mv app-release.apk AgriVision-Maroc.apk && ls -lh *.apk
26        - uses: actions/upload-artifact@v4
27          with: { name: apk, path: AgriVision-Maroc.apk, compression-level: 0 }
```

Fabrique l'APK des téléphones et le garde en téléchargement.

```yaml
29    essai:
30      runs-on: ubuntu-latest
31      timeout-minutes: 60
32      steps:
33        - uses: actions/checkout@v4
34        - uses: ./.github/actions/construire-apk
35          with: { nom: emulateur, processeurs: x86_64 }
```

Fabrique une version pour l'émulateur.

```yaml
36        - name: Démarrer le serveur
37          run: |
38            python3 infra/generer_env.py 10.0.2.2 # adresse du PC vue par l’émulateur
39            cd infra && docker compose --profile simple up -d --build --wait-timeout 180
40            curl --fail --retry 20 --retry-all-errors --retry-delay 2 http://localhost:8000/api/health
```

Démarre un vrai serveur et attend sa réponse.

```yaml
41        - name: Préparer Maestro et une photo de mildiou (PlantVillage)
42          run: |
43            curl -fsSL https://get.maestro.mobile.dev | bash
44            echo "$HOME/.maestro/bin" >> "$GITHUB_PATH"
45            curl -fsSL -o feuille.jpg "https://raw.githubusercontent.com/spMohanty/PlantVillage-Dataset/master/raw/color/Tomato___Late_blight/ff735d59-0023-4c97-853c-ff4083ba96d6___RS_Late.B%206263.JPG"
```

Installe Maestro et télécharge une photo de mildiou.

```yaml
46        - name: Accélérer l'émulateur
47          run: |
48            echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules
49            sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
```

Active l'accélération matérielle.

```yaml
50        - name: Jouer les parcours
51          uses: reactivecircus/android-emulator-runner@v2
52          with:
53            api-level: 34
54            target: google_apis
55            arch: x86_64
56            profile: pixel_6
57            ram-size: 4096M
58            disable-animations: true # sinon Maestro attend la fin de chaque animation
59            script: bash mobile/e2e/essai.sh app-release.apk feuille.jpg
```

Démarre un Pixel 6 sous Android 14 et joue les parcours.

```yaml
60        - if: always()
61          uses: actions/upload-artifact@v4
62          with: { name: captures, path: mobile/e2e/captures }
63        - if: failure()
64          run: cat mobile/e2e/captures/journal.txt | tail -200
```

Garde les captures ; affiche le journal en cas d'échec.

```yaml
66    publier:
67      if: startsWith(github.ref, 'refs/tags/v')
68      needs: [apk, essai]
69      runs-on: ubuntu-latest
70      permissions:
71        contents: write
72      steps:
73        - uses: actions/download-artifact@v4
74          with: { name: apk }
75        - uses: actions/download-artifact@v4
76          with: { name: captures, path: captures }
77        - run: zip -qr captures.zip captures
```

Seulement pour une étiquette, et seulement si tout est vert.

```yaml
78        - name: Publier l'APK
79          env: { GH_TOKEN: "${{ github.token }}" }
80          run: |
81            # La version existe déjà si on l'a créée depuis la page Releases de GitHub.
82            gh release view "$GITHUB_REF_NAME" --repo "$GITHUB_REPOSITORY" > /dev/null 2>&1 ||
83              gh release create "$GITHUB_REF_NAME" --repo "$GITHUB_REPOSITORY" --title "AgriVision Maroc $GITHUB_REF_NAME" \
84                --notes "Téléchargez AgriVision-Maroc.apk sur un téléphone Android 10 ou plus récent. Voir docs/guide-utilisateur.md."
85            gh release upload "$GITHUB_REF_NAME" AgriVision-Maroc.apk captures.zip --repo "$GITHUB_REPOSITORY" --clobber
```

Crée la version si elle n'existe pas, puis ajoute l'APK.

<a id="f-github-actions-construire-apk-action-yml"></a>

## `.github/actions/construire-apk/action.yml`

**Rôle.** Recette commune aux deux fabrications d'APK.

```yaml
 1  name: Construire l'APK
 2  description: Crée le projet Android avec Expo, puis construit app-release.apk à la racine.
 3  inputs:
 4    nom:
 5      description: Nom de cette version, pour la retrouver dans le cache
 6      required: true
 7    processeurs:
 8      description: Types de processeur, séparés par des virgules
 9      required: true
10    adresse:
11      description: Adresse de l'API connue par l'APK (facultatif, voir docs/mise-en-ligne.md)
12      default: ""
```

Réglages : nom, processeurs et adresse.

```yaml
13  runs:
14    using: composite
15    steps:
16      # Même code, même APK : on ne le refabrique pas quand seuls les essais ou les guides changent.
17      - id: garde
18        uses: actions/cache/restore@v4
19        with:
20          path: app-release.apk
21          key: apk-${{ inputs.nom }}-${{ inputs.adresse }}-${{ hashFiles('mobile/src/**', '!mobile/src/tests/**', 'mobile/modules/**', 'mobile/assets/**', 'mobile/*.js*', 'ml/modele/**', '.github/actions/**') }}
```

Si le code n'a pas changé, reprend l'APK déjà fabriqué. L'empreinte des fichiers sert de clé.

```yaml
22      - uses: actions/setup-node@v4
23        if: steps.garde.outputs.cache-hit != 'true'
24        with: { node-version: 22, cache: npm, cache-dependency-path: mobile/package-lock.json }
25      - uses: actions/setup-java@v4
26        if: steps.garde.outputs.cache-hit != 'true'
27        with: { distribution: temurin, java-version: 17 }
```

Installe Node.js et Java.

```yaml
28      - name: Créer le projet Android
29        if: steps.garde.outputs.cache-hit != 'true'
30        shell: bash
31        working-directory: mobile
32        run: npm ci && npx expo prebuild --platform android --no-install
```

Expo crée le projet Android.

```yaml
33      - name: Construire
34        if: steps.garde.outputs.cache-hit != 'true'
35        shell: bash
36        working-directory: mobile/android
37        env: { EXPO_PUBLIC_API_URL: "${{ inputs.adresse }}" }
38        run: |
39          # Le dépôt des plugins Gradle est parfois indisponible quelques minutes : on réessaie ce
40          # téléchargement seul. Une vraie erreur de construction, elle, arrête tout de suite.
41          for essai in 1 2 3 4; do
42            ./gradlew help --no-daemon --console=plain -q && break
43            [ "$essai" = 4 ] && exit 1
44            sleep $((essai * 60))
45          done
```

Réessaie le téléchargement de Gradle si le site est indisponible.

```yaml
46          ./gradlew assembleRelease --no-daemon --console=plain -PreactNativeArchitectures=${{ inputs.processeurs }}
47          cp app/build/outputs/apk/release/app-release.apk "$GITHUB_WORKSPACE"
```

Fabrique l'APK et le range.

```yaml
48      - uses: actions/cache/save@v4
49        if: steps.garde.outputs.cache-hit != 'true'
50        with:
51          path: app-release.apk
52          key: ${{ steps.garde.outputs.cache-primary-key }}
```

Le garde pour la prochaine fois.

<a id="f-gitattributes"></a>

## `.gitattributes`

**Rôle.** Fins de ligne identiques sous Windows et Linux.

```text
1  # Les scripts lancés dans les conteneurs Linux doivent garder des fins de ligne LF,
2  # même quand le dépôt est cloné sous Windows.
3  * text=auto
4  *.sh text eol=lf
5  *.js text eol=lf
6  *.py text eol=lf
7  *.onnx binary
```

LF pour les scripts. Le modèle est binaire : Git n'y touche pas.

```text
 8  # Les scripts Windows gardent des fins de ligne Windows, même dans le ZIP de GitHub.
 9  *.bat text eol=crlf
10  *.ps1 text eol=crlf
```

Les scripts Windows gardent leurs propres fins de ligne.

<a id="f-gitignore"></a>

## `.gitignore`

**Rôle.** Ce que Git ne doit jamais enregistrer.

```text
1  # Secrets : ne jamais publier
2  .env
```

**Les secrets** : mots de passe et clé Gemini.

```text
3  # Python
4  __pycache__/
5  *.pyc
6  .venv/
7  .coverage
8  htmlcov/
9  backend/media/
```

Fichiers temporaires Python et photos reçues.

```text
10  # Node
11  node_modules/
12  .expo/
13  dist/
```

Bibliothèques Node : elles se réinstallent avec `npm ci`.

```text
14  # Données d'entraînement (trop lourdes)
15  ml/data/
16  ml/runs/
17  *.pth
18  .DS_Store
```

Données d'entraînement.

```text
19  # Sauvegardes : données personnelles
20  sauvegardes/
21  ml/modele/*.pt
22  # Rapport de couverture, refait par npm test
23  mobile/coverage/
```

Sauvegardes et rapports refaits automatiquement.

```text
24  # Créés par LANCER.bat
25  infra/code-qr.html
26  infra/lancer.log
```

Page du code QR et journal créés par `LANCER.bat` et `DEMO-NOSQL.bat`.

<a id="f-mobile-gitignore"></a>

## `mobile/.gitignore`

**Rôle.** Même principe pour l'application.

```text
 1  # Learn more https://docs.github.com/en/get-started/getting-started-with-git/ignoring-files
 2
 3  # dependencies
 4  node_modules/
 5
 6  # Expo
 7  .expo/
 8  dist/
 9  web-build/
10  expo-env.d.ts
```

Bibliothèques et fichiers d'Expo.

```text
12  # Native
13  .kotlin/
14  *.orig.*
15  *.jks
16  *.p8
17  *.p12
18  *.key
19  *.mobileprovision
```

Clés de signature : elles ne doivent jamais être publiées.

```text
21  # Metro
22  .metro-health-check*
23
24  # debug
25  npm-debug.*
26  yarn-debug.*
27  yarn-error.*
28
29  # macOS
30  .DS_Store
31  *.pem
32
33  # local env files
34  .env*.local
```

Fichiers temporaires et réglages locaux.

```text
36  # typescript
37  *.tsbuildinfo
38
39  # generated native folders
40  /ios
41  /android
42
43  # captures des essais
44  /e2e/captures/
```

Projet Android fabriqué par Expo et captures d'essai.
