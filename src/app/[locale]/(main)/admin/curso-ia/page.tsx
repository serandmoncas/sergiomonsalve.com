import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/auth/admin'
import { listRegistrations, type Registration } from '@/lib/curso-ia/registrations'
import { COHORTE } from '@/lib/curso-ia/cohorte'
import CursoIaAdmin from '@/components/admin/CursoIaAdmin'

export const dynamic = 'force-dynamic'

export default async function AdminCursoIaPage() {
  // Además del proxy, se vuelve a comprobar el rol en el servidor.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!isAdminEmail(user?.email)) notFound()

  let rows: Registration[] | null
  try {
    rows = await listRegistrations()
  } catch {
    rows = null
  }
  return <CursoIaAdmin rows={rows} capacity={COHORTE.capacity} />
}
