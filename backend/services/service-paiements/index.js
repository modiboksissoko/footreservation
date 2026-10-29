import { Router } from "express";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ErreurHttp, asynchrone, exiger } from "../../commun/erreurs.js";
import { authentifier, exigerRole } from "../../commun/authentification.js";
import { ecouter, publierEvenement } from "../../commun/bus.js";
import { Paiement, ReservationReplique } from "./modele.js";

const NOM = "service-paiements";
const TAUX_ECHEC = Number(process.env.TAUX_ECHEC_PAIEMENT ?? 0);
const app = creerApplication(NOM);
const routeur = Router();

// Commande : PayerReservation  →  événement PaiementReussi ou PaiementEchoue
// (le paiement est simulé : à remplacer par Stripe, PayPal, etc.)
routeur.post("/", authentifier, exigerRole("JOUEUR"), asynchrone(async (req, res) => {
  exiger(req.body, ["idReservation", "montant", "moyenPaiement"]);
  const { idReservation, moyenPaiement } = req.body;
  const montant = Number(req.body.montant);

  const reservation = await ReservationReplique.findOne({ idReservation });
  if (!reservation || reservation.idUtilisateur !== req.utilisateur.idUtilisateur) {
    throw new ErreurHttp(404, "Réservation introuvable.");
  }
  if (reservation.statut === "ANNULEE") throw new ErreurHttp(409, "Cette réservation est annulée : le paiement n'est plus possible.");
  if (montant !== reservation.montantTotal) throw new ErreurHttp(400, "Le montant ne correspond pas au total de la réservation.");
  if (await Paiement.exists({ idReservation, statut: "REUSSI" })) throw new ErreurHttp(409, "Cette réservation est déjà payée.");

  const reussi = Math.random() >= TAUX_ECHEC;
  const paiement = await Paiement.create({ idReservation, montant, moyenPaiement, statut: reussi ? "REUSSI" : "ECHOUE" });

  await publierEvenement(reussi ? "PaiementReussi" : "PaiementEchoue", NOM, {
    idReservation,
    idPaiement: paiement.idPaiement,
    montant,
    statut: paiement.statut,
  });
  // 202 : la confirmation de la réservation arrivera plus tard, par événement
  res.status(202).json(paiement);
}));

// Commande interne : RembourserPaiement (déclenchée par ReservationAnnulee)
async function rembourser({ donnees }) {
  await ReservationReplique.updateOne({ idReservation: donnees.idReservation }, { statut: "ANNULEE" }, { upsert: true });
  const paiement = await Paiement.findOneAndUpdate(
    { idReservation: donnees.idReservation, statut: "REUSSI" },
    { statut: "REMBOURSE" },
    { new: true }
  );
  if (paiement) {
    await publierEvenement("PaiementRembourse", NOM, {
      idReservation: paiement.idReservation,
      idPaiement: paiement.idPaiement,
      montant: paiement.montant,
    });
  }
}

app.use("/", routeur);
lancer(app, {
  nom: NOM,
  port: Number(process.env.PORT ?? 8084),
  nomBase: "footreservation_paiements",
  auDemarrage: () =>
    ecouter(NOM, {
      ReservationCreee: async ({ donnees: d }) => {
        await ReservationReplique.updateOne(
          { idReservation: d.idReservation },
          { $setOnInsert: { idReservation: d.idReservation, idUtilisateur: d.idUtilisateur, montantTotal: d.montantTotal, statut: "EN_ATTENTE" } },
          { upsert: true }
        );
      },
      ReservationAnnulee: rembourser,
    }),
});
