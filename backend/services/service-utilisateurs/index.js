import { Router } from "express";
import bcrypt from "bcryptjs";
import { creerApplication, lancer } from "../../commun/demarrage.js";
import { ErreurHttp, asynchrone, exiger } from "../../commun/erreurs.js";
import { authentifier, signerJeton } from "../../commun/authentification.js";
import { publierEvenement } from "../../commun/bus.js";
import { Utilisateur } from "./modele.js";

const NOM = "service-utilisateurs";
const app = creerApplication(NOM);
const routeur = Router();

// Commande : CreerUtilisateur  →  événement UtilisateurCree
routeur.post("/inscription", asynchrone(async (req, res) => {
  exiger(req.body, ["nom", "prenom", "email", "motDePasse", "role"]);
  const { nom, prenom, email, motDePasse, role } = req.body;
  if (String(motDePasse).length < 8) throw new ErreurHttp(400, "Le mot de passe doit contenir au moins 8 caractères.");

  const utilisateur = await Utilisateur.create({
    nom, prenom, email, role,
    motDePasseHache: await bcrypt.hash(motDePasse, 10),
  });
  await publierEvenement("UtilisateurCree", NOM, {
    idUtilisateur: utilisateur.idUtilisateur,
    nom: utilisateur.nom,
    prenom: utilisateur.prenom,
    email: utilisateur.email,
    role: utilisateur.role,
  });
  res.status(201).json(utilisateur);
}));

routeur.post("/connexion", asynchrone(async (req, res) => {
  exiger(req.body, ["email", "motDePasse"]);
  const utilisateur = await Utilisateur.findOne({ email: String(req.body.email).toLowerCase().trim() });
  const valide = utilisateur && (await bcrypt.compare(req.body.motDePasse, utilisateur.motDePasseHache));
  if (!valide) throw new ErreurHttp(401, "Email ou mot de passe incorrect.");
  res.json({ jeton: signerJeton(utilisateur), utilisateur });
}));

// Commande : ModifierEmailUtilisateur  →  événement UtilisateurEmailModifie
routeur.patch("/:idUtilisateur/email", authentifier, asynchrone(async (req, res) => {
  exiger(req.body, ["nouvelEmail"]);
  if (req.utilisateur.idUtilisateur !== req.params.idUtilisateur) throw new ErreurHttp(403, "Vous ne pouvez modifier que votre propre compte.");
  const utilisateur = await Utilisateur.findOneAndUpdate(
    { idUtilisateur: req.params.idUtilisateur },
    { email: String(req.body.nouvelEmail).toLowerCase().trim() },
    { new: true, runValidators: true }
  );
  if (!utilisateur) throw new ErreurHttp(404, "Utilisateur introuvable.");
  await publierEvenement("UtilisateurEmailModifie", NOM, { idUtilisateur: utilisateur.idUtilisateur, email: utilisateur.email });
  res.json(utilisateur);
}));

// Commande : SupprimerUtilisateur  →  événement UtilisateurSupprime
routeur.delete("/:idUtilisateur", authentifier, asynchrone(async (req, res) => {
  if (req.utilisateur.idUtilisateur !== req.params.idUtilisateur) throw new ErreurHttp(403, "Vous ne pouvez supprimer que votre propre compte.");
  const supprime = await Utilisateur.findOneAndDelete({ idUtilisateur: req.params.idUtilisateur });
  if (!supprime) throw new ErreurHttp(404, "Utilisateur introuvable.");
  await publierEvenement("UtilisateurSupprime", NOM, { idUtilisateur: req.params.idUtilisateur });
  res.status(204).end();
}));

app.use("/", routeur);
lancer(app, { nom: NOM, port: Number(process.env.PORT ?? 8081), nomBase: "footreservation_utilisateurs" });
