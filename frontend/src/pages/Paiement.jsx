import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { payerReservation, recupererReservation } from "../api/services.js";
import BadgeStatut from "../composants/BadgeStatut.jsx";
import Message from "../composants/Message.jsx";
import { formaterDate, formaterPrix } from "../composants/outils.js";

const INTERVALLE_MS = 2000;
const ESSAIS_MAX = 15;

export default function Paiement() {
  const { idReservation } = useParams();
  const [reservation, setReservation] = useState(null);
  const [moyenPaiement, setMoyenPaiement] = useState("CARTE");
  const [erreur, setErreur] = useState("");
  const [etape, setEtape] = useState("saisie"); // saisie | envoi | attente | termine
  const minuteur = useRef(null);

  useEffect(() => {
    recupererReservation(idReservation).then(setReservation).catch((e) => setErreur(e.message));
    return () => clearTimeout(minuteur.current);
  }, [idReservation]);

  // La confirmation est asynchrone (saga) : PaiementReussi → ReservationConfirmee.
  // On interroge donc le service-reservations jusqu'à ce que le statut change.
  function suivreStatut(essai = 1) {
    minuteur.current = setTimeout(async () => {
      try {
        const maj = await recupererReservation(idReservation);
        setReservation(maj);
        if (maj.statut !== "EN_ATTENTE") {
          setEtape("termine");
        } else if (essai < ESSAIS_MAX) {
          suivreStatut(essai + 1);
        } else {
          setErreur("La confirmation prend plus de temps que prévu. Consultez « Mes réservations » dans un instant.");
          setEtape("termine");
        }
      } catch (e) {
        setErreur(e.message);
        setEtape("termine");
      }
    }, INTERVALLE_MS);
  }

  async function payer(e) {
    e.preventDefault();
    setErreur("");
    setEtape("envoi");
    try {
      // Commande : PayerReservation
      await payerReservation({
        idReservation,
        montant: reservation.montantTotal,
        moyenPaiement,
      });
      setEtape("attente");
      suivreStatut();
    } catch (err) {
      setErreur(err.message);
      setEtape("saisie");
    }
  }

  if (!reservation) {
    return <section className="carte-formulaire"><Message type={erreur ? "erreur" : "info"}>{erreur || "Chargement…"}</Message></section>;
  }

  return (
    <section className="carte-formulaire">
      <h1>Paiement</h1>

      <dl className="recap">
        <div><dt>Date</dt><dd>{formaterDate(reservation.date)}</dd></div>
        <div><dt>Heure</dt><dd>{reservation.heureDebut} ({reservation.dureeMinutes} min)</dd></div>
        <div><dt>Statut</dt><dd><BadgeStatut statut={reservation.statut} /></dd></div>
        <div className="recap-total"><dt>Total</dt><dd>{formaterPrix(reservation.montantTotal)}</dd></div>
      </dl>

      {etape === "termine" && reservation.statut === "CONFIRMEE" && (
        <>
          <Message type="succes">Réservation confirmée. Un email de confirmation vous a été envoyé.</Message>
          <Link to="/mes-reservations" className="bouton bouton-gazon">Voir mes réservations</Link>
        </>
      )}

      {etape === "termine" && reservation.statut === "ANNULEE" && (
        <>
          <Message type="erreur">Le paiement a échoué : la réservation est annulée et le créneau est de nouveau libre.</Message>
          <Link to="/" className="bouton bouton-gazon">Choisir un autre créneau</Link>
        </>
      )}

      {etape === "attente" && <Message type="info">Paiement envoyé. Confirmation de votre réservation en cours…</Message>}

      {(etape === "saisie" || etape === "envoi") && reservation.statut === "EN_ATTENTE" && (
        <form onSubmit={payer}>
          <fieldset>
            <legend>Moyen de paiement</legend>
            <label className="choix">
              <input type="radio" name="moyen" value="CARTE" checked={moyenPaiement === "CARTE"} onChange={(e) => setMoyenPaiement(e.target.value)} />
              Carte bancaire
            </label>
            <label className="choix">
              <input type="radio" name="moyen" value="PAYPAL" checked={moyenPaiement === "PAYPAL"} onChange={(e) => setMoyenPaiement(e.target.value)} />
              PayPal
            </label>
          </fieldset>
          <Message type="erreur">{erreur}</Message>
          <button className="bouton bouton-carton" disabled={etape === "envoi"}>
            {etape === "envoi" ? "Paiement…" : `Payer ${formaterPrix(reservation.montantTotal)}`}
          </button>
        </form>
      )}

      {etape === "termine" && erreur && <Message type="erreur">{erreur}</Message>}
    </section>
  );
}
