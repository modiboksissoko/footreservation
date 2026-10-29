import { publierEvenement } from "../../commun/bus.js";
import { Reservation, TerrainReplique, UtilisateurReplique } from "./modele.js";

export const NOM = "service-reservations";

export async function publierReservationAnnulee(r, motif) {
  await publierEvenement("ReservationAnnulee", NOM, {
    idReservation: r.idReservation,
    idUtilisateur: r.idUtilisateur,
    idTerrain: r.idTerrain,
    date: r.date,
    heureDebut: r.heureDebut,
    dureeMinutes: r.dureeMinutes,
    montantTotal: r.montantTotal,
    motif,
  });
}

// Commande interne : ConfirmerReservation (déclenchée par PaiementReussi)
async function confirmer({ donnees }) {
  const r = await Reservation.findOneAndUpdate(
    { idReservation: donnees.idReservation, statut: "EN_ATTENTE" },
    { statut: "CONFIRMEE" },
    { new: true }
  );
  if (r) {
    const terrain = await TerrainReplique.findOne({ idTerrain: r.idTerrain });
    await publierEvenement("ReservationConfirmee", NOM, {
      idReservation: r.idReservation,
      idUtilisateur: r.idUtilisateur,
      idTerrain: r.idTerrain,
      nomTerrain: terrain?.nomTerrain,
      nomComplexe: terrain?.nomComplexe,
      date: r.date,
      heureDebut: r.heureDebut,
      dureeMinutes: r.dureeMinutes,
      montantTotal: r.montantTotal,
    });
    return;
  }
  // Paiement arrivé après une annulation (ex. délai dépassé) : on republie l'annulation
  // pour que service-paiements rembourse.
  const existante = await Reservation.findOne({ idReservation: donnees.idReservation });
  if (existante?.statut === "ANNULEE") await publierReservationAnnulee(existante, "Paiement reçu après l'annulation");
}

async function annulerPourEchecPaiement({ donnees }) {
  const r = await Reservation.findOneAndUpdate(
    { idReservation: donnees.idReservation, statut: "EN_ATTENTE" },
    { statut: "ANNULEE", motifAnnulation: "Paiement refusé" },
    { new: true }
  );
  if (r) await publierReservationAnnulee(r, "Paiement refusé");
}

export const gestionnaires = {
  // ---- création / mise à jour des réplicas ----
  TerrainCree: async ({ donnees: d }) => {
    await TerrainReplique.findOneAndUpdate(
      { idTerrain: d.idTerrain },
      { idTerrain: d.idTerrain, idComplexe: d.idComplexe, format: d.format, tarifHoraire: d.tarifHoraire,
        actif: d.actif, nomTerrain: d.nomTerrain, nomComplexe: d.nomComplexe },
      { upsert: true }
    );
  },
  TerrainTarifModifie: async ({ donnees: d }) => {
    await TerrainReplique.updateOne({ idTerrain: d.idTerrain }, { tarifHoraire: d.tarifHoraire });
  },
  TerrainDesactive: async ({ donnees: d }) => {
    await TerrainReplique.updateOne({ idTerrain: d.idTerrain }, { actif: d.actif });
  },
  UtilisateurCree: async ({ donnees: d }) => {
    await UtilisateurReplique.findOneAndUpdate(
      { idUtilisateur: d.idUtilisateur },
      { idUtilisateur: d.idUtilisateur, nom: d.nom, email: d.email },
      { upsert: true }
    );
  },
  UtilisateurEmailModifie: async ({ donnees: d }) => {
    await UtilisateurReplique.updateOne({ idUtilisateur: d.idUtilisateur }, { email: d.email });
  },
  // ---- saga de réservation ----
  PaiementReussi: confirmer,
  PaiementEchoue: annulerPourEchecPaiement,
};
