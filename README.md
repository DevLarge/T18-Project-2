#  Polet-søk – Prosjekt 2

> En søkbar katalog over Vinmonopolets produktsortiment, med søk, filtrering, sortering og brukeranmeldelser.
> Utviklet i emnet IT2810 Webutvikling ved NTNU.

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![GraphQL](https://img.shields.io/badge/GraphQL-E10098?logo=graphql&logoColor=white)
![Apollo](https://img.shields.io/badge/Apollo-311C87?logo=apollographql&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

---

##  Innhold

- [Om prosjektet](#-om-prosjektet)
- [Teknologistack](#-teknologistack)
- [Funksjonalitet og krav](#-funksjonalitet-og-krav)
- [Kom i gang](#-kom-i-gang)
- [Database](#-database)
- [Arbeidsflyt](#-arbeidsflyt)
- [Dokumentasjon](#-dokumentasjon)

---

##  Om prosjektet

Applikasjonen lar brukeren søke i hele Vinmonopolets sortiment, snevre inn treffene med filtre, sortere resultatene og legge igjen egne vurderinger av produktene.

Produktdataene hentes **én gang** fra Vinmonopolets åpne API med et importskript og lagres i vår egen PostgreSQL-database på gruppas virtuelle maskin. Applikasjonen snakker deretter kun med vår egen database via GraphQL – aldri direkte med Vinmonopolet.

```
Vinmonopolet API ──(importskript)──▶ PostgreSQL på VM ◀──(GraphQL / Apollo Server)── React (Apollo Client)
```

---

##  Teknologistack

| Lag | Teknologi | Rolle |
|---|---|---|
| **Frontend** | React + TypeScript (Vite) | Brukergrensesnitt |
| | Apollo Client | GraphQL-klient, caching og state management |
| **Backend** | Node + TypeScript | Kjøremiljø |
| | Apollo Server | GraphQL-API (port `3001`) |
| **Database** | PostgreSQL | Kjører direkte på VM-en (ikke Docker) |
| **Kvalitet** | ESLint + Prettier | Linting og formatering |
| | Vitest + React Testing Library | Komponenttesting |

> **Viktig prinsipp:** All filtrering, sortering og paginering skjer i **backend/databasen** – aldri i frontend.

---

##  Funksjonalitet og krav

### Søk
- [ ] Søk på enkeltord og navn
- [ ] Case-insensitivt søk
- [ ] Debounce – henter data først når brukeren tar en pause i skrivingen
- [ ] Ingen unødvendige requests

### Dynamisk lasting
- [ ] Returnerer **N** treff om gangen (offset- eller cursor-basert paginering)
- [ ] Fungerer like godt på et lite og et stort datasett
- [ ] Caching, slik at det går raskt å hoppe frem og tilbake mellom sider

### Filtrering
- [ ] Søk først, filtrer etterpå for å snevre inn
- [ ] Paginering fungerer sammen med filtrering
- [ ] Viser antall treff per kategori, så brukeren vet hva den får
- [ ] Unngår at brukeren havner på 0 resultater

### Sortering
- [ ] Flere sorteringsvalg (pris, navn, alkoholprosent m.m.)
- [ ] Sortering utføres på **hele** resultatsettet

### Brukergenererte data
- [ ] Brukeren kan sende data til backend (f.eks. anmeldelser/ratings)
- [ ] Data lagres persistent og vises oppdatert i frontend

### Brukeropplevelse
- [ ] Brukervalg (søk, filtre, sortering) huskes etter reload via `sessionStorage`/`localStorage`
- [ ] Universell utforming (tilgjengelighet)
- [ ] Bærekraftig webdesign

###  Ideer
- **APK – Alkohol per krone:** egen sorteringsmulighet beregnet fra pris, volum og alkoholprosent.

---

##  Kom i gang

### Forutsetninger
- **Node** `24.1.0`
- Tilgang til gruppas VM (NTNU-VPN hvis du er utenfor campus)
- .env fil i ./backend med DATABASE_URL variabel. Se .env.example

### Installasjon
```bash
git clone <repo-url>
cd <repo-mappe>
npm install
cp .env.example .env   # fyll inn verdiene (se under)
npm run dev
```

### Scripts

| Kommando | Beskrivelse |
|---|---|
| `npm run dev` | Starter utviklingsserver |
| `npm run build` | Bygger for produksjon |
| `npm run lint` | Kjører ESLint |
| `npm run format` | Formaterer alle filer med Prettier |
| `npm run format:check` | Sjekker at koden følger Prettier-stilen |
| `npm test` | Kjører Vitest i watch-modus |
| `npm run test:run` | Kjører alle tester én gang |

### Hvordan prosjektet ble opprettet
```bash
npm create vite@latest .
# Valg: React → TypeScript + React Compiler
```
ESLint fulgte med Vite-malen. Prettier, `eslint-config-prettier` og Vitest er lagt til i etterkant.

---

##  Database

PostgreSQL kjører direkte på VM-en og lytter kun på `localhost`.

### Miljøvariabler
Hemmeligheter ligger **aldri** i Git. Kopier `.env.example` til `.env` og fyll inn:

```env
VMP_API_KEY=<Vinmonopolet API-nøkkel>
DATABASE_URL=postgres://<bruker>:<passord>@localhost:5432/vinmonopolet
```

Brukernavn, passord og API-nøkler deles internt i gruppa – ikke i repoet.

### Teste tilkoblingen
**På VM-en:**
```bash
psql -h localhost -U <bruker> -d vinmonopolet
```

**Fra egen maskin (via SSH-tunnel):**
```bash
# Terminal 1 – hold denne åpen
ssh -L 5433:localhost:5432 <brukernavn>@it2810-xx.idi.ntnu.no

# Terminal 2 – bruk port 5433 i DATABASE_URL
psql -h localhost -p 5433 -U <bruker> -d vinmonopolet
```

---

## Arbeidsflyt

### Branches
Alle endringer gjøres i egne branches og merges via pull request med kodegjennomgang.

| Prefiks | Brukes til | Eksempel |
|---|---|---|
| `feature-` | Ny funksjonalitet | `feature-search-debounce` |
| `fix-` | Feilretting | `fix-pagination-offset` |
| `docs-` | Dokumentasjon | `docs-readme-setup` |
| `test-` | Nye eller endrede tester | `test-searchbar` |
| `chore-` | Oppsett, avhengigheter, konfigurasjon | `chore-add-prettier` |

### Før du lager en pull request
```bash
npm run lint
npm run format:check
npm run test:run
```

---

##  Dokumentasjon

- Denne README-en dokumenterer valg av teknologi, komponenter og API.
- Bruk av KI i utviklingen dokumenteres underveis.
- **Timeliste og oppsummering av den enkeltes bidrag** leveres i Canvas, ikke i Git, siden dette er personopplysninger.
