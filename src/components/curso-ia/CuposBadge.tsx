import { useTranslations } from 'next-intl'

type Props = { confirmed: number | null; capacity: number; closed: boolean }

export default function CuposBadge({ confirmed, capacity, closed }: Props) {
  const t = useTranslations('cursoIa')
  if (confirmed === null) return null

  // No se muestra cuántos cupos quedan (decisión de Sergio, 2 dic 2026): solo se avisa
  // cuando ya no hay cupos o cuando la inscripción cerró.
  const full = confirmed >= capacity
  if (!closed && !full) return null
  const label = closed ? t('cuposClosed') : t('cuposFull')

  return (
    <p
      className={`inline-block font-mono text-xs px-3 py-1.5 rounded-sm border ${
        closed ? 'border-border text-text-secondary' : 'border-accent text-accent'
      }`}
      role="status"
    >
      {label}
    </p>
  )
}
