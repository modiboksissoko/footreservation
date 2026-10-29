import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

// Agrégat Reservation
const reservation = creerSchema({
  idReservation: { type: String, default: nouvelIdentifiant, unique: true },
  idUtilisateur: { type: String, required: true, index: true },
  idTerrain: { type: String, required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  heureDebut: { type: String, required: true, match: /^\d{2}:00$/ },
  dureeMinutes: { type: Number, required: true },
  montantTotal: { type: Number, required: true },
  statut: { type: String, enum: ["EN_ATTENTE", "CONFIRMEE", "ANNULEE"], default: "EN_ATTENTE" },
  motifAnnulation: String,
  dateCreation: { type: Date, default: Date.now },
});

// Garde-fou contre deux réservations simultanées sur le même créneau
reservation.index(
  { idTerrain: 1, date: 1, heureDebut: 1 },
  { unique: true, partialFilterExpression: { statut: { $in: ["EN_ATTENTE", "CONFIRMEE"] } } }
);

export const Reservation = mongoose.model("Reservation", reservation);

// Réplica de service-terrains (créé par TerrainCree, mis à jour par TerrainTarifModifie / TerrainDesactive)
export const TerrainReplique = mongoose.model(
  "TerrainReplique",
  creerSchema({
    idTerrain: { type: String, required: true, unique: true },
    idComplexe: String,
    format: String,
    tarifHoraire: { type: Number, required: true },
    actif: { type: Boolean, default: true },
    nomTerrain: String,
    nomComplexe: String,
  })
);

// Réplica de service-utilisateurs (créé par UtilisateurCree, mis à jour par UtilisateurEmailModifie)
export const UtilisateurReplique = mongoose.model(
  "UtilisateurReplique",
  creerSchema({
    idUtilisateur: { type: String, required: true, unique: true },
    nom: String,
    email: String,
  })
);
