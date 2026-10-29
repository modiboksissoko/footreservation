import { Router } from "express";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ErreurHttp, asynchrone } from "../../commun/erreurs.js";
import { ecouter, redis } from "../../commun/bus.js";
import { Creneau } from "./modele.js";
import { gestionnaires, prolongerPlanning } from "./projection.js";

const NOM = "service-disponibilites";
const DUREE_CACHE_SECONDES = 30;
const app = creerApplication(NOM);
const routeur = Router();

const echapper = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Requête : RechercherCreneauxLibres  (aucune commande n'arrive par HTTP : le service est alimenté par événements)
routeur.get("/creneaux-libres", asynchrone(async (req, res) => {
  const { ville, format, date, heureMin = "00:00", heureMax = "23:59" } = req.query;
  if (!ville || !format || !date) throw new ErreurHttp(400, "Les paramètres ville, format et date sont obligatoires.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ErreurHttp(400, "La date doit être au format AAAA-MM-JJ.");

  const cle = `cache:creneaux:${[ville, format, date, heureMin, heureMax].join("|").toLowerCase()}`;
  const enCache = await redis.get(cle);
  if (enCache) return res.json(JSON.parse(enCache));

  const creneaux = await Creneau.find({
    ville: new RegExp(`^${echapper(String(ville).trim())}$`, "i"),
    format,
    date,
    statut: "LIBRE",
    heureDebut: { $gte: heureMin, $lt: heureMax },
  })
    .select("-_id -__v")
    .sort({ heureDebut: 1, idTerrain: 1 })
    .lean();

  await redis.set(cle, JSON.stringify(creneaux), "EX", DUREE_CACHE_SECONDES);
  res.json(creneaux);
}));

app.use("/", routeur);
lancer(app, {
  nom: NOM,
  port: Number(process.env.PORT ?? 8086),
  nomBase: "footreservation_disponibilites",
  auDemarrage: async () => {
    await Creneau.syncIndexes();
    await ecouter(NOM, gestionnaires);
    // Chaque jour, on ajoute les nouveaux jours au planning
    prolongerPlanning().catch((e) => console.error(e.message));
    setInterval(() => prolongerPlanning().catch((e) => console.error(e.message)), 24 * 60 * 60 * 1000);
  },
});
