# Backend – FootReservation

Six microservices **Node.js / Express / Mongoose**. Ils ne s'appellent jamais entre eux :
tout passe par des **événements** publiés dans **Redis Streams**.

```
backend/
├── commun/                    # code partagé par les services
│   ├── bus.js                 # publierEvenement() / ecouter() sur Redis Streams
│   ├── authentification.js    # jeton JWT : signer, authentifier, exigerRole
│   ├── mongo.js, erreurs.js, demarrage.js
├── services/
│   ├── service-utilisateurs/  # 8081
│   ├── service-terrains/      # 8082
│   ├── service-reservations/  # 8083
│   ├── service-paiements/     # 8084
│   ├── service-notifications/ # 8085
│   └── service-disponibilites/# 8086
└── scripts/tous.js            # lance les 6 services hors Docker
```

Chaque service possède **sa propre base MongoDB** (`footreservation_<service>`).
Chaque service a quatre fichiers : `index.js` (routes = commandes et requêtes), `modele.js`
(agrégats et réplicas Mongoose), et pour les plus riches `evenements.js` / `projection.js` (gestionnaires d'événements).

## Lancer

**Avec Docker (recommandé)** — depuis la racine du dépôt :
```bash
docker compose up --build        # application sur http://localhost:3000
```

**Sans Docker** (MongoDB et Redis doivent tourner en local) :
```bash
cd backend
cp .env.example .env             # puis exporter les variables ou lancer avec: node --env-file=.env scripts/tous.js
npm install
npm run tous                     # ou un seul service : npm run terrains
```

## Routes (après suppression du préfixe `/api/<service>` par le proxy)

| Service | Route | Commande / requête | Rôle |
|---|---|---|---|
| utilisateurs | `POST /inscription` | CreerUtilisateur | public |
| | `POST /connexion` | – (renvoie `{ jeton, utilisateur }`) | public |
| | `PATCH /:id/email` | ModifierEmailUtilisateur | soi-même |
| | `DELETE /:id` | SupprimerUtilisateur | soi-même |
| terrains | `GET /complexes` | – (complexes du gérant) | GERANT |
| | `POST /complexes` | CreerComplexe | GERANT |
| | `PUT /complexes/:id/horaires` | DefinirHorairesOuverture | GERANT |
| | `POST /complexes/:id/terrains` | AjouterTerrain | GERANT |
| | `PATCH /terrains/:id/tarif` | ModifierTarifTerrain | GERANT |
| | `POST /terrains/:id/desactivation` | DesactiverTerrain | GERANT |
| reservations | `POST /` | CreerReservation | JOUEUR |
| | `GET /`, `GET /:id` | – | JOUEUR |
| | `POST /:id/annulation` | AnnulerReservation | JOUEUR |
| paiements | `POST /` | PayerReservation | JOUEUR |
| disponibilites | `GET /creneaux-libres?ville&format&date&heureMin&heureMax` | RechercherCreneauxLibres | public |

`ConfirmerReservation`, `RembourserPaiement` et `EnvoyerNotification` sont des commandes **internes** :
elles sont déclenchées par des événements, pas par HTTP.

## Événements

| Événement | Émetteur | Récepteurs | Effet chez le récepteur |
|---|---|---|---|
| `UtilisateurCree` | utilisateurs | reservations, notifications | crée le réplica ; email de bienvenue |
| `UtilisateurEmailModifie` | utilisateurs | reservations, notifications | met à jour `email` du réplica |
| `TerrainCree` | terrains | reservations, disponibilites | crée le réplica ; génère les créneaux |
| `TerrainTarifModifie` | terrains | reservations, disponibilites | met à jour `tarifHoraire` / `tarif` |
| `TerrainDesactive` | terrains | reservations, disponibilites | `actif = false` ; créneaux libres → `INDISPONIBLE` |
| `ReservationCreee` | reservations | paiements | crée le réplica (montant attendu) |
| `PaiementReussi` | paiements | reservations | réservation → `CONFIRMEE` |
| `PaiementEchoue` | paiements | reservations | réservation → `ANNULEE` |
| `ReservationConfirmee` | reservations | notifications, disponibilites | email ; créneaux → `OCCUPE` |
| `ReservationAnnulee` | reservations | paiements, notifications, disponibilites | remboursement ; email ; créneaux → `LIBRE` |
| `PaiementRembourse` | paiements | – | trace du remboursement |
| `UtilisateurSupprime` | utilisateurs | – | – |

Enveloppe de chaque message : `{ idEvenement, type, emetteur, date, donnees }`.
Un flux Redis par type (`evenements:<Type>`), un **groupe de consommateurs par service**.

Écarts par rapport au README principal : `TerrainCree` transporte aussi `nomTerrain`, `nomComplexe`, `ville`, `surface`
(nécessaires à la projection des disponibilités) et `ReservationAnnulee` transporte `motif`.

## Comportements à connaître
- **Réplicas** : `service-reservations` réserve avec son réplica de terrain (tarif, `actif`) sans appeler `service-terrains`.
- **Saga** : `ReservationCreee` → `PayerReservation` → `PaiementReussi` → `ReservationConfirmee`.
  Sur échec du paiement, la réservation est annulée et le créneau est libéré.
- **Délai de paiement** : une réservation `EN_ATTENTE` est annulée au bout de `DELAI_PAIEMENT_MINUTES` (15 par défaut).
- **Double réservation** : refusée par un contrôle de chevauchement **et** par un index unique partiel MongoDB.
- **Paiement simulé** : tout réussit par défaut ; `TAUX_ECHEC_PAIEMENT=0.3` fait échouer 30 % des paiements (pratique pour la démo).
- **Emails simulés** : sans `SMTP_HOST`, ils sont affichés dans les logs de `service-notifications`.
- **Fiabilité des événements** : un événement est acquitté après traitement ; 3 essais, puis déplacé dans `evenements:echecs`.
  Les gestionnaires sont idempotents (réplicas en upsert, email dédoublonné par `idEvenement`).
- **Cache** : `GET /creneaux-libres` est mis en cache 30 s dans Redis, vidé à chaque changement de disponibilité.

## Limites connues (pistes d'amélioration)
- Écriture en base puis publication de l'événement : si le service s'arrête entre les deux, l'événement est perdu
  (solution : *outbox pattern*).
- Les horaires d'ouverture d'un complexe sont stockés mais le planning utilise `HEURE_OUVERTURE`/`HEURE_FERMETURE` (8h–23h).
- Un créneau n'apparaît « occupé » qu'une fois la réservation **confirmée** ; entre-temps, une deuxième personne
  qui tente le même créneau reçoit un message « créneau déjà réservé ».
- Pas de tests automatisés ni de limitation de débit.

## Scénario de test (curl, services lancés en local)
```bash
# 1. un gérant s'inscrit et se connecte
curl -s -X POST localhost:8081/inscription -H 'Content-Type: application/json' \
  -d '{"nom":"Martin","prenom":"Lea","email":"lea@mail.com","motDePasse":"motdepasse1","role":"GERANT"}'
JETON_G=$(curl -s -X POST localhost:8081/connexion -H 'Content-Type: application/json' \
  -d '{"email":"lea@mail.com","motDePasse":"motdepasse1"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).jeton')

# 2. il crée un complexe puis un terrain
ID_COMPLEXE=$(curl -s -X POST localhost:8082/complexes -H "Authorization: Bearer $JETON_G" -H 'Content-Type: application/json' \
  -d '{"nom":"Five Paris 15","adresse":"12 rue du Stade","ville":"Paris"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).idComplexe')
curl -s -X POST localhost:8082/complexes/$ID_COMPLEXE/terrains -H "Authorization: Bearer $JETON_G" -H 'Content-Type: application/json' \
  -d '{"nom":"Terrain 1","format":"FOOT_5","surface":"SYNTHETIQUE","tarifHoraire":50}'

# 3. recherche des créneaux libres (après quelques secondes, le temps de la projection)
curl -s "localhost:8086/creneaux-libres?ville=Paris&format=FOOT_5&date=$(date -d tomorrow +%F)&heureMin=19:00&heureMax=22:00"
```
