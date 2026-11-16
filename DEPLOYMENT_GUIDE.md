# Ghid de Deployment — Publicarea Aplicației Node.js pe Microsoft IIS

 PPAW — Programare cu Platforme și Aplicații Web  


---

## Cuprins

1. [Prezentare Generală a Arhitecturii](#1-prezentare-generală-a-arhitecturii)
2. [Prerequisite și Componente Necesare](#2-prerequisite-și-componente-necesare)
3. [Pasul 1 — Pregătirea Aplicației Node.js pentru Producție](#pasul-1--pregătirea-aplicației-nodejs-pentru-producție)
4. [Pasul 2 — Instalarea și Configurarea IIS](#pasul-2--instalarea-și-configurarea-iis)
5. [Pasul 3 — Instalarea iisnode](#pasul-3--instalarea-iisnode)
6. [Pasul 4 — Configurarea fișierului web.config](#pasul-4--configurarea-fișierului-webconfig)
7. [Pasul 5 — Crearea Site-urilor în IIS Manager](#pasul-5--crearea-site-urilor-în-iis-manager)
8. [Pasul 6 — Configurarea Application Pool-urilor](#pasul-6--configurarea-application-pool-urilor)
9. [Pasul 7 — Modificarea fișierului Windows Hosts](#pasul-7--modificarea-fișierului-windows-hosts)
10. [Pasul 8 — Configurarea Variabilelor de Mediu](#pasul-8--configurarea-variabilelor-de-mediu)
11. [Pasul 9 — Permisiuni de Fișiere și Securitate](#pasul-9--permisiuni-de-fișiere-și-securitate)
12. [Pasul 10 — Testarea și Verificarea Deployment-ului](#pasul-10--testarea-și-verificarea-deployment-ului)
13. [Configurare Alternativă — HttpPlatformHandler (Reverse Proxy)](#configurare-alternativă--httpplatformhandler-reverse-proxy)
14. [Troubleshooting Frecvent](#troubleshooting-frecvent)
15. [Referințe și Resurse](#referințe-și-resurse)

---

## 1. Prezentare Generală a Arhitecturii

Aplicația mea constă din **două componente distincte**, fiecare expusă pe propriul hostname:

| Componentă | Hostname | Port intern | Descriere |
|---|---|---|---|
| **MVC Application** | `proiect-MVC-demo.com` | 3000 | Interfața EJS cu rute `/turnee`, `/inscrieri` |
| **WebAPI Application** | `proiect-api-demo.com` | 3001 | REST API cu rute `/api/turnee` |

```
Browser
   │
   ├── http://proiect-MVC-demo.com  ─→  IIS Site 1 (port 80) ─→ iisnode ─→ Node.js :3000
   │
   └── http://proiect-api-demo.com  ─→  IIS Site 2 (port 80) ─→ iisnode ─→ Node.js :3001
```

> **Notă:** În această configurație, IIS acționează ca **reverse proxy / host** pentru procesele Node.js prin modulul **iisnode**, care gestionează ciclul de viață al proceselor Node și redirecționarea request-urilor HTTP.

---

## 2. Prerequisite și Componente Necesare

### Software necesar

Verificați și instalați **înainte** de a începe:

| Componentă | Versiune recomandată | Descărcare |
|---|---|---|
| **Windows Server** | 2019 / 2022 (sau Windows 10/11 Pro) | — |
| **IIS** | 10.x (inclus în Windows) | Activat din Windows Features |
| **Node.js** | 20.x LTS sau mai nou | https://nodejs.org |
| **iisnode** | Ultima versiune stabilă | https://github.com/azure/iisnode/releases |
| **URL Rewrite Module** pentru IIS | 2.1 | https://www.iis.net/downloads/microsoft/url-rewrite |
| **PostgreSQL** | 15+ | https://www.postgresql.org |

### Verificare rapidă înainte de deployment

Rulați în PowerShell **ca Administrator**:

```powershell
# Verificare Node.js
node --version
npm --version

# Verificare IIS (trebuie să fie "Running")
Get-Service -Name W3SVC | Select-Object Status, DisplayName

# Verificare iisnode
Test-Path "C:\Program Files\iisnode\iisnode.dll"
```

---

## Pasul 1 — Pregătirea Aplicației Node.js pentru Producție

### 1.1 Compilarea TypeScript

Aplicația este scrisă în TypeScript și trebuie compilată în JavaScript înainte de deployment.

```powershell
# Navigați la directorul proiectului
cd D:\Facultate\Facultate\PPAW\PPAW_proiect

# Instalați dependențele
npm install

# Compilați TypeScript -> JavaScript
npx tsc --outDir ./dist
```

> **Important:** Verificați că `tsconfig.json` are `"outDir": "./dist"` și `"module": "commonjs"`.

### 1.2 Structura fișierelor după compilare

```
PPAW_proiect/
├── dist/                    ← JavaScript compilat
│   ├── app.js               ← Entry point pentru IIS/iisnode
│   ├── turneu.controller.js
│   ├── turneu.api.controller.js
│   ├── turneu.accessor.js
│   └── ...
├── views/                   ← Fișierele EJS (nu se compilează)
├── prisma/                  ← Schema și migrările Prisma
├── node_modules/            ← Dependențe npm
├── .env                     ← Variabile de mediu
├── web.config               ← Configurare IIS (creat la Pasul 4)
└── package.json
```

### 1.3 Configurarea porturilor pentru MVC vs API

Modificați `app.ts` / `dist/app.js` pentru a suporta variabile de mediu pentru port:

```javascript
// dist/app.js (sau app.ts înainte de compilare)
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server pornit pe portul ${PORT}`);
});
```

Creați **două copii** ale aplicației sau utilizați variabila `PORT` prin IIS:

- **Copie 1** (MVC): `D:\iis-sites\mvc-app\` — va rula pe portul 3000
- **Copie 2** (API): `D:\iis-sites\api-app\` — va rula pe portul 3001

---

## Pasul 2 — Instalarea și Configurarea IIS

### 2.1 Activarea IIS prin Windows Features

Deschideți **PowerShell ca Administrator** și rulați:

```powershell
# Activare IIS și toate componentele necesare
Enable-WindowsOptionalFeature -Online -FeatureName `
    IIS-WebServerRole, `
    IIS-WebServer, `
    IIS-CommonHttpFeatures, `
    IIS-HttpErrors, `
    IIS-ApplicationDevelopment, `
    IIS-NetFxExtensibility45, `
    IIS-ISAPIExtensions, `
    IIS-ISAPIFilter, `
    IIS-DefaultDocument, `
    IIS-DirectoryBrowsing, `
    IIS-StaticContent, `
    IIS-RequestFiltering, `
    IIS-HttpLogging, `
    IIS-BasicAuthentication, `
    IIS-ManagementConsole `
    -All
```

### 2.2 Verificare IIS

```powershell
# Verificare că IIS rulează
Start-Service W3SVC
Get-Service W3SVC
# Accesați http://localhost în browser — ar trebui să apară pagina default IIS
```

---

## Pasul 3 — Instalarea iisnode

**iisnode** este modulul care permite IIS să găzduiască procese Node.js nativ.

### 3.1 Descărcare și instalare

```powershell
# Descărcați iisnode (exemplu cu versiunea x64)
# Accesați: https://github.com/azure/iisnode/releases
# Descărcați: iisnode-full-v0.2.26-x64.msi

# Instalați prin PowerShell sau dublu-click pe installer
Start-Process "iisnode-full-v0.2.26-x64.msi" -Wait
```

### 3.2 Instalarea URL Rewrite Module

```powershell
# Descărcați de la: https://www.iis.net/downloads/microsoft/url-rewrite
# Sau prin Web Platform Installer:
# Instalați rewrite_amd64_en-US.msi
```

### 3.3 Verificare instalare iisnode

```powershell
# iisnode.dll trebuie să existe
Test-Path "C:\Program Files\iisnode\iisnode.dll"

# Verificare în IIS Manager: Modules -> iisnode trebuie să fie listat
& 'C:\Windows\System32\inetsrv\appcmd.exe' list modules | Select-String iisnode
```

---

## Pasul 4 — Configurarea fișierului web.config

Fișierul `web.config` este elementul central care leagă IIS de aplicația Node.js.

### 4.1 web.config pentru aplicația MVC (`proiect-MVC-demo.com`)

Creați fișierul `D:\iis-sites\mvc-app\web.config`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>

    <!-- Handler iisnode: toate requesturile merg la app.js -->
    <handlers>
      <add name="iisnode"
           path="app.js"
           verb="*"
           modules="iisnode" />
    </handlers>

    <!-- URL Rewrite: redirecționează toate cererile la Node.js -->
    <rewrite>
      <rules>
        <!-- Nu rescrie requesturile pentru fișierele statice existente -->
        <rule name="StaticContent" stopProcessing="true">
          <match url="^public/.*" />
          <action type="None" />
        </rule>

        <!-- Tot restul merge la Node.js -->
        <rule name="DynamicContent">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
          </conditions>
          <match url="/*" />
          <action type="Rewrite" url="app.js" />
        </rule>
      </rules>
    </rewrite>

    <!-- Configurare iisnode -->
    <iisnode
      node_env="production"
      nodeProcessCommandLine="node"
      interceptor="&quot;%programfiles%\iisnode\interceptor.js&quot;"
      watchedFiles="web.config;*.js"
      loggingEnabled="true"
      logDirectory="iisnode"
      debuggingEnabled="false"
      maxProcessCountPerApplication="1"
    />

    <!-- Securitate: nu expune directoarele -->
    <directoryBrowse enabled="false" />

    <!-- Pagini de eroare personalizate -->
    <httpErrors existingResponse="PassThrough" />

  </system.webServer>

  <appSettings>
    <!-- Variabile de mediu pentru aplicație -->
    <add key="PORT" value="3000" />
    <add key="NODE_ENV" value="production" />
  </appSettings>
</configuration>
```

### 4.2 web.config pentru aplicația WebAPI (`proiect-api-demo.com`)

Creați fișierul `D:\iis-sites\api-app\web.config`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>

    <handlers>
      <add name="iisnode"
           path="app.js"
           verb="*"
           modules="iisnode" />
    </handlers>

    <rewrite>
      <rules>
        <rule name="API-AllRequests">
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
          </conditions>
          <match url="/*" />
          <action type="Rewrite" url="app.js" />
        </rule>
      </rules>
    </rewrite>

    <iisnode
      node_env="production"
      nodeProcessCommandLine="node"
      interceptor="&quot;%programfiles%\iisnode\interceptor.js&quot;"
      watchedFiles="web.config;*.js"
      loggingEnabled="true"
      logDirectory="iisnode"
      debuggingEnabled="false"
    />

    <directoryBrowse enabled="false" />
    <httpErrors existingResponse="PassThrough" />

  </system.webServer>

  <appSettings>
    <add key="PORT" value="3001" />
    <add key="NODE_ENV" value="production" />
  </appSettings>
</configuration>
```

---

## Pasul 5 — Crearea Site-urilor în IIS Manager

### 5.1 Crearea structurii de directoare

```powershell
# Creați directoarele pentru aplicații
New-Item -Path "D:\iis-sites\mvc-app"  -ItemType Directory -Force
New-Item -Path "D:\iis-sites\api-app"  -ItemType Directory -Force

# Copiați fișierele aplicației MVC
Copy-Item -Path "D:\Facultate\Facultate\PPAW\PPAW_proiect\dist\*"    -Destination "D:\iis-sites\mvc-app\" -Recurse -Force
Copy-Item -Path "D:\Facultate\Facultate\PPAW\PPAW_proiect\views"     -Destination "D:\iis-sites\mvc-app\" -Recurse -Force
Copy-Item -Path "D:\Facultate\Facultate\PPAW\PPAW_proiect\node_modules" -Destination "D:\iis-sites\mvc-app\" -Recurse -Force
Copy-Item -Path "D:\Facultate\Facultate\PPAW\PPAW_proiect\.env"      -Destination "D:\iis-sites\mvc-app\" -Force

# Copiați fișierele aplicației API (aceleași surse, port diferit)
Copy-Item -Path "D:\iis-sites\mvc-app\*" -Destination "D:\iis-sites\api-app\" -Recurse -Force
```

### 5.2 Crearea Site-ului MVC în IIS (via PowerShell)

```powershell
Import-Module WebAdministration

# Site 1: MVC Application
New-WebSite `
    -Name "PPAW-MVC" `
    -PhysicalPath "D:\iis-sites\mvc-app" `
    -Port 80 `
    -HostHeader "proiect-MVC-demo.com" `
    -ApplicationPool "PPAW-MVC-Pool" `
    -Force

# Site 2: WebAPI Application
New-WebSite `
    -Name "PPAW-API" `
    -PhysicalPath "D:\iis-sites\api-app" `
    -Port 80 `
    -HostHeader "proiect-api-demo.com" `
    -ApplicationPool "PPAW-API-Pool" `
    -Force
```

### 5.3 Crearea Site-urilor prin IIS Manager GUI

Dacă preferați interfața grafică:

1. Deschideți **IIS Manager** (`inetmgr` în Run/PowerShell)
2. Click dreapta pe **Sites** → **Add Website...**
3. Completați:
   - **Site name:** `PPAW-MVC`
   - **Physical path:** `D:\iis-sites\mvc-app`
   - **Binding Type:** `http`
   - **IP address:** `All Unassigned`
   - **Port:** `80`
   - **Host name:** `proiect-MVC-demo.com`
4. Click **OK**
5. Repetați pentru site-ul API cu hostname `proiect-api-demo.com`

---

## Pasul 6 — Configurarea Application Pool-urilor

Application Pool-urile gestionează procesele IIS și trebuie configurate corespunzător pentru Node.js.

### 6.1 Creare și configurare Application Pools

```powershell
Import-Module WebAdministration

# Creare Application Pool pentru MVC
New-WebAppPool -Name "PPAW-MVC-Pool"
Set-ItemProperty "IIS:\AppPools\PPAW-MVC-Pool" `
    -Name "managedRuntimeVersion" `
    -Value ""         # "No Managed Code" — OBLIGATORIU pentru Node.js

Set-ItemProperty "IIS:\AppPools\PPAW-MVC-Pool" `
    -Name "enable32BitAppOnWin64" `
    -Value $false

Set-ItemProperty "IIS:\AppPools\PPAW-MVC-Pool" `
    -Name "processModel.identityType" `
    -Value "ApplicationPoolIdentity"

# Creare Application Pool pentru API
New-WebAppPool -Name "PPAW-API-Pool"
Set-ItemProperty "IIS:\AppPools\PPAW-API-Pool" `
    -Name "managedRuntimeVersion" `
    -Value ""

Set-ItemProperty "IIS:\AppPools\PPAW-API-Pool" `
    -Name "enable32BitAppOnWin64" `
    -Value $false

# Atribuiți pool-urile site-urilor
Set-ItemProperty "IIS:\Sites\PPAW-MVC" -Name "applicationPool" -Value "PPAW-MVC-Pool"
Set-ItemProperty "IIS:\Sites\PPAW-API" -Name "applicationPool" -Value "PPAW-API-Pool"
```

### 6.2 Setările esențiale ale Application Pool

| Setare | Valoare | Motiv |
|---|---|---|
| `.NET CLR Version` | **No Managed Code** | Node.js nu este .NET |
| `Enable 32-Bit Applications` | **False** | Node.js rulează 64-bit |
| `Identity` | **ApplicationPoolIdentity** | Securitate minimă necesară |
| `Start Mode` | **AlwaysRunning** (opțional) | Evită cold-start |
| `Idle Time-out` | **0** (disable) | Node.js trebuie să rămână activ |

---

## Pasul 7 — Modificarea fișierului Windows Hosts

Fișierul `hosts` mapează hostname-urile personalizate la adresa IP locală (`127.0.0.1`), permițând browserului să rezolve `proiect-MVC-demo.com` fără un server DNS real.

> **Atenție:** Modificarea fișierului `hosts` necesită drepturi de **Administrator**.

### 7.1 Deschiderea fișierului hosts

```powershell
# Varianta 1: Notepad ca Administrator
Start-Process notepad "C:\Windows\System32\drivers\etc\hosts" -Verb RunAs

# Varianta 2: Direct cu PowerShell
# (Rulați PowerShell ca Administrator)
Add-Content -Path "C:\Windows\System32\drivers\etc\hosts" -Value "`n# PPAW Proiect - Local Hostnames"
Add-Content -Path "C:\Windows\System32\drivers\etc\hosts" -Value "127.0.0.1`tproiect-MVC-demo.com"
Add-Content -Path "C:\Windows\System32\drivers\etc\hosts" -Value "127.0.0.1`tproiect-api-demo.com"
```

### 7.2 Conținutul fișierului hosts după modificare

Fișierul `C:\Windows\System32\drivers\etc\hosts` trebuie să conțină:

```
# Copyright (c) 1993-2009 Microsoft Corp.
# [... conținut existent ...]

# ============================================
# PPAW Proiect - Hostnames locale pentru IIS
# ============================================
127.0.0.1       proiect-MVC-demo.com
127.0.0.1       proiect-api-demo.com
```

### 7.3 Golirea cache-ului DNS

```powershell
# Obligatoriu după modificarea fișierului hosts
ipconfig /flushdns

# Verificare rezoluție DNS locală
nslookup proiect-MVC-demo.com
nslookup proiect-api-demo.com
# Ambele trebuie să returneze 127.0.0.1
```

---

## Pasul 8 — Configurarea Variabilelor de Mediu

Variabilele de mediu sunt esențiale pentru a nu stoca credențialele în cod.

### 8.1 Fișierul .env pentru producție

Creați câte un fișier `.env` în fiecare director de aplicație:

**`D:\iis-sites\mvc-app\.env`** (MVC):
```env
DATABASE_URL="postgresql://postgres:parolaTA@localhost:5432/lab4_codefirst?schema=public"
PORT=3000
NODE_ENV=production
```

**`D:\iis-sites\api-app\.env`** (API):
```env
DATABASE_URL="postgresql://postgres:parolaTA@localhost:5432/lab4_codefirst?schema=public"
PORT=3001
NODE_ENV=production
```

### 8.2 Variabile de sistem prin IIS (alternativă)

```powershell
# Setare variabile la nivel de Application Pool (metodă mai sigură)
& 'C:\Windows\System32\inetsrv\appcmd.exe' set config `
    -section:system.applicationHost/applicationPools `
    "/[name='PPAW-MVC-Pool'].environmentVariables.[name='NODE_ENV',value='production']" `
    /commit:apphost

& 'C:\Windows\System32\inetsrv\appcmd.exe' set config `
    -section:system.applicationHost/applicationPools `
    "/[name='PPAW-MVC-Pool'].environmentVariables.[name='PORT',value='3000']" `
    /commit:apphost
```

---

## Pasul 9 — Permisiuni de Fișiere și Securitate

### 9.1 Acordarea permisiunilor pentru IIS

```powershell
# IIS Application Pool Identity are nevoie de acces Read/Execute
# la directorul aplicației

# Înlocuiți "PPAW-MVC-Pool" cu numele pool-ului vostru
$aclMvc = Get-Acl "D:\iis-sites\mvc-app"
$ruleMvc = New-Object System.Security.AccessControl.FileSystemAccessRule(
    "IIS AppPool\PPAW-MVC-Pool",
    "ReadAndExecute",
    "ContainerInherit,ObjectInherit",
    "None",
    "Allow"
)
$aclMvc.SetAccessRule($ruleMvc)
Set-Acl "D:\iis-sites\mvc-app" $aclMvc

# Același lucru pentru API
$aclApi = Get-Acl "D:\iis-sites\api-app"
$ruleApi = New-Object System.Security.AccessControl.FileSystemAccessRule(
    "IIS AppPool\PPAW-API-Pool",
    "ReadAndExecute",
    "ContainerInherit,ObjectInherit",
    "None",
    "Allow"
)
$aclApi.SetAccessRule($ruleApi)
Set-Acl "D:\iis-sites\api-app" $aclApi

# Permisiuni scriere pentru directorul de loguri iisnode
icacls "D:\iis-sites\mvc-app\iisnode" /grant "IIS AppPool\PPAW-MVC-Pool:(OI)(CI)M" /T
icacls "D:\iis-sites\api-app\iisnode"  /grant "IIS AppPool\PPAW-API-Pool:(OI)(CI)M"  /T
```

---

## Pasul 10 — Testarea și Verificarea Deployment-ului

### 10.1 Pornirea site-urilor IIS

```powershell
Import-Module WebAdministration

# Pornire Application Pools
Start-WebAppPool -Name "PPAW-MVC-Pool"
Start-WebAppPool -Name "PPAW-API-Pool"

# Pornire site-uri
Start-Website -Name "PPAW-MVC"
Start-Website -Name "PPAW-API"

# Verificare status
Get-Website | Select-Object Name, State, PhysicalPath
Get-WebAppPool | Select-Object Name, State
```

### 10.2 Testare accesare în browser

Deschideți browserul și accesați:

| URL | Rezultat așteptat |
|---|---|
| `http://proiect-MVC-demo.com` | Redirect la `/turnee` → Lista turnee (EJS) |
| `http://proiect-MVC-demo.com/turnee` | Pagina cu lista turneelor |
| `http://proiect-MVC-demo.com/api-dashboard` | Dashboard API (Laborator 8) |
| `http://proiect-api-demo.com/api/turnee` | JSON cu lista turneelor |
| `http://proiect-api-demo.com/api/turnee/1` | JSON cu turneul ID=1 |

### 10.3 Testare API cu PowerShell

```powershell
# GET - Lista completă
Invoke-RestMethod -Uri "http://proiect-api-demo.com/api/turnee" -Method GET

# GET by ID
Invoke-RestMethod -Uri "http://proiect-api-demo.com/api/turnee/1" -Method GET

# POST - Creare turneu nou
$body = @{
    NumeTurneu = "Turneu Test IIS"
    TaxaStandardInscriere = 100
    Status = "Programat"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://proiect-api-demo.com/api/turnee" `
    -Method POST `
    -Body $body `
    -ContentType "application/json"

# PUT - Actualizare turneu
$update = @{
    NumeTurneu = "Turneu Test IIS - Actualizat"
    TaxaStandardInscriere = 150
    Status = "In Desfasurare"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "http://proiect-api-demo.com/api/turnee/1" `
    -Method PUT `
    -Body $update `
    -ContentType "application/json"
```

---

## Configurare Alternativă — HttpPlatformHandler (Reverse Proxy)

**HttpPlatformHandler** este o alternativă la iisnode, care pornește procesul Node.js și face proxy la requesturi. Este mai simplă dar mai puțin eficientă decât iisnode.

### Instalare HttpPlatformHandler

```powershell
# Descărcați de la: https://www.iis.net/downloads/microsoft/httpplatformhandler
# Instalați httpPlatformHandler_amd64.msi
```

### web.config cu HttpPlatformHandler

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="httpplatformhandler"
           path="*"
           verb="*"
           modules="httpPlatformHandler"
           resourceType="Unspecified" />
    </handlers>

    <httpPlatform
        processPath="node"
        arguments=".\app.js"
        stdoutLogEnabled="true"
        stdoutLogFile=".\logs\node.log"
        startupTimeLimit="30"
        requestTimeout="00:04:00">
      <environmentVariables>
        <environmentVariable name="PORT"     value="%HTTP_PLATFORM_PORT%" />
        <environmentVariable name="NODE_ENV" value="production" />
      </environmentVariables>
    </httpPlatform>

    <directoryBrowse enabled="false" />
  </system.webServer>
</configuration>
```

> **Diferența față de iisnode:** HttpPlatformHandler alocă automat un port prin `%HTTP_PLATFORM_PORT%` și face proxy la el. iisnode integrează Node.js direct în pipeline-ul IIS, oferind performanță mai bună și acces la named pipes.

---

## Troubleshooting Frecvent

### Eroarea 500.19 — web.config invalid

```
Cauză: Sintaxă greșită în web.config sau module IIS lipsă.
Soluție:
  1. Verificați sintaxa XML din web.config
  2. Verificați că iisnode este instalat și înregistrat în IIS
  3. Rulați: appcmd list modules | findstr iisnode
```

### Eroarea 500.1001 — iisnode nu pornește Node.js

```
Cauză: Calea către node.exe nu este în PATH sau app.js nu există.
Soluție:
  1. Verificați că node.exe este accesibil: where node
  2. Verificați că app.js există în directorul fizic al site-ului
  3. Verificați logurile din directorul iisnode/
```

### Eroarea 404 pe hostname

```
Cauză: Fișierul hosts nu a fost modificat sau DNS cache nu a fost golit.
Soluție:
  1. Verificați C:\Windows\System32\drivers\etc\hosts
  2. Rulați: ipconfig /flushdns
  3. Testați: ping proiect-MVC-demo.com (trebuie să răspundă 127.0.0.1)
```

### Aplicația se oprește după inactivitate

```
Cauză: Application Pool are Idle Time-out activat (implicit 20 minute).
Soluție (PowerShell):
  Set-ItemProperty "IIS:\AppPools\PPAW-MVC-Pool" -Name "processModel.idleTimeout" -Value "00:00:00"
  Set-ItemProperty "IIS:\AppPools\PPAW-MVC-Pool" -Name "startMode" -Value "AlwaysRunning"
```

### Eroare de conexiune la baza de date Prisma

```
Cauză: Variabila DATABASE_URL nu este setată corect sau PostgreSQL nu rulează.
Soluție:
  1. Verificați că PostgreSQL rulează: Get-Service postgresql*
  2. Verificați că .env există și conține DATABASE_URL corect
  3. Testați conexiunea: cd D:\iis-sites\mvc-app && npx prisma db pull
```

### Eroarea CORS pe WebAPI

```
Cauză: Browser-ul blochează requesturi cross-origin.
Soluție: Adăugați middleware CORS în app.ts:
  import cors from 'cors';
  app.use(cors({ origin: 'http://proiect-MVC-demo.com' }));
  npm install cors @types/cors
```

---

## Referințe și Resurse

| Resursă | URL |
|---|---|
| iisnode GitHub (Microsoft Azure) | https://github.com/azure/iisnode |
| IIS URL Rewrite Module | https://www.iis.net/downloads/microsoft/url-rewrite |
| HttpPlatformHandler | https://www.iis.net/downloads/microsoft/httpplatformhandler |
| Node.js pe IIS — Microsoft Docs | https://learn.microsoft.com/en-us/iis/ |
| Prisma ORM Documentație | https://www.prisma.io/docs |
| Express.js Documentație | https://expressjs.com |
| Bootstrap 5 Documentație | https://getbootstrap.com/docs/5.3/ |

---

*Document generat pentru Laboratorul 8 — PPAW 2026. Toate comenzile PowerShell trebuie rulate ca Administrator.*
