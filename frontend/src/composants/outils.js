export const FORMATS = {
  FOOT_5: "Foot à 5",
  FOOT_7: "Foot à 7",
  FOOT_8: "Foot à 8",
  FOOT_11: "Foot à 11",
  FUTSAL: "Futsal",
};

export const SURFACES = {
  SYNTHETIQUE: "Synthétique",
  GAZON_NATUREL: "Gazon naturel",
  SALLE: "En salle",
};

export const formaterPrix = (montant) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(montant);

export const formaterDate = (dateIso) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(`${dateIso}T12:00:00`)
  );

export const demain = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};
