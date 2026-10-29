// Bus d'événements basé sur les Redis Streams.
//  - un flux par type d'événement : evenements:<TypeEvenement>
//  - un groupe de consommateurs par service : chaque service reçoit chaque événement une fois
//  - les événements publiés pendant qu'un service est arrêté sont traités à son redémarrage
import Redis from "ioredis";
import { randomUUID } from "node:crypto";

const URL_REDIS = process.env.REDIS_URL ?? "redis://localhost:6379";
const PREFIXE = "evenements:";
const FLUX_ECHECS = "evenements:echecs";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Connexion « classique » : publication des événements et cache
export const redis = new Redis(URL_REDIS);
redis.on("error", (e) => console.error("[redis]", e.message));

export async function publierEvenement(type, emetteur, donnees) {
  const evenement = {
    idEvenement: randomUUID(),
    type,
    emetteur,
    date: new Date().toISOString(),
    donnees,
  };
  await redis.xadd(PREFIXE + type, "*", "evenement", JSON.stringify(evenement));
  console.log(`[${emetteur}] publie ${type}`);
  return evenement;
}

/**
 * Écoute des événements.
 * @param service        nom du service (= nom du groupe de consommateurs)
 * @param gestionnaires  { NomEvenement: async (evenement) => {...} }
 */
export async function ecouter(service, gestionnaires) {
  const types = Object.keys(gestionnaires);
  const flux = types.map((t) => PREFIXE + t);
  const lecteur = new Redis(URL_REDIS); // connexion dédiée : XREADGROUP BLOCK bloque la connexion
  lecteur.on("error", (e) => console.error("[redis-lecteur]", e.message));

  // Création des groupes à partir du début du flux ("0") pour ne rien rater
  for (const f of flux) {
    try {
      await lecteur.xgroup("CREATE", f, service, "0", "MKSTREAM");
    } catch (e) {
      if (!String(e.message).includes("BUSYGROUP")) throw e;
    }
  }

  async function traiter(nomFlux, idMessage, champs) {
    const brut = champs[champs.indexOf("evenement") + 1];
    const evenement = JSON.parse(brut);
    const gestionnaire = gestionnaires[evenement.type];
    for (let essai = 1; essai <= 3; essai++) {
      try {
        await gestionnaire(evenement);
        console.log(`[${service}] a traité ${evenement.type}`);
        break;
      } catch (e) {
        console.error(`[${service}] échec ${evenement.type} (essai ${essai}/3) : ${e.message}`);
        if (essai === 3) {
          // Après 3 essais, l'événement part dans un flux d'échecs pour ne pas bloquer le service
          await redis.xadd(FLUX_ECHECS, "*", "service", service, "erreur", e.message, "evenement", brut);
        } else {
          await pause(500 * essai);
        }
      }
    }
    await lecteur.xack(nomFlux, service, idMessage);
  }

  (async () => {
    let messagesEnAttente = true; // on commence par les messages reçus mais jamais acquittés
    while (true) {
      try {
        const ids = flux.map(() => (messagesEnAttente ? "0" : ">"));
        const reponse = await lecteur.xreadgroup(
          "GROUP", service, service, "COUNT", 20, "BLOCK", 5000, "STREAMS", ...flux, ...ids
        );
        if (!reponse) continue;
        let nombre = 0;
        for (const [nomFlux, messages] of reponse) {
          for (const [idMessage, champs] of messages) {
            nombre++;
            await traiter(nomFlux, idMessage, champs);
          }
        }
        if (messagesEnAttente && nombre === 0) messagesEnAttente = false;
      } catch (e) {
        console.error(`[${service}] erreur de lecture Redis : ${e.message}`);
        await pause(2000);
      }
    }
  })();

  console.log(`[${service}] écoute : ${types.join(", ")}`);
}
