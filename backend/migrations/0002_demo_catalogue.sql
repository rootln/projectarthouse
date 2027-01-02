INSERT INTO templates (id, slug, title, summary, category, price_paise, currency, thumbnail_path, preview_path, current_version, status)
VALUES ('wedding-01','wedding-01','The Royal Wedding','A cinematic invitation with an opening envelope, celebration schedule and guest wishes.','wedding',49900,'INR','/templates/wedding-01/assets/couple-v13.webp','/templates/wedding-01/',1,'active')
ON CONFLICT(id) DO NOTHING;
INSERT INTO templates (id, slug, title, summary, category, price_paise, currency, thumbnail_path, preview_path, current_version, status)
VALUES ('birthday-01','birthday-01','A Little World','An interactive birthday surprise with a gift, personal letter and little moments of joy.','birthday',39900,'INR',NULL,'/templates/birthday-01/',1,'active')
ON CONFLICT(id) DO NOTHING;
INSERT INTO template_versions (template_id,version,renderer_key,manifest_json)
VALUES ('wedding-01',1,'wedding-01','{"hosting_days":30,"namespace":"invites","preview":"/templates/wedding-01/"}')
ON CONFLICT(template_id,version) DO NOTHING;
INSERT INTO template_versions (template_id,version,renderer_key,manifest_json)
VALUES ('birthday-01',1,'birthday-01','{"hosting_days":30,"namespace":"cst","preview":"/templates/birthday-01/"}')
ON CONFLICT(template_id,version) DO NOTHING;
