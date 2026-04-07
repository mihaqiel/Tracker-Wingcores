import { redirect } from 'next/navigation'

// Middleware handles auth — this just redirects the root to the dashboard
export default function RootPage() {
  redirect('/dashboard')
}
