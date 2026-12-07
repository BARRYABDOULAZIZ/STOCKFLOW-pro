-- Prix par lot (ex. 1 cube à 50 F, 3 cubes pour 100 F)
-- lot_qte : nombre de pièces du lot (3) ; lot_prix : prix du lot (100)
alter table produits add column if not exists lot_qte integer;
alter table produits add column if not exists lot_prix numeric;
