-- Categories table for dynamic category management
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(org_id, name)
);

-- Enable RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for categories
CREATE POLICY "Users can view categories in own org"
  ON categories FOR SELECT
  USING (org_id = get_my_org_id());

CREATE POLICY "Users can insert categories in own org"
  ON categories FOR INSERT
  WITH CHECK (org_id = get_my_org_id());

CREATE POLICY "Users can update categories in own org"
  ON categories FOR UPDATE
  USING (org_id = get_my_org_id());

CREATE POLICY "Users can delete categories in own org"
  ON categories FOR DELETE
  USING (org_id = get_my_org_id());

-- Trigger for updated_at
CREATE TRIGGER update_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Index for categories
CREATE INDEX idx_categories_org_id ON categories(org_id);

-- Storage bucket for reports (run in Supabase dashboard or via API)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('reports', 'reports', false);

-- Storage bucket for product images
-- INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', true);

