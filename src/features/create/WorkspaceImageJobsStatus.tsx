import { AiImageGenerationStatus } from './AiImageGenerationStatus'
import type { WorkspaceAgentVisibleImageJob } from './aiWorkspaceAgentState'
import './WorkspaceImageJobsStatus.css'

export function WorkspaceImageJobsStatus({
  label,
  jobs,
}: {
  label: string
  jobs: WorkspaceAgentVisibleImageJob[]
}) {
  return (
    <section className="ai-editor-live-image-jobs" role="status" aria-live="polite">
      <p>{label}</p>
      <div className="ai-editor-live-image-job-grid">
        {jobs.map((job) => (
          <AiImageGenerationStatus
            key={job.id}
            state={job.state}
            detail={job.label}
          />
        ))}
      </div>
    </section>
  )
}
