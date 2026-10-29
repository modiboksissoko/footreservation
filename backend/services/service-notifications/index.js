import nodemailer from "nodemailer";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ecouter } from "../../commun/bus.js";
import { Notification, UtilisateurReplique } from "./modele.js";

const NOM = "service-notifications";
const app = creerApplication(NOM);

// Sans SMTP_HOST, les emails ne sont pas envoyés : ils sont affichés dans la console.
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: process.env.SMTP_UTILISATEUR
        ? { user: process.env.SMTP_UTILISATEUR, pass: process.env.SMTP_MOT_DE_PASSE }
        : undefined,
    })
  : null;

const SUJETS = {
  BIENVENUE: "Bienvenue sur FootReservation",
  CONFIRMATION: "Votre réservation est confirmée",
  ANNULATION: "Votre réservation est annulée",
};

// Commande : EnvoyerNotification
async function envoyerNotification({ idEvenement, emailDestinataire, type, message }) {
  let notification;
  try {
    notification = await Notification.create({ idEvenement, emailDestinataire, type, message, statut: "ENVOYEE" });
  } catch (e) {
    if (e.code === 11000) return; // événement déjà traité (livraison en double)
    throw e;
  }
  try {
    if (transport) {
      await transport.sendMail({
        from: process.env.EXPEDITEUR ?? "FootReservation <no-reply@footreservation.local>",
        to: emailDestinataire,
        subject: SUJETS[type],
        text: message,
      });
    } else {
      console.log(`[${NOM}] (email simulé) à ${emailDestinataire} — ${SUJETS[type]} : ${message}`);
    }
  } catch (e) {
    console.error(`[${NOM}] envoi impossible : ${e.message}`);
    notification.statut = "ECHEC";
    await notification.save();
  }
}

const formaterDate = (dateIso) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${dateIso}T12:00:00`));

async function emailDe(idUtilisateur) {
  return UtilisateurReplique.findOne({ idUtilisateur });
}

app.get("/notifications", (_req, res) => res.json({ message: "Ce service n'expose aucune route métier : il réagit aux événements." }));

lancer(app, {
  nom: NOM,
  port: Number(process.env.PORT ?? 8085),
  nomBase: "footreservation_notifications",
  auDemarrage: () =>
    ecouter(NOM, {
      UtilisateurCree: async ({ idEvenement, donnees: d }) => {
        await UtilisateurReplique.findOneAndUpdate(
          { idUtilisateur: d.idUtilisateur },
          { idUtilisateur: d.idUtilisateur, prenom: d.prenom, email: d.email },
          { upsert: true }
        );
        await envoyerNotification({
          idEvenement, emailDestinataire: d.email, type: "BIENVENUE",
          message: `Bonjour ${d.prenom}, votre compte FootReservation est créé. À vous de jouer !`,
        });
      },
      UtilisateurEmailModifie: async ({ donnees: d }) => {
        await UtilisateurReplique.updateOne({ idUtilisateur: d.idUtilisateur }, { email: d.email });
      },
      ReservationConfirmee: async ({ idEvenement, donnees: d }) => {
        const u = await emailDe(d.idUtilisateur);
        if (!u) throw new Error("Utilisateur pas encore répliqué"); // l'événement sera réessayé
        await envoyerNotification({
          idEvenement, emailDestinataire: u.email, type: "CONFIRMATION",
          message: `Bonjour ${u.prenom}, votre réservation de ${d.nomTerrain ?? "terrain"}` +
            `${d.nomComplexe ? ` (${d.nomComplexe})` : ""} le ${formaterDate(d.date)} à ${d.heureDebut} est confirmée.`,
        });
      },
      ReservationAnnulee: async ({ idEvenement, donnees: d }) => {
        const u = await emailDe(d.idUtilisateur);
        if (!u) throw new Error("Utilisateur pas encore répliqué");
        await envoyerNotification({
          idEvenement, emailDestinataire: u.email, type: "ANNULATION",
          message: `Bonjour ${u.prenom}, votre réservation du ${formaterDate(d.date)} à ${d.heureDebut} est annulée (${d.motif}). ` +
            `Si vous aviez payé, vous serez remboursé.`,
        });
      },
    }),
});
