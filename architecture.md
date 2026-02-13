# Architecture: LPQ Inventory System

## 1. Data Model (Supabase)
- **Organizations**: UUID (PK), Name, Havi_Config (JSON), Syrve_Config (JSON).
- **Profiles**: UUID (PK), Org_ID (FK), Role (Manager), Full_Name.
- **Products**: ID, Org_ID (FK), Name, SKU (Product Code), Stock_Actual, Stock_Par_Min, Category, Photo_URL, Syrve_ID, Havi_ID.
- **Orders**: ID, Org_ID, Status (Draft, Sent, Received), External_Ref (Havi).

## 2. External Integration Layer
- **Syrve Adapter**: Real-time stock sync via Syrve API (GET /inventory/stock).
- **Havi Adapter**: Order placement via Havi API (POST /orders/v1).
- **Groq Service**: Analyzes Stock_Actual vs Stock_Par_Min + Historical trends to suggest orders.
- **Tavily Service**: Fetches product images and descriptions if they are missing in the DB.

## 3. UI/UX Flow
1. **Auth**: Supabase Auth (Magic Link/Password).
2. **Dashboard**: "Dynamic Island" showing sync status. List of products grouped by category.
3. **Ordering**: "One-tap" ordering based on Par levels.
4. **Settings**: Organization configuration and API key management.