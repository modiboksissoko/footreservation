import { useCallback, useEffect, useState } from "react";
import {
  ajouterTerrain,
  creerComplexe,
  desactiverTerrain,
  listerComplexes,
  modifierTarifTerrain,
} from "../api/services.js";
import { useAuthentification } from "../contexte/AuthContext.jsx";
import Message from "../composants/Message.jsx";
import { FORMATS, SURFACES, formaterPrix } from "../composants/outils.js";

const COMPLEXE_VIDE = { nom: "", adresse: "", ville: "" };
const TERRAIN_VIDE = { nom: "", format: "FOOT_5", surface: "SYNTHETIQUE", tarifHoraire: "" };

export default function TableauDeBordGerant() {
  const { utilisateur } = useAuthentification();
  const [complexes, setComplexes] = useState(null);
  const [erreur, setErreur] = useState("");
  const [nouveauComplexe, setNouveauComplexe] = useState(COMPLEXE_VIDE);

  const charger = useCallback(async () => {
    try {
      setComplexes(await listerComplexes(utilisateur.idUtilisateur));
    } catch (e) {
      setErreur(e.message);
    }
  }, [utilisateur.idUtilisateur]);

  useEffect(() => { charger(); }, [charger]);

  // Exécute une commande puis recharge la liste, en affichant l'erreur éventuelle
  async function executer(commande) {
    setErreur("");
    try {
      await commande();
      await charger();
    } catch (e) {
      setErreur(e.message);
    }
  }

  const soumettreComplexe = (e) => {
    e.preventDefault();
    // Commande : CreerComplexe
    executer(async () => {
      await creerComplexe({ ...nouveauComplexe, idGerant: utilisateur.idUtilisateur });
      setNouveauComplexe(COMPLEXE_VIDE);
    });
  };

  return (
    <section className="page-liste">
      <h1>Mes complexes et terrains</h1>
      <Message type="erreur">{erreur}</Message>

      <form className="formulaire-ligne" onSubmit={soumettreComplexe}>
        <h2>Ajouter un complexe</h2>
        <label>
          Nom
          <input value={nouveauComplexe.nom} onChange={(e) => setNouveauComplexe({ ...nouveauComplexe, nom: e.target.value })} required />
        </label>
        <label>
          Adresse
          <input value={nouveauComplexe.adresse} onChange={(e) => setNouveauComplexe({ ...nouveauComplexe, adresse: e.target.value })} required />
        </label>
        <label>
          Ville
          <input value={nouveauComplexe.ville} onChange={(e) => setNouveauComplexe({ ...nouveauComplexe, ville: e.target.value })} required />
        </label>
        <button className="bouton bouton-gazon">Créer le complexe</button>
      </form>

      {complexes === null && !erreur && <Message type="info">Chargement…</Message>}
      {complexes?.length === 0 && <Message type="info">Vous n'avez pas encore de complexe. Créez le premier ci-dessus.</Message>}

      {complexes?.map((complexe) => (
        <CarteComplexe key={complexe.idComplexe} complexe={complexe} executer={executer} />
      ))}
    </section>
  );
}

function CarteComplexe({ complexe, executer }) {
  const [terrain, setTerrain] = useState(TERRAIN_VIDE);
  const [tarifs, setTarifs] = useState({});

  const soumettreTerrain = (e) => {
    e.preventDefault();
    // Commande : AjouterTerrain  →  événement TerrainCree (réplica dans reservations + disponibilités)
    executer(async () => {
      await ajouterTerrain(complexe.idComplexe, { ...terrain, tarifHoraire: Number(terrain.tarifHoraire) });
      setTerrain(TERRAIN_VIDE);
    });
  };

  return (
    <article className="terrain">
      <header>
        <h2>{complexe.nom}</h2>
        <p>{complexe.adresse}, {complexe.ville}</p>
      </header>

      {complexe.terrains?.length === 0 && <p className="aide">Aucun terrain dans ce complexe.</p>}

      <ul className="liste-cartes">
        {complexe.terrains?.map((t) => (
          <li key={t.idTerrain} className={`ligne-terrain ${t.actif ? "" : "inactif"}`}>
            <div>
              <h3>{t.nom}</h3>
              <p>{FORMATS[t.format]} · {SURFACES[t.surface]} · {formaterPrix(t.tarifHoraire)} / heure</p>
            </div>
            {t.actif ? (
              <div className="actions">
                <label className="tarif">
                  Nouveau tarif (€)
                  <input
                    type="number" min="0" step="0.5"
                    value={tarifs[t.idTerrain] ?? ""}
                    onChange={(e) => setTarifs({ ...tarifs, [t.idTerrain]: e.target.value })}
                  />
                </label>
                <button
                  className="bouton bouton-gazon"
                  disabled={!tarifs[t.idTerrain]}
                  // Commande : ModifierTarifTerrain  →  événement TerrainTarifModifie
                  onClick={() => executer(() => modifierTarifTerrain(t.idTerrain, Number(tarifs[t.idTerrain])))}
                >
                  Modifier le tarif
                </button>
                <button
                  className="bouton bouton-rouge"
                  // Commande : DesactiverTerrain  →  événement TerrainDesactive
                  onClick={() => window.confirm(`Désactiver « ${t.nom} » ?`) && executer(() => desactiverTerrain(t.idTerrain))}
                >
                  Désactiver
                </button>
              </div>
            ) : (
              <span className="badge badge-annulee">Désactivé</span>
            )}
          </li>
        ))}
      </ul>

      <form className="formulaire-ligne" onSubmit={soumettreTerrain}>
        <h3>Ajouter un terrain</h3>
        <label>
          Nom
          <input value={terrain.nom} onChange={(e) => setTerrain({ ...terrain, nom: e.target.value })} required />
        </label>
        <label>
          Format
          <select value={terrain.format} onChange={(e) => setTerrain({ ...terrain, format: e.target.value })}>
            {Object.entries(FORMATS).map(([c, l]) => <option key={c} value={c}>{l}</option>)}
          </select>
        </label>
        <label>
          Surface
          <select value={terrain.surface} onChange={(e) => setTerrain({ ...terrain, surface: e.target.value })}>
            {Object.entries(SURFACES).map(([c, l]) => <option key={c} value={c}>{l}</option>)}
          </select>
        </label>
        <label>
          Tarif horaire (€)
          <input type="number" min="0" step="0.5" value={terrain.tarifHoraire} onChange={(e) => setTerrain({ ...terrain, tarifHoraire: e.target.value })} required />
        </label>
        <button className="bouton bouton-gazon">Ajouter le terrain</button>
      </form>
    </article>
  );
}
