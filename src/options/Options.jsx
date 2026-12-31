import { useEffect, useState } from 'react'
import { db } from '../helper'
import useSettings from '../helper/useSettings'
import '../index.css'
import BackupSection from './BackupSection'
import ConfigSection from './ConfigSection'
import MediaSection from './MediaSection'

const useWallpaperPreview = (mediaId) => {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (mediaId == null) return setPreview(null)
    let cancelled = false
    db.get(mediaId)
      .then((record) => !cancelled && setPreview(record ? (record.thumb ?? record.blob) : null))
      .catch((err) => console.error('[Options]: Failed to load preview', err))
    return () => {
      cancelled = true
    }
  }, [mediaId])

  return preview
}

export const Options = () => {
  const [config, setConfig] = useSettings()
  const preview = useWallpaperPreview(config?.mediaId)
  const [libraryVersion, setLibraryVersion] = useState(0)

  if (!config) return null

  return (
    <main className="flex flex-col flex-1 w-full min-h-screen px-4 py-6 md:px-[10%] bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <ConfigSection config={config} onChange={setConfig} preview={preview} />
        <hr className="border-gray-200 dark:border-gray-700" />
        <MediaSection key={libraryVersion} appliedId={config.mediaId} />
        <hr className="border-gray-200 dark:border-gray-700" />
        <BackupSection onRestored={() => setLibraryVersion((version) => version + 1)} />
      </div>
    </main>
  )
}

export default Options
