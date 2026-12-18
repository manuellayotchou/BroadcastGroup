# BROADCASTING 2.0

## Installation

1. **Sauvegardez d'abord** votre ancien dossier et votre base de données.
2. Copiez ces fichiers dans votre projet (gardez votre `.env` et vos autres pages, ex. `public/contact.html`).
3. Dans le dossier du projet :

       npm install
       npm start

4. Ouvrez http://localhost:3000. Au premier démarrage, les nouvelles colonnes sont ajoutées à votre base automatiquement, sans effacer vos données.

Pour tester seul : deux navigateurs différents (ou une fenêtre privée), avec deux comptes.

## Fichiers

| Fichier | Rôle |
|---|---|
| `server.js` | Connexion, messages, fichiers, présence, coches |
| `calls.js` | Logique des appels |
| `db.js` | Base de données et mise à niveau |
| `public/index.html` | Page de connexion |
| `public/dashboard.html`, `public/css/`, `public/js/` | Messagerie et appels |
| `.env.example` | Réglages possibles (à copier dans `.env`) |

## Tester sur un téléphone ou mettre en ligne

- **HTTPS obligatoire.** Les navigateurs bloquent micro et caméra sur `http://192.168.x.x`. Seul `http://localhost` fonctionne sans HTTPS. Utilisez un hébergeur avec HTTPS ou un tunnel (ngrok, Cloudflare Tunnel).
- **Serveur TURN.** Entre deux réseaux différents (4G et Wi-Fi par exemple), un appel peut rester sur « Connexion… ». Renseignez alors `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` (logiciel libre coturn, ou un service TURN en ligne).
- En ligne : définissez `NODE_ENV=production` et un `JWT_SECRET` long et aléatoire.

## Gros fichiers

Si l'envoi d'un fichier échoue, augmentez `max_allowed_packet` dans MySQL (`my.ini` ou `my.cnf`, section `[mysqld]`) : `max_allowed_packet=64M`, puis redémarrez MySQL.

## Limites actuelles

- Les appels et notifications n'arrivent que si l'application est ouverte dans un onglet. Application fermée, il faudrait ajouter des notifications « push ».
- Appels de groupe limités à 8 personnes (au-delà, il faut un serveur média).
- Pas de chiffrement de bout en bout des messages.
