export interface BrandProps {
  size?: 'sm' | 'md' | 'lg'
  iconOnly?: boolean
  className?: string
}

export function Brand(_props: BrandProps) {
  return <span>Evently</span>
}
