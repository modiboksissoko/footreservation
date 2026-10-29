import { Router } from "express";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ErreurHttp, asynchrone, exiger } from "../../commun/erreurs.js";
import { authentifier, exigerRole } from "../../commun/authentification.js";
import { ecouter, publierEvenement } from "../../commun/bus.js";
import { Reservation, TerrainReplique } from "./modele.js";
import { NOM, gestionnaires, publierReservationAnnulee } from "./evenements.js";

const DELAI_PAIEMENT_MS = Number(process.env.DELAI_PAIEMENT_MINUTES ?? 15) * 60 * 1000;
const app = creerApplication(NOM);
const routeur = Router();

const enMinutes = (heure) => Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3, 5));
const aujourdhui = () => new Date().toISOString().slice(0, 10);

// Commande : CreerReservation  →  événement ReservationCreee
routeur.post("/", authentifier, exigerRole("JOUEUR"), asynchrone(async (req, res) => {
  exiger(req.body, ["idTerrain", "date", "heureDebut", "dureeMinutes"]);
  const { idTerrain, date, heureDebut } = req.body;
  const dureeMinutes = Number(req.body.dureeMinutes);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < aujourdhui()) throw new ErreurHttp(400, "La date doit être aujourd'hui ou plus tard (AAAA-MM-JJ).");
  if (!/^\d{2}:00$/.test(heureDebut)) throw new ErreurHttp(400, "L'heure de début doit être une heure pleine (ex. 19:00).");
  if (![60, 120, 180].includes(dureeMinutes)) throw new ErreurHttp(400, "La durée doit être de 60, 120 ou 180 minutes.");

  // On utilise le réplica local : aucun appel à service-terrains
  const terrain = await TerrainReplique.findOne({ idTerrain });
  if (!terrain) throw new ErreurHttp(404, "Terrain introuvable.");
  if (!terrain.actif) throw new ErreurHttp(409, "Ce terrain n'est plus disponible à la réservation.");

  // Chevauchement avec une réservation existante (en attente ou confirmée)
  const debut = enMinutes(heureDebut);
  const fin = debut + dureeMinutes;
  const existantes = await Reservation.find({ idTerrain, date, statut: { $in: ["EN_ATTENTE", "CONFIRMEE"] } });
  const conflit = existantes.some((r) => debut < enMinutes(r.heureDebut) + r.dureeMinutes && enMinutes(r.heureDebut) < fin);
  if (conflit) throw new ErreurHttp(409, "Ce créneau vient d'être réservé. Choisissez un autre horaire.");

  const reservation = await Reservation.create({
    idUtilisateur: req.utilisateur.idUtilisateur, // l'utilisateur vient du jeton, pas du corps de la requête
    idTerrain, date, heureDebut, dureeMinutes,
    montantTotal: Math.round(terrain.tarifHoraire * (dureeMinutes / 60) * 100) / 100,
  });

  await publierEvenement("ReservationCreee", NOM, {
    idReservation: reservation.idReservation,
    idUtilisateur: reservation.idUtilisateur,
    montantTotal: reservation.montantTotal,
  });
  res.status(201).json(reservation);
}));

// Réservations du joueur connecté
routeur.get("/", authentifier, asynchrone(async (req, res) => {
  res.json(await Reservation.find({ idUtilisateur: req.utilisateur.idUtilisateur }).sort({ date: -1, heureDebut: -1 }));
}));

routeur.get("/:idReservation", authentifier, asynchrone(async (req, res) => {
  const r = await Reservation.findOne({ idReservation: req.params.idReservation });
  if (!r || r.idUtilisateur !== req.utilisateur.idUtilisateur) throw new ErreurHttp(404, "Réservation introuvable.");
  res.json(r);
}));

// Commande : AnnulerReservation  →  événement ReservationAnnulee
routeur.post("/:idReservation/annulation", authentifier, asynchrone(async (req, res) => {
  const motif = req.body?.motif || "Annulée par le joueur";
  const r = await Reservation.findOne({ idReservation: req.params.idReservation });
  if (!r || r.idUtilisateur !== req.utilisateur.idUtilisateur) throw new ErreurHttp(404, "Réservation introuvable.");
  if (r.statut === "ANNULEE") throw new ErreurHttp(409, "Cette réservation est déjà annulée.");

  r.statut = "ANNULEE";
  r.motifAnnulation = motif;
  await r.save();
  await publierReservationAnnulee(r, motif);
  res.json(r);
}));

// Libère les créneaux dont le paiement n'est pas arrivé à temps
async function annulerReservationsImpayees() {
  const limite = new Date(Date.now() - DELAI_PAIEMENT_MS);
  const expirees = await Reservation.find({ statut: "EN_ATTENTE", dateCreation: { $lt: limite } });
  for (const r of expirees) {
    const maj = await Reservation.findOneAndUpdate(
      { idReservation: r.idReservation, statut: "EN_ATTENTE" },
      { statut: "ANNULEE", motifAnnulation: "Paiement non reçu à temps" },
      { new: true }
    );
    if (maj) await publierReservationAnnulee(maj, "Paiement non reçu à temps");
  }
}

app.use("/", routeur);
lancer(app, {
  nom: NOM,
  port: Number(process.env.PORT ?? 8083),
  nomBase: "footreservation_reservations",
  auDemarrage: async () => {
    await Reservation.syncIndexes();
    await ecouter(NOM, gestionnaires);
    setInterval(() => annulerReservationsImpayees().catch((e) => console.error(e.message)), 60 * 1000);
  },
});
