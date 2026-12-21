import { siteLinks } from './siteLinks'

export interface SceneDestination { url: string; label: string; message: string }
export interface StationBoardEntry {
  label: string
  surface: string
  destination: SceneDestination | null
  unavailableMessage: string
}

/** Resolve the shared configuration at activation time, including a future resume. */
export function getStationBoardEntry(id: string): StationBoardEntry | undefined {
  if (id === 'portfolio') return {
    label: 'GitHub', surface: 'Portfolio_Content',
    destination: { url: siteLinks.github, label: 'GitHub', message: '正在打开 GitHub' },
    unavailableMessage: '',
  }
  if (id === 'info') return {
    label: '简历', surface: 'Info_Content',
    destination: siteLinks.resume ? { url: siteLinks.resume, label: '简历', message: '正在打开简历' } : null,
    unavailableMessage: '简历整理中，暂未开放',
  }
  return undefined
}
