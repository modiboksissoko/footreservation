import { createContext, useContext, useState } from "react";
import { enregistrerJeton, effacerJeton } from "../api/client.js";
import { seConnecter } from "../api/services.js";

const CLE_UTILISATEUR = "footreservation_utilisateur";
const ContexteAuthentification = createContext(null);

export function FournisseurAuthentification({ children }) {
  const [utilisateur, setUtilisateur] = useState(() => {
    const stocke = localStorage.getItem(CLE_UTILISATEUR);
    return stocke ? JSON.parse(stocke) : null;
  });

  async function connecter(email, motDePasse) {
    // Réponse attendue : { jeton, utilisateur: { idUtilisateur, nom, prenom, email, role } }
    const { jeton, utilisateur: u } = await seConnecter(email, motDePasse);
    enregistrerJeton(jeton);
    localStorage.setItem(CLE_UTILISATEUR, JSON.stringify(u));
    setUtilisateur(u);
    return u;
  }

  function deconnecter() {
    effacerJeton();
    localStorage.removeItem(CLE_UTILISATEUR);
    setUtilisateur(null);
  }

  return (
    <ContexteAuthentification.Provider value={{ utilisateur, connecter, deconnecter }}>
      {children}
    </ContexteAuthentification.Provider>
  );
}

export const useAuthentification = () => useContext(ContexteAuthentification);
