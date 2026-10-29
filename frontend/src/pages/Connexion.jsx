import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthentification } from "../contexte/AuthContext.jsx";
import Message from "../composants/Message.jsx";

export default function Connexion() {
  const { connecter } = useAuthentification();
  const navigation = useNavigate();
  const lieu = useLocation();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function soumettre(e) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    try {
      const u = await connecter(email, motDePasse);
      navigation(lieu.state?.depuis ?? (u.role === "GERANT" ? "/gerant" : "/"), { replace: true });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }

  return (
    <section className="carte-formulaire">
      <h1>Se connecter</h1>
      <form onSubmit={soumettre}>
        <label>
          Adresse email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Mot de passe
          <input type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required autoComplete="current-password" />
        </label>
        <Message type="erreur">{erreur}</Message>
        <button className="bouton bouton-gazon" disabled={chargement}>
          {chargement ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <p className="aide">
        Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
      </p>
    </section>
  );
}
