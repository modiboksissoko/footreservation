import { Router } from "express";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ErreurHttp, asynchrone, exiger } from "../../commun/erreurs.js";
import { authentifier, exigerRole } from "../../commun/authentification.js";
import { publierEvenement } from "../../commun/bus.js";
import { Complexe } from "./modele.js";

const NOM = "service-terrains";
const app = creerApplication(NOM);
const routeur = Router();
const gerant = [authentifier, exigerRole("GERANT")];

// Retrouve un terrain appartenant à un complexe du gérant connecté
async function trouverTerrain(idTerrain, idGerant) {
  const complexe = await Complexe.findOne({ "terrains.idTerrain": idTerrain, idGerant });
  if (!complexe) throw new ErreurHttp(404, "Terrain introuvable.");
  return { complexe, terrain: complexe.terrains.find((t) => t.idTerrain === idTerrain) };
}

// Complexes du gérant connecté
routeur.get("/complexes", ...gerant, asynchrone(async (req, res) => {
  res.json(await Complexe.find({ idGerant: req.utilisateur.idUtilisateur }).sort({ nom: 1 }));
}));

// Commande : CreerComplexe
routeur.post("/complexes", ...gerant, asynchrone(async (req, res) => {
  exiger(req.body, ["nom", "adresse", "ville"]);
  const { nom, adresse, ville } = req.body;
  const complexe = await Complexe.create({ nom, adresse, ville, idGerant: req.utilisateur.idUtilisateur });
  res.status(201).json(complexe);
}));

// Commande : DefinirHorairesOuverture (stockée ; non propagée aux autres services pour l'instant)
routeur.put("/complexes/:idComplexe/horaires", ...gerant, asynchrone(async (req, res) => {
  exiger(req.body, ["jour", "ouverture", "fermeture"]);
  const complexe = await Complexe.findOne({ idComplexe: req.params.idComplexe, idGerant: req.utilisateur.idUtilisateur });
  if (!complexe) throw new ErreurHttp(404, "Complexe introuvable.");
  const { jour, ouverture, fermeture } = req.body;
  complexe.horaires = [...complexe.horaires.filter((h) => h.jour !== jour), { jour, ouverture, fermeture }];
  await complexe.save();
  res.json(complexe);
}));

// Commande : AjouterTerrain  →  événement TerrainCree
routeur.post("/complexes/:idComplexe/terrains", ...gerant, asynchrone(async (req, res) => {
  exiger(req.body, ["nom", "format", "surface", "tarifHoraire"]);
  const complexe = await Complexe.findOne({ idComplexe: req.params.idComplexe, idGerant: req.utilisateur.idUtilisateur });
  if (!complexe) throw new ErreurHttp(404, "Complexe introuvable.");

  const { nom, format, surface, tarifHoraire } = req.body;
  complexe.terrains.push({ nom, format, surface, tarifHoraire });
  await complexe.save();
  const terrain = complexe.terrains[complexe.terrains.length - 1];

  await publierEvenement("TerrainCree", NOM, {
    idTerrain: terrain.idTerrain,
    idComplexe: complexe.idComplexe,
    format: terrain.format,
    tarifHoraire: terrain.tarifHoraire,
    actif: terrain.actif,
    // Données supplémentaires, utiles pour l'affichage et la projection des disponibilités
    nomTerrain: terrain.nom,
    nomComplexe: complexe.nom,
    ville: complexe.ville,
    surface: terrain.surface,
  });
  res.status(201).json(complexe);
}));

// Commande : ModifierTarifTerrain  →  événement TerrainTarifModifie
routeur.patch("/terrains/:idTerrain/tarif", ...gerant, asynchrone(async (req, res) => {
  exiger(req.body, ["nouveauTarifHoraire"]);
  const tarif = Number(req.body.nouveauTarifHoraire);
  if (!Number.isFinite(tarif) || tarif < 0) throw new ErreurHttp(400, "Le tarif doit être un nombre positif.");

  const { complexe, terrain } = await trouverTerrain(req.params.idTerrain, req.utilisateur.idUtilisateur);
  terrain.tarifHoraire = tarif;
  await complexe.save();
  await publierEvenement("TerrainTarifModifie", NOM, { idTerrain: terrain.idTerrain, tarifHoraire: tarif });
  res.json(complexe);
}));

// Commande : DesactiverTerrain  →  événement TerrainDesactive
routeur.post("/terrains/:idTerrain/desactivation", ...gerant, asynchrone(async (req, res) => {
  const { complexe, terrain } = await trouverTerrain(req.params.idTerrain, req.utilisateur.idUtilisateur);
  if (terrain.actif) {
    terrain.actif = false;
    await complexe.save();
    await publierEvenement("TerrainDesactive", NOM, { idTerrain: terrain.idTerrain, actif: false });
  }
  res.json(complexe);
}));

app.use("/", routeur);
lancer(app, { nom: NOM, port: Number(process.env.PORT ?? 8082), nomBase: "footreservation_terrains" });
