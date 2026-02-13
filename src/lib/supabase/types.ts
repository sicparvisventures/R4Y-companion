export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string
          name: string
          havi_config: Json
          syrve_config: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          havi_config?: Json
          syrve_config?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          havi_config?: Json
          syrve_config?: Json
          created_at?: string
          updated_at?: string
        }
      }
      profiles: {
        Row: {
          id: string
          org_id: string | null
          role: 'manager' | 'admin'
          full_name: string | null
          email: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          org_id?: string | null
          role?: 'manager' | 'admin'
          full_name?: string | null
          email?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          org_id?: string | null
          role?: 'manager' | 'admin'
          full_name?: string | null
          email?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      invitations: {
        Row: {
          id: string
          org_id: string
          email: string
          role: 'manager' | 'admin'
          invited_by: string | null
          status: 'pending' | 'accepted' | 'expired'
          created_at: string
          expires_at: string
        }
        Insert: {
          id?: string
          org_id: string
          email: string
          role?: 'manager' | 'admin'
          invited_by?: string | null
          status?: 'pending' | 'accepted' | 'expired'
          created_at?: string
          expires_at?: string
        }
        Update: {
          id?: string
          org_id?: string
          email?: string
          role?: 'manager' | 'admin'
          invited_by?: string | null
          status?: 'pending' | 'accepted' | 'expired'
          created_at?: string
          expires_at?: string
        }
      }
      products: {
        Row: {
          id: string
          org_id: string
          name: string
          sku: string | null
          stock_actual: number
          stock_par_min: number
          category: string | null
          photo_url: string | null
          syrve_id: string | null
          havi_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          org_id: string
          name: string
          sku?: string | null
          stock_actual?: number
          stock_par_min?: number
          category?: string | null
          photo_url?: string | null
          syrve_id?: string | null
          havi_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          org_id?: string
          name?: string
          sku?: string | null
          stock_actual?: number
          stock_par_min?: number
          category?: string | null
          photo_url?: string | null
          syrve_id?: string | null
          havi_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      orders: {
        Row: {
          id: string
          org_id: string
          status: 'draft' | 'sent' | 'received'
          external_ref: string | null
          items: Json
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          org_id: string
          status?: 'draft' | 'sent' | 'received'
          external_ref?: string | null
          items?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          org_id?: string
          status?: 'draft' | 'sent' | 'received'
          external_ref?: string | null
          items?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      product_mappings: {
        Row: {
          id: string
          org_id: string
          syrve_id: string
          syrve_name: string
          havi_id: string | null
          havi_name: string | null
          havi_unit_of_measure: string | null
          havi_pack_size: string | null
          havi_unit_price: number | null
          confidence_score: number
          is_confirmed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          org_id: string
          syrve_id: string
          syrve_name: string
          havi_id?: string | null
          havi_name?: string | null
          havi_unit_of_measure?: string | null
          havi_pack_size?: string | null
          havi_unit_price?: number | null
          confidence_score?: number
          is_confirmed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          org_id?: string
          syrve_id?: string
          syrve_name?: string
          havi_id?: string | null
          havi_name?: string | null
          havi_unit_of_measure?: string | null
          havi_pack_size?: string | null
          havi_unit_price?: number | null
          confidence_score?: number
          is_confirmed?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      havi_catalog_cache: {
        Row: {
          id: string
          org_id: string
          product_code: string
          description: string
          category: string | null
          unit_of_measure: string | null
          pack_size: string | null
          unit_price: number | null
          currency: string
          minimum_order_quantity: number
          available: boolean
          lead_time_days: number
          image_url: string | null
          cached_at: string
        }
        Insert: {
          id?: string
          org_id: string
          product_code: string
          description: string
          category?: string | null
          unit_of_measure?: string | null
          pack_size?: string | null
          unit_price?: number | null
          currency?: string
          minimum_order_quantity?: number
          available?: boolean
          lead_time_days?: number
          image_url?: string | null
          cached_at?: string
        }
        Update: {
          id?: string
          org_id?: string
          product_code?: string
          description?: string
          category?: string | null
          unit_of_measure?: string | null
          pack_size?: string | null
          unit_price?: number | null
          currency?: string
          minimum_order_quantity?: number
          available?: boolean
          lead_time_days?: number
          image_url?: string | null
          cached_at?: string
        }
      }
    }
    Functions: {
      create_organization_with_profile: {
        Args: {
          org_name: string
          user_id: string
          user_email: string
          user_full_name: string
        }
        Returns: string
      }
      accept_invitation: {
        Args: {
          invitation_id: string
          user_id: string
          user_email: string
          user_full_name: string
        }
        Returns: string
      }
    }
  }
}

// Convenience types
export type Organization = Database['public']['Tables']['organizations']['Row']
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Product = Database['public']['Tables']['products']['Row']
export type Order = Database['public']['Tables']['orders']['Row']
export type Invitation = Database['public']['Tables']['invitations']['Row']
export type ProductMapping = Database['public']['Tables']['product_mappings']['Row']
export type HaviCatalogItem = Database['public']['Tables']['havi_catalog_cache']['Row']

