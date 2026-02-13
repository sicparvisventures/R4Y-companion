-- Product Mappings - Cross-Reference Syrve <-> HAVI
-- Links Syrve product IDs to HAVI supplier SKUs

-- ============================================
-- PRODUCT MAPPINGS TABLE
-- ============================================
CREATE TABLE product_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  syrve_id TEXT NOT NULL,
  syrve_name TEXT NOT NULL,
  havi_id TEXT,
  havi_name TEXT,
  havi_unit_of_measure TEXT,
  havi_pack_size TEXT,
  havi_unit_price DECIMAL(10, 2),
  confidence_score INTEGER DEFAULT 0, -- 0-100, for AI suggestions
  is_confirmed BOOLEAN DEFAULT FALSE, -- Manager confirmed the mapping
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(org_id, syrve_id)
);

-- ============================================
-- HAVI CATALOG CACHE TABLE
-- Cache HAVI products to avoid repeated API calls
-- ============================================
CREATE TABLE havi_catalog_cache (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_code TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT,
  unit_of_measure TEXT,
  pack_size TEXT,
  unit_price DECIMAL(10, 2),
  currency TEXT DEFAULT 'EUR',
  minimum_order_quantity INTEGER DEFAULT 1,
  available BOOLEAN DEFAULT TRUE,
  lead_time_days INTEGER DEFAULT 1,
  image_url TEXT,
  cached_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(org_id, product_code)
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_product_mappings_org_id ON product_mappings(org_id);
CREATE INDEX idx_product_mappings_syrve_id ON product_mappings(org_id, syrve_id);
CREATE INDEX idx_product_mappings_havi_id ON product_mappings(org_id, havi_id);
CREATE INDEX idx_product_mappings_unconfirmed ON product_mappings(org_id, is_confirmed) WHERE is_confirmed = FALSE;
CREATE INDEX idx_havi_catalog_cache_org_id ON havi_catalog_cache(org_id);
CREATE INDEX idx_havi_catalog_cache_search ON havi_catalog_cache(org_id, description);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE product_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE havi_catalog_cache ENABLE ROW LEVEL SECURITY;

-- Product Mappings: Full CRUD within org
CREATE POLICY "Users can view product mappings in own org"
  ON product_mappings FOR SELECT
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert product mappings in own org"
  ON product_mappings FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can update product mappings in own org"
  ON product_mappings FOR UPDATE
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can delete product mappings in own org"
  ON product_mappings FOR DELETE
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

-- HAVI Catalog Cache: Full CRUD within org
CREATE POLICY "Users can view havi catalog in own org"
  ON havi_catalog_cache FOR SELECT
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert havi catalog in own org"
  ON havi_catalog_cache FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can update havi catalog in own org"
  ON havi_catalog_cache FOR UPDATE
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can delete havi catalog in own org"
  ON havi_catalog_cache FOR DELETE
  USING (org_id IN (SELECT org_id FROM profiles WHERE id = auth.uid()));

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_product_mappings_updated_at
  BEFORE UPDATE ON product_mappings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

