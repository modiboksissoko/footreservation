import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { annulerReservation, listerReservations } from "../api/services.js";
import { useAuthentification } from "../contexte/AuthContext.jsx";
import BadgeStatut from "../composants/BadgeStatut.jsx";
import Message from "../composants/Message.jsx";
import { formaterDate, formaterPrix } from "../composants/outils.js";

export default function MesReservations() {
  const { utilisateur } = useAuthentification();
  const [reservations, setReservations] = useState(null);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      const liste = await listerReservations(utilisateur.idUtilisateur);
      setReservations([...liste].sort((a, b) => `${b.date}${b.heureDebut}`.localeCompare(`${a.date}${a.heureDebut}`)));
    } catch (e) {
      setErreur(e.message);
    }
  }, [utilisateur.idUtilisateur]);

  useEffect(() => { charger(); }, [charger]);

  async function annuler(reservation) {
    if (!window.confirm(`Annuler la réservation du ${formaterDate(reservation.date)} à ${reservation.heureDebut} ?`)) return;
    setErreur("");
    try {
      // Commande : AnnulerReservation  →  événement ReservationAnnulee
      await annulerReservation(reservation.idReservation, "Annulée par le joueur");
      await charger();
    } catch (e) {
      setErreur(e.message);
    }
  }

  return (
    <section className="page-liste">
      <h1>Mes réservations</h1>
      <Message type="erreur">{erreur}</Message>

      {reservations === null && !erreur && <Message type="info">Chargement…</Message>}

      {reservations?.length === 0 && (
        <Message type="info">
          Vous n'avez aucune réservation. <Link to="/">Trouver un terrain</Link>
        </Message>
      )}

      <ul className="liste-cartes">
        {reservations?.map((r) => (
          <li key={r.idReservation} className="ligne-reservation">
            <div>
              <h2>{formaterDate(r.date)}, {r.heureDebut}</h2>
              <p>{r.dureeMinutes} min · {formaterPrix(r.montantTotal)}</p>
            </div>
            <BadgeStatut statut={r.statut} />
            <div className="actions">
              {r.statut === "EN_ATTENTE" && (
                <Link to={`/paiement/${r.idReservation}`} className="bouton bouton-carton">Payer</Link>
              )}
              {r.statut !== "ANNULEE" && (
                <button className="bouton bouton-rouge" onClick={() => annuler(r)}>Annuler</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
