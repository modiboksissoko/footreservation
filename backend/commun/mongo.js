
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

export const nouvelIdentifiant = () => randomUUID();

// Schéma dont la sortie JSON ne contient ni _id, ni __v, ni champs sensibles
export function creerSchema(definition, { secrets = [] } = {}) {
  return new mongoose.Schema(definition, {
    versionKey: false,
    toJSON: {
      transform(_doc, brut) {
        delete brut._id;
        secrets.forEach((c) => delete brut[c]);
        return brut;
      },
    },
  });
}

export async function connecterMongo(nomBase) {
  const urlBase =
    process.env.MONGO_URL ?? "mongodb://localhost:27017";

  // Construire correctement l'URL en conservant les paramètres
  // d'authentification, notamment authSource=admin.
  const url = new URL(urlBase);
  url.pathname = `/${nomBase}`;

  for (let essai = 1; essai <= 15; essai++) {
    try {
      await mongoose.connect(url.toString());

      console.log(`[mongo] connecté à ${nomBase}`);
      return;
    } catch (e) {
      console.log(
        `[mongo] indisponible (essai ${essai}/15) : ${e.message}`
      );

      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  throw new Error("Impossible de se connecter à MongoDB.");
}
