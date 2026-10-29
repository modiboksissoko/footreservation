import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

export const FORMATS = ["FOOT_5", "FOOT_7", "FOOT_8", "FOOT_11", "FUTSAL"];
export const SURFACES = ["SYNTHETIQUE", "GAZON_NATUREL", "SALLE"];
export const JOURS = ["LUNDI", "MARDI", "MERCREDI", "JEUDI", "VENDREDI", "SAMEDI", "DIMANCHE"];

const terrain = {
  idTerrain: { type: String, default: nouvelIdentifiant },
  nom: { type: String, required: [true, "Le nom du terrain est obligatoire."], trim: true },
  format: { type: String, enum: { values: FORMATS, message: "Format de terrain invalide." }, required: true },
  surface: { type: String, enum: { values: SURFACES, message: "Surface invalide." }, required: true },
  tarifHoraire: { type: Number, required: [true, "Le tarif horaire est obligatoire."], min: [0, "Le tarif doit être positif."] },
  actif: { type: Boolean, default: true },
};

const horaire = {
  jour: { type: String, enum: JOURS, required: true },
  ouverture: { type: String, match: /^\d{2}:\d{2}$/, required: true },
  fermeture: { type: String, match: /^\d{2}:\d{2}$/, required: true },
};

// Agrégat Complexe (contient ses terrains et ses horaires)
const schema = creerSchema({
  idComplexe: { type: String, default: nouvelIdentifiant, unique: true },
  nom: { type: String, required: [true, "Le nom du complexe est obligatoire."], trim: true },
  adresse: { type: String, required: [true, "L'adresse est obligatoire."], trim: true },
  ville: { type: String, required: [true, "La ville est obligatoire."], trim: true },
  idGerant: { type: String, required: true, index: true },
  horaires: { type: [new mongoose.Schema(horaire, { _id: false })], default: [] },
  terrains: { type: [new mongoose.Schema(terrain, { _id: false })], default: [] },
});

export const Complexe = mongoose.model("Complexe", schema);
