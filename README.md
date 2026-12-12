<div align="center">

<img src="assets/banner.svg" alt="MAPARTI, assistant commercial intelligent" width="100%">

<br>

<a href="https://whatsapp.com/channel/0029Vb9H5gR8fewwoF0UUQ1E"><img src="assets/btn-whatsapp.svg" alt="Rejoindre la chaîne WhatsApp MAPARTI" width="400"></a>

<br>

<img src="assets/divider.svg" alt="" width="600">

**Connectez un numéro WhatsApp, recevez un identifiant de session unique.**

</div>

## ✨ À propos

**MAPARTI** est un progiciel commercial intelligent. Ce dépôt contient le module de **connexion WhatsApp** : l'utilisateur saisit son numéro (ou scanne un QR code), lie son WhatsApp, puis reçoit un identifiant de session `MARPATI_VITIHEN_MELRONE_…` à utiliser avec son programme.

## 🚀 Fonctionnalités

- 🔢 **Code de jumelage** à saisir dans WhatsApp, avec ou sans le `+` devant le numéro
- 📱 **QR code** à scanner depuis *Appareils connectés*
- 🪪 **ID de session unique** : une simple référence, jamais les identifiants eux-mêmes
- 🔐 **Identifiants chiffrés** (AES-256-GCM) et stockés dans PostgreSQL
- 🎨 Page animée, responsive, aux couleurs MAPARTI

## 🐍 Utilisation depuis Python

La session ID (200 caractères) arrive dans votre discussion WhatsApp avec vous-même. Définissez `MAPARTI_SESSION_ID` et `MAPARTI_URL`, puis lancez `exemple_python.py`.

| Route | Rôle |
|---|---|
| `GET /v1/status` | État de la connexion |
| `POST /v1/send` | Envoyer `{"to": "2376…", "text": "…"}` |
| `GET /v1/messages` | Messages reçus depuis le dernier appel |

Toutes demandent l'en-tête `Authorization: Bearer <session ID>`.

## ☁️ Déploiement sur Render

1. Poussez ce dépôt sur GitHub.
2. Dans Render : **New, puis Blueprint**, et choisissez le dépôt.
3. Le fichier `render.yaml` crée la base PostgreSQL et le service web.
4. La table `wa_sessions` est créée automatiquement au premier démarrage.
5. Optionnel : un cron job sur `/health` toutes les 10 minutes évite la mise en veille du plan gratuit.

## ⚙️ Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Chaîne de connexion PostgreSQL (reliée automatiquement par `render.yaml`) |
| `MASTER_KEY` | Clé secrète de chiffrement. **Ne jamais la changer ni la perdre.** |
| `PORT` | Fourni par Render |

## 💻 En local

```bash
npm install
MASTER_KEY=une-longue-valeur-secrete npm start
```

Ouvrez `http://localhost:3000`. Sans `DATABASE_URL`, les sessions sont enregistrées (chiffrées) dans le dossier `sessions/`.

## 🗂️ Structure

```
server.js        API de connexion (Express + Baileys)
store.js         chiffrement et stockage des sessions
public/          page web (index.html, logo, icônes)
assets/          images animées de ce README
render.yaml      déploiement automatique (service + base)
```

## ⚠️ À savoir

- La liaison utilise **Baileys**, une bibliothèque **non officielle** (WhatsApp Web). Elle peut enfreindre les conditions d'utilisation de WhatsApp et exposer un numéro à un blocage : utilisez un numéro dédié.
- Quiconque contrôle la base et `MASTER_KEY` contrôle les sessions : gardez-les secrètes.

<div align="center">

<img src="assets/divider.svg" alt="" width="600">

<a href="https://whatsapp.com/channel/0029Vb9H5gR8fewwoF0UUQ1E"><img src="assets/btn-whatsapp.svg" alt="Rejoindre la chaîne WhatsApp MAPARTI" width="340"></a>

<sub>© 2026 MAPARTI · Cameroun</sub>

</div>
