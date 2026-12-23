// Exécuté par le compte administrateur : replica set (si demandé), rôles, comptes,
// validation et index. Le script peut être relancé sans danger.
const env = process.env;

if (env.MONGO_REPLICATION === "1") {
  try {
    rs.status();
  } catch (e) {
    rs.initiate({
      _id: "rs0",
      members: [
        { _id: 0, host: "mongo1:27017", priority: 2 }, // primaire préféré
        { _id: 1, host: "mongo2:27017" },
        { _id: 2, host: "mongo3:27017" },
      ],
    });
  }
  while (!db.hello().isWritablePrimary) sleep(500);
}

// Droits limités aux collections utiles à chaque composant.
const droits = {
  agri_app: {
    fiches_maladies: ["find", "insert", "update"],
    signalements: ["find", "insert", "update"],
    alertes: ["find", "update"],
    diagnostics_complets: ["find", "insert", "update"],
  },
  agri_worker: {
    signalements: ["find", "update"],
    alertes: ["find", "insert", "update", "remove"],
    journaux_inference: ["find", "insert", "update", "remove"],
    // Seulement pour effacer les documents d'un compte supprimé.
    diagnostics_complets: ["find", "remove"],
  },
  agri_readonly: {
    fiches_maladies: ["find"],
    signalements: ["find"],
    alertes: ["find"],
  },
};
const motsDePasse = {
  agri_app: env.MONGO_APP_PASSWORD,
  agri_worker: env.MONGO_WORKER_PASSWORD,
  agri_readonly: env.MONGO_READONLY_PASSWORD,
};

const position = {
  bsonType: "object",
  required: ["type", "coordinates"],
  properties: {
    type: { enum: ["Point"] },
    coordinates: { bsonType: "array", minItems: 2, maxItems: 2 }, // longitude, latitude
  },
};
const schemas = {
  fiches_maladies: {
    required: ["maladie_id", "langue", "nom", "symptomes", "causes", "traitements"],
    properties: {
      maladie_id: { bsonType: "int" },
      langue: { enum: ["fr", "ar"] },
      nom: { bsonType: "string" },
      symptomes: { bsonType: "array" },
      causes: { bsonType: "array" },
      traitements: { bsonType: "array" },
    },
  },
  signalements: {
    required: ["uuid", "maladie_id", "position", "statut", "alertes_creees", "date"],
    properties: {
      uuid: { bsonType: "string" },
      utilisateur_id: { bsonType: ["int", "null"] }, // null : compte supprimé
      maladie_id: { bsonType: "int" },
      position,
      commentaire: { bsonType: "string", maxLength: 500 },
      statut: { enum: ["en_attente", "confirme", "rejete"] },
      alertes_creees: { bsonType: "bool" },
      date: { bsonType: "date" },
    },
  },
  alertes: {
    required: ["utilisateur_id", "signalement_uuid", "distance", "lue", "date"],
    properties: {
      utilisateur_id: { bsonType: "int" },
      signalement_uuid: { bsonType: "string" },
      distance: { bsonType: ["double", "int"] }, // en mètres
      lue: { bsonType: "bool" },
      date: { bsonType: "date" },
    },
  },
  journaux_inference: { required: ["diagnostic_id", "version", "date"] },
  // Schéma léger : le détail suit la réponse de l'IA et peut évoluer sans migration.
  diagnostics_complets: {
    required: ["diagnostic_id", "utilisateur_id", "langue", "est_une_plante", "date"],
    properties: { langue: { enum: ["fr", "ar"] }, utilisateur_id: { bsonType: "int" } },
  },
};
const index = {
  fiches_maladies: [[{ maladie_id: 1, langue: 1 }, { unique: true }]],
  signalements: [
    [{ uuid: 1 }, { unique: true }],
    [{ position: "2dsphere" }, {}],
    [{ maladie_id: 1, date: 1 }, {}],
    [{ utilisateur_id: 1 }, {}],
    // Index partiel : ne contient que les signalements encore à traiter par le worker.
    [{ date: 1 }, { name: "a_traiter", partialFilterExpression: { alertes_creees: false } }],
  ],
  alertes: [[{ utilisateur_id: 1, signalement_uuid: 1 }, { unique: true }]],
  diagnostics_complets: [
    [{ diagnostic_id: 1, langue: 1 }, { unique: true }],
    [{ utilisateur_id: 1, date: -1 }, {}],
  ],
  journaux_inference: [
    [{ diagnostic_id: 1 }, { unique: true }],
    [{ date: 1 }, { expireAfterSeconds: 90 * 24 * 3600 }], // effacement après 90 jours
  ],
};

// La base de test reçoit les mêmes droits : les tests vérifient les vrais comptes.
for (const nom of ["agrivision", "agrivision_test"]) {
  const base = db.getSiblingDB(nom);
  const existantes = base.getCollectionNames();
  for (const [collection, schema] of Object.entries(schemas)) {
    const validator = { $jsonSchema: { bsonType: "object", ...schema } };
    if (existantes.includes(collection)) base.runCommand({ collMod: collection, validator });
    else base.createCollection(collection, { validator });
    for (const [cles, options] of index[collection]) base[collection].createIndex(cles, options);
  }
  for (const [compte, collections] of Object.entries(droits)) {
    const role = "role_" + compte;
    const privileges = Object.entries(collections).map(([collection, actions]) => ({
      resource: { db: nom, collection },
      actions,
    }));
    if (base.getRole(role)) base.updateRole(role, { privileges, roles: [] });
    else base.createRole({ role, privileges, roles: [] });
  }
}
const admin = db.getSiblingDB("agrivision");
for (const compte of Object.keys(droits)) {
  const roles = ["agrivision", "agrivision_test"].map((b) => ({ role: "role_" + compte, db: b }));
  if (admin.getUser(compte)) admin.updateUser(compte, { pwd: motsDePasse[compte], roles });
  else admin.createUser({ user: compte, pwd: motsDePasse[compte], roles });
}
print("MongoDB est prêt.");
