# ⚽ FootReservation – Réservation de terrains de football

> Application web en **microservices** pilotés par **événements** : recherche, réservation et paiement de terrains de foot.
>
> **Équipe**
> - Ricardo ESTEVES DIAS
> - Modibo Khane SISSOKO
> - Achraf MIKIDADI
> - Joris BRUSA
>
> **Enseignant invité sur le dépôt :** `charroux`

---

## 1. Présentation

**FootReservation** permet à des **joueurs** de rechercher, réserver et payer un terrain de football
(foot à 5, 7, 8, 11, futsal) dans des complexes sportifs. Des **gérants** déclarent leurs complexes, leurs terrains et leurs tarifs.

### Cas d'usage
- Un **gérant** crée un complexe, ajoute des terrains, modifie un tarif, désactive un terrain.
- Un **joueur** crée un compte, cherche un terrain libre (ville, format, date, plage horaire), réserve, paie.
- Le joueur reçoit un **email** de confirmation ; il peut annuler (remboursement automatique s'il a payé).

### Stack technique

| Élément | Choix |
|---|---|
| Front-end | **React** (Vite, React Router) |
| Back-end (chaque service) | **Node.js + Express** |
| Base de données | **MongoDB** avec **Mongoose** (une base par service) |
| Bus d'événements et cache | **Redis** (Redis Streams pour les événements, cache des recherches) |
| Authentification | Jeton **JWT** (vérifié localement par chaque service) |
| Conteneurs | Docker + docker compose |

### Principes d'architecture
- **Une base MongoDB par service** : aucune jointure entre services.
- Les services **ne s'appellent jamais entre eux** : ils échangent uniquement des **événements** via Redis Streams.
- Chaque service garde une **réplique** des données dont il a besoin → **autonomie** (et disponibilité si un autre service est arrêté).
- `service-disponibilites` est une **projection** : un modèle de lecture optimisé pour la recherche de créneaux.

```mermaid
flowchart LR
    W[Application React] --> U & T & R & P & D
    U[service-utilisateurs] -- UtilisateurCree / UtilisateurEmailModifie --> R[service-reservations]
    U -- UtilisateurCree / UtilisateurEmailModifie --> N[service-notifications]
    T[service-terrains] -- TerrainCree / TerrainTarifModifie / TerrainDesactive --> R
    T -- TerrainCree / TerrainTarifModifie / TerrainDesactive --> D[service-disponibilites]
    R -- ReservationCreee --> P[service-paiements]
    P -- PaiementReussi / PaiementEchoue --> R
    R -- ReservationConfirmee --> N
    R -- ReservationConfirmee / ReservationAnnulee --> D
    R -- ReservationAnnulee --> N
    R -- ReservationAnnulee --> P
```

---

## 2. Services et commandes

Une **commande** est une demande de traitement adressée à un service.

| Service | Port | Responsabilité |
|---|---|---|
| `service-utilisateurs` | 8081 | Comptes des joueurs et des gérants, connexion |
| `service-terrains` | 8082 | Complexes, terrains, horaires, tarifs |
| `service-reservations` | 8083 | Cycle de vie des réservations |
| `service-paiements` | 8084 | Paiement et remboursement |
| `service-notifications` | 8085 | Envoi d'emails |
| `service-disponibilites` | 8086 | Recherche des créneaux libres (projection) |

### 2.1 service-utilisateurs
```json
{
  "service": "service-utilisateurs",
  "commandes": [
    { "nom": "CreerUtilisateur", "route": "POST /inscription",
      "donnees": { "nom": "string", "prenom": "string", "email": "string", "motDePasse": "string", "role": "JOUEUR | GERANT" } },
    { "nom": "ModifierEmailUtilisateur", "route": "PATCH /:idUtilisateur/email",
      "donnees": { "idUtilisateur": "uuid", "nouvelEmail": "string" } },
    { "nom": "SupprimerUtilisateur", "route": "DELETE /:idUtilisateur",
      "donnees": { "idUtilisateur": "uuid" } }
  ]
}
```
Route supplémentaire : `POST /connexion` → `{ jeton, utilisateur }`.

### 2.2 service-terrains
```json
{
  "service": "service-terrains",
  "commandes": [
    { "nom": "CreerComplexe", "route": "POST /complexes",
      "donnees": { "nom": "string", "adresse": "string", "ville": "string", "idGerant": "uuid (pris dans le jeton)" } },
    { "nom": "AjouterTerrain", "route": "POST /complexes/:idComplexe/terrains",
      "donnees": { "nom": "string", "format": "FOOT_5 | FOOT_7 | FOOT_8 | FOOT_11 | FUTSAL", "surface": "SYNTHETIQUE | GAZON_NATUREL | SALLE", "tarifHoraire": "number" } },
    { "nom": "ModifierTarifTerrain", "route": "PATCH /terrains/:idTerrain/tarif",
      "donnees": { "nouveauTarifHoraire": "number" } },
    { "nom": "DefinirHorairesOuverture", "route": "PUT /complexes/:idComplexe/horaires",
      "donnees": { "jour": "LUNDI..DIMANCHE", "ouverture": "HH:mm", "fermeture": "HH:mm" } },
    { "nom": "DesactiverTerrain", "route": "POST /terrains/:idTerrain/desactivation",
      "donnees": { "idTerrain": "uuid" } }
  ]
}
```
Route supplémentaire : `GET /complexes` (complexes du gérant connecté).

### 2.3 service-reservations
```json
{
  "service": "service-reservations",
  "commandes": [
    { "nom": "CreerReservation", "route": "POST /",
      "donnees": { "idTerrain": "uuid", "date": "AAAA-MM-JJ", "heureDebut": "HH:00", "dureeMinutes": "60 | 120 | 180" } },
    { "nom": "ConfirmerReservation", "route": "interne (déclenchée par PaiementReussi)",
      "donnees": { "idReservation": "uuid" } },
    { "nom": "AnnulerReservation", "route": "POST /:idReservation/annulation",
      "donnees": { "motif": "string" } }
  ]
}
```
Routes de lecture : `GET /` (réservations du joueur connecté), `GET /:idReservation`.
L'`idUtilisateur` est toujours pris dans le jeton, jamais dans le corps de la requête.

### 2.4 service-paiements
```json
{
  "service": "service-paiements",
  "commandes": [
    { "nom": "PayerReservation", "route": "POST /",
      "donnees": { "idReservation": "uuid", "montant": "number", "moyenPaiement": "CARTE | PAYPAL" } },
    { "nom": "RembourserPaiement", "route": "interne (déclenchée par ReservationAnnulee)",
      "donnees": { "idPaiement": "uuid", "montant": "number" } }
  ]
}
```

### 2.5 service-notifications
```json
{
  "service": "service-notifications",
  "commandes": [
    { "nom": "EnvoyerNotification", "route": "interne (déclenchée par des événements)",
      "donnees": { "emailDestinataire": "string", "type": "CONFIRMATION | ANNULATION | BIENVENUE", "message": "string" } }
  ]
}
```

### 2.6 service-disponibilites
Aucune commande reçue par HTTP : le service est alimenté **uniquement par des événements** (étape 6).
Il expose une requête : `GET /creneaux-libres` (voir 6.4).

---

## 3. Agrégats des services

### 3.1 service-utilisateurs – `Utilisateur`
```json
{
  "agregat": "Utilisateur",
  "service": "service-utilisateurs",
  "champs": {
    "idUtilisateur": "uuid",
    "nom": "string",
    "prenom": "string",
    "email": "string (unique)",
    "motDePasseHache": "string (jamais renvoyé par l'API)",
    "role": "JOUEUR | GERANT",
    "dateCreation": "datetime"
  }
}
```

### 3.2 service-terrains – `Complexe` (contient des `Terrain`)
```json
{
  "agregat": "Complexe",
  "service": "service-terrains",
  "champs": {
    "idComplexe": "uuid",
    "nom": "string",
    "adresse": "string",
    "ville": "string",
    "idGerant": "uuid",
    "horaires": [ { "jour": "LUNDI", "ouverture": "08:00", "fermeture": "23:00" } ],
    "terrains": [
      {
        "idTerrain": "uuid",
        "nom": "string",
        "format": "FOOT_5 | FOOT_7 | FOOT_8 | FOOT_11 | FUTSAL",
        "surface": "SYNTHETIQUE | GAZON_NATUREL | SALLE",
        "tarifHoraire": "number",
        "actif": "boolean"
      }
    ]
  }
}
```

### 3.3 service-reservations – `Reservation`
```json
{
  "agregat": "Reservation",
  "service": "service-reservations",
  "champs": {
    "idReservation": "uuid",
    "idUtilisateur": "uuid",
    "idTerrain": "uuid",
    "date": "AAAA-MM-JJ",
    "heureDebut": "HH:00",
    "dureeMinutes": "integer",
    "montantTotal": "number",
    "statut": "EN_ATTENTE | CONFIRMEE | ANNULEE",
    "motifAnnulation": "string",
    "dateCreation": "datetime"
  }
}
```

### 3.4 service-paiements – `Paiement`
```json
{
  "agregat": "Paiement",
  "service": "service-paiements",
  "champs": {
    "idPaiement": "uuid",
    "idReservation": "uuid",
    "montant": "number",
    "moyenPaiement": "CARTE | PAYPAL",
    "statut": "REUSSI | ECHOUE | REMBOURSE",
    "datePaiement": "datetime"
  }
}
```

### 3.5 service-notifications – `Notification`
```json
{
  "agregat": "Notification",
  "service": "service-notifications",
  "champs": {
    "idNotification": "uuid",
    "idEvenement": "uuid (évite d'envoyer deux fois le même email)",
    "emailDestinataire": "string",
    "type": "CONFIRMATION | ANNULATION | BIENVENUE",
    "message": "string",
    "dateEnvoi": "datetime",
    "statut": "ENVOYEE | ECHEC"
  }
}
```

---

## 4. Découplage des services : événements et réplicas

`service-reservations` n'appelle jamais `service-terrains` ni `service-utilisateurs` : il utilise **ses copies locales**.

### 4.1 Réplicas

| Réplica | Service | Source | Champs répliqués |
|---|---|---|---|
| `TerrainReplique` | service-reservations | service-terrains | `idTerrain`, `idComplexe`, `format`, `tarifHoraire`, `actif`, `nomTerrain`, `nomComplexe` |
| `UtilisateurReplique` | service-reservations | service-utilisateurs | `idUtilisateur`, `nom`, `email` |
| `ReservationReplique` | service-paiements | service-reservations | `idReservation`, `idUtilisateur`, `montantTotal`, `statut` |
| `UtilisateurReplique` | service-notifications | service-utilisateurs | `idUtilisateur`, `prenom`, `email` |

```json
{
  "agregat": "TerrainReplique",
  "service": "service-reservations",
  "source": "service-terrains.Complexe.terrains",
  "champs": {
    "idTerrain": "uuid",
    "idComplexe": "uuid",
    "format": "string",
    "tarifHoraire": "number",
    "actif": "boolean",
    "nomTerrain": "string",
    "nomComplexe": "string"
  }
}
```

> Seules les données **utiles** sont répliquées (jamais le mot de passe, par exemple).

### 4.2 Format d'un événement

Un événement contient : le **service émetteur**, les **services récepteurs**, la **donnée modifiée** et sa **nouvelle valeur**.

```json
{
  "evenement": "TerrainTarifModifie",
  "emetteur": "service-terrains",
  "recepteurs": ["service-reservations", "service-disponibilites"],
  "agregat": "TerrainReplique",
  "donneeModifiee": "tarifHoraire",
  "nouvelleValeur": { "idTerrain": "t-123", "tarifHoraire": 55.0 }
}
```

Message réellement publié sur Redis (enveloppe commune) :
```json
{
  "idEvenement": "uuid",
  "type": "TerrainTarifModifie",
  "emetteur": "service-terrains",
  "date": "2026-11-05T10:30:00Z",
  "donnees": { "idTerrain": "t-123", "tarifHoraire": 55.0 }
}
```

### 4.3 Catalogue des événements

**Création d'un réplica**

| Événement | Émetteur | Récepteurs | Données (nouvelle valeur) |
|---|---|---|---|
| `TerrainCree` | service-terrains | service-reservations, service-disponibilites | `idTerrain`, `idComplexe`, `format`, `tarifHoraire`, `actif`, `nomTerrain`, `nomComplexe`, `ville`, `surface` |
| `UtilisateurCree` | service-utilisateurs | service-reservations, service-notifications | `idUtilisateur`, `nom`, `prenom`, `email`, `role` |
| `ReservationCreee` | service-reservations | service-paiements | `idReservation`, `idUtilisateur`, `montantTotal` |

**Mise à jour d'un réplica**

| Événement | Émetteur | Récepteurs | Donnée modifiée → nouvelle valeur |
|---|---|---|---|
| `TerrainTarifModifie` | service-terrains | service-reservations, service-disponibilites | `tarifHoraire` → `{ idTerrain, tarifHoraire }` |
| `TerrainDesactive` | service-terrains | service-reservations, service-disponibilites | `actif` → `{ idTerrain, actif: false }` |
| `UtilisateurEmailModifie` | service-utilisateurs | service-reservations, service-notifications | `email` → `{ idUtilisateur, email }` |

**Cycle de réservation (saga)**

| Événement | Émetteur | Récepteurs | Données |
|---|---|---|---|
| `PaiementReussi` | service-paiements | service-reservations | `idReservation`, `idPaiement`, `montant`, `statut: REUSSI` |
| `PaiementEchoue` | service-paiements | service-reservations | `idReservation`, `idPaiement`, `montant`, `statut: ECHOUE` |
| `ReservationConfirmee` | service-reservations | service-notifications, service-disponibilites | `idReservation`, `idUtilisateur`, `idTerrain`, `nomTerrain`, `nomComplexe`, `date`, `heureDebut`, `dureeMinutes`, `montantTotal` |
| `ReservationAnnulee` | service-reservations | service-paiements, service-notifications, service-disponibilites | `idReservation`, `idUtilisateur`, `idTerrain`, `date`, `heureDebut`, `dureeMinutes`, `montantTotal`, `motif` |
| `PaiementRembourse` | service-paiements | – (trace) | `idReservation`, `idPaiement`, `montant` |
| `UtilisateurSupprime` | service-utilisateurs | – (trace) | `idUtilisateur` |

### 4.4 Scénario nominal (saga chorégraphiée)

```mermaid
sequenceDiagram
    participant J as Joueur
    participant R as service-reservations
    participant P as service-paiements
    participant N as service-notifications
    participant D as service-disponibilites
    J->>R: CreerReservation
    R-->>P: ReservationCreee
    J->>P: PayerReservation
    P-->>R: PaiementReussi
    R->>R: statut = CONFIRMEE
    R-->>N: ReservationConfirmee
    R-->>D: ReservationConfirmee
    N->>J: Email de confirmation
```

**Cas particuliers**
- **Paiement refusé** : `PaiementEchoue` → réservation `ANNULEE` → `ReservationAnnulee` → le créneau redevient libre.
- **Paiement non reçu** sous 15 minutes : la réservation est annulée automatiquement.
- **Annulation après paiement** : `ReservationAnnulee` → `service-paiements` rembourse (`PaiementRembourse`).
- **Double réservation** : refusée par un contrôle de chevauchement et par un index unique MongoDB.

### 4.5 Mise en œuvre avec Redis Streams
- Un flux par type d'événement : `evenements:<TypeEvenement>`.
- Un **groupe de consommateurs par service** : chaque service reçoit chaque événement une fois.
- Un événement est **acquitté après traitement** ; les événements publiés pendant qu'un service est arrêté sont rattrapés à son redémarrage.
- Après 3 essais infructueux, un événement est déplacé dans le flux `evenements:echecs`.
- Les gestionnaires sont **idempotents** (réplicas en `upsert`, email dédoublonné par `idEvenement`).

---

## 5. Étape 5
_À compléter selon la consigne de l'enseignant (non précisée dans l'énoncé)._

---

## 6. Projection vers un nouveau service

### Objectif
`service-disponibilites` répond à : **« Quels terrains de foot à 5 sont libres demain entre 19h et 22h à Paris ? »**
Les données sont **transformées** à partir des événements pour rendre cette requête rapide, sans jointure.

### 6.1 Événements consommés
`TerrainCree`, `TerrainTarifModifie`, `TerrainDesactive`, `ReservationConfirmee`, `ReservationAnnulee`.

### 6.2 Transformation
- `TerrainCree` → génération de créneaux d'**une heure** (de 8h à 23h, sur 30 jours), statut `LIBRE`. La `ville`, le nom du complexe et le format sont **copiés dans chaque créneau**.
- `ReservationConfirmee` → les créneaux couverts par la réservation passent à `OCCUPE`.
- `ReservationAnnulee` → ils repassent à `LIBRE`.
- `TerrainDesactive` → les créneaux libres passent à `INDISPONIBLE`.
- `TerrainTarifModifie` → le `tarif` des créneaux futurs est mis à jour.

### 6.3 Agrégat projeté
```json
{
  "agregat": "CreneauDisponible",
  "service": "service-disponibilites",
  "construitAPartirDe": ["TerrainCree", "TerrainTarifModifie", "TerrainDesactive", "ReservationConfirmee", "ReservationAnnulee"],
  "champs": {
    "idCreneau": "uuid",
    "idTerrain": "uuid",
    "idComplexe": "uuid",
    "nomTerrain": "string",
    "nomComplexe": "string",
    "ville": "string",
    "format": "string",
    "date": "AAAA-MM-JJ",
    "heureDebut": "HH:mm",
    "heureFin": "HH:mm",
    "tarif": "number",
    "statut": "LIBRE | OCCUPE | INDISPONIBLE"
  }
}
```

Exemple :
```json
{
  "idCreneau": "k-9001",
  "idTerrain": "t-123",
  "idComplexe": "c-12",
  "nomTerrain": "Terrain 1",
  "nomComplexe": "Five Paris 15",
  "ville": "Paris",
  "format": "FOOT_5",
  "date": "2026-11-05",
  "heureDebut": "19:00",
  "heureFin": "20:00",
  "tarif": 50.0,
  "statut": "LIBRE"
}
```

### 6.4 Requête
```json
{
  "requete": "RechercherCreneauxLibres",
  "service": "service-disponibilites",
  "point_acces": "GET /creneaux-libres?ville=Paris&format=FOOT_5&date=2026-11-05&heureMin=19:00&heureMax=22:00",
  "filtre": {
    "ville": "Paris",
    "format": "FOOT_5",
    "date": "2026-11-05",
    "heureDebut": { "$gte": "19:00", "$lt": "22:00" },
    "statut": "LIBRE"
  },
  "reponse": [
    { "idTerrain": "t-123", "nomTerrain": "Terrain 1", "nomComplexe": "Five Paris 15", "heureDebut": "19:00", "tarif": 50.0 }
  ]
}
```
Les réponses sont mises en **cache dans Redis** pendant 30 secondes, et le cache est vidé à chaque changement de disponibilité.

---

## 7. Front-end (React)

| Route | Rôle | Commande ou requête appelée |
|---|---|---|
| `/` | tous | `RechercherCreneauxLibres`, puis `CreerReservation` |
| `/inscription`, `/connexion` | tous | `CreerUtilisateur`, connexion |
| `/paiement/:idReservation` | JOUEUR | `PayerReservation`, puis suivi du statut |
| `/mes-reservations` | JOUEUR | liste, `AnnulerReservation` |
| `/gerant` | GERANT | `CreerComplexe`, `AjouterTerrain`, `ModifierTarifTerrain`, `DesactiverTerrain` |

La confirmation d'une réservation étant **asynchrone** (saga), la page de paiement interroge la réservation toutes les 2 secondes
jusqu'à ce que son statut passe de `EN_ATTENTE` à `CONFIRMEE` (ou `ANNULEE`).

---

## 8. Structure du dépôt

```
footreservation/
├── frontend/                   # React + Vite (Dockerfile, nginx.conf)
├── backend/
│   ├── commun/                 # bus Redis Streams, authentification JWT, connexion Mongo, gestion d'erreurs
│   ├── services/
│   │   ├── service-utilisateurs/
│   │   ├── service-terrains/
│   │   ├── service-reservations/
│   │   ├── service-paiements/
│   │   ├── service-notifications/
│   │   └── service-disponibilites/
│   ├── scripts/tous.js         # lance les 6 services hors Docker
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## 9. Lancer le projet

**Avec Docker (recommandé)**
```bash
git clone <url-du-depot>
cd footreservation
docker compose up --build
```
Application : http://localhost:3000

**Sans Docker** (MongoDB et Redis lancés en local)
```bash
cd backend && npm install && npm run tous     # les 6 services
cd frontend && npm install && npm run dev     # http://localhost:3000
```

| Composant | Port |
|---|---|
| frontend | 3000 |
| service-utilisateurs | 8081 |
| service-terrains | 8082 |
| service-reservations | 8083 |
| service-paiements | 8084 |
| service-notifications | 8085 |
| service-disponibilites | 8086 |
| Redis | 6379 |
| MongoDB | 27017 |

### Variables d'environnement utiles
| Variable | Rôle | Défaut |
|---|---|---|
| `JWT_SECRET` | secret de signature des jetons | valeur de développement |
| `TAUX_ECHEC_PAIEMENT` | part de paiements simulés qui échouent (0 à 1) | 0 |
| `DELAI_PAIEMENT_MINUTES` | délai avant annulation d'une réservation impayée | 15 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_UTILISATEUR`, `SMTP_MOT_DE_PASSE` | envoi réel des emails (sinon affichés dans les logs) | vide |
| `HEURE_OUVERTURE`, `HEURE_FERMETURE`, `JOURS_PLANNING` | planning généré par service-disponibilites | 8, 23, 30 |

## 10. Limites connues
- Le **paiement est simulé** (aucun prestataire réel).
- Écriture en base puis publication de l'événement : si un service s'arrête entre les deux, l'événement est perdu (piste : *outbox pattern*).
- Les horaires d'ouverture d'un complexe sont enregistrés mais le planning utilise 8h–23h pour tous.
- Un créneau n'apparaît « occupé » qu'une fois la réservation **confirmée**.
- Pas encore de tests automatisés.

## 11. Organisation de l'équipe

| Membre | Responsabilités proposées |
|---|---|
| Ricardo ESTEVES DIAS | service-utilisateurs, service-notifications |
| Modibo Khane SISSOKO | service-terrains, frontend (pages gérant) |
| Achraf MIKIDADI | service-reservations, service-paiements |
| Joris BRUSA | service-disponibilites, frontend (recherche et réservation), Redis / docker-compose |

_(répartition à ajuster entre vous)_

## 12. Avancement

- [x] Étape 1 – Initialisation (équipe, dépôt, invitation `charroux`, README)
- [x] Étape 2 – Services et commandes
- [x] Étape 3 – Agrégats
- [x] Étape 4 – Événements et réplicas
- [ ] Étape 5 – _à préciser_
- [x] Étape 6 – Projection (`service-disponibilites`)
