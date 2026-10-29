import { appeler } from "./client.js";

// ---------- service-utilisateurs (commandes : CreerUtilisateur, ...) ----------
export const creerUtilisateur = (donnees) =>
  appeler("/api/utilisateurs/inscription", { methode: "POST", corps: donnees });

export const seConnecter = (email, motDePasse) =>
  appeler("/api/utilisateurs/connexion", { methode: "POST", corps: { email, motDePasse } });

// ---------- service-disponibilites (requête : RechercherCreneauxLibres) ----------
export const rechercherCreneauxLibres = (criteres) =>
  appeler("/api/disponibilites/creneaux-libres", { parametres: criteres });

// ---------- service-reservations ----------
export const creerReservation = (donnees) =>
  appeler("/api/reservations", { methode: "POST", corps: donnees });

export const recupererReservation = (idReservation) =>
  appeler(`/api/reservations/${idReservation}`);

export const listerReservations = (idUtilisateur) =>
  appeler("/api/reservations", { parametres: { idUtilisateur } });

export const annulerReservation = (idReservation, motif) =>
  appeler(`/api/reservations/${idReservation}/annulation`, { methode: "POST", corps: { motif } });

// ---------- service-paiements ----------
export const payerReservation = (donnees) =>
  appeler("/api/paiements", { methode: "POST", corps: donnees });

// ---------- service-terrains (côté gérant) ----------
export const listerComplexes = (idGerant) =>
  appeler("/api/terrains/complexes", { parametres: { idGerant } });

export const creerComplexe = (donnees) =>
  appeler("/api/terrains/complexes", { methode: "POST", corps: donnees });

export const ajouterTerrain = (idComplexe, donnees) =>
  appeler(`/api/terrains/complexes/${idComplexe}/terrains`, { methode: "POST", corps: donnees });

export const modifierTarifTerrain = (idTerrain, nouveauTarifHoraire) =>
  appeler(`/api/terrains/terrains/${idTerrain}/tarif`, {
    methode: "PATCH",
    corps: { nouveauTarifHoraire },
  });

export const desactiverTerrain = (idTerrain) =>
  appeler(`/api/terrains/terrains/${idTerrain}/desactivation`, { methode: "POST" });
