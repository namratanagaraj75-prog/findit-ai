-- FindIt AI - Migration 1: profiles, reports, private details, and photo metadata
-- This migration expects a Supabase project. It does not create a Storage bucket.
-- Create `item-photos-private` separately as a private bucket with a 5 MiB limit
-- and allowed MIME types image/jpeg, image/png, and image/webp.

-- IMPORTANT: Keep account deletion (deleting auth.users rows) disabled until
-- backend Storage cleanup is implemented. Deleting auth.users cascades to
-- item_reports and report_photos without removing objects in item-photos-private.

BEGIN;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.touch_updated_at()
FROM PUBLIC, anon, authenticated;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY
    REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT profiles_display_name_length_check
    CHECK (
      display_name IS NULL
      OR char_length(btrim(display_name)) BETWEEN 1 AND 80
    )
);

CREATE TABLE public.item_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Keep cascade for future account deletion, but keep account deletion disabled
  -- until Storage cleanup deletes all user objects from item-photos-private first.
  owner_id uuid NOT NULL
    REFERENCES auth.users (id) ON DELETE CASCADE,
  report_type text NOT NULL,
  title text NOT NULL,
  public_description text NOT NULL,
  category text,
  approx_event_date date,
  coarse_location text,
  status text NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT item_reports_type_check
    CHECK (report_type IN ('lost', 'found')),
  CONSTRAINT item_reports_title_length_check
    CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT item_reports_public_description_length_check
    CHECK (char_length(btrim(public_description)) BETWEEN 1 AND 2000),
  CONSTRAINT item_reports_category_length_check
    CHECK (category IS NULL OR char_length(category) <= 80),
  CONSTRAINT item_reports_coarse_location_length_check
    CHECK (coarse_location IS NULL OR char_length(coarse_location) <= 160),
  CONSTRAINT item_reports_status_check
    CHECK (
      status IN (
        'draft',
        'open',
        'under_review',
        'recovery_in_progress',
        'resolved',
        'withdrawn',
        'closed'
      )
    ),
  CONSTRAINT item_reports_publish_state_check
    CHECK (
      (status = 'draft' AND published_at IS NULL)
      OR
      (status <> 'draft' AND published_at IS NOT NULL)
    ),

  -- Referenced by report_private_details and report_photos.
  CONSTRAINT item_reports_id_owner_unique
    UNIQUE (id, owner_id),
  -- Retained for later composite FKs that also validate report_type.
  CONSTRAINT item_reports_id_owner_type_unique
    UNIQUE (id, owner_id, report_type)
);

CREATE TABLE public.report_private_details (
  report_id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  private_description text,
  distinctive_details text,
  exact_location_text text,
  exact_latitude numeric(9,6),
  exact_longitude numeric(9,6),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT report_private_details_report_owner_fk
    FOREIGN KEY (report_id, owner_id)
    REFERENCES public.item_reports (id, owner_id)
    ON DELETE CASCADE,
  CONSTRAINT report_private_details_coordinates_pair_check
    CHECK ((exact_latitude IS NULL) = (exact_longitude IS NULL)),
  CONSTRAINT report_private_details_latitude_check
    CHECK (exact_latitude IS NULL OR exact_latitude BETWEEN -90 AND 90),
  CONSTRAINT report_private_details_longitude_check
    CHECK (exact_longitude IS NULL OR exact_longitude BETWEEN -180 AND 180)
);

CREATE TABLE public.report_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  private_object_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  byte_size bigint NOT NULL,
  display_order smallint NOT NULL DEFAULT 0,
  storage_state text NOT NULL DEFAULT 'pending',
  operation_started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  -- Cascades from item_reports (and auth.users); account deletion must remain
  -- disabled until backend Storage cleanup removes bucket objects beforehand.
  CONSTRAINT report_photos_report_owner_fk
    FOREIGN KEY (report_id, owner_id)
    REFERENCES public.item_reports (id, owner_id)
    ON DELETE CASCADE,
  CONSTRAINT report_photos_mime_type_check
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT report_photos_byte_size_check
    CHECK (byte_size BETWEEN 1 AND 5242880),
  CONSTRAINT report_photos_display_order_check
    CHECK (display_order BETWEEN 0 AND 9),
  CONSTRAINT report_photos_storage_state_check
    CHECK (storage_state IN ('pending', 'uploading', 'ready', 'deleting')),
  CONSTRAINT report_photos_operation_timestamp_check
    CHECK (
      (storage_state IN ('uploading', 'deleting') AND operation_started_at IS NOT NULL)
      OR
      (storage_state IN ('pending', 'ready') AND operation_started_at IS NULL)
    ),
  CONSTRAINT report_photos_report_order_unique
    UNIQUE (report_id, display_order),
  -- Canonical path: <owner UUID>/<report UUID>/<photo UUID>.<extension>.
  -- This prevents a report from referencing another user's object path.
  CONSTRAINT report_photos_canonical_path_check
    CHECK (
      private_object_path =
        owner_id::text || '/' || report_id::text || '/' || id::text ||
        CASE mime_type
          WHEN 'image/jpeg' THEN '.jpg'
          WHEN 'image/png' THEN '.png'
          WHEN 'image/webp' THEN '.webp'
        END
    )
);

CREATE INDEX item_reports_owner_created_idx
  ON public.item_reports (owner_id, created_at DESC);

CREATE INDEX item_reports_public_newest_idx
  ON public.item_reports (published_at DESC, id)
  WHERE status = 'open' AND published_at IS NOT NULL;

CREATE INDEX item_reports_public_filter_idx
  ON public.item_reports (report_type, category, published_at DESC)
  WHERE status = 'open' AND published_at IS NOT NULL;

CREATE INDEX report_private_details_owner_idx
  ON public.report_private_details (owner_id, report_id);

CREATE INDEX report_photos_report_owner_idx
  ON public.report_photos (report_id, owner_id, display_order);

CREATE TRIGGER profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER item_reports_touch_updated_at
  BEFORE UPDATE ON public.item_reports
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER report_private_details_touch_updated_at
  BEFORE UPDATE ON public.report_private_details
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY item_reports_public_select
  ON public.item_reports FOR SELECT TO anon, authenticated
  USING (status = 'open' AND published_at IS NOT NULL);

CREATE POLICY item_reports_owner_select
  ON public.item_reports FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY item_reports_owner_insert_draft
  ON public.item_reports FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND status = 'draft'
    AND published_at IS NULL
  );

CREATE POLICY item_reports_owner_update
  ON public.item_reports FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY item_reports_owner_delete_draft_without_photos
  ON public.item_reports FOR DELETE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND status = 'draft'
    AND NOT EXISTS (
      SELECT 1
      FROM public.report_photos AS p
      WHERE p.report_id = item_reports.id
        AND p.owner_id = item_reports.owner_id
    )
  );

CREATE POLICY report_private_details_owner_select
  ON public.report_private_details FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY report_private_details_owner_insert
  ON public.report_private_details FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY report_private_details_owner_update
  ON public.report_private_details FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY report_private_details_owner_delete
  ON public.report_private_details FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY report_photos_owner_select
  ON public.report_photos FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY report_photos_owner_insert
  ON public.report_photos FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND storage_state = 'pending'
    AND operation_started_at IS NULL
  );

CREATE POLICY report_photos_owner_update_order
  ON public.report_photos FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- No direct DELETE policy/grant: delete the Storage object first, then call
-- finalize_report_photo_delete() to remove its metadata row.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

REVOKE ALL PRIVILEGES ON TABLE
  public.profiles,
  public.item_reports,
  public.report_private_details,
  public.report_photos
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, display_name) ON public.profiles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;

-- Only listing-safe item_reports columns are selectable by API roles.
-- owner_id is intentionally not selectable.
GRANT SELECT (
  id,
  report_type,
  title,
  public_description,
  category,
  approx_event_date,
  coarse_location,
  status,
  published_at,
  created_at
) ON public.item_reports TO anon, authenticated;

GRANT INSERT (
  owner_id,
  report_type,
  title,
  public_description,
  category,
  approx_event_date,
  coarse_location,
  status
) ON public.item_reports TO authenticated;

-- Lifecycle columns and owner_id are not user-updatable.
GRANT UPDATE (
  title,
  public_description,
  category,
  approx_event_date,
  coarse_location
) ON public.item_reports TO authenticated;

GRANT DELETE ON public.item_reports TO authenticated;

GRANT SELECT ON public.report_private_details TO authenticated;
GRANT INSERT (
  report_id,
  owner_id,
  private_description,
  distinctive_details,
  exact_location_text,
  exact_latitude,
  exact_longitude
) ON public.report_private_details TO authenticated;
GRANT UPDATE (
  private_description,
  distinctive_details,
  exact_location_text,
  exact_latitude,
  exact_longitude
) ON public.report_private_details TO authenticated;
GRANT DELETE ON public.report_private_details TO authenticated;

GRANT SELECT ON public.report_photos TO authenticated;
GRANT INSERT (
  id,
  report_id,
  owner_id,
  private_object_path,
  mime_type,
  byte_size,
  display_order
) ON public.report_photos TO authenticated;
GRANT UPDATE (display_order) ON public.report_photos TO authenticated;

-- Publishing is the only report status transition in this migration.
-- Later lifecycle transitions should use their own validated functions.
CREATE OR REPLACE FUNCTION public.publish_report(p_report_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_published_report_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.item_reports AS r
  SET status = 'open',
      published_at = pg_catalog.statement_timestamp()
  WHERE r.id = p_report_id
    AND r.owner_id = (SELECT auth.uid())
    AND r.status = 'draft'
    AND r.published_at IS NULL
  RETURNING r.id INTO v_published_report_id;

  IF v_published_report_id IS NULL THEN
    -- Deliberately does not reveal whether the report exists or belongs to
    -- another user.
    RAISE EXCEPTION 'Report cannot be published'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_published_report_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.publish_report(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_report(uuid) TO authenticated;

-- Atomically reserve a pending photo for one upload operation. A standard
-- Storage upload is permitted only while storage_state is 'uploading'.
CREATE OR REPLACE FUNCTION public.begin_photo_upload(p_photo_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_state text;
  v_object_path text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.storage_state, p.private_object_path
  INTO v_state, v_object_path
  FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo not found or not owned by caller'
      USING ERRCODE = '42501';
  END IF;

  IF v_state <> 'pending' THEN
    RAISE EXCEPTION 'Photo is not pending upload'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'item-photos-private'
      AND o.name = v_object_path
  ) THEN
    RAISE EXCEPTION 'Storage object already exists; reconcile photo state'
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.report_photos AS p
  SET storage_state = 'uploading',
      operation_started_at = pg_catalog.statement_timestamp()
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
    AND p.storage_state = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo state changed; retry the operation'
      USING ERRCODE = '55000';
  END IF;

  RETURN v_object_path;
END;
$function$;

REVOKE ALL ON FUNCTION public.begin_photo_upload(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_photo_upload(uuid) TO authenticated;

-- Mark an upload ready only when its exact private-bucket object exists.
CREATE OR REPLACE FUNCTION public.mark_photo_uploaded(p_photo_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_state text;
  v_object_path text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.storage_state, p.private_object_path
  INTO v_state, v_object_path
  FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo not found or not owned by caller'
      USING ERRCODE = '42501';
  END IF;

  IF v_state <> 'uploading' THEN
    RAISE EXCEPTION 'Photo is not uploading'
      USING ERRCODE = '55000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'item-photos-private'
      AND o.name = v_object_path
  ) THEN
    RAISE EXCEPTION 'Storage object is not present'
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.report_photos AS p
  SET storage_state = 'ready',
      operation_started_at = NULL
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
    AND p.storage_state = 'uploading';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo state changed; retry the operation'
      USING ERRCODE = '55000';
  END IF;

  RETURN p_photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_photo_uploaded(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_photo_uploaded(uuid) TO authenticated;

-- Reserve deletion only from states with no upload in progress.
-- Safely retryable if already 'deleting' so an interrupted deletion workflow
-- can resume without resetting storage_state or operation_started_at.
CREATE OR REPLACE FUNCTION public.begin_photo_delete(p_photo_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_state text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.storage_state
  INTO v_state
  FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo not found or not owned by caller'
      USING ERRCODE = '42501';
  END IF;

  IF v_state = 'uploading' THEN
    RAISE EXCEPTION 'Cannot delete a photo while its upload is in progress'
      USING ERRCODE = '55000';
  END IF;

  IF v_state = 'deleting' THEN
    RETURN p_photo_id;
  END IF;

  IF v_state NOT IN ('pending', 'ready') THEN
    RAISE EXCEPTION 'Photo is not available for deletion'
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.report_photos AS p
  SET storage_state = 'deleting',
      operation_started_at = pg_catalog.statement_timestamp()
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
    AND p.storage_state = v_state;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo state changed; retry the operation'
      USING ERRCODE = '55000';
  END IF;

  RETURN p_photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.begin_photo_delete(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_photo_delete(uuid) TO authenticated;

-- Backend-only reset for a failed upload after the upload request has ended
-- and no Storage object exists. Ordinary authenticated users cannot call this
-- directly; the backend must supply the verified p_owner_id and must not call
-- this merely because a client-side timeout fired.
CREATE OR REPLACE FUNCTION public.reset_failed_photo_upload(
  p_photo_id uuid,
  p_owner_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_state text;
  v_object_path text;
BEGIN
  IF (SELECT auth.role()) IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Backend privileges required'
      USING ERRCODE = '42501';
  END IF;

  IF p_photo_id IS NULL OR p_owner_id IS NULL THEN
    RAISE EXCEPTION 'Photo ID and owner ID are required'
      USING ERRCODE = '22023';
  END IF;

  IF (SELECT auth.uid()) IS NOT NULL AND (SELECT auth.uid()) <> p_owner_id THEN
    RAISE EXCEPTION 'Forbidden'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.storage_state, p.private_object_path
  INTO v_state, v_object_path
  FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = p_owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo not found or not owned by specified owner'
      USING ERRCODE = '42501';
  END IF;

  IF v_state <> 'uploading' THEN
    RAISE EXCEPTION 'Photo is not uploading'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'item-photos-private'
      AND o.name = v_object_path
  ) THEN
    RAISE EXCEPTION 'Storage object exists; photo cannot be reset'
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.report_photos AS p
  SET storage_state = 'pending',
      operation_started_at = NULL
  WHERE p.id = p_photo_id
    AND p.owner_id = p_owner_id
    AND p.storage_state = 'uploading';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo state changed; retry the operation'
      USING ERRCODE = '55000';
  END IF;

  RETURN p_photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.reset_failed_photo_upload(uuid, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_failed_photo_upload(uuid, uuid)
TO service_role;

-- Finalize only a reserved deletion and only after the Storage object is gone.
CREATE OR REPLACE FUNCTION public.finalize_report_photo_delete(p_photo_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_state text;
  v_object_path text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.storage_state, p.private_object_path
  INTO v_state, v_object_path
  FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid())
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Photo cannot be deleted'
      USING ERRCODE = '42501';
  END IF;

  IF v_state <> 'deleting' THEN
    RAISE EXCEPTION 'Photo deletion has not been reserved'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'item-photos-private'
      AND o.name = v_object_path
  ) THEN
    RAISE EXCEPTION 'Delete the Storage object before its metadata'
      USING ERRCODE = '55000';
  END IF;

  DELETE FROM public.report_photos AS p
  WHERE p.id = p_photo_id
    AND p.owner_id = (SELECT auth.uid());

  RETURN p_photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.finalize_report_photo_delete(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_report_photo_delete(uuid)
TO authenticated;

CREATE VIEW public.public_item_listings
WITH (security_invoker = true)
AS
SELECT
  id,
  report_type,
  title,
  public_description,
  category,
  approx_event_date,
  coarse_location,
  status,
  created_at
FROM public.item_reports
WHERE status = 'open'
  AND published_at IS NOT NULL;

REVOKE ALL PRIVILEGES ON public.public_item_listings
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_item_listings TO anon, authenticated;

-- Storage policies are defined now, but the bucket is NOT created here.
-- Upload flow: insert the photo metadata row first, then upload the object.
-- The canonical-path CHECK and these policies bind the object to the user's
-- report. Use standard authenticated uploads with upsert=false. Signed upload
-- URLs are intentionally denied because their later upload does not recheck
-- the state policy. Updates and moves are not permitted.
CREATE POLICY item_photo_objects_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'item-photos-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.report_photos AS p
      WHERE p.private_object_path = storage.objects.name
        AND p.owner_id = (SELECT auth.uid())
        AND (storage.foldername(storage.objects.name))[2] = p.report_id::text
    )
  );

CREATE POLICY item_photo_objects_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-photos-private'
    AND storage.allow_only_operation('storage.object.upload')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.report_photos AS p
      WHERE p.private_object_path = storage.objects.name
        AND p.owner_id = (SELECT auth.uid())
        AND p.storage_state = 'uploading'
        AND (storage.foldername(storage.objects.name))[2] = p.report_id::text
    )
  );

CREATE POLICY item_photo_objects_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'item-photos-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.report_photos AS p
      WHERE p.private_object_path = storage.objects.name
        AND p.owner_id = (SELECT auth.uid())
        AND p.storage_state = 'deleting'
        AND (storage.foldername(storage.objects.name))[2] = p.report_id::text
    )
  );

COMMIT;
