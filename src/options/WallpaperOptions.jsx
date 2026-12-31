import { ROTATION_OPTIONS } from '../newtab/rotation'
import { Card, Choices, SettingRow, ToggleRow } from './ui'

const FITS = [
  { value: 'cover', label: 'Fill the screen' },
  { value: 'contain', label: 'Show the whole image' },
]

const WallpaperOptions = ({ config, onChange }) => (
  <Card className="divide-y divide-gray-100 dark:divide-gray-700">
    <ToggleRow
      label="Show a wallpaper"
      hint="Turn off for a plain background."
      checked={config.showsWallpaper}
      onChange={(checked) => onChange('showsWallpaper', checked)}
    />
    {config.showsWallpaper && (
      <>
        <SettingRow
          label="Change wallpaper"
          hint="Show a random wallpaper from your library instead of always the applied one."
        >
          <Choices
            label="Change wallpaper"
            options={ROTATION_OPTIONS}
            value={config.rotation ?? 'off'}
            onSelect={(value) => onChange('rotation', value)}
          />
        </SettingRow>
        <SettingRow label="Fit" hint="How wallpapers that don't match your screen are shown.">
          <Choices
            label="Wallpaper fit"
            options={FITS}
            value={config.wallpaperFit ?? 'cover'}
            onSelect={(value) => onChange('wallpaperFit', value)}
          />
        </SettingRow>
      </>
    )}
  </Card>
)

export default WallpaperOptions
