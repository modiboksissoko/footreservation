import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

// Agrégat Notification
export const Notification = mongoose.model(
  "Notification",
  creerSchema({
    idNotification: { type: String, default: nouvelIdentifiant, unique: true },
    idEvenement: { type: String, unique: true, sparse: true }, // évite d'envoyer deux fois le même email
    emailDestinataire: { type: String, required: true },
    type: { type: String, enum: ["CONFIRMATION", "ANNULATION", "BIENVENUE"], required: true },
    message: { type: String, required: true },
    dateEnvoi: { type: Date, default: Date.now },
    statut: { type: String, enum: ["ENVOYEE", "ECHEC"], default: "ENVOYEE" },
  })
);

// Réplica de service-utilisateurs : on garde seulement l'email et le prénom
export const UtilisateurReplique = mongoose.model(
  "UtilisateurReplique",
  creerSchema({
    idUtilisateur: { type: String, required: true, unique: true },
    prenom: String,
    email: String,
  })
);
