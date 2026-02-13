import { LaunchpadClient } from './launchpad-client'

// This is a PUBLIC page - no auth required
// It serves as the landing page / app launcher
export default function LaunchpadPage() {
  return <LaunchpadClient />
}
