import { Link } from "react-router-dom";

export default function PageIntrouvable() {
  return (
    <section className="carte-formulaire">
      <h1>Page introuvable</h1>
      <p>Cette page n'existe pas ou a été déplacée.</p>
      <Link to="/" className="bouton bouton-gazon">Retour à la recherche</Link>
    </section>
  );
}
