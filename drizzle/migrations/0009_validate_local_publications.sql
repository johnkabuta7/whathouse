CREATE UNIQUE INDEX listings_publication_group_unique ON public.listings(publication_id,group_id);
CREATE OR REPLACE FUNCTION public.validate_local_listing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.publication_id IS NOT NULL AND (btrim(NEW.title)='' OR btrim(NEW.description)='' OR NEW.city_id IS NULL OR coalesce(btrim(NEW.price),'')='' OR coalesce(array_length(NEW.images,1),0)=0) THEN RAISE EXCEPTION 'Titre, description, ville, prix et photo obligatoires'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER validate_local_listing BEFORE INSERT OR UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.validate_local_listing();
CREATE OR REPLACE FUNCTION public.validate_offer_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF btrim(NEW.title)='' OR btrim(NEW.description)='' OR btrim(NEW.price)='' THEN RAISE EXCEPTION 'Titre, description et prix obligatoires'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER validate_offer_fields BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.validate_offer_fields();