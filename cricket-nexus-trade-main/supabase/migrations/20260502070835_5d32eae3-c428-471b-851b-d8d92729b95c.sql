-- 1. Drop stored_password column from profiles
ALTER TABLE public.profiles DROP COLUMN IF EXISTS stored_password;

-- 2. Replace handle_new_user trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role public.user_role;
  v_username TEXT;
  v_parent UUID;
  v_caller_role public.user_role;
BEGIN
  v_username := COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1));
  v_parent := NULLIF(NEW.raw_user_meta_data->>'parent_id', '')::UUID;

  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'client');
  IF v_parent IS NOT NULL THEN
    SELECT role INTO v_caller_role FROM public.profiles WHERE id = v_parent;
    IF v_caller_role IS DISTINCT FROM 'super_admin' THEN
      v_role := 'client';
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM public.profiles LIMIT 1) THEN
      v_role := 'client';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, username, full_name, role, parent_id)
  VALUES (
    NEW.id,
    v_username,
    NEW.raw_user_meta_data->>'full_name',
    v_role,
    v_parent
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, v_role);
  RETURN NEW;
END;
$function$;

-- 3. Tighten ledger_entries INSERT policy
DROP POLICY IF EXISTS "Uplines create ledger entries for downlines" ON public.ledger_entries;
CREATE POLICY "Uplines create ledger entries for downlines"
ON public.ledger_entries
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'super_admin'::user_role)
  OR (
    auth.uid() = from_user
    AND get_role(auth.uid()) IN ('admin'::user_role, 'agent'::user_role)
    AND to_user IS NOT NULL
    AND is_descendant_of(to_user, auth.uid())
  )
);

-- 4. Tighten profiles INSERT policy
DROP POLICY IF EXISTS "Uplines can insert downline profiles" ON public.profiles;
CREATE POLICY "Uplines can insert downline profiles"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'super_admin'::user_role)
  OR (
    parent_id = auth.uid()
    AND role = 'client'::user_role
  )
);

-- 5. Restrict definer function execute
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.user_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_descendant_of(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_descendant_of(uuid, uuid) TO authenticated;

-- 6. update_updated_at search_path
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$function$;

-- 7. OTP codes: hashed storage. Delete any existing rows, swap column.
DELETE FROM public.otp_codes;
ALTER TABLE public.otp_codes DROP COLUMN IF EXISTS code;
ALTER TABLE public.otp_codes ADD COLUMN code_hash text NOT NULL;

DROP POLICY IF EXISTS "Users see own OTP codes" ON public.otp_codes;
CREATE POLICY "Users view own OTP codes"
ON public.otp_codes
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);