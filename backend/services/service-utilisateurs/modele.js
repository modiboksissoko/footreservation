import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

// Agrégat Utilisateur
const schema = creerSchema(
  {
    idUtilisateur: { type: String, default: nouvelIdentifiant, unique: true },
    nom: { type: String, required: [true, "Le nom est obligatoire."], trim: true },
    prenom: { type: String, required: [true, "Le prénom est obligatoire."], trim: true },
    email: { type: String, required: [true, "L'email est obligatoire."], unique: true, lowercase: true, trim: true },
    motDePasseHache: { type: String, required: true },
    role: { type: String, enum: { values: ["JOUEUR", "GERANT"], message: "Rôle invalide." }, required: true },
    dateCreation: { type: Date, default: Date.now },
  },
  { secrets: ["motDePasseHache"] }
);

export const Utilisateur = mongoose.model("Utilisateur", schema);
