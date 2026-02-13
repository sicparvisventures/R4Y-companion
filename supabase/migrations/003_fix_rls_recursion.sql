-- Fix RLS recursion in profiles table
-- The issue is that the profiles policy references itself

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Users can view profiles in same org" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;

-- Create a simple policy that allows users to view their own profile
-- This avoids the recursion issue
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (id = auth.uid());

-- For viewing other profiles in the same org, we need a different approach
-- Use a function to get the org_id without recursion
CREATE OR REPLACE FUNCTION get_my_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- Now create the policy using the function
CREATE POLICY "Users can view profiles in same org"
  ON profiles FOR SELECT
  USING (
    org_id IS NOT NULL AND
    org_id = get_my_org_id()
  );

-- Also update organizations policies to use the same function
DROP POLICY IF EXISTS "Users can view own organization" ON organizations;
DROP POLICY IF EXISTS "Users can update own organization" ON organizations;

CREATE POLICY "Users can view own organization"
  ON organizations FOR SELECT
  USING (id = get_my_org_id());

CREATE POLICY "Users can update own organization"
  ON organizations FOR UPDATE
  USING (id = get_my_org_id());

-- Allow inserting organizations (needed for onboarding)
CREATE POLICY "Users can create organizations"
  ON organizations FOR INSERT
  WITH CHECK (true);

-- Update profiles insert policy to be more permissive during onboarding
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Update profiles update policy
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Auto-create profile trigger (if not exists)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

