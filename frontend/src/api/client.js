// Petit client HTTP : ajoute le jeton, convertit les erreurs en messages lisibles.
const CLE_JETON = "footreservation_jeton";

export const lireJeton = () => localStorage.getItem(CLE_JETON);
export const enregistrerJeton = (jeton) => localStorage.setItem(CLE_JETON, jeton);
export const effacerJeton = () => localStorage.removeItem(CLE_JETON);

export async function appeler(chemin, { methode = "GET", corps, parametres } = {}) {
  const url = new URL(chemin, window.location.origin);
  if (parametres) {
    Object.entries(parametres).forEach(([cle, valeur]) => {
      if (valeur !== undefined && valeur !== "") url.searchParams.set(cle, valeur);
    });
  }

  const entetes = { "Content-Type": "application/json" };
  const jeton = lireJeton();
  if (jeton) entetes.Authorization = `Bearer ${jeton}`;

  let reponse;
  try {
    reponse = await fetch(url, {
      method: methode,
      headers: entetes,
      body: corps ? JSON.stringify(corps) : undefined,
    });
  } catch {
    throw new Error("Le serveur est injoignable. Vérifiez que les services sont lancés.");
  }

  const donnees = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    throw new Error(donnees?.message || `Erreur ${reponse.status}`);
  }
  return donnees;
}
