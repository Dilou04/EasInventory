# EasInventory : Gestion des stocks

> Application dédiée à la gestion des stocks et à la réalisation des inventaires dans la restauration, enrichie par l'intelligence artificielle.

---

## 📋 Présentation du projet

Ce projet consiste à développer une application destinée à faciliter la gestion des stocks et la réalisation des inventaires dans les restaurants.

L'idée est née d'un constat réalisé lors d'un stage en restauration : la gestion des stocks et les inventaires représentent une tâche chronophage et parfois complexe pour les employés.

L'application a donc pour objectif de simplifier ces opérations, de réduire le temps consacré aux inventaires et d'améliorer le suivi des produits disponibles. Une intelligence artificielle sera également intégrée afin de faciliter l'ajout des produits en stock à partir des bons de commande ou de livraison.

---

## 🎯 Objectifs

- Simplifier la gestion quotidienne des stocks.
- Réduire le temps nécessaire à la réalisation des inventaires.
- Faciliter le suivi des quantités disponibles.
- Automatiser partiellement l'ajout des produits lors de la réception des commandes.
- Identifier les pertes et suivre leur coût.

---

## ✨ Fonctionnalités

### 1. Inventaire
L'application permet de réaliser un inventaire des produits présents dans le restaurant :
- Affichage de la liste des produits enregistrés en stock.
- Affichage des quantités théoriques.
- Saisie manuelle des quantités réellement présentes.
- Mise à jour des stocks à partir des quantités saisies.
- Calcul des écarts entre le stock théorique et le stock réel.
- Enregistrement des pertes dans les statistiques.
- Barre de recherche pour retrouver rapidement un produit.

### 2. Gestion des stocks
La gestion des stocks s'articule autour de deux parties :

#### Consultation des stocks
- Visualisation des quantités disponibles pour chaque produit.
- Recherche d'un produit.
- Facilitation de la préparation des commandes fournisseurs.

#### Mise à jour des stocks
- Ajout manuel des quantités réceptionnées.
- Lecture des bons de commande ou de livraison grâce à une intelligence artificielle.
- Présentation des informations détectées pour vérification par un employé.
- Validation des quantités avant leur ajout au stock.
- Possibilité d'ajouter manuellement de nouveaux produits.
- Possibilité de conserver ou de supprimer les références qui ne sont plus utilisées.

### 3. Statistiques
Un espace dédié aux statistiques permettra de suivre l'activité du restaurant :
- Consultation des produits commandés par mois ou par année.
- Suivi des pertes par produit.
- Calcul du coût des pertes.
- Consultation du coût total des pertes.

---

## 🛠️ Technologies utilisées

| Domaine | Technologie |
| :--- | :--- |
| **Application** | PWA |
| **Environnement de développement** | VS Code |
| **Langages de programmation** | HTML – CSS – TypeScript |
| **Base de données** | MySQL |
| **Communication** | API |
| **Intelligence artificielle** | Modèle de langage (LLM) |

---

## 🗄️ Architecture et base de données

L'application repose sur une base de données **MySQL** permettant de stocker et d'organiser les informations nécessaires à la gestion du restaurant.

La modélisation comprend notamment les entités suivantes :

| Entité | Rôle |
| :--- | :--- |
| **Personnel** | Gestion des informations des employés |
| **Produit** | Référencement des produits |
| **Lieu de stockage** | Gestion des différents lieux de stockage |
| **Commande** | Enregistrement des commandes |
| **Inventaire** | Conservation des informations des inventaires |

Des **tables de liaison** permettent également de gérer :
- Les quantités de produits présentes dans les lieux de stockage.
- Les produits associés aux commandes.
- Les produits concernés par les inventaires.
- Les employés responsables des inventaires.

---

## 🤖 Fonctionnement de l'intelligence artificielle

L'application prévoit l'intégration d'un modèle de langage (LLM) pour faciliter le traitement des bons de commande ou de livraison :

1. L'employé importe ou scanne un bon de commande ou de livraison.
2. Le modèle d'intelligence artificielle analyse le document.
3. Les produits et les quantités détectés sont extraits.
4. Un récapitulatif des informations reconnues est présenté à l'employé.
5. L'employé vérifie les informations avec le document original.
6. Après validation, les quantités sont ajoutées au stock.

> **Note :** La validation humaine permet de contrôler les informations extraites avant toute modification des stocks.

---

## 📱 Compatibilité et accessibilité

- **Systèmes d'exploitation :** Android & iOS
- **Objectif d'accessibilité :** conformité **WCAG 2.1 niveau AA**

---

## 👤 Auteur

**Dylan PRIMARD**  
Projet 4A – 2026-2027