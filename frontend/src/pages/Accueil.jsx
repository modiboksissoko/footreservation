import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { rechercherCreneauxLibres, creerReservation } from "../api/services.js";
import { useAuthentification } from "../contexte/AuthContext.jsx";
import Message from "../composants/Message.jsx";
import { FORMATS, formaterDate, formaterPrix, demain } from "../composants/outils.js";

export default function Accueil() {
  const { utilisateur } = useAuthentification();
  const navigation = useNavigate();

  const [criteres, setCriteres] = useState({
    ville: "Paris",
    format: "FOOT_5",
    date: demain(),
    heureMin: "19:00",
    heureMax: "22:00",
  });
  const [creneaux, setCreneaux] = useState(null); // null = pas encore de recherche
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [reservationEnCours, setReservationEnCours] = useState(null);

  const modifier = (e) => setCriteres({ ...criteres, [e.target.name]: e.target.value });

  async function rechercher(e) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    try {
      setCreneaux(await rechercherCreneauxLibres(criteres));
    } catch (err) {
      setErreur(err.message);
      setCreneaux(null);
    } finally {
      setChargement(false);
    }
  }

  async function reserver(creneau) {
    if (!utilisateur) {
      navigation("/connexion", { state: { depuis: "/" } });
      return;
    }
    if (utilisateur.role !== "JOUEUR") {
      setErreur("Seuls les comptes joueur peuvent réserver un terrain.");
      return;
    }
    setErreur("");
    setReservationEnCours(creneau.idCreneau ?? `${creneau.idTerrain}-${creneau.heureDebut}`);
    try {
      // Commande : CreerReservation
      const reservation = await creerReservation({
        idUtilisateur: utilisateur.idUtilisateur,
        idTerrain: creneau.idTerrain,
        date: criteres.date,
        heureDebut: creneau.heureDebut,
        dureeMinutes: 60,
      });
      navigation(`/paiement/${reservation.idReservation}`);
    } catch (err) {
      setErreur(err.message);
      setReservationEnCours(null);
    }
  }

  // Regroupe les créneaux par terrain pour afficher une rangée par terrain
  const terrains = (creneaux ?? []).reduce((acc, c) => {
    (acc[c.idTerrain] ??= { infos: c, creneaux: [] }).creneaux.push(c);
    return acc;
  }, {});

  return (
    <>
      <section className="bandeau">
        <svg className="bandeau-lignes" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <rect x="10" y="10" width="580" height="280" />
          <line x1="300" y1="10" x2="300" y2="290" />
          <circle cx="300" cy="150" r="52" />
          <rect x="10" y="95" width="70" height="110" />
          <rect x="520" y="95" width="70" height="110" />
        </svg>
        <div className="bandeau-texte">
          <h1>Un terrain libre, ce soir.</h1>
          <p>Choisissez la ville, le format et l'horaire. Les créneaux affichés sont réellement disponibles.</p>
        </div>

        <form className="recherche" onSubmit={rechercher}>
          <label>
            Ville
            <input name="ville" value={criteres.ville} onChange={modifier} required />
          </label>
          <label>
            Format
            <select name="format" value={criteres.format} onChange={modifier}>
              {Object.entries(FORMATS).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input type="date" name="date" value={criteres.date} onChange={modifier} required />
          </label>
          <label>
            À partir de
            <input type="time" name="heureMin" value={criteres.heureMin} onChange={modifier} required />
          </label>
          <label>
            Jusqu'à
            <input type="time" name="heureMax" value={criteres.heureMax} onChange={modifier} required />
          </label>
          <button className="bouton bouton-carton" disabled={chargement}>
            {chargement ? "Recherche…" : "Chercher un terrain"}
          </button>
        </form>
      </section>

      <section className="resultats" aria-live="polite">
        <Message type="erreur">{erreur}</Message>

        {creneaux && creneaux.length === 0 && (
          <Message type="info">
            Aucun créneau libre le {formaterDate(criteres.date)} pour ces critères. Essayez une autre plage horaire ou un autre format.
          </Message>
        )}

        {Object.values(terrains).map(({ infos, creneaux: liste }) => (
          <article className="terrain" key={infos.idTerrain}>
            <header>
              <h2>{infos.nomTerrain ?? `Terrain ${infos.idTerrain}`}</h2>
              <p>
                {infos.nomComplexe ?? "Complexe"} · {FORMATS[infos.format] ?? criteres.format} ·{" "}
                {formaterPrix(liste[0].tarif)} / heure
              </p>
            </header>
            <ul className="creneaux">
              {liste.map((c) => {
                const cle = c.idCreneau ?? `${c.idTerrain}-${c.heureDebut}`;
                return (
                  <li key={cle}>
                    <button
                      className="creneau"
                      onClick={() => reserver(c)}
                      disabled={reservationEnCours !== null}
                      aria-label={`Réserver à ${c.heureDebut}`}
                    >
                      {c.heureDebut}
                      {reservationEnCours === cle && <small>Réservation…</small>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </section>
    </>
  );
}
