import Background from '../newtab/Background'
import { Card, SettingRow, ToggleRow, useDebouncedSetting } from './ui'

const LookSettings = ({ config, onChange, preview }) => {
  const [blur, setBlur] = useDebouncedSetting(config, 'blur', onChange, 150)
  const boxed = config.cardBoxes !== false

  return (
    <Card className="divide-y divide-gray-100 dark:divide-gray-700">
      <ToggleRow
        label="Show boxes behind the clock and weather"
        hint="Turn off for plain text with a soft shadow."
        checked={boxed}
        onChange={(checked) => onChange('cardBoxes', checked)}
      />
      {boxed && (
        <ToggleRow
          label="Match clock and weather color to wallpaper"
          hint="Tints the boxes with the wallpaper's main color."
          checked={config.tintCards !== false}
          onChange={(checked) => onChange('tintCards', checked)}
        />
      )}
      <SettingRow label="Background blur" hint="Soften the wallpaper behind your widgets.">
        <div className="flex items-center gap-4">
          {preview && (
            <div className="w-24 h-14 overflow-hidden border border-gray-200 rounded-md dark:border-gray-700">
              <div
                className="w-full h-full"
                style={{ filter: `blur(${blur / 10}px)` }}
                data-testid="blur-preview"
              >
                <Background blob={preview} width="100%" height="100%" autoPlay={false} />
              </div>
            </div>
          )}
          <input
            type="range"
            min="0"
            max="100"
            value={blur ?? 0}
            aria-label="Background blur"
            onChange={(e) => setBlur(parseInt(e.target.value))}
            className="w-40 cursor-pointer accent-blue-600"
          />
          <span className="w-10 text-sm text-right text-gray-500 tabular-nums dark:text-gray-400">
            {blur ?? 0}%
          </span>
        </div>
      </SettingRow>
    </Card>
  )
}

export default LookSettings
