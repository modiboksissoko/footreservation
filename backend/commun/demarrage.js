import express from "express";
import cors from "cors";
import { connecterMongo } from "./mongo.js";
import { gestionErreurs } from "./erreurs.js";

export function creerApplication(nom) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get("/sante", (_req, res) => res.json({ service: nom, etat: "ok" }));
  return app;
}

// À appeler en dernier : ajoute le gestionnaire d'erreurs, connecte MongoDB, ouvre le port
export async function lancer(app, { nom, port, nomBase, auDemarrage }) {
  app.use(gestionErreurs);
  await connecterMongo(nomBase);
  if (auDemarrage) await auDemarrage();
  app.listen(port, () => console.log(`[${nom}] démarré sur le port ${port}`));
}
