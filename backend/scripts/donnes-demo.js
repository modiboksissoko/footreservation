const HOTE = process.env.HOTE ?? "http://localhost";
const URL_UTILISATEURS = `${HOTE}:8081`;
const URL_TERRAINS = `${HOTE}:8082`;
const URL_RESERVATIONS = `${HOTE}:8083`;
const URL_PAIEMENTS = `${HOTE}:8084`;
const MOT_DE_PASSE = "demo12345";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function appeler(url, { methode = "GET", corps, jeton } = {}) {
  const reponse = await fetch(url, {
    method: methode,
    headers: { "Content-Type": "application/json", ...(jeton && { Authorization: `Bearer ${jeton}` }) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const donnees = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    const erreur = new Error(`${methode} ${url} → ${reponse.status} ${donnees?.message ?? ""}`);
    erreur.statut = reponse.status;
    throw erreur;
  }
  return donnees;
}

// Crée le compte s'il n'existe pas, puis se connecte et renvoie { jeton, utilisateur }
async function connecter(compte) {
  try {
    await appeler(`${URL_UTILISATEURS}/inscription`, { methode: "POST", corps: compte });
    console.log(`Compte créé : ${compte.email}`);
  } catch (e) {
    if (e.statut !== 409) throw e; // 409 = le compte existe déjà
  }
  return appeler(`${URL_UTILISATEURS}/connexion`, {
    methode: "POST",
    corps: { email: compte.email, motDePasse: compte.motDePasse },
  });
}

const t = (nom, format, surface, tarifHoraire) => ({ nom, format, surface, tarifHoraire });
const S = "SYNTHETIQUE", G = "GAZON_NATUREL", I = "SALLE";

// ---------------------------------------------------------------- gérants, complexes, terrains
const gerants = [
  {
    compte: { nom: "Martin", prenom: "Lea", email: "lea.gerante@demo.fr" },
    complexes: [
      { nom: "Five Paris 15", adresse: "12 rue du Stade", ville: "Paris",
        terrains: [t("Terrain A", "FOOT_5", S, 50), t("Terrain B", "FOOT_5", S, 55), t("Terrain C", "FOOT_5", S, 50), t("Grand terrain", "FOOT_8", S, 90)] },
      { nom: "Urban Foot Paris 12", adresse: "45 avenue des Sports", ville: "Paris",
        terrains: [t("Arena indoor 1", "FOOT_5", I, 80), t("Arena indoor 2", "FOOT_5", I, 80), t("Futsal 1", "FUTSAL", I, 60)] },
    ],
  },
  {
    compte: { nom: "Bernard", prenom: "Sofiane", email: "sofiane.gerant@demo.fr" },
    complexes: [
      { nom: "Le Five de Belleville", adresse: "3 rue des Pyrénées", ville: "Paris",
        terrains: [t("Belleville 1", "FOOT_5", S, 45), t("Belleville 2", "FOOT_5", S, 45), t("Belleville 3", "FOOT_7", S, 70)] },
      { nom: "Stade des Lilas", adresse: "8 boulevard Jean Jaurès", ville: "Lyon",
        terrains: [t("Terrain 1", "FOOT_7", S, 70), t("Terrain 2", "FOOT_11", G, 140), t("Terrain 3", "FOOT_5", S, 48)] },
    ],
  },
  {
    compte: { nom: "Durand", prenom: "Karim", email: "karim.gerant@demo.fr" },
    complexes: [
      { nom: "Lyon Soccer Park", adresse: "27 quai Claude Bernard", ville: "Lyon",
        terrains: [t("Parc 1", "FOOT_5", S, 52), t("Parc 2", "FOOT_5", S, 52), t("Parc 3", "FOOT_8", S, 85)] },
      { nom: "Vieux-Port Foot", adresse: "14 quai du Port", ville: "Marseille",
        terrains: [t("Port 1", "FOOT_5", S, 42), t("Port 2", "FOOT_5", S, 42), t("Port 3", "FOOT_7", S, 65)] },
    ],
  },
  {
    compte: { nom: "Petit", prenom: "Camille", email: "camille.gerante@demo.fr" },
    complexes: [
      { nom: "Marseille Arena", adresse: "90 avenue du Prado", ville: "Marseille",
        terrains: [t("Arena 1", "FOOT_5", I, 70), t("Arena 2", "FUTSAL", I, 55), t("Stade principal", "FOOT_11", G, 130)] },
      { nom: "Lille Five Center", adresse: "5 rue Solférino", ville: "Lille",
        terrains: [t("Center 1", "FOOT_5", S, 40), t("Center 2", "FOOT_5", S, 40), t("Center 3", "FOOT_7", S, 60)] },
    ],
  },
  {
    compte: { nom: "Moreau", prenom: "Yanis", email: "yanis.gerant@demo.fr" },
    complexes: [
      { nom: "Toulouse Foot Club", adresse: "21 allée Jean Jaurès", ville: "Toulouse",
        terrains: [t("Garonne 1", "FOOT_5", S, 38), t("Garonne 2", "FOOT_5", S, 38), t("Garonne 3", "FOOT_8", S, 75)] },
      { nom: "Bordeaux Indoor", adresse: "33 cours de la Marne", ville: "Bordeaux",
        terrains: [t("Salle 1", "FOOT_5", I, 65), t("Salle 2", "FUTSAL", I, 58)] },
    ],
  },
];

// ---------------------------------------------------------------- joueurs
const joueurs = [
  ["Gomez", "Esteban"], ["Dupont", "Lucas"], ["Leroy", "Hugo"], ["Roux", "Nathan"],
  ["Fournier", "Enzo"], ["Girard", "Mathis"], ["Bonnet", "Ethan"], ["Lambert", "Noah"],
  ["Mercier", "Adam"], ["Blanc", "Rayan"], ["Garnier", "Tom"], ["Faure", "Ilyes"],
].map(([nom, prenom]) => ({
  nom, prenom, email: `${prenom.toLowerCase()}.${nom.toLowerCase()}@demo.fr`, motDePasse: MOT_DE_PASSE, role: "JOUEUR",
}));

// ---------------------------------------------------------------- 1) complexes et terrains
const jetonsGerants = [];
for (const { compte, complexes } of gerants) {
  const { jeton } = await connecter({ ...compte, motDePasse: MOT_DE_PASSE, role: "GERANT" });
  jetonsGerants.push(jeton);
  const existants = await appeler(`${URL_TERRAINS}/complexes`, { jeton });

  for (const { terrains, ...infos } of complexes) {
    let complexe = existants.find((c) => c.nom === infos.nom);
    if (!complexe) {
      complexe = await appeler(`${URL_TERRAINS}/complexes`, { methode: "POST", jeton, corps: infos });
      console.log(`Complexe créé : ${infos.nom} (${infos.ville})`);
    }
    for (const terrain of terrains) {
      if (complexe.terrains.some((x) => x.nom === terrain.nom)) continue;
      complexe = await appeler(`${URL_TERRAINS}/complexes/${complexe.idComplexe}/terrains`, { methode: "POST", jeton, corps: terrain });
      console.log(`  Terrain ajouté : ${terrain.nom} (${terrain.format}, ${terrain.tarifHoraire} €/h)`);
    }
  }
}

// Liste de tous les terrains (avec leurs identifiants) pour créer les réservations
const tousTerrains = [];
for (const jeton of jetonsGerants) {
  for (const c of await appeler(`${URL_TERRAINS}/complexes`, { jeton })) {
    c.terrains.forEach((x) => tousTerrains.push({ idTerrain: x.idTerrain, nom: x.nom, ville: c.ville }));
  }
}
console.log(`\n${tousTerrains.length} terrains au total. Attente de la réplication entre services…`);
await pause(5000);

// ---------------------------------------------------------------- 2) joueurs et réservations
const dateDans = (jours) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
};
const heures = ["18:00", "19:00", "20:00", "21:00"];
let creees = 0, payees = 0, annulees = 0;

for (const [i, compte] of joueurs.entries()) {
  const { jeton } = await connecter(compte);

  for (let k = 0; k < 3; k++) {
    const terrain = tousTerrains[(i * 7 + k * 5) % tousTerrains.length];
    const corps = {
      idTerrain: terrain.idTerrain,
      date: dateDans(1 + ((i + k) % 5)),
      heureDebut: heures[(i + k * 2) % heures.length],
      dureeMinutes: 60,
    };

    let reservation = null;
    for (let essai = 1; essai <= 5 && !reservation; essai++) {
      try {
        reservation = await appeler(URL_RESERVATIONS, { methode: "POST", jeton, corps });
      } catch (e) {
        if (e.statut === 409) break;              // créneau déjà pris : on passe
        if (e.statut === 404) await pause(2000);  // terrain pas encore répliqué : on réessaie
        else throw e;
      }
    }
    if (!reservation) continue;
    creees++;

    if ((i + k) % 6 === 5) {
      // quelques réservations annulées pour varier les statuts
      await appeler(`${URL_RESERVATIONS}/${reservation.idReservation}/annulation`, { methode: "POST", jeton, corps: { motif: "Annulée (démo)" } });
      annulees++;
    } else {
      await appeler(URL_PAIEMENTS, {
        methode: "POST", jeton,
        corps: { idReservation: reservation.idReservation, montant: reservation.montantTotal, moyenPaiement: (i + k) % 2 ? "CARTE" : "PAYPAL" },
      });
      payees++;
    }
  }
}

console.log(`\nRéservations : ${creees} créées, ${payees} payées, ${annulees} annulées.`);
console.log("Patientez quelques secondes : confirmations, créneaux et emails se calculent à partir des événements.");
console.log(`\nComptes de démonstration (mot de passe : ${MOT_DE_PASSE}) :`);
console.log("  gérants : lea.gerante@demo.fr, sofiane.gerant@demo.fr, karim.gerant@demo.fr, camille.gerante@demo.fr, yanis.gerant@demo.fr");
console.log("  joueurs : esteban.gomez@demo.fr, lucas.dupont@demo.fr, hugo.leroy@demo.fr, … (prenom.nom@demo.fr)");
console.log("  villes  : Paris, Lyon, Marseille, Lille, Toulouse, Bordeaux");