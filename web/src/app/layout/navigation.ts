import { Archive, LayoutGrid, Settings } from 'lucide-react';

export const sections = [
  { to: '/', title: 'Activities', icon: LayoutGrid },
  { to: '/archive', title: 'Archive', icon: Archive },
  { to: '/settings', title: 'Settings', icon: Settings },
] as const;

export function sectionTitle(pathname: string): string {
  return sections.find((section) => section.to === pathname)?.title ?? 'Habit';
}
