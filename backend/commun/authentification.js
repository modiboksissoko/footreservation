import jwt from "jsonwebtoken";
import { ErreurHttp } from "./erreurs.js";

const SECRET = process.env.JWT_SECRET ?? "secret-de-developpement";

// Seul service-utilisateurs appelle cette fonction
export const signerJeton = (u) =>
  jwt.sign({ idUtilisateur: u.idUtilisateur, role: u.role, email: u.email }, SECRET, { expiresIn: "8h" });

// Tous les services vérifient le jeton avec le même secret : pas d'appel réseau entre services
export function authentifier(req, _res, next) {
  const entete = req.headers.authorization ?? "";
  if (!entete.startsWith("Bearer ")) return next(new ErreurHttp(401, "Connexion requise."));
  try {
    req.utilisateur = jwt.verify(entete.slice(7), SECRET);
    next();
  } catch {
    next(new ErreurHttp(401, "Session expirée. Reconnectez-vous."));
  }
}

export const exigerRole = (...roles) => (req, _res, next) =>
  roles.includes(req.utilisateur?.role) ? next() : next(new ErreurHttp(403, "Action réservée à un autre type de compte."));
