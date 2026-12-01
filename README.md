Lien repo : https://github.com/amirAgeatJ/web-note-tp

## Lancement

```
docker compose up --build -d
```

Le serveur répond sur http://localhost:3000. Les données sont stockées avec JsonDB
dans `data/` et survivent aux redémarrages.

## API

- GET /api/health : vérifie que le serveur répond
- GET /api/users : liste les utilisateurs
- GET /api/products : liste les produits et leur stock
- GET /api/orders/:id : détail d'une commande (404 si inexistante)
- POST /api/orders : crée une commande (`userId`, `productId`, `quantity`). 400 si
  champ invalide, 404 si client/produit inexistant, 409 si stock insuffisant
- PATCH /api/orders/:id/ship : passe une commande de "preparing" à "shipped" (409
  sinon). Passe seule à "delivered" 20s après
- PATCH /api/orders/:id/cancel : annule une commande "preparing" et restocke le
  produit (409 sinon)

## SSE

- GET /api/orders/:id/events : événement `order`, uniquement pour cette commande
- GET /api/stock/events : événement `stock`, à chaque variation de stock

Les abonnés sont retirés à la fermeture de la connexion.

## État d'avancement

### Obligatoire

- [x] F1 — persistance JsonDB
- [x] F2 — création de commande validée
- [x] F3 — transitions de statut
- [x] F4 — annulation + restock
- [x] F5 — livraison automatique 20s
- [x] F6 — API documentée
- [x] F7 — SSE commandes/stock
- [x] F8 — abonnés retirés à la déconnexion
- [ ] F9 — page de suivi en direct
- [x] F10 — tri côté serveur

### Bonus

- [ ] B1 — événements manqués après coupure
- [ ] B2 — fin du flux après livraison/annulation
- [ ] B3 — délai de reconnexion imposé (5s)
- [ ] B4 — keep-alive proxy (30s)
