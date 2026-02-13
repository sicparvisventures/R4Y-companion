-- Fix create_organization_with_profile to handle existing profiles
-- This happens when the auto-create profile trigger runs before this function

-- Drop and recreate the function
CREATE OR REPLACE FUNCTION create_organization_with_profile(
  org_name TEXT,
  user_id UUID,
  user_email TEXT,
  user_full_name TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id UUID;
BEGIN
  -- Create organization
  INSERT INTO organizations (name)
  VALUES (org_name)
  RETURNING id INTO new_org_id;
  
  -- Create or update profile linked to org
  -- Use UPSERT to handle case where profile already exists (from auth trigger)
  INSERT INTO profiles (id, org_id, role, email, full_name)
  VALUES (user_id, new_org_id, 'admin', user_email, user_full_name)
  ON CONFLICT (id) DO UPDATE SET
    org_id = EXCLUDED.org_id,
    role = EXCLUDED.role,
    email = COALESCE(EXCLUDED.email, profiles.email),
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    updated_at = NOW();
  
  RETURN new_org_id;
END;
$$;

-- Also fix accept_invitation to use UPSERT
CREATE OR REPLACE FUNCTION accept_invitation(
  invitation_id UUID,
  user_id UUID,
  user_email TEXT,
  user_full_name TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inv RECORD;
BEGIN
  -- Get and validate invitation
  SELECT * INTO inv
  FROM invitations
  WHERE id = invitation_id
    AND email = user_email
    AND status = 'pending'
    AND expires_at > NOW();
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation';
  END IF;
  
  -- Create or update profile
  -- Use UPSERT to handle case where profile already exists (from auth trigger)
  INSERT INTO profiles (id, org_id, role, email, full_name)
  VALUES (user_id, inv.org_id, inv.role, user_email, user_full_name)
  ON CONFLICT (id) DO UPDATE SET
    org_id = EXCLUDED.org_id,
    role = EXCLUDED.role,
    email = COALESCE(EXCLUDED.email, profiles.email),
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    updated_at = NOW();
  
  -- Mark invitation as accepted
  UPDATE invitations
  SET status = 'accepted'
  WHERE id = invitation_id;
  
  RETURN inv.org_id;
END;
$$;

