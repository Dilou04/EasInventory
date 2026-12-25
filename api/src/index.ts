import Fastify from "fastify";
import Database from "better-sqlite3";
import cors from '@fastify/cors';
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import fs from "node:fs"
import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { stringify, StringifyOptions } from "node:querystring";
import { REPL_MODE_SLOPPY } from "node:repl";
import { request } from "node:http";
import { table } from "node:console";

const fastify = Fastify();
const db = new Database('./database/database.sqlite3');

const colonneExiste = (table: string, colonne: string) => (db.prepare(`PRAGMA table_info(${table})`).all() as {name: string}[]).some(c => c.name === colonne);
if (!colonneExiste("inventaire", "pertes")){
    db.exec("ALTER TABLE inventaire ADD COLUMN pertes INTEGER");
}
if (!colonneExiste("contenir", "pertes")){
    db.exec("ALTER TABLE contenir ADD COLUMN pertes INTEGER NOT NULL DEFAULT 0")
}

//Dernier prix d'acaht connu sinon on le met a 0
const dernierPrix = (idProduit: string) => `(SELECT cp.prix_achat FROM comporter cp JOIN commande o ON o.id_commande = cp.id_commande WHERE cp.id_produit = ${idProduit} ORDER BY o.date DESC, o.id_commande DESC LIMIT 1)`;
const PRIX_ACHAT = `COALESCE(${dernierPrix("c.id_produit")}, 0)`;

//Enregistre un prix : une commande + une ligne dans comporter
const enregistrerPrix = db.transaction((idProduit: number, prix: number) => {
    const res = db.prepare("INSERT INTO commande (nom, date) VALUES (?, ?)")
        .run("Saisie du prix d'achat", new Date().toISOString());
    db.prepare("INSERT INTO comporter (prix_achat, id_produit, id_commande) VALUES (?, ?, ?)")
        .run(prix, idProduit, res.lastInsertRowid);
})

// Dossier ou les images sont stockées sur le serveur 
const uploadDir = path.resolve("./uploads");
fs.mkdirSync(uploadDir, { recursive: true });

// White liste pour les images (liste types d'images acceptées)
const allowType: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
};

// Autorisation pour les routes (GET, POST, PUT, ...)
fastify.register(cors, {
    origin: "http://localhost:5173",
    methods: ["POST", "GET", "PUT"]
});

// Active la lecture des requêtes multipart, avec une limite de 2 Mo par image
fastify.register(multipart, { limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// Rend les images disponibles depuis le navigateur
fastify.register(fastifyStatic, {
    root: uploadDir,
    prefix: "/uploads/",
})

fastify.post('/inventory', (request, reply) => {
    const { nom, lignes } = request.body as {
        nom?: string;
        lignes?: { id_produit: number; perte: number }[];
    }
    if (!Array.isArray(lignes) || lignes.length === 0) {
        return reply.code(400).send({ error: "Aucune ligne d'inventaire" });
    }
    for (const l of lignes) {
        if (!Number.isInteger(Number(l.id_produit)) || !Number.isInteger(Number(l.perte)) || Number(l.perte) < 0) {
            return reply.code(400).send({ error: "Ligne d'inventaire invalide" })
        }
    }

    const total = lignes.reduce((somme, l) => somme + Number(l.perte), 0);
    const enregistrer = db.transaction(() => {
        const res = db.prepare("INSERT INTO inventaire (nom, date, pertes) VALUES (?, ?, ?)")
            .run(nom ?? "Inventaire", new Date().toISOString(), total);
        const ajout = db.prepare("INSERT INTO contenir (id_produit, id_inventaire, pertes) VALUES (?, ?, ?)");
        for (const l of lignes) {
            ajout.run(Number(l.id_produit), res.lastInsertRowid, Number(l.perte));
        }
    })

    try {
        enregistrer();
        return reply.code(201).send({ ok: true });
    }
    catch (e) {
        console.error(e);
        return reply.code(400).send({ error: "Erreur lors de l'enregistrement de l'inventaire" });
    }
})

fastify.get("/inventory/dernier", (request, reply) => {
    const inv = db.prepare("SELECT id_inventaire, date, pertes FROM inventaire WHERE pertes IS NOT NULL ORDER BY id_inventaire DESC LIMIT 1").get() as {id_inventaire: number; date: string; pertes: number} | undefined;

    if (!inv){
        return {date: null, pertes: null, euros: null, produits: [] }
    }

    const produits = db.prepare(`SELECT c.id_produit, p.nom, c.pertes, c.pertes*${PRIX_ACHAT} AS euros FROM contenir c JOIN produits p ON p.id_produit = c.id_produit WHERE c.id_inventaire = ? ORDER BY p.nom`).all(inv.id_inventaire) as {id_produit: number; nom: string; pertes: number; euros: number}[];
    const euros = produits.reduce((somme, p) => somme + p.euros, 0);
    return { date: inv.date, pertes: inv.pertes, euros, produits };
})

fastify.get("/stats/pertes-mensuelles", () => {
    return db.prepare(`SELECT strftime('%Y-%m', i.date) AS mois, SUM(c.pertes * ${PRIX_ACHAT}) AS euros FROM contenir c JOIN inventaire i on i.id_inventaire= c.id_inventaire GROUP BY mois ORDER BY mois`).all();
})

fastify.post("/produits", async (request, reply) => {
    let name = "";
    let quantiteBrut = "";
    let lieuBrut = "";
    let prixBrut = "";
    let savedFileName: string | null = null;

    try {
        // On regarde ce que contient la requête
        for await (const part of request.parts()) {
            if (part.type === "field" && part.fieldname === "name") {
                // On récupère le nom du produit 
                name = String(part.value).trim();
            }
            else if (part.type === "field" && part.fieldname === "quantite") {
                quantiteBrut = String(part.value).trim();
            }
            else if (part.type === "field" && part.fieldname === "id_lieu") {
                lieuBrut = String(part.value).trim();
            }
            else if(part.type === "field" && part.fieldname === "prix_achat"){
                prixBrut = String(part.value).trim();
            }
            else if (part.type === "file" && part.fieldname === "image") {
                // On vérifie que le fichier recu à la bonne extension
                const ext = allowType[part.mimetype];
                if (!ext) {
                    part.file.resume();
                    return reply.code(400).send({ error: "Format d'image non supporté" });
                }

                // Génération d'un nom de fichier par le serveur
                const fileName = `${randomUUID()}${ext}`;

                // On met l'image qui arirve dans le fichier (elle arrive segmenté et on attend pas qu'elle soit arrivé en entier avant de la stocker)
                await pipeline(part.file, fs.createWriteStream(path.join(uploadDir, fileName)));

                // Si la limite est atteinte on tronque le fichier
                if (part.file.truncated) {
                    fs.unlinkSync(path.join(uploadDir, fileName));
                    return reply.code(413).send({ error: "Image trop lourde, 2Mo max" });
                }
                savedFileName = fileName;
            }
        }
    }
    catch (err) {

        // Erreur pendant l'upload on nettoie
        if (savedFileName) {
            fs.rmSync(path.join(uploadDir, savedFileName), { force: true });
            return reply.code(413).send({ error: "Erreur lors de l'envoie de l'image" });
        }
    }
    // Fonction qui supprime l'image si elle la validation échoue
    const nettoyerImage = () => {
        if (savedFileName) {
            fs.rmSync(path.join(uploadDir, savedFileName), { force: true });
        };
    }

    // Validation du nom
    if (!name) {
        nettoyerImage();
        return reply.code(400).send({ error: "Le nom n'est pas valide" });
    }

    const existant = db.prepare('SELECT id_produit FROM produits WHERE nom = ? COLLATE NOCASE').get(name); // COLLATE NOCASE <=> ne vois pas de diférence entre les majuscules et les minuscules
    if (existant) {
        nettoyerImage();
        return reply.code(409).send({ error: "Ce produit à déjà été saisie, veuillez le modifier" });
    }

    // Validation de la quantité (entier positif ou nul)
    const quantite = Number(quantiteBrut);
    if (quantiteBrut === "" || !Number.isInteger(quantite) || quantite < 0) {
        nettoyerImage();
        return reply.code(400).send({ error: "La quantité doit être un nombre entier et positif" })
    }

    // Validation du lieu (il doit exister dans la table)
    const idLieu = Number(lieuBrut);
    const lieu = db.prepare("SELECT id_lieu FROM 'lieu de stockage' where id_lieu = ?").get(idLieu);
    if (!lieu) {
        nettoyerImage();
        return reply.code(400).send({ error: "Lieu de stockage invalide" });
    }

    const prix = prixBrut === "" ? null : Number(prixBrut);
    if(prix !== null && (!Number.isFinite(prix) || prix < 0)){
        nettoyerImage();
        return reply.code(400).send({error : "Prix d'achat invalide"});
    }

    // Insertion dans les ddeux table en une seul transaction, si un échoue on n'enregistre rien
    const ajouterPrduit = db.transaction(() => {
        // 1) Le produit
        const res = db
            .prepare("INSERT INTO produits (nom, image) VALUES (?, ?)")
            .run(name, savedFileName);

        // 2) Le lien produit <-> lieu de stockage avec la qauntité 
        db.prepare("INSERT INTO stocker (quantite, id_produit, id_lieu) VALUES (?, ?, ?)")
            .run(quantite, res.lastInsertRowid, idLieu);

        if(prix !==  null){
            enregistrerPrix(Number(res.lastInsertRowid), prix);
        }
        return res.lastInsertRowid;
    });

    try {
        const idProduit = ajouterPrduit();
        return reply.code(201).send({ id_produit: idProduit, nom: name, image: savedFileName, quantite });
    }
    catch (e) {
        console.error(e);
        nettoyerImage();
        return reply.code(400).send({ error: "Erreur lors de l'enregistrement" });
    }
})


fastify.get("/produits", (request, reply) => {
    const query = db.prepare(`SELECT p.id_produit, p.nom, p.image, s.quantite, s.id_lieu, l.nom AS lieu, ${dernierPrix("p.id_produit")} AS prix_achat FROM produits p LEFT JOIN stocker s ON s.id_produit = p.id_produit LEFT JOIN 'lieu de stockage' l ON l.id_lieu = s.id_lieu`);
    reply.send(query.all());
});

fastify.put("/produits/:id/prix", (request, reply) =>{
    const id = Number((request.params as {id: string}).id);
    const {prix_achat} = request.body as {prix_achat?: number | string};
    const prix = Number(prix_achat);

    if (prix_achat === undefined || prix_achat === "" || !Number.isFinite(prix) || prix < 0){
        return reply.code(400).send({error: "Prix d'achat invalide"});
    }

    if(!db.prepare("SELECT id_produit FROM produits WHERE id_produit = ?").get(id)){
        return reply.code(404).send({error: "Produit introuvable"});
    }
    enregistrerPrix(id, prix);
    return reply.send({ok : true});
})

fastify.get("/lieux", (requets, reply) => {
    const query = db.prepare('SELECT id_lieu, nom FROM "lieu de stockage"');
    const lieux = query.all();
    reply.send(lieux);

})



fastify.post("/lieux", (request, reply) => {
    const { nom } = request.body as { nom: String };

    const name = nom ? nom.trim() : "";
    if (!name) {
        return reply.code(400).send({ error: "Le nom du lieu ne peux pas être vide" })
    }
    // On vérifie si le lieux existe déjà
    const existant = db.prepare('SELECT id_lieu FROM "lieu de stockage" WHERE nom = ? COLLATE NOCASE').get(name);
    if (existant) {
        return reply.code(409).send({ error: "Ce lieu existe déjà" });
    }

    try {
        const result = db.prepare('INSERT INTO "lieu de stockage" (nom) VALUES (?)').run(name);
        return reply.code(201).send({ id_lieu: result.lastInsertRowid, nom: name });
    }
    catch (e) {
        console.error(e);
        return reply.code(400).send({ error: "Erreur lors de l'enregistrement du lieu" });
    }
})

fastify.post("/stocks", (request, reply) => {
    const { id_produit, id_lieu, quantite } = request.body as any;

    const quantite_ajouter = Number(quantite);
    if (!Number.isInteger(quantite_ajouter) || quantite_ajouter <= 0) {
        return reply.code(400).send({ error: "La quantité doit être un entier supérieur à 0" });
    }

    // Le quantite = quantite + ? permet que la base de donnée fasse l'addition sans qu'on fasse tout le calcul en recupérant la valeur déjà en stock
    const result = db.prepare("UPDATE stocker SET quantite = quantite + ? where id_produit = ? and id_lieu = ?").run(quantite_ajouter, Number(id_produit), Number(id_lieu));

    if (result.changes === 0) {
        return reply.code(404).send({ error: "Le produit est introuvable dans ce lieu de stockage" });
    }
    const ligne = db.prepare("SELECT quantite FROM stocker WHERE id_produit = ? AND id_lieu = ?").get(Number(id_produit), Number(id_lieu)) as { quantite: number };
    return reply.send({ quantite: ligne.quantite });
})

fastify.get("/inventory", (request, reply) => {
    const query = db.prepare("SELECT nom, date FROM inventaire ");
    const inventory = query.all();
    reply.send(inventory);
})

fastify.put("/stocks", (request, reply) => {
    const { id_produit, id_lieu, quantite } = request.body as any;

    const nouvelleQuantite = Number(quantite);
    if (quantite === undefined || quantite === null || quantite === "" || !Number.isInteger(nouvelleQuantite) || nouvelleQuantite < 0) {
        return reply.code(400).send({ error: "La quantité doit être un entier positif ou nul" });
    }
    const result = db.prepare("UPDATE stocker SET quantite = ? WHERE id_produit = ? AND id_lieu = ?")
        .run(nouvelleQuantite, Number(id_produit), Number(id_lieu));

    if (result.changes === 0) {
        return reply.code(404).send({ error: "Le produit est introuvable dans ce lieu de stockage" })
    }

    return reply.send({ id_prooduit: Number(id_produit), id_lieu: Number(id_lieu), quantite: nouvelleQuantite });
})

fastify.listen({ port: 3000 });