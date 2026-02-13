# Deployment Guide

## Supabase Database Setup

This application requires Supabase database migrations to be applied. The migrations are located in `supabase/migrations/`.

### Required Migrations (in order):

1. `001_initial_schema.sql` - Initial database schema
2. `002_product_mappings.sql` - Product mapping tables
3. `003_fix_rls_recursion.sql` - Fix RLS recursion issues
4. `004_fix_create_org_function.sql` - Fix organization creation function (IMPORTANT)
5. `005_categories_and_storage.sql` - Categories and storage support

### Applying Migrations

#### Option 1: Supabase Dashboard
1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Run each migration file in order (copy and paste the contents)

#### Option 2: Supabase CLI
```bash
supabase db push
```

### Critical Function: `create_organization_with_profile`

This function is essential for user signup. It must exist in your database. The function is defined in:
- `001_initial_schema.sql` (initial version)
- `004_fix_create_org_function.sql` (fixed version with UPSERT)

**Make sure migration 004 is applied!** This fixes a common issue where profiles are auto-created by triggers before the function runs.

### Environment Variables

Required environment variables in Vercel:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Troubleshooting "Load Failed" on Signup

If users see "load failed" after signup:

1. **Check if migrations are applied**: Verify all migrations, especially `004_fix_create_org_function.sql`
2. **Check RLS policies**: Ensure RLS policies allow users to read their own profiles
3. **Check function permissions**: The `create_organization_with_profile` function must be `SECURITY DEFINER`
4. **Check logs**: Look at Vercel function logs and Supabase logs for errors

### Verifying Setup

After applying migrations, verify:

1. The `create_organization_with_profile` function exists:
```sql
SELECT proname FROM pg_proc WHERE proname = 'create_organization_with_profile';
```

2. RLS policies are active:
```sql
SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public';
```

3. Test the function (replace with actual values):
```sql
SELECT create_organization_with_profile(
  'Test Org',
  '00000000-0000-0000-0000-000000000000'::uuid,
  'test@example.com',
  'Test User'
);
```

