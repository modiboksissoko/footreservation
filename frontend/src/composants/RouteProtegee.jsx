import { Navigate, useLocation } from "react-router-dom";
import { useAuthentification } from "../contexte/AuthContext.jsx";

export default function RouteProtegee({ role, children }) {
  const { utilisateur } = useAuthentification();
  const lieu = useLocation();

  if (!utilisateur) return <Navigate to="/connexion" state={{ depuis: lieu.pathname }} replace />;
  if (role && utilisateur.role !== role) return <Navigate to="/" replace />;
  return children;
}
