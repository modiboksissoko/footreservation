# ⚽ FootReservation

Application web de réservation de terrains de football, construite en **microservices** qui communiquent par **événements**.

Un joueur cherche un terrain libre près de chez lui, le réserve et le paie en ligne. Un gérant de complexe sportif publie ses terrains et gère ses tarifs.

## Ce que fait l'application

**Pour les joueurs**
- Rechercher des créneaux libres par ville, format de jeu (foot à 5, 7, 8, 11, futsal), date et plage horaire
- Réserver un terrain et le payer
- Suivre ses réservations et les annuler (remboursement automatique si la réservation était payée)
- Recevoir un email de bienvenue, de confirmation ou d'annulation

**Pour les gérants**
- Créer des complexes et y ajouter des terrains (format, surface, tarif horaire)
- Modifier un tarif ou désactiver un terrain

Les créneaux affichés sont calculés à partir des réservations réelles : un terrain réservé disparaît des résultats, et il réapparaît si la réservation est annulée.

## Technologies

| Domaine | Outils |
|---|---|
| Interface | React, Vite, React Router |
| Services | Node.js, Express |
| Base de données | MongoDB (via Mongoose), une base par service |
| Événements et cache | Redis (Streams et clés avec expiration) |
| Authentification | Jetons JWT, mots de passe hachés avec bcrypt |
| Emails | Nodemailer |
| Déploiement local | Docker et Docker Compose, Nginx pour servir le front |

## Architecture

Six services indépendants, chacun avec sa propre base MongoDB. Ils ne s'appellent jamais directement : tout passe par des événements publiés dans Redis.

```mermaid
flowchart LR
    W[Application React] --> U & T & R & P & D
    U[service-utilisateurs] -- UtilisateurCree --> R[service-reservations]
    U -- UtilisateurCree --> N[service-notifications]
    T[service-terrains] -- TerrainCree / TarifModifie / Desactive --> R
    T -- TerrainCree / TarifModifie / Desactive --> D[service-disponibilites]
    R -- ReservationCreee --> P[service-paiements]
    P -- PaiementReussi / PaiementEchoue --> R
    R -- ReservationConfirmee / Annulee --> N
    R -- ReservationConfirmee / Annulee --> D
    R -- ReservationAnnulee --> P
```

| Service | Rôle | Port |
|---|---|---|
| `service-utilisateurs` | Comptes, connexion, rôles joueur et gérant | 8081 |
| `service-terrains` | Complexes, terrains, tarifs | 8082 |
| `service-reservations` | Création, confirmation et annulation des réservations | 8083 |
| `service-paiements` | Paiement et remboursement | 8084 |
| `service-notifications` | Envoi des emails | 8085 |
| `service-disponibilites` | Recherche des créneaux libres | 8086 |

### Choix de conception

**Événements via Redis Streams.** Chaque type d'événement a son flux, et chaque service lit avec son propre groupe de consommateurs. Un événement est acquitté une fois traité, et un service arrêté rattrape à son retour ce qu'il a manqué. Après trois échecs, l'événement est déplacé dans un flux dédié pour ne pas bloquer le service.

**Données répliquées.** Le service de réservations garde une copie locale des terrains (tarif, statut actif) et des utilisateurs, mise à jour par événements. Il peut donc calculer un prix sans appeler le service des terrains, et continuer à fonctionner si celui-ci est arrêté.

**Réservation en saga.** La réservation passe par plusieurs services sans transaction globale :

1. Le joueur réserve : la réservation est créée `EN_ATTENTE` (`ReservationCreee`).
2. Il paie : `PaiementReussi` ou `PaiementEchoue`.
3. En cas de succès, la réservation devient `CONFIRMEE` et déclenche l'email et la mise à jour des créneaux.
4. En cas d'échec, ou si le paiement n'arrive pas sous 15 minutes, la réservation est annulée et le créneau est libéré.

**Projection pour la recherche.** `service-disponibilites` transforme les événements en une collection de créneaux d'une heure (terrain, date, heure, statut libre ou occupé), avec la ville et le format copiés dans chaque créneau. Une recherche est ainsi une simple lecture filtrée, sans jointure. Les résultats sont mis en cache 30 secondes dans Redis.

**Protection contre la double réservation.** Un contrôle de chevauchement dans le service, doublé d'un index unique partiel dans MongoDB, empêche deux réservations actives sur le même créneau.

## Structure du dépôt

```
footreservation/
├── frontend/             # Application React
├── backend/
│   ├── commun/           # Bus d'événements, authentification, accès Mongo
│   ├── services/         # Les 6 services
│   └── scripts/          # Lancement local et données de démonstration
└── docker-compose.yml
```

## Démarrage rapide

Prérequis : Docker.

```bash
docker compose up --build
```

L'application est disponible sur http://localhost:3000.

Pour remplir l'application de comptes, de complexes, de terrains et de réservations de démonstration (services lancés) :

```bash
cd backend
node scripts/donnees-demo.js
```

## Limites actuelles

- Le paiement est simulé : aucun prestataire réel n'est branché.
- Sans configuration SMTP, les emails s'affichent dans les logs au lieu d'être envoyés.
- Si un service s'arrête entre l'écriture en base et la publication d'un événement, celui-ci est perdu (piste : *outbox pattern*).
- Pas encore de tests automatisés.

## Équipe

Ricardo ESTEVES DIAS · Modibo Khane SISSOKO · Achraf MIKIDADI · Joris BRUSA
