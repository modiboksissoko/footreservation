import mongoose from "mongoose";
import { creerSchema, nouvelIdentifiant } from "../../commun/mongo.js";

// Agrégat Paiement
export const Paiement = mongoose.model(
  "Paiement",
  creerSchema({
    idPaiement: { type: String, default: nouvelIdentifiant, unique: true },
    idReservation: { type: String, required: true, index: true },
    montant: { type: Number, required: true },
    moyenPaiement: { type: String, enum: ["CARTE", "PAYPAL"], required: true },
    statut: { type: String, enum: ["REUSSI", "ECHOUE", "REMBOURSE"], required: true },
    datePaiement: { type: Date, default: Date.now },
  })
);

// Réplica de service-reservations (créé par ReservationCreee) : évite d'appeler ce service pour vérifier le montant
export const ReservationReplique = mongoose.model(
  "ReservationReplique",
  creerSchema({
    idReservation: { type: String, required: true, unique: true },
    idUtilisateur: String,
    montantTotal: Number,
    statut: { type: String, enum: ["EN_ATTENTE", "ANNULEE"], default: "EN_ATTENTE" },
  })
);
