import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { FournisseurAuthentification } from "./contexte/AuthContext.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("racine")).render(
  <React.StrictMode>
    <BrowserRouter>
      <FournisseurAuthentification>
        <App />
      </FournisseurAuthentification>
    </BrowserRouter>
  </React.StrictMode>
);
