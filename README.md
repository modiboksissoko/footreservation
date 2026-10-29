# FootReservation

Application web de réservation de terrains de football.

**Équipe :** Ricardo ESTEVES DIAS, Modibo Khane SISSOKO, Achraf MIKIDADI, Joris BRUSA

## 1. Le projet

Un joueur cherche un terrain libre (ville, format, date, heure), le réserve et le paie.
Un gérant de complexe ajoute ses terrains et gère ses tarifs.

**Technologies :** React, Node.js, Express, MongoDB (Mongoose), Redis.

Chaque service a sa propre base MongoDB. Les services communiquent par événements via Redis (Redis Streams).

## 2. Services et commandes

| Service | Rôle |
|---|---|
| service-utilisateurs | comptes joueurs et gérants |
| service-terrains | complexes, terrains, tarifs |
| service-reservations | réservations |
| service-paiements | paiements et remboursements |
| service-notifications | emails |
| service-disponibilites | recherche des créneaux libres |

```json
{
  "service-utilisateurs": ["CreerUtilisateur", "ModifierEmailUtilisateur"],
  "service-terrains": ["CreerComplexe", "AjouterTerrain", "ModifierTarifTerrain", "DesactiverTerrain"],
  "service-reservations": ["CreerReservation", "ConfirmerReservation", "AnnulerReservation"],
  "service-paiements": ["PayerReservation", "RembourserPaiement"],
  "service-notifications": ["EnvoyerNotification"]
}
```

Exemple de commande :
```json
{
  "commande": "CreerReservation",
  "donnees": { "idTerrain": "t-1", "date": "2026-11-05", "heureDebut": "19:00", "dureeMinutes": 60 }
}
```

## 3. Agrégats

```json
{
  "Utilisateur": { "idUtilisateur": "", "nom": "", "prenom": "", "email": "", "role": "JOUEUR | GERANT" },
  "Complexe": {
    "idComplexe": "", "nom": "", "ville": "", "idGerant": "",
    "terrains": [ { "idTerrain": "", "nom": "", "format": "FOOT_5", "tarifHoraire": 50, "actif": true } ]
  },
  "Reservation": {
    "idReservation": "", "idUtilisateur": "", "idTerrain": "", "date": "", "heureDebut": "",
    "dureeMinutes": 60, "montantTotal": 50, "statut": "EN_ATTENTE | CONFIRMEE | ANNULEE"
  },
  "Paiement": { "idPaiement": "", "idReservation": "", "montant": 50, "statut": "REUSSI | ECHOUE | REMBOURSE" },
  "Notification": { "idNotification": "", "emailDestinataire": "", "type": "CONFIRMATION | ANNULATION | BIENVENUE" }
}
```

## 4. Événements et réplicas

`service-reservations` garde une copie des terrains et des utilisateurs, pour ne pas appeler les autres services à chaque réservation.

```json
{
  "TerrainReplique": { "idTerrain": "", "format": "", "tarifHoraire": 50, "actif": true },
  "UtilisateurReplique": { "idUtilisateur": "", "nom": "", "email": "" }
}
```

Un événement indique : l'émetteur, le récepteur, la donnée modifiée et sa nouvelle valeur.

**Création du réplica**
```json
{
  "evenement": "TerrainCree",
  "emetteur": "service-terrains",
  "recepteurs": ["service-reservations", "service-disponibilites"],
  "nouvelleValeur": { "idTerrain": "t-1", "format": "FOOT_5", "tarifHoraire": 50, "actif": true }
}
```

**Mise à jour du réplica**
```json
{
  "evenement": "TerrainTarifModifie",
  "emetteur": "service-terrains",
  "recepteurs": ["service-reservations", "service-disponibilites"],
  "donneeModifiee": "tarifHoraire",
  "nouvelleValeur": { "idTerrain": "t-1", "tarifHoraire": 55 }
}
```

**Autres événements**

| Événement | Émetteur | Récepteurs |
|---|---|---|
| UtilisateurCree | service-utilisateurs | service-reservations, service-notifications |
| UtilisateurEmailModifie | service-utilisateurs | service-reservations, service-notifications |
| TerrainDesactive | service-terrains | service-reservations, service-disponibilites |
| ReservationCreee | service-reservations | service-paiements |
| PaiementReussi / PaiementEchoue | service-paiements | service-reservations |
| ReservationConfirmee | service-reservations | service-notifications, service-disponibilites |
| ReservationAnnulee | service-reservations | service-paiements, service-notifications, service-disponibilites |

**Déroulement d'une réservation :** `CreerReservation` → `ReservationCreee` → `PayerReservation` → `PaiementReussi` → réservation confirmée → `ReservationConfirmee` → email au joueur.
Si le paiement échoue, la réservation est annulée et le créneau redevient libre.

## 5. Étape 5

_À compléter._

## 6. Projection : service-disponibilites

Ce service répond à la question : « quels terrains de foot à 5 sont libres demain soir à Paris ? »
Il reçoit les événements des terrains et des réservations, et en fait une liste de créneaux d'une heure.

```json
{
  "CreneauDisponible": {
    "idTerrain": "", "nomTerrain": "", "nomComplexe": "", "ville": "Paris", "format": "FOOT_5",
    "date": "2026-11-05", "heureDebut": "19:00", "heureFin": "20:00", "tarif": 50,
    "statut": "LIBRE | OCCUPE | INDISPONIBLE"
  }
}
```

- `TerrainCree` → création des créneaux (LIBRE)
- `ReservationConfirmee` → créneau OCCUPE
- `ReservationAnnulee` → créneau LIBRE
- `TerrainDesactive` → créneaux INDISPONIBLE

**Requête :**
```
GET /creneaux-libres?ville=Paris&format=FOOT_5&date=2026-11-05&heureMin=19:00&heureMax=22:00
```
Les résultats sont gardés 30 secondes dans Redis.

## 7. Lancer le projet

```bash
docker compose up --build
```
L'application est disponible sur http://localhost:3000.

Structure du dépôt : `frontend/` (React), `backend/` (les 6 services), `docker-compose.yml`.

## 8. Répartition

| Membre | Parties |
|---|---|
| Ricardo ESTEVES DIAS | service-utilisateurs, service-notifications |
| Modibo Khane SISSOKO | service-terrains, pages gérant |
| Achraf MIKIDADI | service-reservations, service-paiements |
| Joris BRUSA | service-disponibilites, recherche, docker-compose |
