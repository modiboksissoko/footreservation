# Projet_nosql
# 🍽️ RestoManager — Catalogue de Restaurants & Réservations NoSQL

**RestoManager** est une application web basée sur une architecture **microservices** démontrant l'utilisation complémentaire de deux bases de données NoSQL : **MongoDB** (orientée document) et **Redis** (clé-valeur / in-memory).

---

## 📌 1. Vue d'ensemble du projet

L'application répond à deux besoins métier complémentaires :
1. **Gestion du catalogue de restaurants et des menus** (structures de données variées, imbriquées et flexibles).
2. **Gestion des réservations en temps réel** (haute performance, vérification instantanée des disponibilités et prévention du sur-réservation via des verrous).

---

## 🏗️ 2. Architecture des Microservices
+-----------------------+              +-------------------+
                 |  Service Catalogue    |  ─────────>  |   Base MongoDB    |
[ Client / Front ]  |  (Node.js / FastAPI)  |              |  (fiches & menus) |
+-----------------------+              +-------------------+
│
▼
+-----------------------+              +-------------------+
|  Service Réservation  |  ─────────>  |    Base Redis     |
|  (Node.js / FastAPI)  |              | (verrous & dispo) |
+-----------------------+              +-------------------+

### 🔹 Service 1 : Catalogue & Menus (`service-catalogue`)
* **Base de données :** **MongoDB**
* **Role :** Gestion CRUD des fiches restaurants, avis, horaires d'ouverture et cartes de plats.
* **Pourquoi MongoDB ?** Les restaurants ont des structures de menus très variables (entrées, plats, desserts, régimes spéciaux, suppléments, allergènes). Le modèle document JSON permet d'éviter les tables de jointure SQL complexes.

### 🔹 Service 2 : Réservations Temps Réel (`service-reservation`)
* **Base de données :** **Redis**
* **Rôle :** Gestion des créneaux horaires, contrôle des jauges de couverts disponibles et réservation instantanée.
* **Pourquoi Redis ?** La vérification et la décrémentation des places disponibles doivent se faire de manière atomique (`DECRBY`) avec une latence minimale (In-Memory) pour éviter le *overbooking*.

---

## 🗄️ 3. Modélisation des Données

### 📄 Document MongoDB — Collection `restaurants`

```json
{
  "_id": "60d5ec49f1a2c80015f8e4a1",
  "nom": "L'Ardoise Gourmande",
  "specialite": "Cuisine Française",
  "adresse": {
    "rue": "12 rue de la Paix",
    "ville": "Paris",
    "code_postal": "75002"
  },
  "capacite_max": 40,
  "horaires": {
    "midi": ["12:00", "12:30", "13:00", "13:30"],
    "soir": ["19:30", "20:00", "20:30", "21:00"]
  },
  "menu": [
    {
      "categorie": "Entrées",
      "nom": "Velouté de potimarron",
      "prix": 9.5,
      "allergenes": ["lactose"]
    },
    {
      "categorie": "Plats",
      "nom": "Risotto aux champignons sauvages",
      "prix": 18.0,
      "allergenes": []
    }
  ],
  "note_moyenne": 4.7
}
