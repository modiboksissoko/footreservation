# Projet_nosql

Markdown
# ⚽ Foot — Catalogue de Terrains de Foot & Réservations NoSQL

**Foot** est une application web basée sur une architecture **microservices** démontrant l'utilisation complémentaire de deux bases de données NoSQL : **MongoDB** (orientée document) et **Redis** (clé-valeur / in-memory).

---

## 📌 1. Vue d'ensemble du projet

L'application répond à deux besoins métier complémentaires :
1. **Gestion du catalogue de complexes et terrains de football** (formats 5v5, 7v7, 11v11, types de surface, tarifs variables et équipements).
2. **Gestion des réservations de créneaux en temps réel** (haute performance, vérification instantanée des disponibilités et prévention des doublons de réservation).

---

## 🏗️ 2. Architecture des Microservices

                 +-----------------------+              +-------------------+
                 |  Service Catalogue    |  ─────────>  |   Base MongoDB    |
[ Client / Front ]  |  (Node.js / FastAPI)  |              | (fiches & terrains|
+-----------------------+              +-------------------+
│
▼
+-----------------------+              +-------------------+
|  Service Réservation  |  ─────────>  |    Base Redis     |
|  (Node.js / FastAPI)  |              | (verrous & dispo) |
+-----------------------+              +-------------------+


### 🔹 Service 1 : Catalogue & Terrains (`service-catalogue`)
* **Base de données :** **MongoDB**
* **Rôle :** Gestion CRUD des complexes sportifs, des fiches de terrains, des surfaces (synthétique, indoor, gazon naturel) et des équipements (douches, éclairage, chasubles).
* **Pourquoi MongoDB ?** Les critères des terrains et leurs grilles tarifaires sont très hétérogènes. Le modèle document JSON permet d'ajouter des options spécifiques sans contrainte de schéma rigide.

### 🔹 Service 2 : Réservations Temps Réel (`service-reservation`)
* **Base de données :** **Redis**
* **Rôle :** Gestion des créneaux horaires, contrôle de la disponibilité des terrains et verrouillage temporaire lors du processus de réservation.
* **Pourquoi Redis ?** La réservation d'un créneau unique nécessite des opérations atomiques (`SETNX` ou décrémentation) en mémoire vive avec une latence minimale pour éviter que deux utilisateurs ne réservent le même terrain au même moment (*double-booking*).

---

## 🗄️ 3. Modélisation des Données

### 📄 Document MongoDB — Collection `terrains`

```json
{
  "_id": "60d5ec49f1a2c80015f8e4a1",
  "nom": "Terrain Arena 5 - Indoor",
  "complexe": "UrbanFoot Club",
  "format": "5v5",
  "surface": "Synthétique indoor",
  "adresse": {
    "rue": "45 avenue des Sports",
    "ville": "Paris",
    "code_postal": "75012"
  },
  "tarif_horaire_base": 80.0,
  "equipements": ["vestiaires", "douches", "eclairage", "ballon_fourni", "parking"],
  "creneaux_ouverture": ["10:00", "11:30", "14:00", "15:30", "17:00", "18:30", "20:00", "21:30"],
  "note_moyenne": 4.8
}
      "allergenes": []
    }
  ],
  "note_moyenne": 4.7
}
