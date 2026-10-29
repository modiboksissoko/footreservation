# Frontend – FootReservation (React + Vite)

## Lancer
```bash
npm install
npm run dev      # http://localhost:3000
```
Le proxy de `vite.config.js` redirige `/api/<service>/...` vers chaque service Express
(8081 utilisateurs, 8082 terrains, 8083 reservations, 8084 paiements, 8085 notifications, 8086 disponibilites).

## Pages
| Route | Rôle | Commande / requête appelée |
|---|---|---|
| `/` | tous | `RechercherCreneauxLibres` puis `CreerReservation` |
| `/inscription` | tous | `CreerUtilisateur` |
| `/connexion` | tous | connexion |
| `/paiement/:idReservation` | JOUEUR | `PayerReservation`, puis suivi du statut (saga) |
| `/mes-reservations` | JOUEUR | liste, `AnnulerReservation` |
| `/gerant` | GERANT | `CreerComplexe`, `AjouterTerrain`, `ModifierTarifTerrain`, `DesactiverTerrain` |

## Endpoints attendus côté back (à implémenter avec Express)
| Méthode | Chemin (après proxy) | Service |
|---|---|---|
| POST | `/inscription` → `{ ... }` | service-utilisateurs |
| POST | `/connexion` → `{ jeton, utilisateur }` | service-utilisateurs |
| GET | `/creneaux-libres?ville&format&date&heureMin&heureMax` → liste de créneaux (voir ci-dessous) | service-disponibilites |
| POST | `/` → `{ idReservation, ... }` | service-reservations |
| GET | `/:idReservation`, `/?idUtilisateur=` | service-reservations |
| POST | `/:idReservation/annulation` | service-reservations |
| POST | `/` (paiement) | service-paiements |
| GET / POST | `/complexes`, `/complexes/:id/terrains`, `PATCH /terrains/:id/tarif`, `POST /terrains/:id/desactivation` | service-terrains |

Un créneau renvoyé par `service-disponibilites` doit contenir : `idCreneau`, `idTerrain`, `heureDebut`, `tarif`
et, pour l'affichage, `nomTerrain`, `nomComplexe`, `format` (à ajouter dans l'agrégat `CreneauDisponible`).

Une réservation renvoyée par `service-reservations` : `idReservation`, `date`, `heureDebut`, `dureeMinutes`,
`montantTotal`, `statut` (`EN_ATTENTE | CONFIRMEE | ANNULEE`).

## Point d'architecture important
La confirmation d'une réservation est **asynchrone** : après `PayerReservation`, le front interroge
`GET /api/reservations/:id` toutes les 2 s jusqu'à ce que le statut passe de `EN_ATTENTE` à `CONFIRMEE`
(ou `ANNULEE` si `PaiementEchoue`).
