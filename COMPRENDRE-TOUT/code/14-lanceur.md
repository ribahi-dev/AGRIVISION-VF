# 14. LANCER.bat et le code QR

Ces fichiers lancent tout le projet avec un double-clic et ouvrent l'application dans le navigateur d'un téléphone.

```text
Téléphone ──HTTPS──> Cloudflare ──tunnel──> Caddy (conteneur « web ») ──> page de l'application
                                                        └── /api/ ──────> API Django ──> bases
```

## Fichiers de cette partie

- [LANCER.bat](#f-lancer-bat)
- [ARRETER.bat](#f-arreter-bat)
- [infra/lancer.ps1](#f-infra-lancer-ps1)
- [infra/docker-compose.qr.yml](#f-infra-docker-compose-qr-yml)
- [infra/web/Caddyfile](#f-infra-web-caddyfile)
- [mobile/Dockerfile](#f-mobile-dockerfile)
- [mobile/Dockerfile.dockerignore](#f-mobile-dockerfile-dockerignore)
- [mobile/public/index.html](#f-mobile-public-index-html)
- [backend/core/management/commands/verifier.py](#f-backend-core-management-commands-verifier-py)
- [backend/core/management/commands/code_qr.py](#f-backend-core-management-commands-code-qr-py)
- [backend/core/tests/test_lanceur.py](#f-backend-core-tests-test-lanceur-py)

<a id="f-lancer-bat"></a>

## `LANCER.bat`

**Rôle.** Le fichier sur lequel on double-clique. Il ne fait qu'appeler le vrai script.

```bat
1  @echo off
2  title AgriVision Maroc
3  cd /d "%~dp0"
```

Cache les commandes, donne un titre à la fenêtre et se place dans le dossier du projet.

```bat
 4  if not exist "infra\lancer.ps1" (
 5    echo.
 6    echo   Faites d abord un clic droit sur le fichier ZIP, puis "Extraire tout".
 7    echo   Ouvrez ensuite le dossier extrait et relancez LANCER.bat.
 8    echo.
 9    pause
10    exit /b 1
11  )
```

Si le script est absent, c'est que le ZIP n'a pas été extrait : on l'explique.

```bat
12  powershell -NoProfile -ExecutionPolicy Bypass -File "infra\lancer.ps1" %*
13  pause
```

Lance le script PowerShell, puis garde la fenêtre ouverte. `ExecutionPolicy Bypass` ne vaut que pour ce lancement.

<a id="f-arreter-bat"></a>

## `ARRETER.bat`

**Rôle.** Arrête tout, sans effacer les données.

```bat
1  @echo off
2  title AgriVision Maroc
3  cd /d "%~dp0"
4  powershell -NoProfile -ExecutionPolicy Bypass -File "infra\lancer.ps1" -Arreter
5  pause
```

Le même script, avec l'option `-Arreter`.

<a id="f-infra-lancer-ps1"></a>

## `infra/lancer.ps1`

**Rôle.** Installe, vérifie, lance et affiche le code QR. PowerShell est le langage de commandes de Windows.

```powershell
1  # Installe, vérifie et lance AgriVision Maroc, puis affiche un code QR.
2  # On le lance avec un double-clic sur LANCER.bat. Il peut être relancé sans risque :
3  # il ne refait que ce qui manque et n'efface jamais les données.
4  param(
5      [switch]$Arreter,       # arrête le projet (ARRETER.bat)
6      [switch]$WifiSeulement, # n'ouvre aucune adresse sur Internet
7      [switch]$SansQuestion   # ne pose aucune question (essais automatiques)
8  )
```

Les trois options possibles.

```powershell
 9  [Console]::OutputEncoding = [Text.Encoding]::UTF8
10  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
11  $ProgressPreference = 'SilentlyContinue'
12  Set-Location $PSScriptRoot
13  $projet = 'agrivision'
14  $journal = Join-Path $PSScriptRoot 'lancer.log'
```

Accents, connexions sécurisées, dossier de travail et nom du projet Docker.

```powershell
16  function Etape($texte) { Write-Host "`n== $texte" -ForegroundColor Cyan }
17  function Bon($texte) { Write-Host "  [OK] $texte" -ForegroundColor Green }
18  function Info($texte) { Write-Host "  $texte" -ForegroundColor Gray }
19  function Arret($texte) {
20      Write-Host "`n  [ARRET] $texte`n" -ForegroundColor Yellow
21      exit 1
22  }
23  function Compose {
24      docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile simple @args
25  }
```

Petites fonctions : afficher un titre, un succès, une information, s'arrêter avec une explication. `Compose` évite de répéter la longue commande Docker.

```powershell
27  # ───────────── Docker ─────────────
28  function Test-Docker {
29      docker info *> $null
30      return $LASTEXITCODE -eq 0
31  }
```

Docker répond-il ? `$LASTEXITCODE` vaut 0 quand la dernière commande a réussi.

```powershell
33  function Installer-Docker {
34      Info "Docker Desktop n'est pas installé. Il contient tout le reste : bases, serveur, IA."
35      if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
36          Start-Process 'https://www.docker.com/products/docker-desktop/'
37          Arret "Installez Docker Desktop depuis la page ouverte, redémarrez le PC, puis relancez LANCER.bat."
38      }
39      wsl --status *> $null
40      if ($LASTEXITCODE -ne 0) {
41          Info "Installation de WSL, dont Docker a besoin. Acceptez la demande de Windows."
42          Start-Process wsl -ArgumentList '--install --no-distribution' -Verb RunAs -Wait
43      }
44      Info "Téléchargement de Docker Desktop (environ 600 Mo). Acceptez la demande de Windows."
45      winget install -e --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
46      if (-not (Test-Path $dockerDesktop)) {
47          Arret "Docker Desktop ne s'est pas installé. Redémarrez le PC, puis relancez LANCER.bat."
48      }
49  }
```

Installe Docker Desktop avec `winget`, l'outil d'installation de Windows, et WSL dont il a besoin.

```powershell
51  function Demarrer-Docker {
52      Etape '1/5  Docker'
53      # Juste après l'installation, Windows ne connaît pas encore la commande « docker ».
54      if ($env:ProgramFiles) {
55          $script:dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
56          $env:PATH += ';' + (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin')
57      }
58      if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Installer-Docker }
59      if (-not (Test-Docker)) {
60          if ($dockerDesktop -and (Test-Path $dockerDesktop)) { Start-Process $dockerDesktop }
61          Info "Démarrage de Docker Desktop. S'il affiche ses conditions, touchez « Accept »."
62          $fin = (Get-Date).AddMinutes(5)
63          while (-not (Test-Docker)) {
64              if ((Get-Date) -gt $fin) {
65                  Arret ("Docker ne démarre pas. Redémarrez le PC, ouvrez Docker Desktop, attendez " +
66                      "« Engine running », puis relancez LANCER.bat. S'il parle de virtualisation, " +
67                      'elle doit être activée dans le BIOS du PC.')
68              }
69              Start-Sleep 5
70          }
71      }
72      Bon 'Docker fonctionne'
73  }
```

Démarre Docker et attend cinq minutes au plus.

```powershell
75  # ───────────── Réglages secrets ─────────────
76  function Trouver-AncienEnv {
77      # Le projet a peut-être déjà été lancé depuis un autre dossier : ses bases gardent
78      # leurs mots de passe, donc il faut reprendre le même fichier .env.
79      $ids = @(docker ps -aq --filter "label=com.docker.compose.project=$projet")
80      if ($ids.Count -eq 0) { return $null }
81      $conteneurs = docker inspect $ids | Out-String | ConvertFrom-Json
82      foreach ($c in $conteneurs) {
83          $dossier = $c.Config.Labels.'com.docker.compose.project.working_dir'
84          if (-not $dossier) { continue }
85          $fichier = Join-Path $dossier '.env'
86          if (Test-Path $fichier) { return $fichier }
87      }
88      return $null
89  }
```

Si le projet a déjà tourné depuis un autre dossier, retrouve son fichier `.env`.

```powershell
 91  function Preparer-Env {
 92      Etape '2/5  Réglages'
 93      if (-not (Test-Path '.env')) {
 94          $ancien = Trouver-AncienEnv
 95          if ($ancien) {
 96              Info "AgriVision a déjà été lancé sur ce PC. Ses réglages et mots de passe sont dans : $ancien"
 97              $reponse = if ($SansQuestion) { 'n' } else { Read-Host '  Les reprendre pour garder vos données ? (O/n)' }
 98              if ($reponse -match '^\s*n') { Arret "Rien n'a été modifié. Lancez le projet depuis son ancien dossier." }
 99              Copy-Item $ancien '.env'
100              Bon "Réglages repris de $ancien"
101          } elseif (@(docker volume ls -q) -contains "${projet}_pg") {
102              Arret ("Ce PC contient déjà des données AgriVision, mais leur fichier infra\.env est " +
103                  "introuvable. Copiez l'ancien fichier .env dans $PSScriptRoot, puis relancez.")
104          } else {
105              docker run --rm -v "${PSScriptRoot}:/infra" python:3.13-slim python /infra/generer_env.py
106              if (-not (Test-Path '.env')) { Arret "Les mots de passe n'ont pas pu être créés. Vérifiez Internet." }
107          }
108      }
```

Crée les mots de passe la première fois. S'il existe d'anciens réglages, demande avant de les reprendre. Ne supprime jamais de données.

```powershell
109      $texte = [IO.File]::ReadAllText("$PSScriptRoot/.env")
110      if ($texte -match '(?m)^GEMINI_CLE=[ \t]*\r?$' -and -not $SansQuestion) {
111          Info "Sans clé Gemini, l'IA reconnaît la tomate, la pomme de terre, le poivron et l'olivier."
112          Info 'Avec une clé gratuite, elle reconnaît toutes les plantes : https://aistudio.google.com/apikey'
113          $cle = (Read-Host '  Collez la clé Gemini, ou touchez Entrée pour continuer sans').Trim()
114          if ($cle -match '^[\w.\-]{20,200}$') {
115              $texte = $texte -replace '(?m)^GEMINI_CLE=[ \t]*', "GEMINI_CLE=$cle"
116              [IO.File]::WriteAllText("$PSScriptRoot/.env", $texte)
117              Bon 'Clé enregistrée sur ce PC seulement'
118          } elseif ($cle) { Info "Ce texte ne ressemble pas à une clé : il est ignoré." }
119      }
120      Bon 'Mots de passe prêts (infra\.env, à ne jamais partager)'
121  }
```

Propose de coller une clé Gemini, gardée seulement dans `infra/.env`.

```powershell
123  # ───────────── Lancement ─────────────
124  function Trouver-Port($port) {
125      # Notre propre conteneur occupe déjà le port quand on relance le script.
126      if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter "publish=$port") { return $port }
127      $reseau = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
128      $pris = $reseau.GetActiveTcpListeners() | ForEach-Object { $_.Port }
129      while ($pris -contains $port) { $port++ }
130      return $port
131  }
```

Cherche un port libre, à partir de 8000 ou 8080.

```powershell
133  function Lancer-Services {
134      Etape '3/5  Installation et démarrage'
135      Info 'La première fois, comptez 10 à 20 minutes selon votre connexion. Ensuite, moins de 2 minutes.'
136      if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter 'label=com.docker.compose.service=api-rs') {
137          Info 'Arrêt de la démonstration de réplication, qui utilise les mêmes ports.'
138          docker compose --profile replication stop
139      }
140      $env:PORT_API = Trouver-Port 8000
141      $env:PORT_WEB = Trouver-Port 8080
142      # Une coupure d'Internet pendant un téléchargement est fréquente : on essaie deux fois.
143      foreach ($essai in 1, 2) {
144          Compose up -d --build
145          if ($LASTEXITCODE -eq 0) { Bon 'Tous les services sont démarrés'; return }
146          if ($essai -eq 1) { Info 'Échec. Deuxième essai dans 10 secondes.'; Start-Sleep 10 }
147      }
148      Garder-Journal
149      Arret "Le démarrage a échoué. Vérifiez Internet et l'espace disque (15 Go libres), puis relancez. Détails : $journal"
150  }
```

Construit et démarre les conteneurs, avec un deuxième essai si Internet coupe.

```powershell
152  function Garder-Journal { Compose logs --no-color --tail 200 *> $journal }
153
154  function Test-Adresse($adresse) {
155      try {
156          return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 $adresse).StatusCode -eq 200
157      } catch { return $false }
158  }
159
160  function Attendre-Adresse($adresse, $secondes) {
161      $fin = (Get-Date).AddSeconds($secondes)
162      while ((Get-Date) -lt $fin) {
163          if (Test-Adresse $adresse) { return $true }
164          Start-Sleep 3
165      }
166      return $false
167  }
```

Garde le journal en cas de panne, et teste une adresse jusqu'à ce qu'elle réponde.

```powershell
169  function Verifier-Projet {
170      Etape '4/5  Vérifications'
171      $local = "http://localhost:$env:PORT_WEB"
172      $pannes = @()
173      if (Attendre-Adresse "$local/api/health" 90) { Bon 'Le serveur répond' } else { $pannes += 'serveur' }
174      if (Test-Adresse $local) { Bon "L'application s'ouvre" } else { $pannes += 'application' }
175      Compose exec -T api python manage.py verifier
176      if ($LASTEXITCODE -ne 0) { $pannes += 'bases ou IA' }
177      if (@(Compose ps --status running --services) -contains 'worker') { Bon 'Les alertes sont actives' } else { $pannes += 'alertes' }
178      if ($pannes) {
179          Garder-Journal
180          Arret "En panne : $($pannes -join ', '). Relancez LANCER.bat. Si cela continue, envoyez le fichier $journal"
181      }
182  }
```

Vérifie le serveur, la page, les bases, l'IA et le worker. Une seule panne arrête le script.

```powershell
184  # ───────────── Adresse et code QR ─────────────
185  function Ouvrir-Tunnel {
186      Info "Création d'une adresse HTTPS temporaire (service gratuit de Cloudflare)."
187      # Un nouveau conteneur à chaque lancement : l'ancienne adresse ne marche plus.
188      Compose --profile tunnel up -d --force-recreate --no-deps tunnel
189      $fin = (Get-Date).AddSeconds(60)
190      while ((Get-Date) -lt $fin) {
191          Start-Sleep 3
192          # Tant que le tunnel n'est pas relié, demander l'adresse ferait garder « introuvable » à Windows.
193          $pret = Compose exec -T web wget -qO- http://tunnel:2000/ready 2> $null | Out-String
194          if ($pret -notmatch '"readyConnections":\s*[1-9]') { continue }
195          $nom = Compose exec -T web wget -qO- http://tunnel:2000/quicktunnel 2> $null | Out-String
196          if ($nom -notmatch '"hostname":\s*"([a-z0-9.-]+)"') { continue }
197          $adresse = "https://$($Matches[1])"
198          Start-Sleep 5
199          if (Attendre-Adresse "$adresse/api/health" 60) { return $adresse }
200          # Le PC garde parfois une vieille réponse du DNS ; les téléphones ont le leur.
201          if ($env:OS -eq 'Windows_NT') { ipconfig /flushdns > $null }
202          if (Attendre-Adresse "$adresse/api/health" 30) { return $adresse }
203          return $null
204      }
205      return $null
206  }
```

Ouvre le tunnel, lit l'adresse donnée par Cloudflare et vérifie qu'elle marche depuis Internet.

```powershell
208  function Trouver-AdresseWifi {
209      # Essais automatiques de GitHub, sous Linux : il n'y a pas de Wi-Fi.
210      if ($env:OS -ne 'Windows_NT') { return "http://localhost:$env:PORT_WEB" }
211      try {
212          $carte = Get-NetIPConfiguration -ErrorAction Stop |
213              Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
214          if ($carte) { return "http://$(@($carte.IPv4Address)[0].IPAddress):$env:PORT_WEB" }
215      } catch { }
216      return $null
217  }
```

Sinon, trouve l'adresse du PC sur le Wi-Fi.

```powershell
219  function Afficher-CodeQR {
220      Etape '5/5  Code QR'
221      $adresse = $null
222      if (-not $WifiSeulement) { $adresse = Ouvrir-Tunnel | Select-Object -Last 1 }
223      if ($adresse) {
224          Bon 'Adresse prête pour tous les téléphones, sur tous les réseaux'
225      } else {
226          Compose --profile tunnel stop tunnel
227          $adresse = Trouver-AdresseWifi
228          if (-not $adresse) { Arret "Pas de réseau. Connectez le PC à Internet, puis relancez LANCER.bat." }
229          Info 'Adresse locale : le téléphone doit être sur le même Wi-Fi que le PC.'
230          if (-not $WifiSeulement) { Info 'Ce réseau a bloqué l''adresse Internet.' }
231          Info "Pour tous les réseaux, connectez le PC au partage de connexion d'un téléphone, puis relancez."
232      }
233      $page = Join-Path $PSScriptRoot 'code-qr.html'
234      $html = Compose exec -T api python manage.py code_qr $adresse | Out-String
235      [IO.File]::WriteAllText($page, $html)
236      Write-Host "`n  $adresse`n" -ForegroundColor White
237      if (-not $SansQuestion) { Start-Process $page }
238      Info "Le code QR est ouvert dans le navigateur (infra\code-qr.html)."
239  }
```

Choisit l'adresse, crée la page du code QR et l'ouvre.

```powershell
241  # ───────────── Programme ─────────────
242  if ($Arreter) {
243      Etape 'Arrêt du projet'
244      if (-not (Test-Docker)) { Bon 'Docker est arrêté : le projet aussi'; exit 0 }
245      Compose --profile tunnel stop
246      if ($LASTEXITCODE -ne 0) { Arret "L'arrêt a échoué. Quittez Docker Desktop." }
247      Bon 'Projet arrêté. Les données sont gardées.'
248      exit 0
249  }
```

Avec `-Arreter` : arrêt, puis fin.

```powershell
250  Write-Host "`n  AgriVision Maroc" -ForegroundColor Magenta
251  Demarrer-Docker
252  Preparer-Env
253  Lancer-Services
254  Verifier-Projet
255  Afficher-CodeQR
256  Write-Host "`n  Tout est prêt. Gardez ce PC allumé et connecté pendant les essais." -ForegroundColor Green
257  if (-not $SansQuestion) {
258      Read-Host "`n  Touchez Entrée pour tout arrêter" | Out-Null
259      Compose --profile tunnel stop
260      Bon 'Projet arrêté. Les données sont gardées.'
261  }
```

Les cinq étapes dans l'ordre. *Entrée* arrête tout, y compris l'accès par Internet.

<a id="f-infra-docker-compose-qr-yml"></a>

## `infra/docker-compose.qr.yml`

**Rôle.** S'ajoute à `docker-compose.yml` : deux conteneurs de plus.

```yaml
 1  # Ouvrir l'application dans le navigateur d'un téléphone. Lancé par LANCER.bat.
 2  #   docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile simple up -d --build
 3  services:
 4    # L'application (version navigateur) et l'API, à la même adresse.
 5    web:
 6      build: { context: .., dockerfile: mobile/Dockerfile }
 7      image: agrivision-web
 8      restart: unless-stopped
 9      profiles: [simple]
10      ports: ["${PORT_WEB:-8080}:80"]
11      depends_on: [api]
```

`web` : la page et l'API à la même adresse, sur le port 8080.

```yaml
13    # Adresse HTTPS temporaire et gratuite, sans compte. HTTPS est obligatoire pour le GPS.
14    # Pas de redémarrage automatique : l'accès par Internet s'arrête avec le projet.
15    tunnel:
16      image: cloudflare/cloudflared:2026.12.2
17      restart: "no"
18      profiles: [tunnel]
19      command: ["tunnel", "--no-autoupdate", "--metrics", "0.0.0.0:2000", "--url", "http://web:80"]
20      depends_on: [web]
```

`tunnel` : l'adresse HTTPS temporaire. `restart: "no"` : il ne se rouvre jamais tout seul.

<a id="f-infra-web-caddyfile"></a>

## `infra/web/Caddyfile`

**Rôle.** Réglages de Caddy, le serveur web.

```text
1  # Un seul serveur pour la page et l'API : le téléphone n'a qu'une adresse à connaître.
2  :80 {
3  	encode gzip
4  	header X-Content-Type-Options nosniff
```

Répond en HTTP dans Docker, avec des réponses compressées.

```text
 5  	handle /api/* {
 6  		# Une photo fait 5 Mo au plus : on refuse le reste avant l'API.
 7  		request_body {
 8  			max_size 6MB
 9  		}
10  		# L'adresse du tunnel change à chaque lancement : Django ne voit que « localhost ».
11  		reverse_proxy api:8000 {
12  			header_up Host localhost
13  		}
14  	}
```

Ce qui commence par `/api/` va à Django. Les envois de plus de 6 Mo sont refusés.

```text
15  	handle {
16  		root * /srv
17  		# Les noms de ces fichiers changent avec leur contenu : le téléphone peut les garder.
18  		@fichiers path /_expo/static/* /assets/*
19  		header Cache-Control no-cache
20  		header @fichiers Cache-Control "public, max-age=31536000, immutable"
21  		try_files {path} /index.html
22  		file_server
23  	}
24  }
```

Le reste est l'application. Une adresse inconnue renvoie la page d'accueil.

<a id="f-mobile-dockerfile"></a>

## `mobile/Dockerfile`

**Rôle.** Fabrique la version pour navigateur, en deux temps.

```text
1  # Version de l'application pour navigateur. Contexte de construction : la racine du dépôt.
2  FROM node:22-slim AS construction
3  WORKDIR /projet/mobile
4  COPY mobile/package.json mobile/package-lock.json ./
5  COPY mobile/modules modules
6  RUN npm ci --no-audit --no-fund
7  COPY ml/modele/modele.json ../ml/modele/
8  COPY mobile ./
```

Node installe les bibliothèques et copie le code. Les bibliothèques d'abord : Docker les garde en mémoire si elles n'ont pas changé.

```text
 9  # L'API répond à la même adresse que la page : pas d'adresse IP à écrire.
10  ENV EXPO_PUBLIC_API_URL=/api CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
11  RUN npx expo export --platform web --output-dir /site
```

Transforme l'application en page web.

```text
13  FROM caddy:2-alpine
14  COPY infra/web/Caddyfile /etc/caddy/Caddyfile
15  COPY --from=construction /site /srv
```

L'image finale ne contient que Caddy et le résultat : elle est petite.

<a id="f-mobile-dockerfile-dockerignore"></a>

## `mobile/Dockerfile.dockerignore`

**Rôle.** Ce que Docker a le droit de lire.

```text
1  **
2  !mobile
3  !ml/modele/modele.json
4  !infra/web/Caddyfile
5  mobile/node_modules
6  mobile/coverage
7  mobile/.expo
8  mobile/e2e
9  mobile/.env
```

Tout est exclu, sauf l'application, la description du modèle et le Caddyfile. Les secrets de `infra/.env` n'entrent donc pas dans l'image.

<a id="f-mobile-public-index-html"></a>

## `mobile/public/index.html`

**Rôle.** La page qui contient l'application.

```html
1  <!doctype html>
2  <html lang="fr">
3    <head>
4      <meta charset="utf-8" />
5      <!-- viewport-fit=cover : l'application occupe tout l'écran des iPhone à encoche. -->
6      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
7      <meta name="theme-color" content="#07070F" />
8      <meta name="robots" content="noindex" />
9      <title>%WEB_TITLE%</title>
```

Langue, taille d'écran, couleur de la barre du navigateur. `noindex` : les moteurs de recherche l'ignorent.

```html
10      <style id="expo-reset">
11        html, body { height: 100%; margin: 0; background: #07070F; }
12        /* 100dvh : hauteur réellement visible, sans la barre d'adresse du navigateur. */
13        body { height: 100dvh; overflow: hidden; overscroll-behavior: none; }
14        #root { display: flex; height: 100%; flex: 1; }
15        /* Sous 16 px, l'iPhone agrandit la page dès qu'on touche un champ. */
16        input, textarea { font-size: max(16px, 1em); }
17      </style>
18    </head>
```

La page remplit l'écran, sans défiler ni s'agrandir toute seule sur iPhone.

```html
19    <body>
20      <noscript>Activez JavaScript pour ouvrir AgriVision Maroc.</noscript>
21      <div id="root"></div>
22    </body>
23  </html>
```

L'application s'affiche dans `root`.

<a id="f-backend-core-management-commands-verifier-py"></a>

## `backend/core/management/commands/verifier.py`

**Rôle.** `python manage.py verifier` : bilan des bases et de l'IA.

```python
1  from django.core.management.base import BaseCommand, CommandError
2  from PIL import Image
3
4  from core import ia
5  from core.bases import GEO_FOYERS, cache, mongo
6  from core.models import Utilisateur
```

Imports.

```python
 9  def verifier_mongo():
10      fiches = list(mongo().fiches_maladies.find({}, {"_id": 1}))
11      return f"{len(fiches)} fiches de maladies"
```

Compte les fiches dans MongoDB.

```python
14  def verifier_redis():
15      cache().exists(GEO_FOYERS)  # lève une erreur si Redis ou le mot de passe ne va pas
16      return "répond"
```

Interroge Redis.

```python
19  def verifier_ia():
20      prediction = ia.predire(Image.new("RGB", (300, 300), "white"), [])
21      return f"modèle {prediction.version}"
```

Analyse une image blanche : cela prouve que le modèle se charge et calcule.

```python
24  class Command(BaseCommand):
25      help = "Vérifie que les trois bases et le modèle d'IA répondent."
26
27      def handle(self, **options):
28          verifications = {
29              "PostgreSQL": lambda: f"{Utilisateur.objects.count()} compte(s)",
30              "MongoDB": verifier_mongo,
31              "Redis": verifier_redis,
32              "Notre IA": verifier_ia,
33          }
```

Les quatre vérifications.

```python
34          pannes = []
35          for nom, verification in verifications.items():
36              try:
37                  self.stdout.write(f"  [OK] {nom} : {verification()}")
38              except Exception as erreur:  # on veut le bilan complet, quelle que soit la panne
39                  self.stdout.write(f"  [ECHEC] {nom} : {type(erreur).__name__}")
40                  pannes.append(nom)
41          if pannes:
42              raise CommandError("En panne : " + ", ".join(pannes))
```

Les lance toutes, même après une panne, puis signale celles qui ont échoué.

<a id="f-backend-core-management-commands-code-qr-py"></a>

## `backend/core/management/commands/code_qr.py`

**Rôle.** `python manage.py code_qr ADRESSE` : page web avec le code QR.

```python
 1  import segno
 2  from django.core.management.base import BaseCommand, CommandError
 3  from django.utils.html import escape
 4
 5  PAGE = """<!DOCTYPE html>
 6  <html lang="fr"><head><meta charset="utf-8"><title>AgriVision Maroc : code QR</title>
 7  <meta name="viewport" content="width=device-width, initial-scale=1"><style>
 8  body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#07070F;color:#F6F6FF;
 9  font:18px/1.6 Inter,"Segoe UI",sans-serif}}
10  main{{display:flex;flex-wrap:wrap;gap:48px;align-items:center;justify-content:center;padding:32px}}
11  .code{{background:#fff;border-radius:28px;padding:16px;width:min(420px,80vw)}}
12  .code svg{{display:block;width:100%;height:auto}}section{{max-width:440px}}
13  h1{{font-size:40px;line-height:1.1;margin:0 0 16px}}a{{color:#67E8F9;word-break:break-all}}
14  .note{{color:#A9AFCB;font-size:16px}}
15  </style></head><body><main><div class="code">{code}</div><section>
16  <h1>AgriVision Maroc</h1><ol><li>Ouvrez l'appareil photo de l'iPhone ou du téléphone Android.</li>
17  <li>Visez le code, puis touchez le lien.</li>
18  <li>Créez un compte et photographiez une plante.</li></ol>
19  <p><a href="{adresse}">{adresse}</a></p><p class="note">{note}</p>
20  </section></main></body></html>
21  """
```

Imports et modèle de la page. Les accolades doubles sont de vraies accolades du CSS.

```python
22  NOTE_INTERNET = (
23      "Tous les réseaux conviennent : Wi-Fi, 4G ou 5G. Toute personne qui a ce lien peut ouvrir"
24      " l'application. Le lien change à chaque lancement et s'arrête avec le projet."
25  )
26  NOTE_WIFI = (
27      "Le téléphone doit être sur le même Wi-Fi que ce PC. Le GPS ne marche pas avec cette"
28      " adresse : placez le point sur la carte avec le doigt."
29  )
```

Deux explications : adresse Internet ou Wi-Fi.

```python
32  class Command(BaseCommand):
33      help = "Écrit une page web avec le code QR d'une adresse."
34
35      def add_arguments(self, parser):
36          parser.add_argument("adresse")
37
38      def handle(self, adresse, **options):
39          if not adresse.startswith(("https://", "http://")):
40              raise CommandError("L'adresse doit commencer par https:// ou http://.")
41          code = segno.make(adresse, error="m").svg_inline(border=2, omitsize=True)
42          note = NOTE_INTERNET if adresse.startswith("https://") else NOTE_WIFI
43          self.stdout.write(PAGE.format(code=code, adresse=escape(adresse), note=note))
```

Refuse ce qui n'est pas une adresse web, dessine le code avec `segno`, puis écrit la page.

<a id="f-backend-core-tests-test-lanceur-py"></a>

## `backend/core/tests/test_lanceur.py`

**Rôle.** Tests des deux commandes.

```python
1  """Commandes utilisées par LANCER.bat : vérifications et page du code QR."""
2  from io import StringIO
3  from unittest import mock
4
5  from django.core.management import CommandError, call_command
6  from django.test import SimpleTestCase
7
8  from .base import TestApi
```

Imports.

```python
11  class CodeQR(SimpleTestCase):
12      def page(self, adresse):
13          sortie = StringIO()
14          call_command("code_qr", adresse, stdout=sortie)
15          return sortie.getvalue()
16
17      def test_page(self):
18          page = self.page("https://exemple.trycloudflare.com")
19          self.assertIn("<svg", page)
20          self.assertIn('href="https://exemple.trycloudflare.com"', page)
21          self.assertIn("Tous les réseaux", page)
22          self.assertIn("même Wi-Fi", self.page("http://192.168.1.20:8080"))
23
24      def test_adresse_refusee(self):
25          with self.assertRaises(CommandError):
26              self.page("javascript:alert(1)")
```

La page contient le code et la bonne explication ; une adresse dangereuse est refusée.

```python
29  class Verifier(TestApi):
30      def test_tout_repond(self):
31          sortie = StringIO()
32          call_command("verifier", stdout=sortie)
33          self.assertEqual(sortie.getvalue().count("[OK]"), 4)
34
35      def test_panne_signalee(self):
36          sortie = StringIO()
37          with mock.patch("core.management.commands.verifier.mongo", side_effect=OSError):
38              with self.assertRaisesMessage(CommandError, "MongoDB"):
39                  call_command("verifier", stdout=sortie)
40          self.assertIn("[ECHEC] MongoDB", sortie.getvalue())
```

Tout répond ; puis on simule une panne de MongoDB et on vérifie qu'elle est signalée.
