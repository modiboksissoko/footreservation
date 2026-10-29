import { Routes, Route } from "react-router-dom";
import BarreNavigation from "./composants/BarreNavigation.jsx";
import RouteProtegee from "./composants/RouteProtegee.jsx";
import Accueil from "./pages/Accueil.jsx";
import Connexion from "./pages/Connexion.jsx";
import Inscription from "./pages/Inscription.jsx";
import MesReservations from "./pages/MesReservations.jsx";
import Paiement from "./pages/Paiement.jsx";
import TableauDeBordGerant from "./pages/TableauDeBordGerant.jsx";
import PageIntrouvable from "./pages/PageIntrouvable.jsx";

export default function App() {
  return (
    <>
      <BarreNavigation />
      <main className="contenu">
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/inscription" element={<Inscription />} />
          <Route
            path="/mes-reservations"
            element={
              <RouteProtegee role="JOUEUR">
                <MesReservations />
              </RouteProtegee>
            }
          />
          <Route
            path="/paiement/:idReservation"
            element={
              <RouteProtegee role="JOUEUR">
                <Paiement />
              </RouteProtegee>
            }
          />
          <Route
            path="/gerant"
            element={
              <RouteProtegee role="GERANT">
                <TableauDeBordGerant />
              </RouteProtegee>
            }
          />
          <Route path="*" element={<PageIntrouvable />} />
        </Routes>
      </main>
    </>
  );
}
