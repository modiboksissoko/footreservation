import { randomUUID } from "node:crypto";
import { redis } from "../../commun/bus.js";
import { Creneau, TerrainProjete } from "./modele.js";

const HEURE_OUVERTURE = Number(process.env.HEURE_OUVERTURE ?? 8);
const HEURE_FERMETURE = Number(process.env.HEURE_FERMETURE ?? 23);
const JOURS_PLANNING = Number(process.env.JOURS_PLANNING ?? 30);

const heure = (h) => `${String(h).padStart(2, "0")}:00`;
export const aujourdhui = () => new Date().toISOString().slice(0, 10);

function datesAVenir() {
  const maintenant = new Date();
  return Array.from({ length: JOURS_PLANNING }, (_, i) =>
    new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() + i)).toISOString().slice(0, 10)
  );
}

// Heures pleines couvertes par une réservation (ex. 19:00 pendant 120 min → 19:00 et 20:00)
const heuresCouvertes = (heureDebut, dureeMinutes) =>
  Array.from({ length: Math.ceil(dureeMinutes / 60) }, (_, i) => heure(Number(heureDebut.slice(0, 2)) + i));

// Transformation : un terrain devient un ensemble de créneaux d'une heure, libres par défaut.
// Opération idempotente : les créneaux déjà existants ne sont pas modifiés.
export async function genererCreneaux(terrain) {
  if (!terrain.actif) return;
  const operations = [];
  for (const date of datesAVenir()) {
    for (let h = HEURE_OUVERTURE; h < HEURE_FERMETURE; h++) {
      operations.push({
        updateOne: {
          filter: { idTerrain: terrain.idTerrain, date, heureDebut: heure(h) },
          update: {
            $setOnInsert: {
              idCreneau: randomUUID(),
              idTerrain: terrain.idTerrain,
              idComplexe: terrain.idComplexe,
              nomTerrain: terrain.nomTerrain,
              nomComplexe: terrain.nomComplexe,
              ville: terrain.ville,
              format: terrain.format,
              date,
              heureDebut: heure(h),
              heureFin: heure(h + 1),
              tarif: terrain.tarif,
              statut: "LIBRE",
            },
          },
          upsert: true,
        },
      });
    }
  }
  if (operations.length > 0) await Creneau.bulkWrite(operations, { ordered: false });
}

export async function prolongerPlanning() {
  for (const terrain of await TerrainProjete.find({ actif: true })) await genererCreneaux(terrain);
}

// Le cache Redis des recherches est vidé à chaque changement de disponibilité
export async function invaliderCache() {
  const cles = await redis.keys("cache:creneaux:*");
  if (cles.length > 0) await redis.del(...cles);
}

export const gestionnaires = {
  TerrainCree: async ({ donnees: d }) => {
    const terrain = await TerrainProjete.findOneAndUpdate(
      { idTerrain: d.idTerrain },
      { idTerrain: d.idTerrain, idComplexe: d.idComplexe, nomTerrain: d.nomTerrain, nomComplexe: d.nomComplexe,
        ville: d.ville, format: d.format, tarif: d.tarifHoraire, actif: d.actif },
      { upsert: true, new: true }
    );
    await genererCreneaux(terrain);
    await invaliderCache();
  },

  TerrainTarifModifie: async ({ donnees: d }) => {
    await TerrainProjete.updateOne({ idTerrain: d.idTerrain }, { tarif: d.tarifHoraire });
    await Creneau.updateMany({ idTerrain: d.idTerrain, date: { $gte: aujourdhui() } }, { tarif: d.tarifHoraire });
    await invaliderCache();
  },

  TerrainDesactive: async ({ donnees: d }) => {
    await TerrainProjete.updateOne({ idTerrain: d.idTerrain }, { actif: false });
    // Les créneaux déjà réservés restent occupés ; les créneaux libres deviennent indisponibles
    await Creneau.updateMany({ idTerrain: d.idTerrain, date: { $gte: aujourdhui() }, statut: "LIBRE" }, { statut: "INDISPONIBLE" });
    await invaliderCache();
  },

  ReservationConfirmee: async ({ donnees: d }) => {
    await Creneau.updateMany(
      { idTerrain: d.idTerrain, date: d.date, heureDebut: { $in: heuresCouvertes(d.heureDebut, d.dureeMinutes) }, statut: "LIBRE" },
      { statut: "OCCUPE" }
    );
    await invaliderCache();
  },

  ReservationAnnulee: async ({ donnees: d }) => {
    const terrain = await TerrainProjete.findOne({ idTerrain: d.idTerrain });
    await Creneau.updateMany(
      { idTerrain: d.idTerrain, date: d.date, heureDebut: { $in: heuresCouvertes(d.heureDebut, d.dureeMinutes) }, statut: "OCCUPE" },
      { statut: terrain?.actif === false ? "INDISPONIBLE" : "LIBRE" }
    );
    await invaliderCache();
  },
};
