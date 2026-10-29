import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

// Agrégat projeté CreneauDisponible : une ligne = un terrain, un jour, une heure
const creneau = creerSchema({
  idCreneau: { type: String, default: nouvelIdentifiant, unique: true },
  idTerrain: { type: String, required: true },
  idComplexe: String,
  nomTerrain: String,
  nomComplexe: String,
  ville: String,
  format: String,
  date: { type: String, required: true },
  heureDebut: { type: String, required: true },
  heureFin: String,
  tarif: Number,
  statut: { type: String, enum: ["LIBRE", "OCCUPE", "INDISPONIBLE"], default: "LIBRE" },
});
creneau.index({ idTerrain: 1, date: 1, heureDebut: 1 }, { unique: true });
creneau.index({ ville: 1, format: 1, date: 1, statut: 1, heureDebut: 1 }); // index de la requête de recherche

export const Creneau = mongoose.model("Creneau", creneau);

// Terrains connus du service (alimentés par TerrainCree), utilisés pour prolonger le planning chaque jour
export const TerrainProjete = mongoose.model(
  "TerrainProjete",
  creerSchema({
    idTerrain: { type: String, required: true, unique: true },
    idComplexe: String,
    nomTerrain: String,
    nomComplexe: String,
    ville: String,
    format: String,
    tarif: Number,
    actif: { type: Boolean, default: true },
  })
);
