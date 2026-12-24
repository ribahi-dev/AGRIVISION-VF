# Installe, vérifie et lance AgriVision Maroc, puis affiche un code QR.
# On le lance avec un double-clic sur LANCER.bat. Il peut être relancé sans risque :
# il ne refait que ce qui manque et n'efface jamais les données.
param(
    [switch]$Arreter,       # arrête le projet (ARRETER.bat)
    [switch]$WifiSeulement, # n'ouvre aucune adresse sur Internet
    [switch]$NoSQL,         # bases répliquées et menu de démonstration (DEMO-NOSQL.bat)
    [switch]$SansQuestion   # ne pose aucune question (essais automatiques)
)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
Set-Location $PSScriptRoot
$projet = 'agrivision'
$journal = Join-Path $PSScriptRoot 'lancer.log'
# Les deux profils ont des bases séparées et les mêmes ports : un seul tourne à la fois.
$profil, $autre, $api, $worker = 'simple', 'replication', 'api', 'worker'
if ($NoSQL) { $profil, $autre, $api, $worker = 'replication', 'simple', 'api-rs', 'worker-rs' }

function Etape($texte) { Write-Host "`n== $texte" -ForegroundColor Cyan }
function Bon($texte) { Write-Host "  [OK] $texte" -ForegroundColor Green }
function Info($texte) { Write-Host "  $texte" -ForegroundColor Gray }
function Arret($texte) {
    Write-Host "`n  [ARRET] $texte`n" -ForegroundColor Yellow
    exit 1
}
function Compose {
    docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile $profil @args
}

# ───────────── Docker ─────────────
function Test-Docker {
    docker info *> $null
    return $LASTEXITCODE -eq 0
}

function Installer-Docker {
    Info "Docker Desktop n'est pas installé. Il contient tout le reste : bases, serveur, IA."
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        Start-Process 'https://www.docker.com/products/docker-desktop/'
        Arret "Installez Docker Desktop depuis la page ouverte, redémarrez le PC, puis relancez LANCER.bat."
    }
    wsl --status *> $null
    if ($LASTEXITCODE -ne 0) {
        Info "Installation de WSL, dont Docker a besoin. Acceptez la demande de Windows."
        Start-Process wsl -ArgumentList '--install --no-distribution' -Verb RunAs -Wait
    }
    Info "Téléchargement de Docker Desktop (environ 600 Mo). Acceptez la demande de Windows."
    winget install -e --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
    if (-not (Test-Path $dockerDesktop)) {
        Arret "Docker Desktop ne s'est pas installé. Redémarrez le PC, puis relancez LANCER.bat."
    }
}

function Demarrer-Docker {
    Etape '1/5  Docker'
    # Juste après l'installation, Windows ne connaît pas encore la commande « docker ».
    if ($env:ProgramFiles) {
        $script:dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
        $env:PATH += ';' + (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin')
    }
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Installer-Docker }
    if (-not (Test-Docker)) {
        if ($dockerDesktop -and (Test-Path $dockerDesktop)) { Start-Process $dockerDesktop }
        Info "Démarrage de Docker Desktop. S'il affiche ses conditions, touchez « Accept »."
        $fin = (Get-Date).AddMinutes(5)
        while (-not (Test-Docker)) {
            if ((Get-Date) -gt $fin) {
                Arret ("Docker ne démarre pas. Redémarrez le PC, ouvrez Docker Desktop, attendez " +
                    "« Engine running », puis relancez LANCER.bat. S'il parle de virtualisation, " +
                    'elle doit être activée dans le BIOS du PC.')
            }
            Start-Sleep 5
        }
    }
    Bon 'Docker fonctionne'
}

# ───────────── Réglages secrets ─────────────
function Trouver-AncienEnv {
    # Le projet a peut-être déjà été lancé depuis un autre dossier : ses bases gardent
    # leurs mots de passe, donc il faut reprendre le même fichier .env.
    $ids = @(docker ps -aq --filter "label=com.docker.compose.project=$projet")
    if ($ids.Count -eq 0) { return $null }
    $conteneurs = docker inspect $ids | Out-String | ConvertFrom-Json
    foreach ($c in $conteneurs) {
        $dossier = $c.Config.Labels.'com.docker.compose.project.working_dir'
        if (-not $dossier) { continue }
        $fichier = Join-Path $dossier '.env'
        if (Test-Path $fichier) { return $fichier }
    }
    return $null
}

function Preparer-Env {
    Etape '2/5  Réglages'
    if (-not (Test-Path '.env')) {
        $ancien = Trouver-AncienEnv
        if ($ancien) {
            Info "AgriVision a déjà été lancé sur ce PC. Ses réglages et mots de passe sont dans : $ancien"
            $reponse = if ($SansQuestion) { 'n' } else { Read-Host '  Les reprendre pour garder vos données ? (O/n)' }
            if ($reponse -match '^\s*n') { Arret "Rien n'a été modifié. Lancez le projet depuis son ancien dossier." }
            Copy-Item $ancien '.env'
            Bon "Réglages repris de $ancien"
        } elseif (@(docker volume ls -q) -contains "${projet}_pg") {
            Arret ("Ce PC contient déjà des données AgriVision, mais leur fichier infra\.env est " +
                "introuvable. Copiez l'ancien fichier .env dans $PSScriptRoot, puis relancez.")
        } else {
            docker run --rm -v "${PSScriptRoot}:/infra" python:3.13-slim python /infra/generer_env.py
            if (-not (Test-Path '.env')) { Arret "Les mots de passe n'ont pas pu être créés. Vérifiez Internet." }
        }
    }
    $texte = [IO.File]::ReadAllText("$PSScriptRoot/.env")
    if ($texte -match '(?m)^GEMINI_CLE=[ \t]*\r?$' -and -not $SansQuestion) {
        Info "Sans clé Gemini, l'IA reconnaît la tomate, la pomme de terre, le poivron et l'olivier."
        Info 'Avec une clé gratuite, elle reconnaît toutes les plantes : https://aistudio.google.com/apikey'
        $cle = (Read-Host '  Collez la clé Gemini, ou touchez Entrée pour continuer sans').Trim()
        if ($cle -match '^[\w.\-]{20,200}$') {
            $texte = $texte -replace '(?m)^GEMINI_CLE=[ \t]*', "GEMINI_CLE=$cle"
            [IO.File]::WriteAllText("$PSScriptRoot/.env", $texte)
            Bon 'Clé enregistrée sur ce PC seulement'
        } elseif ($cle) { Info "Ce texte ne ressemble pas à une clé : il est ignoré." }
    }
    Bon 'Mots de passe prêts (infra\.env, à ne jamais partager)'
}

# ───────────── Lancement ─────────────
function Trouver-Port($port) {
    # Notre propre conteneur occupe déjà le port quand on relance le script.
    if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter "publish=$port") { return $port }
    $reseau = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
    $pris = $reseau.GetActiveTcpListeners() | ForEach-Object { $_.Port }
    while ($pris -contains $port) { $port++ }
    return $port
}

function Lancer-Services {
    Etape '3/5  Installation et démarrage'
    Info 'La première fois, comptez 10 à 20 minutes selon votre connexion. Ensuite, moins de 2 minutes.'
    $apiAutre = if ($NoSQL) { 'api' } else { 'api-rs' }
    if (docker ps -q --filter "label=com.docker.compose.project=$projet" --filter "label=com.docker.compose.service=$apiAutre") {
        Info 'Arrêt de l''autre version du projet, qui utilise les mêmes ports. Ses données sont gardées.'
        docker compose -f docker-compose.yml -f docker-compose.qr.yml --profile $autre stop
    }
    $env:PORT_API = Trouver-Port 8000
    $env:PORT_WEB = Trouver-Port 8080
    # Une coupure d'Internet pendant un téléchargement est fréquente : on essaie deux fois.
    foreach ($essai in 1, 2) {
        Compose up -d --build
        if ($LASTEXITCODE -eq 0) { Bon 'Tous les services sont démarrés'; return }
        if ($essai -eq 1) { Info 'Échec. Deuxième essai dans 10 secondes.'; Start-Sleep 10 }
    }
    Garder-Journal
    Arret "Le démarrage a échoué. Vérifiez Internet et l'espace disque (15 Go libres), puis relancez. Détails : $journal"
}

function Garder-Journal { Compose logs --no-color --tail 200 *> $journal }

function Test-Adresse($adresse) {
    try {
        return (Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 $adresse).StatusCode -eq 200
    } catch { return $false }
}

function Attendre-Adresse($adresse, $secondes) {
    $fin = (Get-Date).AddSeconds($secondes)
    while ((Get-Date) -lt $fin) {
        if (Test-Adresse $adresse) { return $true }
        Start-Sleep 3
    }
    return $false
}

function Verifier-Projet {
    Etape '4/5  Vérifications'
    $local = "http://localhost:$env:PORT_WEB"
    $pannes = @()
    if (Attendre-Adresse "$local/api/health" 90) { Bon 'Le serveur répond' } else { $pannes += 'serveur' }
    if (Test-Adresse $local) { Bon "L'application s'ouvre" } else { $pannes += 'application' }
    Compose exec -T $api python manage.py verifier
    if ($LASTEXITCODE -ne 0) { $pannes += 'bases ou IA' }
    if (@(Compose ps --status running --services) -contains $worker) { Bon 'Les alertes sont actives' } else { $pannes += 'alertes' }
    if ($pannes) {
        Garder-Journal
        Arret "En panne : $($pannes -join ', '). Relancez LANCER.bat. Si cela continue, envoyez le fichier $journal"
    }
}

# ───────────── Adresse et code QR ─────────────
function Ouvrir-Tunnel {
    Info "Création d'une adresse HTTPS temporaire (service gratuit de Cloudflare)."
    # Un nouveau conteneur à chaque lancement : l'ancienne adresse ne marche plus.
    Compose --profile tunnel up -d --force-recreate --no-deps tunnel
    $fin = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $fin) {
        Start-Sleep 3
        # Tant que le tunnel n'est pas relié, demander l'adresse ferait garder « introuvable » à Windows.
        $pret = Compose exec -T web wget -qO- http://tunnel:2000/ready 2> $null | Out-String
        if ($pret -notmatch '"readyConnections":\s*[1-9]') { continue }
        $nom = Compose exec -T web wget -qO- http://tunnel:2000/quicktunnel 2> $null | Out-String
        if ($nom -notmatch '"hostname":\s*"([a-z0-9.-]+)"') { continue }
        $adresse = "https://$($Matches[1])"
        Start-Sleep 5
        if (Attendre-Adresse "$adresse/api/health" 60) { return $adresse }
        # Le PC garde parfois une vieille réponse du DNS ; les téléphones ont le leur.
        if ($env:OS -eq 'Windows_NT') { ipconfig /flushdns > $null }
        if (Attendre-Adresse "$adresse/api/health" 30) { return $adresse }
        return $null
    }
    return $null
}

function Trouver-AdresseWifi {
    # Essais automatiques de GitHub, sous Linux : il n'y a pas de Wi-Fi.
    if ($env:OS -ne 'Windows_NT') { return "http://localhost:$env:PORT_WEB" }
    try {
        $carte = Get-NetIPConfiguration -ErrorAction Stop |
            Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
        if ($carte) { return "http://$(@($carte.IPv4Address)[0].IPAddress):$env:PORT_WEB" }
    } catch { }
    return $null
}

function Afficher-CodeQR {
    Etape '5/5  Code QR'
    $adresse = $null
    if (-not $WifiSeulement) { $adresse = Ouvrir-Tunnel | Select-Object -Last 1 }
    if ($adresse) {
        Bon 'Adresse prête pour tous les téléphones, sur tous les réseaux'
    } else {
        Compose --profile tunnel stop tunnel
        $adresse = Trouver-AdresseWifi
        if (-not $adresse) { Arret "Pas de réseau. Connectez le PC à Internet, puis relancez LANCER.bat." }
        Info 'Adresse locale : le téléphone doit être sur le même Wi-Fi que le PC.'
        if (-not $WifiSeulement) { Info 'Ce réseau a bloqué l''adresse Internet.' }
        Info "Pour tous les réseaux, connectez le PC au partage de connexion d'un téléphone, puis relancez."
    }
    $page = Join-Path $PSScriptRoot 'code-qr.html'
    $html = Compose exec -T $api python manage.py code_qr $adresse | Out-String
    [IO.File]::WriteAllText($page, $html)
    Write-Host "`n  $adresse`n" -ForegroundColor White
    if (-not $SansQuestion) { Start-Process $page }
    Info "Le code QR est ouvert dans le navigateur (infra\code-qr.html)."
}

# ───────────── Démonstration NoSQL ─────────────
function Demo { Compose exec -T $api python manage.py demo_nosql @args }

function Simuler-Panne($base) {
    # Le nœud principal est arrêté brutalement pendant que l'API est appelée en continu.
    $noeud = Demo primaire $base | Select-Object -Last 1
    if (-not $noeud) { Info 'Aucun nœud principal trouvé. Attendez 30 secondes, puis recommencez.'; return }
    $noeud = "$noeud".Trim()
    $id = Compose ps -q $noeud
    Info "$noeud est le nœud principal. Il sera arrêté dans quelques secondes."
    $arret = Start-Job { param($id) Start-Sleep 9; docker kill $id } -ArgumentList $id
    try { Demo ecrire $base }
    finally {
        Wait-Job $arret | Out-Null
        Remove-Job $arret
        docker start $id | Out-Null
    }
    Info "$noeud est redémarré : il rattrape son retard et rejoint le groupe."
}

function Ouvrir-Console($base) {
    Info 'Pour revenir au menu : exit'
    # Les mots de passe restent dans les conteneurs : ils ne s'affichent pas à l'écran.
    if ($base -eq 'postgres') {
        Compose exec (Demo primaire postgres | Select-Object -Last 1).Trim() psql -U postgres -d agrivision
    } elseif ($base -eq 'mongo') {
        Compose exec mongo1 bash -c 'exec mongosh agrivision --quiet -u admin -p $MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin'
    } else {
        Compose exec (Demo primaire redis | Select-Object -Last 1).Trim() sh -c 'REDISCLI_AUTH=$REDIS_ADMIN_PASSWORD exec redis-cli --user admin'
    }
}

function Afficher-Menu {
    while ($true) {
        Write-Host "`n  DEMONSTRATION NOSQL" -ForegroundColor Magenta
        Write-Host '  1  Rôle de chaque nœud           5  Panne de Redis'
        Write-Host '  2  Droits : essais interdits     6  Console PostgreSQL'
        Write-Host '  3  Trajet du dernier foyer       7  Console MongoDB'
        Write-Host '  4  Panne de MongoDB              8  Console Redis'
        Write-Host '  9  Nouveaux mots de passe        0  Tout arrêter'
        switch ((Read-Host "`n  Votre choix").Trim()) {
            '1' { Demo etat }
            '2' { Demo droits }
            '3' { Demo trajet }
            '4' { Simuler-Panne mongo }
            '5' { Simuler-Panne redis }
            '6' { Ouvrir-Console postgres }
            '7' { Ouvrir-Console mongo }
            '8' { Ouvrir-Console redis }
            '9' { Demo comptes }
            '0' { return }
        }
    }
}

# ───────────── Programme ─────────────
if ($Arreter) {
    Etape 'Arrêt du projet'
    if (-not (Test-Docker)) { Bon 'Docker est arrêté : le projet aussi'; exit 0 }
    Compose --profile $autre --profile tunnel stop
    if ($LASTEXITCODE -ne 0) { Arret "L'arrêt a échoué. Quittez Docker Desktop." }
    Bon 'Projet arrêté. Les données sont gardées.'
    exit 0
}
Write-Host "`n  AgriVision Maroc" -ForegroundColor Magenta
Demarrer-Docker
Preparer-Env
Lancer-Services
Verifier-Projet
Afficher-CodeQR
Write-Host "`n  Tout est prêt. Gardez ce PC allumé et connecté pendant les essais." -ForegroundColor Green
if ($NoSQL) {
    Etape 'Comptes de démonstration'
    Demo comptes
    if ($SansQuestion) {
        # Essai automatique : tout le menu, sauf les consoles.
        foreach ($action in 'etat', 'droits', 'trajet') {
            Demo $action
            if ($LASTEXITCODE -ne 0) { Arret "La démonstration « $action » a échoué." }
        }
        foreach ($base in 'mongo', 'redis') {
            $avant = Demo primaire $base
            Simuler-Panne $base
            if ((Demo primaire $base) -eq $avant) { Info "Le même nœud est redevenu principal : $avant" }
        }
    }
}
if (-not $SansQuestion) {
    if ($NoSQL) { Afficher-Menu }
    else { Read-Host "`n  Touchez Entrée pour tout arrêter" | Out-Null }
    Compose --profile tunnel stop
    Bon 'Projet arrêté. Les données sont gardées.'
}
