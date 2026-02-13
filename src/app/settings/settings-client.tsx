'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { signOut } from '@/app/actions/auth'
import { createTeamMember, removeTeamMember } from '@/app/actions/team'
import { getProductCategories } from '@/app/actions/categories'
import { syncFromSyrve, enrichProductImages, saveSyrveConfig, testSyrveConnection } from '@/app/actions/sync'
import { saveHaviConfig } from '@/app/actions/orders'
import { useIslandStore } from '@/store/island-store'
import type { Profile, Organization, Invitation } from '@/lib/supabase/types'
import type { SyrveConfig } from '@/lib/api/syrve'
import type { HaviConfig } from '@/lib/api/havi'
import { ProductMapping } from '@/components/product-mapping'
import { 
  Building2, 
  Users, 
  UserPlus, 
  LogOut, 
  X, 
  ChevronRight,
  Check,
  Server,
  RefreshCw,
  Image,
  Settings,
  Link2,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Trash2,
  Tag,
  Package,
  Loader2
} from 'lucide-react'

interface SettingsClientProps {
  profile: Profile
  organization: Organization
  teamMembers: Profile[]
  pendingInvitations: Invitation[]
}

export function SettingsClient({
  profile,
  organization,
  teamMembers,
  pendingInvitations,
}: SettingsClientProps) {
  const { showLoading, showSuccess, showError } = useIslandStore()
  
  // Modal states
  const [showTeamForm, setShowTeamForm] = useState(false)
  const [showApiConfigForm, setShowApiConfigForm] = useState(false)
  const [showMappingForm, setShowMappingForm] = useState(false)
  const [showInventoryConfig, setShowInventoryConfig] = useState(false)
  
  // Team member form state
  const [teamEmail, setTeamEmail] = useState('')
  const [teamPassword, setTeamPassword] = useState('')
  const [teamFullName, setTeamFullName] = useState('')
  const [teamRole, setTeamRole] = useState<'manager' | 'admin'>('manager')
  const [showPassword, setShowPassword] = useState(false)
  const [creatingMember, setCreatingMember] = useState(false)
  
  // General state
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  
  // Categories state
  const [categories, setCategories] = useState<string[]>([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  
  // API Config state
  const syrveConfig = organization.syrve_config as unknown as SyrveConfig | null
  const haviConfig = organization.havi_config as unknown as HaviConfig | null
  const [syrveApiLogin, setSyrveApiLogin] = useState(syrveConfig?.apiLogin || '')
  const [syrveOrgId, setSyrveOrgId] = useState(syrveConfig?.organizationId || '')
  const [haviApiKey, setHaviApiKey] = useState(haviConfig?.apiKey || '')
  const [haviCustomerCode, setHaviCustomerCode] = useState(haviConfig?.customerCode || '')
  const [testingConnection, setTestingConnection] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true)
      const result = await getProductCategories()
      if (result.success && result.data) {
        setCategories(result.data)
      }
      setLoadingCategories(false)
    }
    fetchCategories()
  }, [])

  // Sync from Syrve
  const handleSyncFromSyrve = async () => {
    setSyncing(true)
    showLoading('Syncing from Syrve...')
    
    const result = await syncFromSyrve()
    
    if (result.success) {
      showSuccess(`Synced ${result.productsCreated} new, ${result.productsUpdated} updated`)
      setMessage({ 
        type: 'success', 
        text: `Synced ${result.productsCreated} new products, ${result.productsUpdated} updated` 
      })
    } else {
      showError(result.error || 'Sync failed')
      setMessage({ type: 'error', text: result.error || 'Sync failed' })
    }
    
    setSyncing(false)
  }

  // Enrich product images with AI
  const handleEnrichImages = async () => {
    setEnriching(true)
    showLoading('Finding product images with AI...')
    
    const result = await enrichProductImages()
    
    if (result.success) {
      showSuccess(`Found ${result.imagesFound} images`)
      setMessage({ type: 'success', text: `Found ${result.imagesFound} product images` })
    } else {
      showError(result.error || 'Image search failed')
      setMessage({ type: 'error', text: result.error || 'Image search failed' })
    }
    
    setEnriching(false)
  }

  // Test Syrve connection
  const handleTestSyrveConnection = async () => {
    if (!syrveApiLogin) return
    
    setTestingConnection(true)
    showLoading('Testing Syrve connection...')
    
    const result = await testSyrveConnection({ apiLogin: syrveApiLogin } as SyrveConfig)
    
    if (result.success) {
      showSuccess('Connection successful')
      setMessage({ type: 'success', text: 'Syrve connection successful' })
    } else {
      showError(result.error || 'Connection failed')
      setMessage({ type: 'error', text: result.error || 'Connection failed' })
    }
    
    setTestingConnection(false)
  }

  // Save API configurations
  const handleSaveApiConfig = async () => {
    setSavingConfig(true)
    showLoading('Saving configuration...')
    
    let hasError = false
    
    // Save Syrve config
    if (syrveApiLogin) {
      const syrveResult = await saveSyrveConfig({
        apiLogin: syrveApiLogin,
        organizationId: syrveOrgId || undefined,
      })
      if (!syrveResult.success) {
        hasError = true
        showError(syrveResult.error || 'Failed to save Syrve config')
      }
    }
    
    // Save HAVI config
    if (haviApiKey && haviCustomerCode) {
      const haviResult = await saveHaviConfig({
        apiKey: haviApiKey,
        customerCode: haviCustomerCode,
      })
      if (!haviResult.success) {
        hasError = true
        showError(haviResult.error || 'Failed to save HAVI config')
      }
    }
    
    if (!hasError) {
      showSuccess('Configuration saved')
      setMessage({ type: 'success', text: 'API configuration saved successfully' })
      setShowApiConfigForm(false)
    }
    
    setSavingConfig(false)
  }

  // Create team member
  const handleCreateTeamMember = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreatingMember(true)
    showLoading('Creating team member...')

    const result = await createTeamMember({
      email: teamEmail,
      password: teamPassword,
      fullName: teamFullName,
      role: teamRole,
    })

    if (result.success) {
      showSuccess('Team member created')
      setMessage({ type: 'success', text: 'Team member created successfully. They can now login with their credentials.' })
      setTeamEmail('')
      setTeamPassword('')
      setTeamFullName('')
      setTeamRole('manager')
      setShowTeamForm(false)
    } else {
      showError(result.error || 'Failed to create team member')
      setMessage({ type: 'error', text: result.error || 'Failed to create team member' })
    }

    setCreatingMember(false)
  }

  // Remove team member
  const handleRemoveTeamMember = async (memberId: string) => {
    if (!confirm('Are you sure you want to remove this team member?')) return

    showLoading('Removing team member...')
    const result = await removeTeamMember(memberId)

    if (result.success) {
      showSuccess('Team member removed')
    } else {
      showError(result.error || 'Failed to remove team member')
    }
  }

  return (
    <div className="px-4 py-6 pb-24">
      <header className="mb-8">
        <h1 className="text-h1 text-primary">Settings</h1>
        <p className="text-body text-secondary mt-1">
          Manage your organization
        </p>
      </header>

      {/* Organization Section */}
      <section className="mb-8">
        <p className="text-caption text-secondary uppercase tracking-wide mb-3">
          Organization
        </p>
        <div className="bg-surface border border-border rounded-large overflow-hidden">
          <div className="flex items-center gap-4 p-4">
            <div className="w-12 h-12 bg-accent/10 rounded-standard flex items-center justify-center">
              <Building2 className="w-6 h-6 text-accent" />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">{organization.name}</p>
              <p className="text-caption text-secondary">
                {teamMembers.length} team member{teamMembers.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <p className="text-caption text-secondary uppercase tracking-wide">
            Team Members
          </p>
          <button
            onClick={() => setShowTeamForm(true)}
            className="flex items-center gap-1.5 text-accent text-caption font-medium"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Member</span>
          </button>
        </div>

        <div className="bg-surface border border-border rounded-large overflow-hidden divide-y divide-border">
          {teamMembers.map((member) => (
            <div key={member.id} className="flex items-center gap-4 p-4">
              <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center">
                <span className="text-body font-medium text-primary">
                  {member.full_name?.charAt(0).toUpperCase() || member.email?.charAt(0).toUpperCase() || '?'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-body text-primary font-medium truncate">
                  {member.full_name || 'Unknown'}
                  {member.id === profile.id && (
                    <span className="text-secondary font-normal"> (You)</span>
                  )}
                </p>
                <p className="text-caption text-secondary truncate">{member.email}</p>
              </div>
              <span className="text-caption text-secondary capitalize px-2 py-1 bg-primary/5 rounded">
                {member.role}
              </span>
              {profile.role === 'admin' && member.id !== profile.id && (
                <button
                  onClick={() => handleRemoveTeamMember(member.id)}
                  className="p-2 text-secondary hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Admin Tools Section */}
      <section className="mb-8">
        <p className="text-caption text-secondary uppercase tracking-wide mb-3">
          Admin Tools
        </p>
        <div className="bg-surface border border-border rounded-card overflow-hidden divide-y divide-border">
          {/* Inventory Configuration */}
          <button
            onClick={() => setShowInventoryConfig(true)}
            className="w-full flex items-center gap-4 p-4 text-left active:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
              <Tag className="w-5 h-5 text-accent" />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">Inventory Configuration</p>
              <p className="text-caption text-secondary">
                {categories.length} categories configured
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-secondary" />
          </button>

          {/* Sync from Syrve */}
          <button
            onClick={handleSyncFromSyrve}
            disabled={syncing || !syrveConfig?.apiLogin}
            className="w-full flex items-center gap-4 p-4 text-left disabled:opacity-50 active:bg-primary/5 transition-colors"
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
              syrveConfig?.apiLogin ? 'bg-accent/10' : 'bg-primary/5'
            }`}>
              <RefreshCw className={`w-5 h-5 ${
                syrveConfig?.apiLogin ? 'text-accent' : 'text-secondary'
              } ${syncing ? 'animate-spin' : ''}`} />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">Sync from Syrve</p>
              <p className="text-caption text-secondary">
                {syrveConfig?.apiLogin 
                  ? 'Fetch all products and stock levels'
                  : 'Configure Syrve API first'
                }
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-secondary" />
          </button>

          {/* AI Image Enrichment */}
          <button
            onClick={handleEnrichImages}
            disabled={enriching}
            className="w-full flex items-center gap-4 p-4 text-left disabled:opacity-50 active:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
              <Image className={`w-5 h-5 text-accent ${enriching ? 'animate-pulse' : ''}`} />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">Find Product Images</p>
              <p className="text-caption text-secondary">
                Use AI to find images for products
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-secondary" />
          </button>

          {/* API Configuration */}
          <button
            onClick={() => setShowApiConfigForm(true)}
            className="w-full flex items-center gap-4 p-4 text-left active:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center">
              <Link2 className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">API Connections</p>
              <p className="text-caption text-secondary">
                {syrveConfig?.apiLogin || haviConfig?.apiKey 
                  ? 'Syrve & HAVI configured'
                  : 'Configure Syrve & HAVI APIs'
                }
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-secondary" />
          </button>

          {/* Product Mappings */}
          <button
            onClick={() => setShowMappingForm(true)}
            className="w-full flex items-center gap-4 p-4 text-left active:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5 text-accent" />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">Product Mappings</p>
              <p className="text-caption text-secondary">
                Link Syrve products to HAVI catalog
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-secondary" />
          </button>
        </div>
      </section>

      {/* Account Section */}
      <section className="mb-8">
        <p className="text-caption text-secondary uppercase tracking-wide mb-3">
          Account
        </p>
        <div className="bg-surface border border-border rounded-large overflow-hidden">
          <div className="flex items-center gap-4 p-4 border-b border-border">
            <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-body text-primary font-medium">{profile.full_name}</p>
              <p className="text-caption text-secondary">{profile.email}</p>
            </div>
            <span className="text-caption text-secondary capitalize px-2 py-1 bg-primary/5 rounded">
              {profile.role}
            </span>
          </div>
          
          <form action={signOut}>
            <button
              type="submit"
              className="w-full flex items-center gap-4 p-4 text-left"
            >
              <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center">
                <LogOut className="w-5 h-5 text-red-500" />
              </div>
              <span className="text-body text-red-500 font-medium">Sign out</span>
            </button>
          </form>
        </div>
      </section>

      {/* Message Toast */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className={`fixed bottom-24 left-4 right-4 p-4 rounded-standard flex items-center gap-3 ${
              message.type === 'success' 
                ? 'bg-green-50 border border-green-200' 
                : 'bg-red-50 border border-red-200'
            }`}
          >
            {message.type === 'success' ? (
              <Check className="w-5 h-5 text-green-600" />
            ) : (
              <X className="w-5 h-5 text-red-600" />
            )}
            <span className={`text-sm flex-1 ${
              message.type === 'success' ? 'text-green-700' : 'text-red-700'
            }`}>
              {message.text}
            </span>
            <button
              onClick={() => setMessage(null)}
              className="p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Team Member Modal */}
      <AnimatePresence>
        {showTeamForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50"
              onClick={() => setShowTeamForm(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[24px] z-50 safe-bottom max-h-[85vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-h1 text-primary">Add Team Member</h2>
                  <button
                    onClick={() => setShowTeamForm(false)}
                    className="p-2 -mr-2 text-secondary"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleCreateTeamMember} className="space-y-4">
                  <div>
                    <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={teamFullName}
                      onChange={(e) => setTeamFullName(e.target.value)}
                      className="w-full bg-background border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                      placeholder="John Doe"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={teamEmail}
                      onChange={(e) => setTeamEmail(e.target.value)}
                      className="w-full bg-background border border-border rounded-standard px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                      placeholder="colleague@company.com"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={teamPassword}
                        onChange={(e) => setTeamPassword(e.target.value)}
                        className="w-full bg-background border border-border rounded-standard px-4 py-3 pr-12 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                        placeholder="Min. 8 characters"
                        minLength={8}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                      Role
                    </label>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setTeamRole('manager')}
                        className={`flex-1 py-3 rounded-standard border text-body font-medium transition-colors ${
                          teamRole === 'manager'
                            ? 'bg-accent text-white border-accent'
                            : 'bg-surface text-primary border-border'
                        }`}
                      >
                        Manager
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamRole('admin')}
                        className={`flex-1 py-3 rounded-standard border text-body font-medium transition-colors ${
                          teamRole === 'admin'
                            ? 'bg-accent text-white border-accent'
                            : 'bg-surface text-primary border-border'
                        }`}
                      >
                        Admin
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingMember || !teamEmail || !teamPassword || !teamFullName}
                    className="w-full bg-primary text-white rounded-standard py-3.5 text-body font-medium disabled:opacity-50 active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
                  >
                    {creatingMember ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-5 h-5" />
                        <span>Create Team Member</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Inventory Configuration Modal */}
      <AnimatePresence>
        {showInventoryConfig && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50"
              onClick={() => setShowInventoryConfig(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[24px] z-50 safe-bottom max-h-[85vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-h1 text-primary">Inventory Configuration</h2>
                  <button
                    onClick={() => setShowInventoryConfig(false)}
                    className="p-2 -mr-2 text-secondary"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-6">
                  {/* Categories Section */}
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <Tag className="w-5 h-5 text-accent" />
                      <h3 className="text-body text-primary font-semibold">Product Categories</h3>
                    </div>
                    
                    <p className="text-caption text-secondary mb-4">
                      Categories are automatically created from your products. The following categories are in use:
                    </p>

                    {loadingCategories ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 text-accent animate-spin" />
                      </div>
                    ) : categories.length > 0 ? (
                      <div className="space-y-2">
                        {categories.map((category) => (
                          <div
                            key={category}
                            className="flex items-center gap-3 p-3 bg-background rounded-standard border border-border"
                          >
                            <div className="w-8 h-8 bg-accent/10 rounded-full flex items-center justify-center">
                              <Package className="w-4 h-4 text-accent" />
                            </div>
                            <span className="text-body text-primary">{category}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 bg-background rounded-standard border border-border">
                        <Tag className="w-8 h-8 text-secondary mx-auto mb-2" />
                        <p className="text-body text-secondary">No categories yet</p>
                        <p className="text-caption text-secondary mt-1">
                          Add products with categories to see them here
                        </p>
                      </div>
                    )}
                  </section>

                  <div className="border-t border-border pt-4">
                    <p className="text-caption text-secondary">
                      To add new categories, create a product with a new category name. Categories are managed automatically based on your product data.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* API Config Modal */}
      <AnimatePresence>
        {showApiConfigForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50"
              onClick={() => setShowApiConfigForm(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[24px] z-50 safe-bottom max-h-[85vh] overflow-y-auto"
            >
              <div className="p-6 pb-10">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-h1 text-primary">API Connections</h2>
                  <button
                    onClick={() => setShowApiConfigForm(false)}
                    className="p-2 -mr-2 text-secondary"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-6">
                  {/* Syrve Configuration */}
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <Server className="w-5 h-5 text-accent" />
                      <h3 className="text-body text-primary font-semibold">Syrve POS</h3>
                      {syrveConfig?.apiLogin && (
                        <span className="text-caption text-success bg-success/10 px-2 py-0.5 rounded">Connected</span>
                      )}
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                          API Login Key
                        </label>
                        <input
                          type="text"
                          value={syrveApiLogin}
                          onChange={(e) => setSyrveApiLogin(e.target.value)}
                          className="w-full bg-background border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                          placeholder="Your Syrve API login"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                          Organization ID (Optional)
                        </label>
                        <input
                          type="text"
                          value={syrveOrgId}
                          onChange={(e) => setSyrveOrgId(e.target.value)}
                          className="w-full bg-background border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                          placeholder="Leave empty to auto-detect"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleTestSyrveConnection}
                        disabled={testingConnection || !syrveApiLogin}
                        className="w-full bg-primary/5 text-primary rounded-card py-2.5 text-body font-medium disabled:opacity-50 active:bg-primary/10 transition-colors"
                      >
                        {testingConnection ? 'Testing...' : 'Test Connection'}
                      </button>
                    </div>
                  </section>

                  <div className="border-t border-border" />

                  {/* HAVI Configuration */}
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <Settings className="w-5 h-5 text-accent" />
                      <h3 className="text-body text-primary font-semibold">HAVI Orders</h3>
                      {haviConfig?.apiKey && (
                        <span className="text-caption text-success bg-success/10 px-2 py-0.5 rounded">Connected</span>
                      )}
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                          API Key
                        </label>
                        <input
                          type="password"
                          value={haviApiKey}
                          onChange={(e) => setHaviApiKey(e.target.value)}
                          className="w-full bg-background border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                          placeholder="Your HAVI API key"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-caption text-secondary uppercase tracking-wide mb-2">
                          Customer Code
                        </label>
                        <input
                          type="text"
                          value={haviCustomerCode}
                          onChange={(e) => setHaviCustomerCode(e.target.value)}
                          className="w-full bg-background border border-border rounded-card px-4 py-3 text-body text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors"
                          placeholder="Your HAVI customer code"
                        />
                      </div>
                    </div>
                  </section>

                  <button
                    type="button"
                    onClick={handleSaveApiConfig}
                    disabled={savingConfig}
                    className="w-full bg-accent text-white rounded-card py-3.5 text-body font-medium disabled:opacity-50 active:scale-[0.98] transition-transform"
                  >
                    {savingConfig ? 'Saving...' : 'Save Configuration'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Product Mapping Modal */}
      <AnimatePresence>
        {showMappingForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50"
              onClick={() => setShowMappingForm(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[24px] z-50 safe-bottom max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 pb-10">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-h1 text-primary">Product Mappings</h2>
                  <button
                    onClick={() => setShowMappingForm(false)}
                    className="p-2 -mr-2 text-secondary"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <ProductMapping onClose={() => setShowMappingForm(false)} />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
