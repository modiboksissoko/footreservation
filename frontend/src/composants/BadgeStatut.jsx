const LIBELLES = {
  EN_ATTENTE: "En attente de paiement",
  CONFIRMEE: "Confirmée",
  ANNULEE: "Annulée",
};

export default function BadgeStatut({ statut }) {
  return <span className={`badge badge-${statut.toLowerCase()}`}>{LIBELLES[statut] ?? statut}</span>;
}
