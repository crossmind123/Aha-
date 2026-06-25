export type AhaPublishContext = {
  id: string
  placeId: string | null
  name: string
  area: string
  short: string
}

export const AHA_DEFAULT_CAMPUS_ID = 'szu'
export const AHA_DEFAULT_PLACE_ID = '2f29d592-53a8-4bed-9360-39bd333b7198'

export const AHA_PUBLISH_CONTEXT: AhaPublishContext = {
  id: 'aha',
  placeId: AHA_DEFAULT_PLACE_ID,
  name: 'Aha',
  area: 'works',
  short: 'Aha AI creation workspace',
}
