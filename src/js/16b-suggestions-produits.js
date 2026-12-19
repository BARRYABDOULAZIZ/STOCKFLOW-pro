  // ================= Suggestions de noms de produits =================
  // Quand on tape les premières lettres dans « Nom du produit », l'appli propose :
  //   1) les produits déjà dans le stock (choisir = réapprovisionner, pas de doublon) ;
  //   2) une liste de produits courants des boutiques (nom + catégorie + unité déjà remplis).
  // On peut aussi taper les initiales : « hd » trouve « Huile Dinor », « lp » trouve « Lait en poudre ».
  // Si la référence est vide, une référence est proposée toute seule (elle reste modifiable).
  // true = pour tous les commerçants ; false = seulement sur le compte de test (aiAskOk).
  const SUGG_POUR_TOUS = true;
  function suggOn() { return SUGG_POUR_TOUS || aiAskOk; }

  // [nom, catégorie, unité]
  const SUGG_CATALOGUE = [
    // Céréales, féculents
    ['Riz parfumé 25 kg', 'Céréales', 'sac'], ['Riz parfumé 50 kg', 'Céréales', 'sac'], ['Riz brisé 50 kg', 'Céréales', 'sac'], ['Riz au kilo', 'Céréales', 'kg'],
    ['Mil', 'Céréales', 'kg'], ['Maïs', 'Céréales', 'kg'], ['Fonio', 'Céréales', 'kg'], ['Couscous de mil (thiéré)', 'Céréales', 'paquet'],
    ['Farine de blé 1 kg', 'Céréales', 'paquet'], ['Farine de blé 50 kg', 'Céréales', 'sac'], ['Semoule', 'Céréales', 'paquet'],
    ['Pâtes spaghetti 500 g', 'Épicerie', 'paquet'], ['Pâtes macaroni 500 g', 'Épicerie', 'paquet'], ['Vermicelle', 'Épicerie', 'paquet'],
    ['Pain', 'Boulangerie', 'pièce'], ['Biscuits', 'Épicerie', 'paquet'],
    // Huiles, sucre, sel, condiments
    ['Huile Dinor 1 L', 'Huiles', 'bouteille'], ['Huile Dinor 5 L', 'Huiles', 'bidon'], ['Huile Dinor 20 L', 'Huiles', 'bidon'],
    ['Huile de palme', 'Huiles', 'litre'], ['Huile au détail', 'Huiles', 'litre'], ['Huile d\'arachide 1 L', 'Huiles', 'bouteille'],
    ['Sucre en poudre 1 kg', 'Épicerie', 'paquet'], ['Sucre en poudre 50 kg', 'Épicerie', 'sac'], ['Sucre en morceaux', 'Épicerie', 'boîte'],
    ['Sel', 'Épicerie', 'paquet'], ['Poivre', 'Épicerie', 'sachet'], ['Piment', 'Épicerie', 'sachet'], ['Ail', 'Légumes', 'kg'],
    ['Bouillon Maggi', 'Épicerie', 'boîte'], ['Bouillon Jumbo', 'Épicerie', 'boîte'], ['Bouillon Adja', 'Épicerie', 'boîte'],
    ['Tomate concentrée 70 g', 'Conserves', 'boîte'], ['Tomate concentrée 400 g', 'Conserves', 'boîte'], ['Tomate concentrée 2,2 kg', 'Conserves', 'boîte'],
    ['Mayonnaise', 'Épicerie', 'pot'], ['Moutarde', 'Épicerie', 'pot'], ['Vinaigre', 'Épicerie', 'bouteille'], ['Ketchup', 'Épicerie', 'bouteille'],
    // Petit-déjeuner, lait
    ['Lait en poudre 400 g', 'Épicerie', 'boîte'], ['Lait en poudre 900 g', 'Épicerie', 'boîte'], ['Lait en poudre sachet', 'Épicerie', 'sachet'],
    ['Lait concentré sucré', 'Épicerie', 'boîte'], ['Lait caillé', 'Frais', 'pot'], ['Yaourt', 'Frais', 'pot'],
    ['Café Touba', 'Épicerie', 'paquet'], ['Nescafé', 'Épicerie', 'boîte'], ['Thé vert Ataya', 'Épicerie', 'paquet'], ['Thé Lipton', 'Épicerie', 'boîte'],
    ['Chocolat en poudre', 'Épicerie', 'boîte'], ['Beurre', 'Frais', 'pot'], ['Chocolat à tartiner', 'Épicerie', 'pot'], ['Œufs', 'Frais', 'plateau'],
    // Détail (vendu au kilo / au litre : boutons ¼ ½ ¾ et « 💰 Montant » à la vente)
    ['Lait en poudre au kilo', 'Détail', 'kg'], ['Café en grains au kilo', 'Détail', 'kg'], ['Café Touba au kilo', 'Détail', 'kg'], ['Thé vert au kilo', 'Détail', 'kg'],
    ['Sucre au kilo', 'Détail', 'kg'], ['Sel au kilo (khorome)', 'Détail', 'kg'], ['Farine au kilo', 'Détail', 'kg'], ['Semoule au kilo', 'Détail', 'kg'], ['Couscous au kilo', 'Détail', 'kg'],
    ['Poivre en grains au kilo (pobar)', 'Détail', 'kg'], ['Piment au kilo (kani)', 'Détail', 'kg'], ['Gingembre au kilo', 'Détail', 'kg'], ['Ail au kilo', 'Détail', 'kg'], ['Clou de girofle au kilo', 'Détail', 'kg'],
    ['Haricots secs au kilo', 'Détail', 'kg'], ['Arachides au kilo (guerté)', 'Détail', 'kg'], ['Pâte d\'arachide au kilo (tiguedegué)', 'Détail', 'kg'], ['Beurre de karité au kilo', 'Détail', 'kg'],
    ['Lessive en poudre au kilo', 'Détail', 'kg'], ['Charbon au kilo', 'Détail', 'kg'], ['Vinaigre au litre', 'Détail', 'litre'], ['Pétrole lampant au litre', 'Détail', 'litre'], ['Lait caillé au litre', 'Détail', 'litre'],
    // Vendu au sachet (boîte ou carton ouvert)
    ['Nescafé sachet', 'Épicerie', 'sachet'], ['Lait Laicran sachet', 'Épicerie', 'sachet'], ['Café Touba sachet', 'Épicerie', 'sachet'],
    // Conserves
    ['Sardines 125 g', 'Conserves', 'boîte'], ['Thon en boîte', 'Conserves', 'boîte'], ['Petits pois en boîte', 'Conserves', 'boîte'], ['Haricots en boîte', 'Conserves', 'boîte'],
    // Légumes secs, légumes
    ['Oignons', 'Légumes', 'kg'], ['Oignons 25 kg', 'Légumes', 'sac'], ['Pommes de terre', 'Légumes', 'kg'], ['Pommes de terre 25 kg', 'Légumes', 'sac'],
    ['Niébé', 'Légumes secs', 'kg'], ['Arachides', 'Légumes secs', 'kg'], ['Pâte d\'arachide', 'Épicerie', 'kg'], ['Lentilles', 'Légumes secs', 'kg'],
    // Boissons
    ['Eau minérale 1,5 L', 'Boissons', 'bouteille'], ['Eau minérale 0,5 L', 'Boissons', 'bouteille'], ['Eau en sachet', 'Boissons', 'sachet'], ['Pack d\'eau 6 × 1,5 L', 'Boissons', 'pack'],
    ['Coca-Cola 33 cl', 'Boissons', 'canette'], ['Coca-Cola 1,5 L', 'Boissons', 'bouteille'], ['Fanta 33 cl', 'Boissons', 'canette'], ['Sprite 33 cl', 'Boissons', 'canette'],
    ['Jus de fruits', 'Boissons', 'bouteille'], ['Bissap', 'Boissons', 'bouteille'], ['Gingembre (jus)', 'Boissons', 'bouteille'], ['Boisson énergisante', 'Boissons', 'canette'],
    // Hygiène, beauté
    ['Savon Madar', 'Hygiène', 'pièce'], ['Savon de Marseille', 'Hygiène', 'pièce'], ['Savon de toilette', 'Hygiène', 'pièce'], ['Savon liquide', 'Hygiène', 'bouteille'],
    ['Lessive en poudre', 'Entretien', 'paquet'], ['Lessive en sachet', 'Entretien', 'sachet'], ['Eau de Javel', 'Entretien', 'bouteille'], ['Liquide vaisselle', 'Entretien', 'bouteille'],
    ['Dentifrice', 'Hygiène', 'tube'], ['Brosse à dents', 'Hygiène', 'pièce'], ['Papier toilette', 'Hygiène', 'rouleau'], ['Serviettes hygiéniques', 'Hygiène', 'paquet'],
    ['Couches bébé', 'Hygiène', 'paquet'], ['Lait de toilette', 'Beauté', 'flacon'], ['Pommade', 'Beauté', 'pot'], ['Parfum', 'Beauté', 'flacon'],
    ['Déodorant', 'Hygiène', 'pièce'], ['Lames de rasoir', 'Hygiène', 'paquet'], ['Mèches', 'Beauté', 'paquet'], ['Encens (thiouraye)', 'Beauté', 'sachet'],
    // Maison, divers
    ['Bougies', 'Maison', 'paquet'], ['Allumettes', 'Maison', 'boîte'], ['Briquet', 'Maison', 'pièce'], ['Charbon', 'Maison', 'sac'], ['Gaz 6 kg', 'Maison', 'bouteille'], ['Gaz 12 kg', 'Maison', 'bouteille'],
    ['Piles', 'Maison', 'paquet'], ['Ampoule', 'Électricité', 'pièce'], ['Sachets plastique', 'Maison', 'paquet'], ['Insecticide', 'Entretien', 'bombe'], ['Tortillon anti-moustique', 'Maison', 'boîte'],
    // Téléphonie
    ['Carte SIM Orange', 'Téléphonie', 'pièce'], ['Carte SIM Free', 'Téléphonie', 'pièce'], ['Carte SIM Expresso', 'Téléphonie', 'pièce'], ['Carte SIM Yas', 'Téléphonie', 'pièce'],
    ['Carte de recharge', 'Téléphonie', 'pièce'], ['Chargeur de téléphone', 'Téléphonie', 'pièce'], ['Écouteurs', 'Téléphonie', 'pièce'], ['Câble USB', 'Téléphonie', 'pièce'],
    // Quincaillerie de base
    ['Ciment 50 kg', 'Quincaillerie', 'sac'], ['Fer à béton', 'Quincaillerie', 'barre'], ['Clous', 'Quincaillerie', 'kg'], ['Peinture', 'Quincaillerie', 'pot'], ['Cadenas', 'Quincaillerie', 'pièce'],
  ];

  // ===== Suggestions élargies (pour tous depuis le 29/11/2026) — inspirées des produits saisis par les commerçants (29/11/2026).
  // Règle : une MARQUE n'est ajoutée que si elle est vérifiée sur le web OU confirmée par Aziz ; sinon on garde le nom générique (jamais de nom inventé). =====
  // Tailles : GM = grand modèle, MM = moyen modèle, PM = petit modèle. Taper « mayo pm » ou « tomate gm » trouve la bonne taille.
  const suggTailles = (nom, cat, u, t) => (t || ['GM', 'PM']).map(x => [nom + ' ' + x, cat, u]);
  const SUGG_EXTRA = [
    // Sauces, condiments (GM / MM / PM)
    ...suggTailles('Mayonnaise Jadida', 'Épicerie', 'pot', ['GM', 'MM', 'PM']), ['Mayonnaise Jadida tablette', 'Épicerie', 'tablette'], ['Mayonnaise 2 kg', 'Épicerie', 'pot'], ['Mayonnaise 5 kg', 'Épicerie', 'seau'],
    ...suggTailles('Moutarde', 'Épicerie', 'pot'), ['Moutarde 500 g', 'Épicerie', 'pot'],
    ...suggTailles('Ketchup', 'Épicerie', 'bouteille'), ...suggTailles('Vinaigre', 'Épicerie', 'bouteille'), ['Vinaigre 1 L', 'Épicerie', 'bouteille'],
    ...suggTailles('Sauce soja', 'Épicerie', 'bouteille'), ['Sauce soja sachet', 'Épicerie', 'sachet'], ...suggTailles('Piment en pot', 'Épicerie', 'pot'), ['Piment en bouteille', 'Épicerie', 'bouteille'],
    ...suggTailles('Tomate Dieg bou Diar', 'Conserves', 'boîte'), ...suggTailles('Tomate Tama', 'Conserves', 'boîte'), ['Tomate Dieg bou Diar 1 kg', 'Conserves', 'boîte'], ['Tomate en sachet', 'Conserves', 'sachet'],
    ...suggTailles('Petits pois', 'Conserves', 'boîte'), ...suggTailles('Maïs doux', 'Conserves', 'boîte'), ['Cornichons PM', 'Conserves', 'bocal'], ['Thon GM', 'Conserves', 'boîte'], ['Saucisson', 'Conserves', 'pièce'],
    // Bouillons à la pièce (prix d'1 cube)
    ['Bouillon Maggi cube', 'Épicerie', 'pièce'], ['Bouillon Maggi tablette', 'Épicerie', 'tablette'], ['Maggi Arôme', 'Épicerie', 'bouteille'], ['Bouillon Jumbo cube', 'Épicerie', 'pièce'], ['Bouillon Jumbo tablette', 'Épicerie', 'tablette'], ['Bouillon Adja cube', 'Épicerie', 'pièce'],
    // Laits, petit-déjeuner
    ...suggTailles('Lait Laicran', 'Épicerie', 'sachet'), ...suggTailles('Lait concentré El Dorado', 'Épicerie', 'boîte'), ...suggTailles('Lait Candia', 'Épicerie', 'sachet', ['GM', 'MM', 'PM']), ['Cerelac', 'Épicerie', 'boîte'],
    ['Lait en poudre 5 kg', 'Épicerie', 'sac'], ['Lait en poudre 25 kg', 'Épicerie', 'sac'],
    ['Beurre Jadida 500 g', 'Frais', 'pot'], ['Chocolat à tartiner 5 kg', 'Épicerie', 'seau'],
    ['Café Touba 5 kg', 'Épicerie', 'sac'], ['Nescafé carton 48', 'Épicerie', 'carton'],
    ['Levure en grains', 'Épicerie', 'paquet'], ['Sucre vanillé', 'Épicerie', 'sachet'], ['Coco râpé', 'Épicerie', 'sachet'], ['Muscade', 'Épicerie', 'sachet'],
    // Pâtes, céréales, gros sacs
    ...suggTailles('Spaghetti', 'Épicerie', 'paquet'), ['Macaroni 5 kg', 'Épicerie', 'paquet'], ['Riz Vallée entier 25 kg', 'Céréales', 'sac'], ['Riz Vallée brisé 25 kg', 'Céréales', 'sac'],
    ['Riz ordinaire 25 kg', 'Céréales', 'sac'], ['Riz ordinaire 50 kg', 'Céréales', 'sac'], ['Sucre importé 50 kg', 'Épicerie', 'sac'], ['Sucre local 50 kg', 'Épicerie', 'sac'], ['Farine 25 kg', 'Céréales', 'sac'],
    ['Maïs 50 kg', 'Céréales', 'sac'], ['Lentilles 25 kg', 'Légumes secs', 'sac'], ['Oignons importés 25 kg', 'Légumes', 'sac'], ['Sel 25 kg', 'Épicerie', 'sac'], ['Son de blé 40 kg', 'Aliment bétail', 'sac'],
    ['Aliment démarrage', 'Aliment bétail', 'sac'], ['Aliment croissance', 'Aliment bétail', 'sac'],
    // Huiles
    ['Huile 5 L', 'Huiles', 'bidon'], ['Huile 20 L', 'Huiles', 'bidon'], ['Huile 1 L carton', 'Huiles', 'carton'],
    // Boissons
    ...suggTailles('Tampico', 'Boissons', 'bouteille'), ['Tampico sachet', 'Boissons', 'sachet'], ['Canette Pressea', 'Boissons', 'canette'],
    // Biscuits, confiseries
    ['Biscuit Bisko', 'Épicerie', 'pièce'], ['Bonbons 50 F', 'Épicerie', 'paquet'], ['Bonbons 100 F', 'Épicerie', 'paquet'],
    ['Chips 25 F', 'Épicerie', 'sachet'], ...suggTailles('Chips patate', 'Épicerie', 'sachet'), ['Chewing-gum Hollywood', 'Épicerie', 'pièce'],
    // Hygiène, entretien
    ...suggTailles('Savon Madar', 'Hygiène', 'pièce', ['GM', 'MM', 'PM']), ['Savon Dove', 'Hygiène', 'pièce'], ['Mouchoirs', 'Hygiène', 'paquet'],
    ...suggTailles('Couches Softcare', 'Hygiène', 'paquet', ['GM', 'MM', 'PM']), ['Serviettes Softcare', 'Hygiène', 'paquet'],
    ...suggTailles('Eau de Javel', 'Entretien', 'bouteille'), ['Seau d\'eau de Javel', 'Entretien', 'seau'], ['Balai', 'Entretien', 'pièce'], ['Serpillière', 'Entretien', 'pièce'], ['Raclette', 'Entretien', 'pièce'],
    // Papeterie, divers
    ['Cahier 50 pages', 'Papeterie', 'pièce'], ['Cahier 100 pages', 'Papeterie', 'pièce'], ['Stylo Bic', 'Papeterie', 'pièce'], ['Batterie 12 V', 'Maison', 'pièce'], ['Réchaud', 'Maison', 'pièce'], ['Thermos', 'Maison', 'pièce'], ['Ventilateur', 'Maison', 'pièce'],
    // Marques confirmées par Aziz (29/11/2026) : connues dans les boutiques même si peu présentes sur internet
    ...suggTailles('Moutarde Pathial', 'Épicerie', 'pot'), ...suggTailles("Moutarde Marin'Or", 'Épicerie', 'pot'), ...suggTailles('Piment Pathial', 'Épicerie', 'pot'), ["Piment Marin'Or", 'Épicerie', 'bouteille'],
    ...suggTailles('Vinaigre Kadi', 'Épicerie', 'bouteille'), ...suggTailles('Vinaigre Diarra', 'Épicerie', 'bouteille'), ...suggTailles('Soja Amar', 'Épicerie', 'bouteille'), ['Soja Amar sachet', 'Épicerie', 'sachet'], ['Mayonnaise Amar 2 kg', 'Épicerie', 'pot'],
    ['Lait Milcore 25 kg', 'Épicerie', 'sac'], ['Lait Paloma 25 kg', 'Épicerie', 'sac'], ['Lait Vilvi 25 kg', 'Épicerie', 'sac'], ['Lait Laito 5 kg', 'Épicerie', 'sac'], ['Lait Milko', 'Épicerie', 'pot'],
    ['Café Kawsara', 'Épicerie', 'paquet'], ['Café Kawsara 5 kg', 'Épicerie', 'sac'], ...suggTailles('Thé vert blanc', 'Épicerie', 'paquet'), ['Huile Arida 5 L', 'Huiles', 'bidon'],
    ['Beurre Bocage', 'Frais', 'pot'], ['Beurre Jana', 'Frais', 'pot'], ['Chocolat Chocopain 5 kg', 'Épicerie', 'seau'],
    ['Jus Lana', 'Boissons', 'bouteille'], ['Boisson VIP ananas', 'Boissons', 'bouteille'], ['Pack d\'eau Bassam', 'Boissons', 'pack'],
    ['Biscuit Baba', 'Épicerie', 'pièce'], ['Biscuit Bisking', 'Épicerie', 'sachet'], ['Chips Fiesta 25 F', 'Épicerie', 'sachet'], ['Savon Noura', 'Hygiène', 'pièce'], ['Couches Chanceux', 'Hygiène', 'paquet'],
    // Ajoutés le 02/12/2026 : demandés par Aziz + produits saisis par la boutique « Alimentation » (Ba)
    ['Corned beef', 'Conserves', 'boîte'], ['Bonbons 25 pièces', 'Épicerie', 'paquet'], ['Bonbons Bégué', 'Épicerie', 'paquet'], ['Bonbons Freegells', 'Épicerie', 'paquet'],
    ['Fanta 1,5 L', 'Boissons', 'bouteille'], ['Beurre Jadida carton', 'Frais', 'carton'], ['Chocolat Chocopain 500 g', 'Épicerie', 'pot'],
    ['Riz parfumé au kilo', 'Détail', 'kg'], ['Maïs au kilo (mbokou)', 'Détail', 'kg'], ['Oignons au kilo', 'Détail', 'kg'],
    // Ajoutés le 04/12/2026 (demandés par Aziz) : beauté et maison
    ...suggTailles('Teinture noire pour cheveux Black Hair', 'Beauté', 'tube'), ...suggTailles('Crème défrisante cheveux', 'Beauté', 'pot'),
    ...suggTailles('Lait de beauté', 'Beauté', 'bouteille'), ...suggTailles('Crème de beauté', 'Beauté', 'pot'), ...suggTailles('Désodorisant pour chambre', 'Maison', 'pièce'),
    // Ajoutés le 05/12/2026 : noms bien écrits des produits saisis par les commerçants + Nova (confirmé par Aziz)
    ...suggTailles('Nova', 'Hygiène', 'bouteille', ['GM', 'MM', 'PM']), ...suggTailles('Shampoing Nova', 'Hygiène', 'bouteille', ['GM', 'MM', 'PM']), ...suggTailles('Madar liquide', 'Hygiène', 'bouteille', ['GM', 'MM', 'PM']),
    ['Canette Malt Vimto', 'Boissons', 'carton'], ['Farine NMA 50 kg', 'Céréales', 'sac'], ['Huile Khadija carton', 'Huiles', 'carton'], ['Lait Bridel carton', 'Épicerie', 'carton'],
    ['Macaroni au kilo', 'Détail', 'kg'], ['Vermicelle au kilo', 'Détail', 'kg'], ['Seau moutarde 5 kg', 'Épicerie', 'seau'],
    ['Chaise plastique', 'Maison', 'pièce'], ['Chaise métallique', 'Maison', 'pièce'], ['Bâche 4 × 5 m', 'Maison', 'pièce'], ['Coupe-ongle', 'Hygiène', 'pièce'],
    ['Porte-clé', 'Maison', 'pièce'], ['Scotch', 'Papeterie', 'pièce'], ['Torche', 'Électricité', 'pièce'], ['Photocopie', 'Papeterie', 'pièce'],
    ['Chaussettes', 'Habillement', 'pièce'], ['Maillot de foot', 'Habillement', 'pièce'], ['Maillot débardeur', 'Habillement', 'pièce'],
    ['Riz Mama', 'Céréales', 'sac'], ['Riz Mama au kilo', 'Détail', 'kg'], ['Jet (lait Bridel)', 'Épicerie', 'bouteille'],
    ['Thé (warga)', 'Épicerie', 'paquet'], ['Anti-moustique (garabou yo)', 'Maison', 'pièce'],
    ['Fromage', 'Frais', 'pièce'], ['Fromage en portions', 'Frais', 'boîte'], ['Fromage La Vache qui rit 336 g', 'Frais', 'boîte'], ['Fromage La Vache qui rit', 'Frais', 'boîte'],
    ['Boisson King 1,5 L', 'Boissons', 'bouteille'], ['Mayonnaise Kadi 5 L', 'Épicerie', 'seau'], ['Vinaigre Adja GM', 'Épicerie', 'bouteille'], ['Boisson King PM', 'Boissons', 'bouteille'], ['Boisson Verger', 'Boissons', 'bouteille'],
    ['Pochette de téléphone', 'Téléphonie', 'pièce'], ['Anti-choc téléphone', 'Téléphonie', 'pièce'], ['Casque audio', 'Téléphonie', 'pièce'], ['Montre connectée', 'Téléphonie', 'pièce'], ['Enceinte Bluetooth', 'Téléphonie', 'pièce'],
    // Électricité
    ['Ampoule LED 5 W', 'Électricité', 'pièce'], ['Ampoule LED 10 W', 'Électricité', 'pièce'], ['Ampoule LED 15 W', 'Électricité', 'pièce'], ['Ampoule LED 20 W', 'Électricité', 'pièce'], ['Ampoule LED 40 W', 'Électricité', 'pièce'], ...suggTailles('Ampoule LED 3 couleurs', 'Électricité', 'pièce'),
    ['Hublot LED', 'Électricité', 'pièce'], ['Spot LED', 'Électricité', 'pièce'], ['Douille', 'Électricité', 'pièce'], ['Fil électrique 1,5', 'Électricité', 'rouleau'], ['Fil électrique 2,5', 'Électricité', 'rouleau'], ['Câble 0,75', 'Électricité', 'rouleau'],
    ['Disjoncteur 10/30', 'Électricité', 'pièce'], ['Disjoncteur 30/60', 'Électricité', 'pièce'], ['Coffret disjoncteurs 2 rangées', 'Électricité', 'pièce'], ['Coffret disjoncteurs 4 rangées', 'Électricité', 'pièce'], ['Coffret disjoncteurs 6 rangées', 'Électricité', 'pièce'],
    ['Interrupteur simple', 'Électricité', 'pièce'], ['Interrupteur double', 'Électricité', 'pièce'], ['Interrupteur va-et-vient', 'Électricité', 'pièce'], ['Prise de terre', 'Électricité', 'pièce'], ['Multiprise', 'Électricité', 'pièce'],
    ['Rallonge 10 m', 'Électricité', 'pièce'], ['Rallonge 25 m', 'Électricité', 'pièce'], ['Chevilles N6', 'Électricité', 'paquet'], ['Chevilles N8', 'Électricité', 'paquet'], ['Chevilles N10', 'Électricité', 'paquet'], ['Télérupteur', 'Électricité', 'pièce'],
    // Plomberie
    ['Tuyau PVC 32', 'Plomberie', 'barre'], ['Tuyau PVC 40', 'Plomberie', 'barre'], ['Tuyau PVC 63', 'Plomberie', 'barre'], ['Tuyau PVC 75', 'Plomberie', 'barre'], ['Tuyau PVC 100', 'Plomberie', 'barre'], ['Tuyau PVC 110', 'Plomberie', 'barre'], ['Tuyau PVC 125', 'Plomberie', 'barre'],
    ['Coude PVC 32', 'Plomberie', 'pièce'], ['Coude PVC 40', 'Plomberie', 'pièce'], ['Coude PVC 63', 'Plomberie', 'pièce'], ['Coude PVC 75', 'Plomberie', 'pièce'], ['Coude PVC 110', 'Plomberie', 'pièce'], ['Té PVC 40', 'Plomberie', 'pièce'], ['Té PVC 63', 'Plomberie', 'pièce'], ['Té PVC 110', 'Plomberie', 'pièce'],
    ['Réducteur PVC 110/63', 'Plomberie', 'pièce'], ['Tuyau PEX 16/20', 'Plomberie', 'rouleau'], ['Coude PEX 16/20', 'Plomberie', 'pièce'], ['Té PEX 16/20', 'Plomberie', 'pièce'], ['Manchon PEX 16/20', 'Plomberie', 'pièce'],
    ['Robinet', 'Plomberie', 'pièce'], ['Robinet lavabo', 'Plomberie', 'pièce'], ['Robinet équerre', 'Plomberie', 'pièce'], ['Vanne 1/2', 'Plomberie', 'pièce'], ['Vanne 3/4', 'Plomberie', 'pièce'], ['Flexible douche', 'Plomberie', 'pièce'], ['Flexible lavabo', 'Plomberie', 'pièce'], ['Flexible WC', 'Plomberie', 'pièce'],
    ...suggTailles('Mécanisme de chasse', 'Plomberie', 'pièce'), ['Siphon de sol', 'Plomberie', 'pièce'], ['Colle PVC', 'Plomberie', 'pot'], ['Colle silicone', 'Quincaillerie', 'tube'], ['Lavabo', 'Plomberie', 'pièce'], ['Évier', 'Plomberie', 'pièce'],
    ['WC chaise anglaise', 'Plomberie', 'pièce'], ['WC turc', 'Plomberie', 'pièce'], ['Colonne de douche', 'Plomberie', 'pièce'], ['Réservoir d\'eau 1000 L', 'Plomberie', 'pièce'], ['Réservoir d\'eau 2000 L', 'Plomberie', 'pièce'],
    // Peinture, outillage, construction
    ['Pinceau N50', 'Peinture', 'pièce'], ['Pinceau N70', 'Peinture', 'pièce'], ...suggTailles('Rouleau de peinture', 'Peinture', 'pièce'), ['Peinture à eau', 'Peinture', 'seau'], ['Peinture à huile', 'Peinture', 'pot'], ['Bombe de peinture', 'Peinture', 'pièce'],
    ['Marteau', 'Quincaillerie', 'pièce'], ['Tournevis', 'Quincaillerie', 'pièce'], ['Pince', 'Quincaillerie', 'pièce'], ['Tenaille', 'Quincaillerie', 'pièce'], ['Clé à molette', 'Quincaillerie', 'pièce'], ...suggTailles('Clé à griffe', 'Quincaillerie', 'pièce'),
    ['Scie à main', 'Quincaillerie', 'pièce'], ['Disque à couper', 'Quincaillerie', 'pièce'], ['Disque à meuler', 'Quincaillerie', 'pièce'], ['Meuleuse', 'Quincaillerie', 'pièce'], ['Perceuse', 'Quincaillerie', 'pièce'], ['Visseuse', 'Quincaillerie', 'pièce'],
    ['Mètre ruban 3 m', 'Quincaillerie', 'pièce'], ['Mètre ruban 5 m', 'Quincaillerie', 'pièce'], ['Mètre ruban 8 m', 'Quincaillerie', 'pièce'], ['Niveau', 'Quincaillerie', 'pièce'], ['Pelle', 'Quincaillerie', 'pièce'], ['Brouette', 'Quincaillerie', 'pièce'],
    ['Gants de travail', 'Quincaillerie', 'paire'], ['Chaussures de sécurité', 'Quincaillerie', 'paire'], ['Serrure', 'Quincaillerie', 'pièce'], ['Tôle', 'Quincaillerie', 'feuille'], ['Fer à béton 6', 'Quincaillerie', 'barre'], ['Fer à béton 8', 'Quincaillerie', 'barre'],
    ['Fer à béton 10', 'Quincaillerie', 'barre'], ['Fer à béton 12', 'Quincaillerie', 'barre'], ['Carreaux 30×30', 'Quincaillerie', 'carton'], ['Carreaux 40×40', 'Quincaillerie', 'carton'], ['Carreaux 60×60', 'Quincaillerie', 'carton'], ['Contreplaqué', 'Quincaillerie', 'feuille'],
    // Ajoutés le 06/12/2026 : noms bien écrits des produits saisis par les commerçants (marques vérifiées sur le web : Flecha, Achoura, Sucria, Omo, Foster Clark's)
    ['Thé vert Flecha', 'Épicerie', 'sachet'], ['Thé vert Achoura', 'Épicerie', 'sachet'], ['Sucria (édulcorant)', 'Épicerie', 'sachet'], ['Lait Bridel', 'Épicerie', 'bouteille'],
    ['Ananas en boîte', 'Conserves', 'boîte'], ['Ananas', 'Fruits', 'pièce'], ...suggTailles('Corned beef', 'Conserves', 'boîte'), ...suggTailles('Couscous', 'Épicerie', 'paquet'), ['Macaroni 25 kg', 'Épicerie', 'sac'],
    ['Ail carton', 'Légumes', 'carton'], ['Menthe fraîche', 'Légumes', 'sac'], ['Piment en grains', 'Épicerie', 'sac'], ['Safran', 'Épicerie', 'sachet'], ['Coco râpé sac', 'Épicerie', 'sac'],
    ['Beurre 5 kg', 'Frais', 'seau'], ['Beurre Bocage carton', 'Frais', 'carton'], ['Beurre Jana carton', 'Frais', 'carton'], ['Mayonnaise Jadida 5 kg', 'Épicerie', 'seau'], ['Moutarde 500 g tablette', 'Épicerie', 'tablette'],
    ['Bouillon Maggi carton', 'Épicerie', 'carton'], ['Maggi Arôme carton', 'Épicerie', 'carton'], ['Café Kawsara carton', 'Épicerie', 'carton'], ['Lait Laicran carton', 'Épicerie', 'carton'], ['Lait concentré El Dorado carton', 'Épicerie', 'carton'],
    ['Levure en grains carton', 'Épicerie', 'carton'], ['Sucre importé carton', 'Épicerie', 'carton'], ['Sardines carton', 'Conserves', 'carton'], ['Saucisson carton', 'Conserves', 'carton'], ['Vinaigre Kadi carton', 'Épicerie', 'carton'],
    ['Huile 5 L carton', 'Huiles', 'carton'], ['Huile Arida 5 L carton', 'Huiles', 'carton'], ['Jus Lana carton', 'Boissons', 'carton'], ['Chips Fiesta 25 F carton', 'Épicerie', 'carton'],
    ['Bonbons 50 F carton', 'Épicerie', 'carton'], ['Bonbons 100 F carton', 'Épicerie', 'carton'], ["Boisson en poudre Foster Clark's", 'Boissons', 'sachet'], ['Eau minérale 10 L', 'Boissons', 'bidon'],
    ['Lessive Omo', 'Entretien', 'sachet'], ['Lessive Omo 10 kg', 'Entretien', 'sac'], ['Lessive Madar 1 kg', 'Entretien', 'sachet'], ['Lessive Madar 50 F', 'Entretien', 'sachet'], ['Seau de lessive Madar', 'Entretien', 'seau'], ["Eau de Javel 1 L carton", 'Entretien', 'carton'],
    // Électricité, plomberie, outillage (06/12/2026)
    ['Ampoule LED 13 W', 'Électricité', 'pièce'], ['Ampoule LED 18 W', 'Électricité', 'pièce'], ['Ampoule LED 30 W', 'Électricité', 'pièce'], ['Ampoule Bluetooth', 'Électricité', 'pièce'], ['Applique murale', 'Électricité', 'pièce'],
    ['Coffret disjoncteurs 8 rangées', 'Électricité', 'pièce'], ['Disjoncteur différentiel', 'Électricité', 'pièce'], ['Prise simple', 'Électricité', 'pièce'], ['Interrupteur + prise', 'Électricité', 'pièce'], ['Boîte d\'encastrement', 'Électricité', 'pièce'],
    ['Rallonge 3 prises', 'Électricité', 'pièce'], ['Rallonge 4 prises', 'Électricité', 'pièce'], ['Transformateur', 'Électricité', 'pièce'], ['Support de climatiseur', 'Électricité', 'pièce'],
    ['Tuyau PVC 25', 'Plomberie', 'barre'], ['Coude PVC 25', 'Plomberie', 'pièce'], ['Coude PVC 100', 'Plomberie', 'pièce'], ['Coude PVC 125', 'Plomberie', 'pièce'], ['Té PVC 75', 'Plomberie', 'pièce'], ['Té PVC 100', 'Plomberie', 'pièce'],
    ['Réducteur PVC 110/40', 'Plomberie', 'pièce'], ['Réducteur PVC 110/50', 'Plomberie', 'pièce'], ['Réducteur PVC 110/75', 'Plomberie', 'pièce'], ['Réducteur PVC 125/63', 'Plomberie', 'pièce'], ['Réducteur PVC 125/110', 'Plomberie', 'pièce'],
    ['Tuyau PEX 14/18', 'Plomberie', 'rouleau'], ['Coude PEX 14/18', 'Plomberie', 'pièce'], ['Té PEX 14/18', 'Plomberie', 'pièce'], ['Manchon PEX 14/18', 'Plomberie', 'pièce'], ['Bouchon PEX 16/20', 'Plomberie', 'pièce'],
    ['Vanne à bille PVC', 'Plomberie', 'pièce'], ['Clapet anti-retour', 'Plomberie', 'pièce'], ['Collier de serrage', 'Plomberie', 'pièce'], ['Nourrice 2 sorties', 'Plomberie', 'pièce'], ['Nourrice 3 sorties', 'Plomberie', 'pièce'], ['Nourrice 4 sorties', 'Plomberie', 'pièce'],
    ['Évier 1 bac', 'Plomberie', 'pièce'], ['Évier 2 bacs', 'Plomberie', 'pièce'], ['Lavabo avec miroir', 'Plomberie', 'pièce'], ['Douchette', 'Plomberie', 'pièce'], ['Flotteur', 'Plomberie', 'pièce'], ['Porte-savon', 'Plomberie', 'pièce'], ['Chauffe-eau', 'Plomberie', 'pièce'], ['Filasse', 'Plomberie', 'pièce'],
    ['Cadenas de moto', 'Quincaillerie', 'pièce'], ['Clé Allen', 'Quincaillerie', 'pièce'], ['Cisaille', 'Quincaillerie', 'pièce'], ['Machette', 'Quincaillerie', 'pièce'], ['Sécateur', 'Quincaillerie', 'pièce'], ['Lime', 'Quincaillerie', 'pièce'],
    ['Poste à souder', 'Quincaillerie', 'pièce'], ['Baguettes de soudure', 'Quincaillerie', 'paquet'], ['Fil de fer', 'Quincaillerie', 'rouleau'], ['Pointes', 'Quincaillerie', 'kg'], ['Vis', 'Quincaillerie', 'paquet'], ['Écrous', 'Quincaillerie', 'paquet'],
    ['Papier de verre', 'Quincaillerie', 'feuille'], ['Couteau à mastic', 'Peinture', 'pièce'], ['Ciment', 'Quincaillerie', 'sac'], ['Chargeur de batterie', 'Électricité', 'pièce'], ['Pompe à vélo', 'Quincaillerie', 'pièce'], ['Chambre à air', 'Quincaillerie', 'pièce'], ['Manteau de pluie', 'Habillement', 'pièce'],
    ['Micro-ondes', 'Maison', 'pièce'], ['Mixeur', 'Maison', 'pièce'], ['Réchaud électrique', 'Maison', 'pièce'], ['Thermos électrique', 'Maison', 'pièce'], ['Fontaine à eau', 'Maison', 'pièce'], ['Chaise magnétique', 'Maison', 'pièce'],
    // Ajoutés le 08/12/2026 (noms donnés par Aziz)
    ['Nova déo pour chambre', 'Entretien', 'bombe'], ['Gel douche antibactérien', 'Hygiène', 'bouteille'], ['Insecticide Dragon', 'Entretien', 'bombe'], ['Insecticide Colyphto', 'Entretien', 'bombe'], ['Ampoule LED', 'Électricité', 'pièce'],
    ...suggTailles('Eau de Javel Noura', 'Entretien', 'bouteille', ['GM', 'MM', 'PM']), ...suggTailles('Vinaigre Adja', 'Épicerie', 'bouteille', ['GM', 'MM', 'PM']),
    // Ajoutés le 13/12/2026 : noms bien écrits des produits saisis par les commerçants (marques vérifiées sur le web : Aya, Dinor, Pressea, Kirène, Céleste, Bonnet Rouge, Nido, Top Chef, Riz Maman, La Rizière, Orangina, Valda, Mentos, Biskrem, Lotus)
    ['Foulard', 'Habillement', 'pièce'], ['Pantalon cargo', 'Habillement', 'pièce'], ['Robe jazz', 'Habillement', 'pièce'], ['T-shirt', 'Habillement', 'pièce'], ['Cuissard femme', 'Habillement', 'pièce'],
    ['Gommage aloe vera', 'Beauté', 'pot'], ['Bicarbonate', 'Épicerie', 'sachet'], ['Mayonnaise sachet', 'Épicerie', 'sachet'],
    ['Essence de vanille', 'Épicerie', 'bouteille'], ['Essence de banane', 'Épicerie', 'bouteille'], ['Essence de coco', 'Épicerie', 'bouteille'], ['Essence de fraise', 'Épicerie', 'bouteille'], ['Essence de menthe', 'Épicerie', 'bouteille'],
    ...suggTailles("Eau de fleur d'oranger", 'Épicerie', 'bouteille'), ['Pastilles Valda', 'Épicerie', 'boîte'], ['Mentos', 'Épicerie', 'paquet'], ...suggTailles('Biscuit Biskrem', 'Épicerie', 'paquet'),
    ['Café Kawsara 125 g', 'Épicerie', 'paquet'], ['Tomate Dieg bou Diar 60 g', 'Conserves', 'sachet'], ['Tomate Top Chef 70 g', 'Conserves', 'sachet'], ['Tomate Top Chef 370 g', 'Conserves', 'boîte'],
    ['Lait Nido sachet', 'Épicerie', 'sachet'], ['Lait Bonnet Rouge sachet', 'Épicerie', 'sachet'], ['Riz Maman 900 g', 'Céréales', 'paquet'], ['Riz La Rizière 900 g', 'Céréales', 'paquet'],
    ['Huile Aya 0,45 L', 'Huiles', 'bouteille'], ['Huile Aya 0,9 L', 'Huiles', 'bouteille'], ['Huile Aya 3 L', 'Huiles', 'bidon'], ['Huile Aya 5 L', 'Huiles', 'bidon'], ['Huile Aya 20 L', 'Huiles', 'bidon'], ['Huile Aya 25 L', 'Huiles', 'bidon'],
    ['Huile Dinor 0,9 L', 'Huiles', 'bouteille'], ['Huile de tournesol', 'Huiles', 'bouteille'], ['Huile 25 L', 'Huiles', 'bidon'],
    ['Canette Fanta orange', 'Boissons', 'canette'], ['Canette Fanta ananas', 'Boissons', 'canette'], ['Canette Sprite', 'Boissons', 'canette'], ['Canette Vimto', 'Boissons', 'canette'],
    ['Canette Pressea orange', 'Boissons', 'canette'], ['Canette Pressea mangue', 'Boissons', 'canette'], ['Canette Pressea ananas', 'Boissons', 'canette'], ['Canette Pressea tropical', 'Boissons', 'canette'], ['Canette Pressea goyave', 'Boissons', 'canette'], ['Canette Pressea coco', 'Boissons', 'canette'],
    ['Orangina 50 cl', 'Boissons', 'bouteille'], ['Eau Kirène 1,5 L', 'Boissons', 'bouteille'], ['Eau Kirène 10 L', 'Boissons', 'bidon'], ['Eau Céleste 0,5 L', 'Boissons', 'bouteille'], ['Eau Céleste 1,5 L', 'Boissons', 'bouteille'],
    ['Détergent en poudre', 'Entretien', 'sachet'], ['Papier hygiénique Lotus', 'Hygiène', 'paquet'],
    ...suggTailles('Marteau arrache-clou', 'Quincaillerie', 'pièce'), ['Coffret de scies cloches', 'Quincaillerie', 'pièce'], ['Grillage', 'Quincaillerie', 'rouleau'], ['Vernis', 'Peinture', 'bidon'], ['Ruban de masquage (papier collant)', 'Peinture', 'pièce'],
    // Ajoutés le 13/12/2026 (marques confirmées par Aziz)
    ['Lait Jadu 1 L', 'Épicerie', 'boîte'], ['Mayonnaise Nita', 'Épicerie', 'pot'], ['Jus Rani (bouteille en verre)', 'Boissons', 'bouteille'], ['Eau Casamançaise 1,5 L', 'Boissons', 'bouteille'], ['Eau Casamançaise 10 L', 'Boissons', 'bidon'],
    // Ajoutés le 13/12/2026 (demandés par Aziz) : tissus, mercerie, maroquinerie — pour les boutiques de tissus
    ['Tissu wax (pagne 6 yards)', 'Tissus', 'pièce'], ['Tissu wax (pièce 12 yards)', 'Tissus', 'pièce'], ['Tissu wax au mètre', 'Tissus', 'mètre'],
    ['Tissu designer au mètre', 'Tissus', 'mètre'], ['Tissu designer (coupon)', 'Tissus', 'pièce'],
    ['Bazin riche au mètre', 'Tissus', 'mètre'], ['Bazin riche (pièce)', 'Tissus', 'pièce'], ['Bazin Getzner', 'Tissus', 'pièce'],
    ['Tissu fil à fil au mètre', 'Tissus', 'mètre'], ['Pagne tissé', 'Tissus', 'pièce'], ['Voile au mètre', 'Tissus', 'mètre'], ['Satin au mètre', 'Tissus', 'mètre'],
    ['Dentelle au mètre', 'Tissus', 'mètre'], ['Lin au mètre', 'Tissus', 'mètre'], ['Coton au mètre', 'Tissus', 'mètre'], ['Tissu brodé au mètre', 'Tissus', 'mètre'],
    ['Fil à coudre (bobine)', 'Mercerie', 'pièce'], ['Fil à broder', 'Mercerie', 'pièce'], ['Aiguilles à coudre', 'Mercerie', 'paquet'], ['Boutons', 'Mercerie', 'paquet'],
    ['Fermeture éclair', 'Mercerie', 'pièce'], ['Élastique (rouleau)', 'Mercerie', 'rouleau'], ['Ciseaux de couture', 'Mercerie', 'pièce'], ['Mètre ruban de couture', 'Mercerie', 'pièce'],
    ['Craie de tailleur', 'Mercerie', 'pièce'], ['Perles', 'Mercerie', 'paquet'],
    ['Valise', 'Maroquinerie', 'pièce'], ['Sac à main', 'Maroquinerie', 'pièce'], ['Sac de voyage', 'Maroquinerie', 'pièce'],
    // Ajoutés le 16/12/2026 (demandés par Aziz) : chaussures — tous les types + accessoires
    ['Baskets homme', 'Chaussures', 'paire'], ['Baskets femme', 'Chaussures', 'paire'], ['Baskets enfant', 'Chaussures', 'paire'], ['Chaussures de sport', 'Chaussures', 'paire'], ['Chaussures de foot (crampons)', 'Chaussures', 'paire'],
    ['Chaussures de ville homme', 'Chaussures', 'paire'], ['Mocassins', 'Chaussures', 'paire'], ['Derbies en cuir', 'Chaussures', 'paire'], ['Chaussures en cuir', 'Chaussures', 'paire'], ['Escarpins', 'Chaussures', 'paire'],
    ['Chaussures à talons', 'Chaussures', 'paire'], ['Ballerines', 'Chaussures', 'paire'], ['Sandales homme', 'Chaussures', 'paire'], ['Sandales femme', 'Chaussures', 'paire'], ['Sandales enfant', 'Chaussures', 'paire'],
    ['Sandales en cuir', 'Chaussures', 'paire'], ['Sandales plastique', 'Chaussures', 'paire'], ['Babouches', 'Chaussures', 'paire'], ['Mules', 'Chaussures', 'paire'], ['Claquettes', 'Chaussures', 'paire'],
    ['Tongs', 'Chaussures', 'paire'], ['Bottes', 'Chaussures', 'paire'], ['Bottines', 'Chaussures', 'paire'], ['Bottes en caoutchouc', 'Chaussures', 'paire'], ['Espadrilles', 'Chaussures', 'paire'],
    ['Chaussures enfant', 'Chaussures', 'paire'], ['Chaussures bébé', 'Chaussures', 'paire'], ['Chaussures d\'école', 'Chaussures', 'paire'], ['Cirage', 'Chaussures', 'boîte'], ['Lacets', 'Chaussures', 'paire'],
    ['Semelles', 'Chaussures', 'paire'], ['Brosse à chaussures', 'Chaussures', 'pièce'],
    // Ajoutés le 16/12/2026 (demandés par Aziz) : abayas — tous les types + hijabs
    ['Abaya simple', 'Habillement', 'pièce'], ['Abaya noire', 'Habillement', 'pièce'], ['Abaya de couleur', 'Habillement', 'pièce'], ['Abaya brodée', 'Habillement', 'pièce'], ['Abaya perlée', 'Habillement', 'pièce'],
    ['Abaya de luxe', 'Habillement', 'pièce'], ['Abaya Dubaï', 'Habillement', 'pièce'], ['Abaya saoudienne', 'Habillement', 'pièce'], ['Abaya turque', 'Habillement', 'pièce'], ['Abaya marocaine', 'Habillement', 'pièce'],
    ['Abaya ouverte (kimono)', 'Habillement', 'pièce'], ['Abaya fermée', 'Habillement', 'pièce'], ['Abaya papillon', 'Habillement', 'pièce'], ['Abaya avec hijab', 'Habillement', 'pièce'], ['Abaya 2 pièces', 'Habillement', 'pièce'],
    ['Abaya en crêpe', 'Habillement', 'pièce'], ['Abaya en soie', 'Habillement', 'pièce'], ['Abaya en satin', 'Habillement', 'pièce'], ['Abaya en jersey', 'Habillement', 'pièce'], ['Abaya en lin', 'Habillement', 'pièce'],
    ['Abaya en mousseline', 'Habillement', 'pièce'], ['Abaya de prière', 'Habillement', 'pièce'], ['Abaya enfant', 'Habillement', 'pièce'], ['Abaya fillette', 'Habillement', 'pièce'], ['Abaya grande taille', 'Habillement', 'pièce'],
    ['Hijab', 'Habillement', 'pièce'], ['Khimar', 'Habillement', 'pièce'], ['Jilbab', 'Habillement', 'pièce'], ['Sous-hijab (bonnet)', 'Habillement', 'pièce'], ['Épingles à hijab', 'Habillement', 'paquet'],
    // Ajoutés le 19/12/2026 (confirmés par Aziz) : produits vendus au détail, nom français + nom wolof entre parenthèses
    ['Niébé rouge au kilo (niébé bou khonk)', 'Détail', 'kg'], ['Niébé noir au kilo (niébé bou nioul)', 'Détail', 'kg'], ['Arachides décortiquées au kilo (noflay)', 'Détail', 'kg'],
    ['Bissap blanc au kilo (bissap bou wekh)', 'Détail', 'kg'], ['Poivre moulu au kilo (pobar bou mok)', 'Détail', 'kg'], ['Piment moulu au kilo (kani bou mok)', 'Détail', 'kg'],
    ['Nététou au kilo (soumbala)', 'Détail', 'kg'], ['Nététou moulu au kilo (nététou bou mok)', 'Détail', 'kg'], ['Nététou en bâtonnet (nététou barr)', 'Détail', 'pièce'],
    ['Lalo au kilo (poudre de baobab)', 'Détail', 'kg'], ['Laurier au kilo (lorier)', 'Détail', 'kg'], ['Bouye au kilo (pain de singe, bouy)', 'Détail', 'kg'],
    ['Tamarin au kilo (dakhar)', 'Détail', 'kg'], ['Poudre de gombo au kilo (sougouf kandja)', 'Détail', 'kg'], ['Mil au kilo (dougoup)', 'Détail', 'kg'],
    ['Bleu de lessive (gomme bleu)', 'Entretien', 'pièce'], ['Eau de Javel en pastilles (javel grain)', 'Entretien', 'pièce'], ['Produit blanchissant pour linge (wekhal)', 'Entretien', 'sachet'],
  ];
  // Catalogue complet pour les comptes de test (sans doublon avec la liste de base)
  const SUGG_ALL = (() => { const seen = new Set(), out = []; SUGG_CATALOGUE.concat(SUGG_EXTRA).forEach(e => { const k = String(e[0]).toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(e); } }); return out; })();
  function suggCatalogue() { return SUGG_ALL; }   // ouvert à tous les commerçants (29/11/2026)

  const suggNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const suggWords = (n) => n.split(' ').filter(Boolean);
  // Initiales des mots importants : « Huile Dinor 5 L » → « hd », « Lait en poudre 400 g » → « lp »
  // (on saute les petits mots « en, de, du… » et les unités « g, kg, l, cl… »)
  const SUGG_PETITS = new Set(['de', 'du', 'des', 'en', 'au', 'aux', 'la', 'le', 'les', 'et', 'a', 'd', 'l', 'g', 'kg', 'cl', 'ml']);
  const suggInit = (n) => suggWords(n).filter(w => /^[a-z]/.test(w) && !SUGG_PETITS.has(w)).map(w => w[0]).join('');

  // Score : 3 = le nom commence par le texte, 2 = un mot commence par le texte, 1 = les initiales correspondent ; 0 = pas de rapport
  function suggScore(nomNorm, q) {
    if (nomNorm.startsWith(q)) return 3;
    const parts = q.split(' ');
    const ws = suggWords(nomNorm);
    if (parts.every(p => ws.some(w => w.startsWith(p)))) return 2;
    if (!q.includes(' ') && q.length >= 2 && suggInit(nomNorm).startsWith(q)) return 1;
    return 0;
  }

  function suggSearch(text, max) {
    const q = suggNorm(text);
    if (!q) return [];
    const seen = new Set(), out = [];
    (state.products || []).forEach(p => {
      const n = suggNorm(p.nom); if (!n) return;
      const s = suggScore(n, q); if (!s) return;
      seen.add(n); out.push({ type: 'stock', nom: p.nom, ref: p.ref, categorie: p.categorie || '', unite: p.unite || '', score: s + 10 });
    });
    suggCatalogue().forEach(([nom, categorie, unite]) => {
      const n = suggNorm(nom); if (seen.has(n)) return;
      const s = suggScore(n, q); if (!s) return;
      out.push({ type: 'cat', nom, categorie, unite, score: s });
    });
    out.sort((a, b) => b.score - a.score || a.nom.localeCompare(b.nom, 'fr'));
    return out.slice(0, max || 6);
  }

  // Référence proposée : initiales + chiffres du nom (« Huile Dinor 5 L » → « HD5 », « Lait en poudre 400 g » → « LP400 »), rendue unique
  function suggRef(nom) {
    const ws = suggWords(suggNorm(nom)).filter(w => !SUGG_PETITS.has(w));
    let base = ws.map(w => /^\d/.test(w) ? w : w[0]).join('').toUpperCase().slice(0, 8);
    if (base.length < 3) base = (ws.join('').toUpperCase() + 'XXX').slice(0, Math.max(3, base.length));
    const used = new Set((state.products || []).map(p => String(p.ref || '').toUpperCase()));
    let ref = base, i = 2;
    while (used.has(ref)) ref = base + '-' + (i++);
    return ref;
  }

  let suggIdx = -1, suggItems = [];
  // Ce que la dernière suggestion a rempli toute seule : si on s'est trompé, un autre choix (ou effacer le nom) le remplace.
  let suggAuto = null;        // { nom, 'p-ref', 'p-categorie', 'p-unite' } après un produit du catalogue
  let suggStockNom = null;    // nom du produit du stock choisi (mode réapprovisionnement)
  const SUGG_CHAMPS = ['p-ref', 'p-categorie', 'p-unite'];
  // Efface ce que la suggestion avait rempli, sauf ce que le commerçant a changé à la main
  function suggUndo() {
    if (suggAuto) {
      SUGG_CHAMPS.forEach(id => { const el = document.getElementById(id); if (el && el.value === suggAuto[id]) el.value = ''; });
      suggAuto = null;
    }
    if (suggStockNom !== null) {
      // On quitte le produit du stock : la fiche se vide (comme quand on efface la référence), le nom tapé est gardé
      const inp = document.getElementById('p-nom'), keep = inp.value;
      const ref = document.getElementById('p-ref'); ref.value = ''; ref.dispatchEvent(new Event('input', { bubbles: true }));
      inp.value = keep; suggStockNom = null;
    }
  }
  function suggBox() {
    let box = document.getElementById('suggNom');
    if (!box) {
      box = document.createElement('div'); box.id = 'suggNom'; box.className = 'sugg-nom'; box.setAttribute('role', 'listbox');
      const inp = document.getElementById('p-nom');
      inp.parentElement.style.position = 'relative';
      inp.parentElement.appendChild(box);
    }
    return box;
  }
  function suggHide() { const b = document.getElementById('suggNom'); if (b) b.style.display = 'none'; suggIdx = -1; suggItems = []; }
  function suggShow() {
    const inp = document.getElementById('p-nom');
    if (!suggOn() || editingId) { suggHide(); return; }
    suggItems = suggSearch(inp.value, 6);
    if (!suggItems.length) { suggHide(); return; }
    const box = suggBox();
    box.innerHTML = `<div class="sugg-head">💡 Touche un produit pour le choisir</div>` + suggItems.map((it, i) => `<div class="sugg-it${it.type === 'stock' ? ' stock' : ''}${i === suggIdx ? ' on' : ''}" role="option" data-i="${i}">
        <span class="sugg-ic">${it.type === 'stock' ? '📦' : '🛒'}</span>
        <span class="sugg-tx"><span class="sugg-n">${escapeHtml(it.nom)}</span>
        <span class="sugg-m">${it.type === 'stock' ? 'Déjà dans ton stock · ' + escapeHtml(it.ref || '') : escapeHtml([it.categorie, it.unite].filter(Boolean).join(' · '))}</span></span>
        <span class="sugg-go">${it.type === 'stock' ? 'Réappro' : 'Choisir'}</span>
      </div>`).join('');
    box.style.display = 'block';
  }
  function suggPick(i) {
    const it = suggItems[i]; if (!it) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; };
    suggUndo();   // un choix précédent (peut-être par erreur) ne reste pas collé
    if (it.type === 'stock') {
      // Produit déjà connu : on passe par la référence, ce qui remplit la fiche (mode réapprovisionnement)
      set('p-ref', it.ref || '');
      document.getElementById('p-ref').dispatchEvent(new Event('input', { bubbles: true }));
      set('p-nom', it.nom);
      suggStockNom = it.nom;
    } else {
      set('p-nom', it.nom);
      suggAuto = { nom: it.nom };
      const fill = (id, v) => { const el = document.getElementById(id); if (el && !el.value.trim()) { el.value = v; suggAuto[id] = v; } };
      fill('p-categorie', it.categorie); fill('p-unite', it.unite); fill('p-ref', suggRef(it.nom));
    }
    suggHide();
    const next = document.getElementById(it.type === 'stock' ? 'p-stock' : 'p-prixachat') || document.getElementById('p-stock');
    if (next) { try { next.focus(); next.select && next.select(); } catch (e) {} }
  }

  (function suggInitUI() {
    const inp = document.getElementById('p-nom'); if (!inp) return;
    inp.setAttribute('autocomplete', 'off');
    inp.addEventListener('input', () => {
      // Le nom ne correspond plus au produit choisi : on retire ce qui avait été rempli tout seul
      if ((suggAuto && inp.value !== suggAuto.nom) || (suggStockNom !== null && inp.value !== suggStockNom)) suggUndo();
      suggIdx = -1; suggShow();
    });
    inp.addEventListener('focus', () => { if (inp.value.trim()) suggShow(); });
    inp.addEventListener('keydown', (e) => {
      const b = document.getElementById('suggNom'); if (!b || b.style.display === 'none') return;
      if (e.key === 'ArrowDown') { e.preventDefault(); suggIdx = Math.min(suggItems.length - 1, suggIdx + 1); suggShow(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); suggIdx = Math.max(0, suggIdx - 1); suggShow(); }
      else if (e.key === 'Enter' && suggIdx >= 0) { e.preventDefault(); suggPick(suggIdx); }
      else if (e.key === 'Escape') suggHide();
    });
    // Le choix se fait au « click » (doigt levé sans glisser) : faire défiler la liste avec le doigt ne choisit rien.
    // Toucher la liste ne la ferme pas ; toucher ailleurs la ferme.
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('#suggNom')) return;
      if (e.target !== inp) suggHide();
    });
    document.addEventListener('click', (e) => {
      const it = e.target.closest && e.target.closest('#suggNom .sugg-it');
      if (it) { e.preventDefault(); suggPick(Number(it.dataset.i)); }
    });
  })();
