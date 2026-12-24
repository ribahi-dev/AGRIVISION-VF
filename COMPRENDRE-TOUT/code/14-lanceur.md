# 14. LANCER.bat, DEMO-NOSQL.bat et le code QR

Ces fichiers lancent tout le projet avec un double-clic et ouvrent l'application dans le navigateur d'un téléphone.

```text
Téléphone ──HTTPS──> Cloudflare ──tunnel──> Caddy (conteneur « web ») ──> page de l'application
                                                        └── /api/ ──────> API Django ──> bases
```

## Fichiers de cette partie

- [LANCER.bat](#f-lancer-bat)
- [DEMO-NOSQL.bat](#f-demo-nosql-bat)
- [ARRETER.bat](#f-arreter-bat)
- [infra/lancer.ps1](#f-infra-lancer-ps1)
- [infra/docker-compose.qr.yml](#f-infra-docker-compose-qr-yml)
- [infra/web/Caddyfile](#f-infra-web-caddyfile)
- [mobile/Dockerfile](#f-mobile-dockerfile)
- [mobile/Dockerfile.dockerignore](#f-mobile-dockerfile-dockerignore)
- [mobile/public/index.html](#f-mobile-public-index-html)
- [backend/core/management/commands/verifier.py](#f-backend-core-management-commands-verifier-py)
- [backend/core/management/commands/code_qr.py](#f-backend-core-management-commands-code-qr-py)
- [backend/core/management/commands/demo_nosql.py](#f-backend-core-management-commands-demo-nosql-py)
- [backend/core/tests/test_demo_nosql.py](#f-backend-core-tests-test-demo-nosql-py)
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

<a id="f-demo-nosql-bat"></a>

## `DEMO-NOSQL.bat`

**Rôle.** Lance la démonstration du module NoSQL : bases répliquées, application et menu.

```bat
 1  @echo off
 2  title AgriVision Maroc - demonstration NoSQL
 3  cd /d "%~dp0"
 4  if not exist "infra\lancer.ps1" (
 5    echo.
 6    echo   Faites d abord un clic droit sur le fichier ZIP, puis "Extraire tout".
 7    echo   Ouvrez ensuite le dossier extrait et relancez DEMO-NOSQL.bat.
 8    echo.
 9    pause
10    exit /b 1
11  )
```

Même début que `LANCER.bat`.

```bat
12  powershell -NoProfile -ExecutionPolicy Bypass -File "infra\lancer.ps1" -NoSQL %*
13  pause
```

Le même script, avec l'option `-NoSQL`.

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
7      [switch]$NoSQL,         # bases répliquées et menu de démonstration (DEMO-NOSQL.bat)
8      [switch]$SansQuestion   # ne pose aucune question (essais automatiques)
9  )
```

Les quatre options possibles.

```powershell
10  [Console]::OutputEncoding = [Text.Encoding]::UTF8
11  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
12  $ProgressPreference = 'SilentlyContinue'
13  Set-Location $PSScriptRoot
14  $projet = 'agrivision'
15  $journal = Join-Path $PSScriptRoot 'lancer.log'
```

Accents, connexions sécurisées, dossier de travail et nom du projet Docker.

```powershell
16  # Les deux profils ont des bases séparées et les mêmes ports : un seul tourne à la fois.
17  $profil, $autre, $api, $worker = 'simple', 'replication', 'api', 'worker'
18  if ($NoSQL) { $profil, $autre, $api, $worker = 'replication', 'simple', 'api-rs', 'worker-rs' }
```

Choisit le profil Docker et le nom des conteneurs, selon l'option `-NoSQL`.

```powershell
20  function Etape($texte) { Write-Host "`n== $texte" -ForegroundColor Cyan }
21  function Bon($texte) { Write-Host "  [OK] $texte" -ForegroundColor Green }
22  function Info($texte) { Write-Host "  $texte" -ForegroundColor Gray }
23  function Arret($texte) {
24      Write-Host "`n  [ARRET] $texte`n" -ForegroundColor Yellow
25      exit 1
26  }
27  function Compose {
28      docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile $profil @args
29  }
```

Petites fonctions : afficher un titre, un succès, une information, s'arrêter avec une explication. `Compose` évite de répéter la longue commande Docker.

```powershell
31  # ───────────── Docker ─────────────
32  function Test-Docker {
33      docker info *> $null
34      return $LASTEXITCODE -eq 0
35  }
```

Docker répond-il ? `$LASTEXITCODE` vaut 0 quand la dernière commande a réussi.

```powershell
37  function Installer-Docker {
38      Info "Docker Desktop n'est pas installé. Il contient tout le reste : bases, serveur, IA."
39      if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
40          Start-Process 'https://www.docker.com/products/docker-desktop/'
41          Arret "Installez Docker Desktop depuis la page ouverte, redémarrez le PC, puis relancez LANCER.bat."
42      }
43      wsl --status *> $null
44      if ($LASTEXITCODE -ne 0) {
45          Info "Installation de WSL, dont Docker a besoin. Acceptez la demande de Windows."
46          Start-Process wsl -ArgumentList '--install --no-distribution' -Verb RunAs -Wait
47      }
48      Info "Téléchargement de Docker Desktop (environ 600 Mo). Acceptez la demande de Windows."
49      winget install -e --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
50      if (-not (Test-Path $dockerDesktop)) {
51          Arret "Docker Desktop ne s'est pas installé. Redémarrez le PC, puis relancez LANCER.bat."
52      }
53  }
```

Installe Docker Desktop avec `winget`, l'outil d'installation de Windows, et WSL dont il a besoin.

```powershell
55  function Demarrer-Docker {
56      Etape '1/5  Docker'
57      # Juste après l'installation, Windows ne connaît pas encore la commande « docker ».
58      if ($env:ProgramFiles) {
59          $script:dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
60          $env:PATH += ';' + (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin')
61      }
62      if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Installer-Docker }
63      if (-not (Test-Docker)) {
64          if ($dockerDesktop -and (Test-Path $dockerDesktop)) { Start-Process $dockerDesktop }
65          Info "Démarrage de Docker Desktop. S'il affiche ses conditions, touchez « Accept »."
66          $fin = (Get-Date).AddMinutes(5)
67          while (-not (Test-Docker)) {
68              if ((Get-Date) -gt $fin) {
69                  Arret ("Docker ne démarre pas. Redémarrez le PC, ouvrez Docker Desktop, attendez " +
70                      "« Engine running », puis relancez LANCER.bat. S'il parle de virtualisation, " +
71                      'elle doit être activée dans le BIOS du PC.')
72              }
73              Start-Sleep 5
74          }
75      }
76      Bon 'Docker fonctionne'
77  }
```

Démarre Docker et attend cinq minutes au plus.

```powershell
79  # ───────────── Réglages secrets ─────────────
80  function Trouver-AncienEnv {
81      # Le projet a peut-être déjà été lancé depuis un autre dossier : ses bases gardent
82      # leurs mots de passe, donc il faut reprendre le même fichier .env.
83      $ids = @(docker ps -aq --filter "label=com.docker.compose.project=$projet")
84      if ($ids.Count -eq 0) { return $null }
85      $conteneurs = docker inspect $ids | Out-String | ConvertFrom-Json
86      foreach ($c in $conteneurs) {
87          $dossier = $c.Config.Labels.'com.docker.compose.project.working_dir'
88          if (-not $dossier) { continue }
89          $fichier = Join-Path $dossier '.env'
90          if (Test-Path $fichier) { return $fichier }
91      }
92      return $null
93  }
```

Si le projet a déjà tourné depuis un autre dossier, retrouve son fichier `.env`.

```powershell
 95  function Preparer-Env {
 96      Etape '2/5  Réglages'
 97      if (-not (Test-Path '.env')) {
 98          $ancien = Trouver-AncienEnv
 99          if ($ancien) {
100              Info "AgriVision a déjà été lancé sur ce PC. Ses réglages et mots de passe sont dans : $ancien"
101              $reponse = if ($SansQuestion) { 'n' } else { Read-Host '  Les reprendre pour garder vos données ? (O/n)' }
102              if ($reponse -match '^\s*n') { Arret "Rien n'a été modifié. Lancez le projet depuis son ancien dossier." }
103              Copy-Item $ancien '.env'
104              Bon "Réglages repris de $ancien"
105          } elseif (@(docker volume ls -q) -contains "${projet}_pg") {
106              Arret ("Ce PC contient déjà des données AgriVision, mais leur fichier infra\.env est " +
107                  "introuvable. Copiez l'ancien fichier .env dans $PSScriptRoot, puis relancez.")
108          } else {
109              docker run --rm -v "${PSScriptRoot}:/infra" python:3.13-slim python /infra/generer_env.py
110              if (-not (Test-Path '.env')) { Arret "Les mots de passe n'ont pas pu être créés. Vérifiez Internet." }
111          }
112      }
```

Crée les mots de passe la première fois. S'il existe d'anciens réglages, demande avant de les reprendre. Ne supprime jamais de données.

```powershell
113      $texte = [IO.File]::ReadAllText("$PSScriptRoot/.env")
114      if ($texte -match '(?m)^GEMINI_CLE=[ \t]*\r?$' -and -not $SansQuestion) {
115          Info "Sans clé Gemini, l'IA reconnaît la tomate, la pomme de terre, le poivron et l'olivier."
116          Info 'Avec une clé gratuite, elle reconnaît toutes les plantes : https://aistudio.google.com/apikey'
117          $cle = (Read-Host '  Collez la clé Gemini, ou touchez Entrée pour continuer sans').Trim()
118          if ($cle -match '^[\w.\-]{20,200}$') {
119              $texte = $texte -replace '(?m)^GEMINI_CLE=[ \t]*', "GEMINI_CLE=$cle"
120              [IO.File]::WriteAllText("$PSScriptRoot/.env", $texte)
121              Bon 'Clé enregistrée sur ce PC seulement'
122          } elseif ($cle) { Info "Ce texte ne ressemble pas à une clé : il est ignoré." }
123      }
124      Bon 'Mots de passe prêts (infra\.env, à ne jamais partager)'
125  }
```

Propose de coller une clé Gemini, gardée seulement dans `infra/.env`.

```powershell
127  # ───────────── Lancement ─────────────
128  function Trouver-Port($port) {
129      # Notre propre conteneur occupe déjà le port quand on relance le script.
130      if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter "publish=$port") { return $port }
131      $reseau = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
132      $pris = $reseau.GetActiveTcpListeners() | ForEach-Object { $_.Port }
133      while ($pris -contains $port) { $port++ }
134      return $port
135  }
```

Cherche un port libre, à partir de 8000 ou 8080.

```powershell
137  function Lancer-Services {
138      Etape '3/5  Installation et démarrage'
139      Info 'La première fois, comptez 10 à 20 minutes selon votre connexion. Ensuite, moins de 2 minutes.'
140      $apiAutre = if ($NoSQL) { 'api' } else { 'api-rs' }
141      if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter "label=com.docker.compose.service=$apiAutre") {
142          Info 'Arrêt de l''autre version du projet, qui utilise les mêmes ports. Ses données sont gardées.'
143          docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile $autre stop
144      }
145      $env:PORT_API = Trouver-Port 8000
146      $env:PORT_WEB = Trouver-Port 8080
147      # Une coupure d'Internet pendant un téléchargement est fréquente : on essaie deux fois.
148      foreach ($essai in 1, 2) {
149          Compose up -d --build
150          if ($LASTEXITCODE -eq 0) { Bon 'Tous les services sont démarrés'; return }
151          if ($essai -eq 1) { Info 'Échec. Deuxième essai dans 10 secondes.'; Start-Sleep 10 }
152      }
153      Garder-Journal
154      Arret "Le démarrage a échoué. Vérifiez Internet et l'espace disque (15 Go libres), puis relancez. Détails : $journal"
155  }
```

Arrête l'autre version si elle tourne, car les ports sont les mêmes. Construit et démarre les conteneurs, avec un deuxième essai si Internet coupe.

```powershell
157  function Garder-Journal { Compose logs --no-color --tail 200 *> $journal }
158
159  function Test-Adresse($adresse) {
160      try {
161          return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 $adresse).StatusCode -eq 200
162      } catch { return $false }
163  }
164
165  function Attendre-Adresse($adresse, $secondes) {
166      $fin = (Get-Date).AddSeconds($secondes)
167      while ((Get-Date) -lt $fin) {
168          if (Test-Adresse $adresse) { return $true }
169          Start-Sleep 3
170      }
171      return $false
172  }
```

Garde le journal en cas de panne, et teste une adresse jusqu'à ce qu'elle réponde.

```powershell
174  function Verifier-Projet {
175      Etape '4/5  Vérifications'
176      $local = "http://localhost:$env:PORT_WEB"
177      $pannes = @()
178      if (Attendre-Adresse "$local/api/health" 90) { Bon 'Le serveur répond' } else { $pannes += 'serveur' }
179      if (Test-Adresse $local) { Bon "L'application s'ouvre" } else { $pannes += 'application' }
180      Compose exec -T $api python manage.py verifier
181      if ($LASTEXITCODE -ne 0) { $pannes += 'bases ou IA' }
182      if (@(Compose ps --status running --services) -contains $worker) { Bon 'Les alertes sont actives' } else { $pannes += 'alertes' }
183      if ($pannes) {
184          Garder-Journal
185          Arret "En panne : $($pannes -join ', '). Relancez LANCER.bat. Si cela continue, envoyez le fichier $journal"
186      }
187  }
```

Vérifie le serveur, la page, les bases, l'IA et le worker. Une seule panne arrête le script.

```powershell
189  # ───────────── Adresse et code QR ─────────────
190  function Ouvrir-Tunnel {
191      Info "Création d'une adresse HTTPS temporaire (service gratuit de Cloudflare)."
192      # Un nouveau conteneur à chaque lancement : l'ancienne adresse ne marche plus.
193      Compose --profile tunnel up -d --force-recreate --no-deps tunnel
194      $fin = (Get-Date).AddSeconds(60)
195      while ((Get-Date) -lt $fin) {
196          Start-Sleep 3
197          # Tant que le tunnel n'est pas relié, demander l'adresse ferait garder « introuvable » à Windows.
198          $pret = Compose exec -T web wget -qO- http://tunnel:2000/ready 2> $null | Out-String
199          if ($pret -notmatch '"readyConnections":\s*[1-9]') { continue }
200          $nom = Compose exec -T web wget -qO- http://tunnel:2000/quicktunnel 2> $null | Out-String
201          if ($nom -notmatch '"hostname":\s*"([a-z0-9.-]+)"') { continue }
202          $adresse = "https://$($Matches[1])"
203          Start-Sleep 5
204          if (Attendre-Adresse "$adresse/api/health" 60) { return $adresse }
205          # Le PC garde parfois une vieille réponse du DNS ; les téléphones ont le leur.
206          if ($env:OS -eq 'Windows_NT') { ipconfig /flushdns > $null }
207          if (Attendre-Adresse "$adresse/api/health" 30) { return $adresse }
208          return $null
209      }
210      return $null
211  }
```

Ouvre le tunnel, lit l'adresse donnée par Cloudflare et vérifie qu'elle marche depuis Internet.

```powershell
213  function Trouver-AdresseWifi {
214      # Essais automatiques de GitHub, sous Linux : il n'y a pas de Wi-Fi.
215      if ($env:OS -ne 'Windows_NT') { return "http://localhost:$env:PORT_WEB" }
216      try {
217          $carte = Get-NetIPConfiguration -ErrorAction Stop |
218              Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
219          if ($carte) { return "http://$(@($carte.IPv4Address)[0].IPAddress):$env:PORT_WEB" }
220      } catch { }
221      return $null
222  }
```

Sinon, trouve l'adresse du PC sur le Wi-Fi.

```powershell
224  function Afficher-CodeQR {
225      Etape '5/5  Code QR'
226      $adresse = $null
227      if (-not $WifiSeulement) { $adresse = Ouvrir-Tunnel | Select-Object -Last 1 }
228      if ($adresse) {
229          Bon 'Adresse prête pour tous les téléphones, sur tous les réseaux'
230      } else {
231          Compose --profile tunnel stop tunnel
232          $adresse = Trouver-AdresseWifi
233          if (-not $adresse) { Arret "Pas de réseau. Connectez le PC à Internet, puis relancez LANCER.bat." }
234          Info 'Adresse locale : le téléphone doit être sur le même Wi-Fi que le PC.'
235          if (-not $WifiSeulement) { Info 'Ce réseau a bloqué l''adresse Internet.' }
236          Info "Pour tous les réseaux, connectez le PC au partage de connexion d'un téléphone, puis relancez."
237      }
238      $page = Join-Path $PSScriptRoot 'code-qr.html'
239      $html = Compose exec -T $api python manage.py code_qr $adresse | Out-String
240      [IO.File]::WriteAllText($page, $html)
241      Write-Host "`n  $adresse`n" -ForegroundColor White
242      if (-not $SansQuestion) { Start-Process $page }
243      Info "Le code QR est ouvert dans le navigateur (infra\code-qr.html)."
244  }
```

Choisit l'adresse, crée la page du code QR et l'ouvre.

```powershell
246  # ───────────── Démonstration NoSQL ─────────────
247  function Demo { Compose exec -T $api python manage.py demo_nosql @args }
```

`Demo` lance la commande Django `demo_nosql` dans le conteneur de l'API.

```powershell
249  function Simuler-Panne($base) {
250      # Le nœud principal est arrêté brutalement pendant que l'API est appelée en continu.
251      $noeud = Demo primaire $base | Select-Object -Last 1
252      if (-not $noeud) { Info 'Aucun nœud principal trouvé. Attendez 30 secondes, puis recommencez.'; return }
253      $noeud = "$noeud".Trim()
254      $id = Compose ps -q $noeud
255      Info "$noeud est le nœud principal. Il sera arrêté dans quelques secondes."
256      $arret = Start-Job { param($id) Start-Sleep 9; docker kill $id } -ArgumentList $id
257      try { Demo ecrire $base }
258      finally {
259          Wait-Job $arret | Out-Null
260          Remove-Job $arret
261          docker start $id | Out-Null
262      }
263      Info "$noeud est redémarré : il rattrape son retard et rejoint le groupe."
264  }
```

Panne : trouve le nœud principal et programme son arrêt brutal (`docker kill`) neuf secondes plus tard. Pendant ce temps, l'API est appelée sans arrêt. `finally` redémarre toujours le nœud, même après une erreur.

```powershell
266  function Ouvrir-Console($base) {
267      Info 'Pour revenir au menu : exit'
268      # Les mots de passe restent dans les conteneurs : ils ne s'affichent pas à l'écran.
269      if ($base -eq 'postgres') {
270          Compose exec (Demo primaire postgres | Select-Object -Last 1).Trim() psql -U postgres -d agrivision
271      } elseif ($base -eq 'mongo') {
272          Compose exec mongo1 bash -c 'exec mongosh agrivision --quiet -u admin -p $MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin'
273      } else {
274          Compose exec (Demo primaire redis | Select-Object -Last 1).Trim() sh -c 'REDISCLI_AUTH=$REDIS_ADMIN_PASSWORD exec redis-cli --user admin'
275      }
276  }
```

Ouvre `psql`, `mongosh` ou `redis-cli` dans le bon conteneur. Le mot de passe est lu à l'intérieur : il ne s'affiche pas.

```powershell
278  function Afficher-Menu {
279      while ($true) {
280          Write-Host "`n  DEMONSTRATION NOSQL" -ForegroundColor Magenta
281          Write-Host '  1  Rôle de chaque nœud           5  Panne de Redis'
282          Write-Host '  2  Droits : essais interdits     6  Console PostgreSQL'
283          Write-Host '  3  Trajet du dernier foyer       7  Console MongoDB'
284          Write-Host '  4  Panne de MongoDB              8  Console Redis'
285          Write-Host '  9  Nouveaux mots de passe        0  Tout arrêter'
286          switch ((Read-Host "`n  Votre choix").Trim()) {
287              '1' { Demo etat }
288              '2' { Demo droits }
289              '3' { Demo trajet }
290              '4' { Simuler-Panne mongo }
291              '5' { Simuler-Panne redis }
292              '6' { Ouvrir-Console postgres }
293              '7' { Ouvrir-Console mongo }
294              '8' { Ouvrir-Console redis }
295              '9' { Demo comptes }
296              '0' { return }
297          }
298      }
299  }
```

Le menu : une boucle qui lit un choix et appelle la bonne fonction, jusqu'au choix 0.

```powershell
301  # ───────────── Programme ─────────────
302  if ($Arreter) {
303      Etape 'Arrêt du projet'
304      if (-not (Test-Docker)) { Bon 'Docker est arrêté : le projet aussi'; exit 0 }
305      Compose --profile $autre --profile tunnel stop
306      if ($LASTEXITCODE -ne 0) { Arret "L'arrêt a échoué. Quittez Docker Desktop." }
307      Bon 'Projet arrêté. Les données sont gardées.'
308      exit 0
309  }
```

Avec `-Arreter` : arrêt des deux versions, puis fin.

```powershell
310  Write-Host "`n  AgriVision Maroc" -ForegroundColor Magenta
311  Demarrer-Docker
312  Preparer-Env
313  Lancer-Services
314  Verifier-Projet
315  Afficher-CodeQR
316  Write-Host "`n  Tout est prêt. Gardez ce PC allumé et connecté pendant les essais." -ForegroundColor Green
```

Les cinq étapes, dans l'ordre.

```powershell
317  if ($NoSQL) {
318      Etape 'Comptes de démonstration'
319      Demo comptes
320      if ($SansQuestion) {
321          # Essai automatique : tout le menu, sauf les consoles.
322          foreach ($action in 'etat', 'droits', 'trajet') {
323              Demo $action
324              if ($LASTEXITCODE -ne 0) { Arret "La démonstration « $action » a échoué." }
325          }
326          foreach ($base in 'mongo', 'redis') {
327              $avant = Demo primaire $base
328              Simuler-Panne $base
329              if ((Demo primaire $base) -eq $avant) { Info "Le même nœud est redevenu principal : $avant" }
330          }
331      }
332  }
```

Avec `-NoSQL` : crée les comptes. Sans question (essai de GitHub), joue tout le menu, sauf les consoles.

```powershell
333  if (-not $SansQuestion) {
334      if ($NoSQL) { Afficher-Menu }
335      else { Read-Host "`n  Touchez Entrée pour tout arrêter" | Out-Null }
336      Compose --profile tunnel stop
337      Bon 'Projet arrêté. Les données sont gardées.'
338  }
```

Affiche le menu, ou attend *Entrée*. Ensuite, tout est arrêté, y compris l'accès par Internet.

<a id="f-infra-docker-compose-qr-yml"></a>

## `infra/docker-compose.qr.yml`

**Rôle.** S'ajoute à `docker-compose.yml` : deux conteneurs de plus.

```yaml
 1  # Ouvrir l'application dans le navigateur d'un téléphone. Lancé par LANCER.bat.
 2  #   docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile simple up -d --build
 3  # Avec le profil « replication » (DEMO-NOSQL.bat), la même page parle aux bases répliquées.
 4  services:
 5    # L'application (version navigateur) et l'API, à la même adresse.
 6    web:
 7      build: { context: .., dockerfile: mobile/Dockerfile }
 8      image: agrivision-web
 9      restart: unless-stopped
10      profiles: [simple, replication]
11      ports: ["${PORT_WEB:-8080}:80"]
```

`web` : la page et l'API à la même adresse, sur le port 8080, dans les deux profils.

```yaml
13    # Caddy appelle toujours « api » : ce second nom évite un second réglage.
14    api-rs:
15      networks: { default: { aliases: [api] } }
```

Avec les bases répliquées, l'API s'appelle `api-rs`. Ce second nom, `api`, permet à Caddy de la trouver.

```yaml
17    # Adresse HTTPS temporaire et gratuite, sans compte. HTTPS est obligatoire pour le GPS.
18    # Pas de redémarrage automatique : l'accès par Internet s'arrête avec le projet.
19    tunnel:
20      image: cloudflare/cloudflared:2026.12.2
21      restart: "no"
22      profiles: [tunnel]
23      command: ["tunnel", "--no-autoupdate", "--metrics", "0.0.0.0:2000", "--url", "http://web:80"]
24      depends_on: [web]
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
 6  # Connexion instable : on recommence, et le cache garde ce qui est déjà téléchargé.
 7  RUN --mount=type=cache,target=/root/.npm \
 8      for essai in 1 2 3 4 5; do \
 9        npm ci --no-audit --no-fund --prefer-offline --maxsockets=5 && exit 0; \
10        echo "Téléchargement interrompu, reprise ($essai/5)"; sleep 5; \
11      done; exit 1
12  COPY ml/modele/modele.json ../ml/modele/
13  COPY mobile ./
```

Node installe les bibliothèques et copie le code. Les bibliothèques d'abord : Docker les garde en mémoire si elles n'ont pas changé. Si la connexion coupe, `npm ci` recommence jusqu'à cinq fois. Le cache (`--mount=type=cache`) garde ce qui est déjà téléchargé, sans grossir l'image.

```text
14  # L'API répond à la même adresse que la page : pas d'adresse IP à écrire.
15  ENV EXPO_PUBLIC_API_URL=/api CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
16  RUN npx expo export --platform web --output-dir /site
```

Transforme l'application en page web.

```text
18  FROM caddy:2-alpine
19  COPY infra/web/Caddyfile /etc/caddy/Caddyfile
20  COPY --from=construction /site /srv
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

<a id="f-backend-core-management-commands-demo-nosql-py"></a>

## `backend/core/management/commands/demo_nosql.py`

**Rôle.** `python manage.py demo_nosql ACTION` : tout ce que montre le menu.

```python
 1  """Démonstration des bases répliquées. Lancée par DEMO-NOSQL.bat.
 2
 3      demo_nosql comptes          prépare trois comptes de démonstration
 4      demo_nosql etat             montre le rôle de chaque nœud
 5      demo_nosql droits           essaie des opérations interdites avec les comptes de l'API
 6      demo_nosql trajet           suit le dernier foyer signalé dans les trois bases
 7      demo_nosql ecrire mongo     écrit sans arrêt à travers l'API et mesure une coupure
 8      demo_nosql ecrire redis     même chose avec une opération qui a besoin de Redis
 9      demo_nosql primaire mongo   donne le nom du nœud principal (aussi : redis, postgres)
10  """
11  import json
12  import secrets
13  import socket
14  import time
15  import urllib.error
16  import urllib.request
17  import uuid
18
19  import psycopg
20  from django.conf import settings
21  from django.core.management.base import BaseCommand, CommandError
22  from django.db import ProgrammingError, connections, transaction
23  from django.utils import timezone
24  from pymongo.errors import OperationFailure
25  from redis.exceptions import NoPermissionError
26  from rest_framework_simplejwt.tokens import RefreshToken
27
28  from core.bases import GEO_FOYERS, cache, mongo, mongo_lecture
29  from core.fiches import cle_cache
30  from core.models import Diagnostic, Maladie, ModeleIA, Outbox, Utilisateur
31
32  API = "http://localhost:8000/api"
```

Le mode d'emploi, puis les imports.

```python
33  NOEUDS_REDIS = ["redis1", "redis2", "redis3"]
34  CHAMP = (33.26, -7.58)  # près de Berrechid
35  COMPTES = [
36      ("agriculteur@demo.ma", "Agriculteur démo", Utilisateur.Role.AGRICULTEUR, CHAMP),
37      ("voisin@demo.ma", "Voisin démo", Utilisateur.Role.AGRICULTEUR, (33.29, -7.58)),
38      ("technicien@demo.ma", "Technicien démo", Utilisateur.Role.TECHNICIEN, None),
39  ]
40  SEUIL_COUPURE = 1.5  # en dessous, l'utilisateur ne remarque rien
41
42
43  # ── Rôle de chaque nœud ──────────────────────────────────────────────────────
44  def noeuds_mongo():
```

Adresse de l'API, nœuds Redis, trois comptes et leur zone. Au-dessus de 1,5 s, on compte une coupure.

```python
45      """{nœud: rôle}, d'après la réponse « hello » de MongoDB."""
46      reponse = mongo().client.admin.command("hello")
47      return {
48          hote.split(":")[0]: "PRIMAIRE" if hote == reponse.get("primary") else "secondaire"
49          for hote in reponse.get("hosts", [])
50      }
51
52
53  def noeuds_redis():
54      # Sentinel donne une adresse IP ; Docker donne l'adresse de chaque nom.
```

MongoDB dit lui-même qui est primaire, avec la commande `hello`.

```python
55      noms = {}
56      for nom in NOEUDS_REDIS:
57          try:
58              noms[socket.gethostbyname(nom)] = nom
59          except OSError:
60              continue  # conteneur arrêté
61      bassin = cache().connection_pool
62      adresse, _ = bassin.sentinel_manager.discover_master(bassin.service_name)
63      maitre = noms.get(adresse, adresse)
64      return {nom: "MAÎTRE" if nom == maitre else "réplica" for nom in noms.values()}
```

Sentinel donne l'adresse du maître Redis. On la compare à celle de chaque conteneur.

```python
67  def noeuds_postgres():
68      base = settings.DATABASES["default"]
69      roles = {}
70      for hote in base["HOST"].split(","):
71          try:
72              with psycopg.connect(
73                  host=hote, dbname=base["NAME"], user=base["USER"],
74                  password=base["PASSWORD"], connect_timeout=3,
75              ) as connexion:
76                  copie = connexion.execute("SELECT pg_is_in_recovery()").fetchone()[0]
77              roles[hote] = "réplica (lecture seule)" if copie else "PRIMAIRE"
78          except psycopg.OperationalError:
79              roles[hote] = "arrêté"
80      return roles
```

PostgreSQL : `pg_is_in_recovery()` est vrai sur un réplica, faux sur le primaire.

```python
83  NOEUDS = {"postgres": noeuds_postgres, "mongo": noeuds_mongo, "redis": noeuds_redis}
84
85
86  def principal(base):
87      return next((n for n, r in NOEUDS[base]().items() if r in ("PRIMAIRE", "MAÎTRE")), "")
```

Rassemble les trois fonctions, et donne le nom du nœud principal.

```python
 90  # ── Appels à l'API, comme le téléphone ───────────────────────────────────────
 91  def appeler(methode, route, corps, jeton=""):
 92      demande = urllib.request.Request(API + route, json.dumps(corps).encode(), method=methode)
 93      demande.add_header("Content-Type", "application/json")
 94      if jeton:
 95          demande.add_header("Authorization", f"Bearer {jeton}")
 96      try:
 97          with urllib.request.urlopen(demande, timeout=30) as reponse:
 98              return reponse.status
 99      except urllib.error.HTTPError as erreur:
100          return erreur.code
101      except OSError:
102          return 0
```

Appelle l'API comme le ferait le téléphone. Renvoie le code HTTP, ou 0 si rien ne répond.

```python
105  def compte_demo(email):
106      compte = Utilisateur.objects.filter(email=email).first()
107      if compte is None:
108          raise CommandError("Préparez d'abord les comptes de démonstration.")
109      return compte
```

Retrouve un compte de démonstration.

```python
112  def ecriture_mongo():
113      """Un technicien change l'état d'un foyer : une écriture validée par la majorité."""
114      auteur = compte_demo("agriculteur@demo.ma")
115      technicien = RefreshToken.for_user(compte_demo("technicien@demo.ma"))
116      modele, _ = ModeleIA.objects.get_or_create(version="demonstration")
117      diagnostic = Diagnostic.objects.create(
118          utilisateur=auteur, resultat=Diagnostic.Resultat.MALADE,
119          maladie=Maladie.objects.get(code_classe="Tomato___Late_blight"),
120          modele=modele, chemin_image="demonstration", confiance=1, date=timezone.now(),
121      )
122      foyer = str(uuid.uuid4())
123      mongo().signalements.insert_one({
124          "uuid": foyer, "utilisateur_id": auteur.id, "maladie_id": diagnostic.maladie_id,
125          "position": {"type": "Point", "coordinates": [CHAMP[1], CHAMP[0]]},
126          "commentaire": "Essai de panne", "statut": "rejete", "alertes_creees": True,
127          "date": timezone.now(),
128      })
129      diagnostic.delete()
130
131      def ecrire(numero):
132          # Le foyer finit « rejeté » : l'essai ne laisse rien sur la carte.
133          statut = "rejete" if numero % 2 else "confirme"
134          return appeler("PATCH", f"/reports/{foyer}", {"statut": statut},
135                         str(technicien.access_token))
136
137      return ecrire
```

Prépare un foyer, puis change son état à chaque appel. MongoDB doit copier cette écriture sur la majorité des nœuds.

```python
140  def ecriture_redis():
141      """Le renouvellement d'un jeton interroge toujours Redis : jeton révoqué ou non ?"""
142      jeton = str(RefreshToken.for_user(compte_demo("agriculteur@demo.ma")))
143      return lambda numero: appeler("POST", "/auth/refresh", {"refresh": jeton})
144
145
146  ECRITURES = {"mongo": ecriture_mongo, "redis": ecriture_redis}
```

Pour Redis : le renouvellement d'un jeton vérifie toujours dans Redis qu'il n'est pas révoqué.

```python
149  class Command(BaseCommand):
150      help = "Démonstration des trois bases répliquées."
151
152      def add_arguments(self, parser):
153          parser.add_argument(
154              "action", choices=["comptes", "etat", "droits", "trajet", "ecrire", "primaire"]
155          )
156          parser.add_argument("base", nargs="?", choices=list(NOEUDS), default="mongo")
157          parser.add_argument("--duree", type=int, default=60, help="durée maximale, en secondes")
158
159      def handle(self, action, base, duree, **options):
160          if action == "ecrire":
161              self.ecrire(base, duree)
162          elif action == "primaire":
163              self.stdout.write(principal(base))
164          else:
165              getattr(self, action)()
```

Lit l'action demandée et appelle la bonne méthode.

```python
167      def ligne(self, texte=""):
168          self.stdout.write(f"  {texte}")
```

Affiche une ligne avec un décalage.

```python
170      # ── Comptes ──────────────────────────────────────────────────────────────
171      def comptes(self):
172          """Un nouveau mot de passe à chaque fois : aucun n'est écrit dans le code."""
173          mot_de_passe = secrets.token_hex(4)
174          for email, nom, role, zone in COMPTES:
175              with transaction.atomic():
176                  compte, _ = Utilisateur.objects.get_or_create(email=email, defaults={"nom": nom})
177                  compte.role = role
178                  compte.set_password(mot_de_passe)
179                  if zone:
180                      compte.latitude, compte.longitude = zone
181                      compte.consentement_localisation = True
182                  compte.save()
183                  if zone:
184                      Outbox.objects.create(
185                          type=Outbox.Type.ZONE_ALERTE, charge_utile={"utilisateur_id": compte.id}
186                      )
187              self.ligne(f"{role:<12} {email}")
188          self.ligne(f"Mot de passe des trois comptes : {mot_de_passe}")
```

Crée ou remet à jour les trois comptes, avec un **nouveau mot de passe au hasard**. La zone d'alerte passe par la boîte d'envoi.

```python
190      # ── État des nœuds ───────────────────────────────────────────────────────
191      def etat(self):
192          for titre, base in (("PostgreSQL", "postgres"), ("MongoDB", "mongo"), ("Redis", "redis")):
193              self.ligne(titre)
194              for noeud, role in sorted(NOEUDS[base]().items()):
195                  self.ligne(f"   {noeud:<11} {role}")
```

Affiche le rôle de chaque nœud.

```python
197      # ── Droits ───────────────────────────────────────────────────────────────
198      def droits(self):
199          """Chaque essai doit être refusé par la base elle-même, pas par notre code."""
200          def sql(connexion, requete):
201              with transaction.atomic(using=connexion), connections[connexion].cursor() as c:
202                  c.execute(requete)
203
204          essais = [
205              ("PostgreSQL", "agri_app", "CREATE TABLE pirate (id int)",
206               lambda: sql("default", "CREATE TABLE pirate (id int)")),
207              ("PostgreSQL", "agri_readonly", "SELECT email FROM utilisateur",
208               lambda: sql("lecture", "SELECT email FROM utilisateur LIMIT 1")),
209              ("MongoDB", "agri_app", "signalements.deleteMany({})",
210               lambda: mongo().signalements.delete_many({"uuid": "absent"})),
211              ("MongoDB", "agri_app", "journaux_inference.find()",
212               lambda: mongo().journaux_inference.find_one()),
213              ("MongoDB", "agri_readonly", "fiches_maladies.insertOne(…)",
214               lambda: mongo_lecture().fiches_maladies.insert_one({"nom": "essai"})),
215              ("Redis", "agri_app", "FLUSHALL", lambda: cache().flushall()),
216              ("Redis", "agri_app", "GEOSEARCH geo:utilisateurs …",
217               lambda: cache().geosearch("geo:utilisateurs", longitude=0, latitude=0,
218                                         radius=1, unit="km")),
219          ]
```

Sept essais interdits, avec les vrais comptes de l'application.

```python
220          acceptes = []
221          for base, compte, commande, essai in essais:
222              try:
223                  essai()
224                  acceptes.append(commande)
225                  verdict = "ACCEPTÉ !"
226              except (ProgrammingError, OperationFailure, NoPermissionError):
227                  verdict = "refusé"
228              self.ligne(f"{base:<11} {compte:<14} {commande:<32} {verdict}")
229          if acceptes:
230              raise CommandError("Droit en trop : " + ", ".join(acceptes))
```

Chaque refus doit venir de la base. Un essai accepté est signalé comme une erreur.

```python
232      # ── Trajet d'un foyer ────────────────────────────────────────────────────
233      def trajet(self):
234          foyer = mongo().signalements.find_one(
235              {"commentaire": {"$nin": ["Essai de panne", "Donnée fictive"]}}, sort=[("date", -1)]
236          )
237          if foyer is None:
238              self.ligne("Aucun foyer signalé : signalez-en un depuis l'application.")
239              return
240          diagnostic = (
241              Diagnostic.objects.select_related("maladie__culture")
242              .filter(utilisateur_id=foyer["utilisateur_id"], maladie_id=foyer["maladie_id"])
243              .order_by("-date").first()
244          )
```

Cherche le dernier foyer signalé et le diagnostic qui l'a permis.

```python
245          self.ligne("1. PostgreSQL : le diagnostic, vérifié avant tout signalement")
246          if diagnostic:
247              self.ligne(f"   {diagnostic.id}")
248              self.ligne(f"   {diagnostic.maladie.nom} ({diagnostic.maladie.culture.nom}), "
249                         f"confiance {diagnostic.confiance:.2f}")
250          attente = Outbox.objects.filter(statut=Outbox.Statut.EN_ATTENTE).count()
251          self.ligne(f"   Boîte d'envoi : {attente} travail(aux) en attente")
```

Ce que garde PostgreSQL.

```python
252          self.ligne("2. MongoDB : le foyer et ses alertes")
253          longitude, latitude = foyer["position"]["coordinates"]
254          self.ligne(f"   {foyer['uuid']} : {foyer['statut']}")
255          self.ligne(f"   Point [{longitude:.4f}, {latitude:.4f}] (longitude d'abord)")
256          self.ligne(f"   alertes_creees : {foyer['alertes_creees']}")
257          for alerte in mongo().alertes.find({"signalement_uuid": foyer["uuid"]}):
258              self.ligne(f"   alerte pour le compte {alerte['utilisateur_id']} "
259                         f"à {alerte['distance'] / 1000:.1f} km, lue : {alerte['lue']}")
```

Ce que garde MongoDB : la position et les alertes des voisins.

```python
260          self.ligne("3. Redis : les données rapides")
261          proches = cache().geosearch(GEO_FOYERS, longitude=longitude, latitude=latitude,
262                                      radius=settings.RAYON_ALERTE_KM, unit="km")
263          self.ligne(f"   GEOSEARCH à {settings.RAYON_ALERTE_KM} km : {len(proches)} foyer(s), "
264                     f"celui-ci {'présent' if foyer['uuid'] in proches else 'absent'}")
265          cle = cle_cache(foyer["maladie_id"], "fr")
266          reste = cache().ttl(cle)
267          self.ligne(f"   {cle} : " + (f"en cache, encore {reste} s" if reste > 0 else
268                                       "pas en cache (ouvrez la fiche dans l'application)"))
```

Ce que garde Redis : la position pour la recherche rapide, et la fiche en cache.

```python
270      # ── Écritures pendant une panne ──────────────────────────────────────────
271      def ecrire(self, base, duree):
272          if base not in ECRITURES:
273              raise CommandError("Seulement pour mongo et redis.")
274          ecrire = ECRITURES[base]()
275          self.ligne(f"Principal : {principal(base)}. L'API est appelée deux fois par seconde.")
276          debut = dernier = time.monotonic()
277          reussies = erreurs = 0
278          coupure = erreurs_coupure = 0
279          fin = debut + duree
280          numero = 0
```

Prépare la mesure d'une panne.

```python
281          while time.monotonic() < fin or numero % 2:
282              code = ecrire(numero)
283              maintenant = time.monotonic()
284              if code == 200:
285                  attente = maintenant - dernier
286                  if reussies and attente > SEUIL_COUPURE:
287                      self.ligne(f"{timezone.localtime():%H:%M:%S}  de nouveau accepté après "
288                                 f"{attente:.1f} s, {erreurs} erreur(s)")
289                      if attente > coupure:
290                          coupure, erreurs_coupure = attente, erreurs
291                      # On montre quelques secondes de fonctionnement normal, puis on s'arrête.
292                      fin = min(fin, maintenant + 4)
293                  elif numero % 2 == 0:
294                      self.ligne(f"{timezone.localtime():%H:%M:%S}  accepté")
295                  erreurs = 0
296                  reussies += 1
297                  numero += 1
298                  dernier = maintenant
```

Deux appels par seconde. Si une réponse arrive après une longue attente, on affiche la durée de la coupure.

```python
299              else:
300                  if erreurs == 0:
301                      self.ligne(f"{timezone.localtime():%H:%M:%S}  refusé (réponse {code})")
302                  erreurs += 1
303                  if maintenant - dernier > 90:
304                      raise CommandError("Pas de reprise en 90 s.")
305              time.sleep(0.5)
```

Appel refusé : on compte l'erreur et on recommence, 90 secondes au plus.

```python
306          self.ligne()
307          self.ligne(f"{reussies} opérations acceptées.")
308          if coupure:
309              self.ligne(f"Coupure vue par l'utilisateur : {coupure:.1f} s, "
310                         f"{erreurs_coupure} appel(s) en erreur.")
311          else:
312              self.ligne("Aucune coupure.")
313          self.ligne(f"Principal maintenant : {principal(base)}")
```

Le bilan, et le nom du nouveau nœud principal.

<a id="f-backend-core-tests-test-demo-nosql-py"></a>

## `backend/core/tests/test_demo_nosql.py`

**Rôle.** Tests de cette commande.

```python
 1  """Menu DEMO-NOSQL.bat. Les pannes sont essayées par le job « demo-nosql » de GitHub."""
 2  import re
 3  from io import StringIO
 4  from unittest.mock import patch
 5
 6  from django.core.management import call_command
 7
 8  from core.models import Utilisateur
 9  from core.worker import rattraper, traiter_outbox
10
11  from .base import A_5_KM, CASABLANCA, Composant, TestApi, photo, prediction
12
13
14  class DemoNoSQL(TestApi):
15      def lancer(self, *arguments):
16          sortie = StringIO()
17          call_command("demo_nosql", *arguments, stdout=sortie)
18          return sortie.getvalue()
```

Imports, et une fonction qui lance la commande et lit son texte.

```python
20      def test_comptes(self):
21          premier = self.lancer("comptes")
22          second = self.lancer("comptes")
23          self.assertEqual(Utilisateur.objects.filter(email__endswith="@demo.ma").count(), 3)
24          mot_de_passe = re.search(r"comptes : (\w+)", second)[1]
25          self.assertNotIn(mot_de_passe, premier)
26          reponse = self.client.post("/api/auth/login", {
27              "email": "technicien@demo.ma", "mot_de_passe": mot_de_passe,
28          }, content_type="application/json")
29          self.assertEqual(reponse.json()["utilisateur"]["role"], "technicien")
```

Deux lancements donnent trois comptes et deux mots de passe différents. Le second ouvre une session.

```python
31      def test_trajet_sans_foyer(self):
32          self.assertIn("Aucun foyer", self.lancer("trajet"))
```

Sans foyer, un message clair s'affiche.

```python
34      def test_trajet(self):
35          auteur = self.compte("auteur")
36          self.compte("voisin", zone=A_5_KM)
37          with patch("core.vues.diagnostics.ia.predire",
38                     return_value=prediction("Tomato___Late_blight")):
39              diagnostic = auteur.post("/api/scans", {"image": photo()}).json()["id"]
40          auteur.post("/api/reports", {
41              "diagnostic_id": diagnostic, "latitude": CASABLANCA[0], "longitude": CASABLANCA[1],
42          })
43          with Composant():
44              traiter_outbox()
45              rattraper()
46          trajet = self.lancer("trajet")
47          self.assertIn("alertes_creees : True", trajet)
48          self.assertIn("alerte pour le compte", trajet)
49          self.assertIn("celui-ci présent", trajet)
```

Avec un vrai signalement, le trajet montre l'alerte et la position dans Redis.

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
