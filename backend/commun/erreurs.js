export class ErreurHttp extends Error {
  constructor(statut, message) {
    super(message);
    this.statut = statut;
  }
}

// Permet d'écrire des routes async sans try/catch
export const asynchrone = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Vérifie que les champs obligatoires sont présents dans le corps de la requête
export function exiger(corps = {}, champs) {
  const manquants = champs.filter((c) => corps[c] === undefined || corps[c] === null || corps[c] === "");
  if (manquants.length > 0) {
    throw new ErreurHttp(400, `Champs obligatoires manquants : ${manquants.join(", ")}`);
  }
}

// Middleware d'erreurs : toutes les réponses d'erreur ont la forme { message }
export function gestionErreurs(err, req, res, _next) {
  if (err instanceof ErreurHttp) return res.status(err.statut).json({ message: err.message });
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(" ; ") });
  }
  if (err.name === "CastError") return res.status(400).json({ message: `Valeur invalide pour « ${err.path} »` });
  if (err.code === 11000) return res.status(409).json({ message: "Cet élément existe déjà." });
  console.error(err);
  res.status(500).json({ message: "Erreur interne du serveur." });
}
