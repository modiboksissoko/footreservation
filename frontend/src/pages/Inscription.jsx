import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { creerUtilisateur } from "../api/services.js";
import { useAuthentification } from "../contexte/AuthContext.jsx";
import Message from "../composants/Message.jsx";

export default function Inscription() {
  const { connecter } = useAuthentification();
  const navigation = useNavigate();

  const [formulaire, setFormulaire] = useState({
    nom: "",
    prenom: "",
    email: "",
    motDePasse: "",
    role: "JOUEUR",
  });
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  const modifier = (e) => setFormulaire({ ...formulaire, [e.target.name]: e.target.value });

  async function soumettre(e) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    try {
      // Commande : CreerUtilisateur  →  événement UtilisateurCree (consommé par les autres services)
      await creerUtilisateur(formulaire);
      const u = await connecter(formulaire.email, formulaire.motDePasse);
      navigation(u.role === "GERANT" ? "/gerant" : "/", { replace: true });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }

  return (
    <section className="carte-formulaire">
      <h1>Créer un compte</h1>
      <form onSubmit={soumettre}>
        <fieldset>
          <legend>Je suis</legend>
          <label className="choix">
            <input type="radio" name="role" value="JOUEUR" checked={formulaire.role === "JOUEUR"} onChange={modifier} />
            Joueur : je veux réserver un terrain
          </label>
          <label className="choix">
            <input type="radio" name="role" value="GERANT" checked={formulaire.role === "GERANT"} onChange={modifier} />
            Gérant : je propose des terrains
          </label>
        </fieldset>
        <div className="deux-colonnes">
          <label>
            Prénom
            <input name="prenom" value={formulaire.prenom} onChange={modifier} required autoComplete="given-name" />
          </label>
          <label>
            Nom
            <input name="nom" value={formulaire.nom} onChange={modifier} required autoComplete="family-name" />
          </label>
        </div>
        <label>
          Adresse email
          <input type="email" name="email" value={formulaire.email} onChange={modifier} required autoComplete="email" />
        </label>
        <label>
          Mot de passe (8 caractères minimum)
          <input type="password" name="motDePasse" value={formulaire.motDePasse} onChange={modifier} minLength={8} required autoComplete="new-password" />
        </label>
        <Message type="erreur">{erreur}</Message>
        <button className="bouton bouton-gazon" disabled={chargement}>
          {chargement ? "Création…" : "Créer mon compte"}
        </button>
      </form>
      <p className="aide">
        Déjà inscrit ? <Link to="/connexion">Se connecter</Link>
      </p>
    </section>
  );
}
