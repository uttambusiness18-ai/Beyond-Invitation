-- Apply after 20261121_website_contact_enquiries.sql as the database owner.
-- This expansion preserves all existing rows and can be applied repeatedly.
BEGIN;

ALTER TABLE public.website_contact_enquiries
    DROP CONSTRAINT IF EXISTS website_contact_enquiries_requirement_check;

ALTER TABLE public.website_contact_enquiries
    ADD CONSTRAINT website_contact_enquiries_requirement_check
    CHECK (requirement IN ('Wedding Cards', 'Sagun Envelopes', 'Rakhi Packaging Item', 'Design Consultation'));

-- The existing card-type constraint already permits an empty sub_requirement
-- for Design Consultation. Source, RLS and server-only grants remain unchanged.
NOTIFY pgrst, 'reload schema';
COMMIT;
