import type { IconName } from './Icon'

/** Icon for an event category, matching the reference's category chips. */
export function categoryIcon(category: string): IconName {
  const value = category.toLowerCase()
  if (/concert|music|gig/.test(value)) return 'music'
  if (/conference|talk|meetup|workshop|summit/.test(value)) return 'mic'
  if (/sport|match|game|marathon|cricket|football/.test(value)) return 'trophy'
  if (/theat|play|drama|comedy/.test(value)) return 'theatre'
  return 'ticket'
}
