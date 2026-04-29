export interface PaperMargins {
  top: number
  bottom: number
  left: number
  right: number
}

export interface SizeOption {
  id: 'small-1-inch' | '1-inch' | 'large-1-inch' | 'small-2-inch' | '2-inch' | '3-inch' | 'id-card'
  label: string
  dimensions: string
  aspectRatio: number
  physicalWidth: number
  physicalHeight: number
}

export const SIZE_OPTIONS: SizeOption[] = [
  { id: 'small-1-inch', label: 'Small 1 Inch', dimensions: '22×32mm', aspectRatio: 22 / 32, physicalWidth: 22, physicalHeight: 32 },
  { id: '1-inch',       label: '1 Inch',       dimensions: '25×35mm', aspectRatio: 25 / 35, physicalWidth: 25, physicalHeight: 35 },
  { id: 'large-1-inch', label: 'Large 1 Inch', dimensions: '33×48mm', aspectRatio: 33 / 48, physicalWidth: 33, physicalHeight: 48 },
  { id: 'small-2-inch', label: 'Small 2 Inch', dimensions: '35×45mm', aspectRatio: 35 / 45, physicalWidth: 35, physicalHeight: 45 },
  { id: '2-inch',       label: '2 Inch',       dimensions: '35×53mm', aspectRatio: 35 / 53, physicalWidth: 35, physicalHeight: 53 },
  { id: '3-inch',       label: '3 Inch',       dimensions: '35×52mm', aspectRatio: 35 / 52, physicalWidth: 35, physicalHeight: 52 },
  { id: 'id-card',      label: 'China ID Card', dimensions: '26×32mm', aspectRatio: 26 / 32, physicalWidth: 26, physicalHeight: 32 },
]
