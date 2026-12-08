-- Données initiales. Les montants sont les hypothèses du mémoire (tableau 3 et § 4.2), en FCFA.

insert into public.parametres_site (id, email_contact, telephone, adresse, afficher_tarifs)
values (1, '', '', '', false);

insert into public.reseaux_sociaux (plateforme, url, ordre) values
  ('LinkedIn', '', 1),
  ('Facebook', '', 2),
  ('WhatsApp', '', 3);

-- Prestations (tableau 3)
insert into public.tarifs (prestation, montant_min, montant_max, unite, ordre) values
  ('Audit numérique', 250000, 250000, 'forfait', 1),
  ('Conseil stratégique', 150000, 300000, 'forfait', 2),
  ('Plan de communication', 300000, 500000, 'forfait', 3),
  ('Site Internet ou projet d’identité', 500000, 500000, 'forfait', 4),
  ('Formation', 250000, 300000, 'jour', 5),
  ('Atelier « intelligence artificielle responsable »', 200000, 200000, 'session', 6),
  ('Accompagnement à l’intelligence artificielle (diagnostic des usages, formation, consignes, règles)', 250000, 500000, 'forfait', 7),
  ('Gestion ou accompagnement mensuel', 200000, 500000, 'mois', 8);

-- Formules (§ 4.2)
insert into public.tarifs (formule, montant_min, montant_max, unite, note, ordre) values
  ('diagnostic', 250000, 250000, 'forfait', null, 1),
  ('structuration', 550000, 750000, 'forfait', null, 2),
  ('accompagnement', 200000, 500000, 'mois', null, 3),
  ('ia-responsable', 250000, 500000, 'forfait', null, 4),
  ('transformation', null, null, 'forfait', 'Sur devis', 5);
