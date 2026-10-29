import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuthentification } from "../contexte/AuthContext.jsx";

export default function BarreNavigation() {
  const { utilisateur, deconnecter } = useAuthentification();
  const navigation = useNavigate();

  function sortir() {
    deconnecter();
    navigation("/");
  }

  return (
    <header className="barre">
      <Link to="/" className="logo">
        Foot<span>Reservation</span>
      </Link>
      <nav aria-label="Navigation principale">
        <NavLink to="/" end>Trouver un terrain</NavLink>
        {utilisateur?.role === "JOUEUR" && <NavLink to="/mes-reservations">Mes réservations</NavLink>}
        {utilisateur?.role === "GERANT" && <NavLink to="/gerant">Mes terrains</NavLink>}
      </nav>
      <div className="barre-compte">
        {utilisateur ? (
          <>
            <span className="barre-nom">{utilisateur.prenom}</span>
            <button className="bouton bouton-discret" onClick={sortir}>Se déconnecter</button>
          </>
        ) : (
          <>
            <Link to="/connexion" className="bouton bouton-discret">Se connecter</Link>
            <Link to="/inscription" className="bouton bouton-carton">Créer un compte</Link>
          </>
        )}
      </div>
    </header>
  );
}
