export const IMAGE_UPLOAD_MAX_BYTES = 20 * 1024 * 1024
export const IMAGE_UPLOAD_MAX_LABEL = '20MB'

export function getImageUploadSizeIssue(file: File) {
  return file.size > IMAGE_UPLOAD_MAX_BYTES ? `${file.name} 超过 ${IMAGE_UPLOAD_MAX_LABEL}` : ''
}
