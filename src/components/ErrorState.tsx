import { AhaToast } from '../AhaToast'
import type { UserError } from '../lib/userError'

export function ErrorState({ error, retry }: { error: string | UserError; retry?: () => void }) {
  return <AhaToast kind="error" error={error} actions={retry ? <button type="button" onClick={retry}>重试</button> : null} />
}
