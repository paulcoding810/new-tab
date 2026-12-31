import { useRef, useState } from 'react'
import { showToast } from '../components/Toast'
import { createBackup, restoreBackup } from '../helper/backup'
import { downloadBlob } from './utils'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const today = () => new Date().toISOString().slice(0, 10)

const BackupSection = ({ onRestored }) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const fileInput = useRef(null)

  const run = async (task) => {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (err) {
      console.error('[Backup]:', err)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const exportBackup = () =>
    run(async () => {
      downloadBlob(await createBackup(), `new-tab-backup-${today()}.newtab-backup`)
    })

  const importBackup = (file) =>
    run(async () => {
      const { added, skipped } = await restoreBackup(file)
      onRestored?.()
      showToast(
        skipped
          ? `Restored ${plural(added, 'wallpaper')} and settings. Skipped ${skipped} already in your library.`
          : `Restored ${plural(added, 'wallpaper')} and settings`,
      )
    })

  const button =
    'px-4 py-2 font-semibold border rounded transition-colors border-blue-500 text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950 disabled:opacity-50'

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Backup</h2>
      <div className="p-4 bg-white border rounded-lg shadow-sm dark:bg-gray-800 dark:border-gray-700">
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
          Save your wallpapers and settings to one file, then restore it after reinstalling or on
          another computer. Restoring adds wallpapers you don't have and replaces your settings.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={exportBackup} disabled={busy}>
            Export backup
          </button>
          <button className={button} onClick={() => fileInput.current.click()} disabled={busy}>
            Restore from backup
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".newtab-backup"
            aria-label="Backup file"
            className="hidden"
            onChange={(event) => {
              const [file] = event.target.files
              event.target.value = ''
              if (file) importBackup(file)
            }}
          />
        </div>
        {error && (
          <p className="p-3 mt-3 text-sm text-red-600 rounded-lg bg-red-50 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}

export default BackupSection
