import { UserErrorMeta } from '../../components/UserErrorMeta'
import type { UserError } from '../../lib/userError'

export function RelayInlineError({ error }: { error: UserError }) {
  return <div className="relay-status" role="alert"><p>{error.message}</p><UserErrorMeta errorId={error.errorId} /></div>
}
