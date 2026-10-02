# Specification – Kork & Krone 
## Produkt 
## Teknisk 
### Frontend 
Vanilla React setup med vite
```
npm create vite@latest
```
Apollo client brukes for state management
GraphQL som API mellomledd til backend.

### Backend
Nodejs v24.1.0
Database: *Postgre SQL*

#### Hvordan vi henter dataen
PostgreSQL. Importere hele databasen fra vinmonopolet over til VM backend.  
Fra den bruker vi GraphQL i koden for å hente ut data osv.  
Data skal filtreres når vi henter resultatet, altså i backend, ikke i frontend! SQL queries blir nyttige her.
API

## Utvikling og samarbeid 

### Git brukes til alt av utviklingsarbeid 
* 1 issue per arbeidsoppgave 
* Hver issue får sin egen branch. 
* Pull requests for å dra endringene fra en branch inn i main branch. 
* Merging av branches og lukking av issues må gjøres av en annen person enn hovedeieren av koden. Co-authoring blokkerer ikke merging av branches. 
* Prettier må kjøres før hver pull request. 
Kjør prettier:
```
npm run format
```
 
### Spesifikke tekniske krav
* Skalerbart. Må kunne søke over milliioner av datarader. Husk pagination etc.
* Søkefunksjon. Henter data når du har tatt pause i skrivingen (Debounce)
    * Ikke hente data for ofte. Search-cooldown
* Caching, for å effektivisere, hoppe fram og tilbake mellom sider skal gå fint. 
    * Lokal state-management?
* Fleksible søkemuligheter. Trenger ikke være case-sensetive, kan søke enkeltord, navn etc.
    * Forslag. FTS5 for SQLite/SQL full text search?
* Lagre ting på backend. Vet ikke helt hva, de skal bare teste at en bruker kan sende data til backend -> oppdatere frontend 
* Dynamisk tasting / blaing. Altså dynamisk lasting. VIKTIG krav. Returnere N treff osv. Offset basert, cursor basert. 
* Filtrering. Søk først, filtrer etter for å snevre inn. Paging mekanismen må fungere sammen med filtrering. Og ikke la brukeren ende opp med 0 resultater -> dårlig brukeropplevelse. 
* Sortering av datasettet, forskjellige typer. 
Ting å tenke på: 
* Ikke glemme brukervalg etter reload -> session storage, local storage. 
* Antallet som finnes for hver kategori. Så brukeren får en fin opplevelse og den vet hva den går inn til. 
 
 
### Extra Snacks:
* APK (Alkohol per krone) 
* Semantisk søk til den dynamiske søkemotoren.

## Skisser

### Produktside med anmeldelser

![Skisse av produktside med anmeldelser](./Produktside%20med%20anmeldelser.png)

### Søkeresultat

![Skisse av søkeresultatside](./S%C3%B8keresultat.png)


