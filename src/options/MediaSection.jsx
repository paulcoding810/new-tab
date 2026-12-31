import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import colors from 'tailwindcss/colors'
import Check from '../assets/check.svg?react'
import deleteIcon from '../assets/delete.svg'
import downloadIcon from '../assets/download.svg'
import ExpandDown from '../assets/expand_down.svg?react'
import ExpandUp from '../assets/expand_up.svg?react'
import loadingIcon from '../assets/loading.svg'
import Input from '../components/Input'
import MediaUploader from '../components/MediaUploader'
import ProgressBar from '../components/ProgressBar'
import { hideToast, showToast } from '../components/Toast'
import {
  contentKey,
  db,
  DELETE_MEDIA,
  deleteMediaRecords,
  fetchUrlAndSaveMediaBlob,
  isPermissionsGranted,
  isUrlDuplicated,
  isValidURL,
  saveMediaBlob,
  settingsStorage,
} from '../helper'
import { analyzeMedia } from '../helper/media'
import Background from '../newtab/Background'
import { downloadBlob, downloadName } from './utils'

const UNDO_MS = 6000

const MediaCard = memo(function MediaCard({ item, isApplied, onApply, onDelete }) {
  return (
    <div
      className={`flex flex-col overflow-hidden border rounded-lg shadow-sm transition-all ${
        isApplied ? 'ring-2 ring-blue-500 bg-blue-50' : 'bg-white hover:shadow-md'
      }`}
    >
      <div className="flex flex-1 bg-gray-100 aspect-video">
        <Background
          blob={item.thumb ?? item.blob}
          width="100%"
          height="100%"
          autoPlay={false}
          controls={true}
          loading="lazy"
          preload="metadata"
        />
      </div>

      <div className="flex gap-2 p-3">
        <button
          className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium border rounded transition-colors ${
            isApplied
              ? 'bg-green-500 text-white border-green-500'
              : 'text-green-600 border-green-500 hover:bg-green-50'
          }`}
          onClick={() => onApply(item)}
        >
          <Check fill={isApplied ? 'white' : colors.green[500]} />
          {isApplied ? 'Applied' : 'Apply'}
        </button>
        {/^https?:\/\//.test(item.url) && (
          <a
            className="p-2 text-blue-600 transition-colors border border-blue-500 rounded hover:bg-blue-50"
            href={item.url}
            target="_blank"
            rel="noreferrer"
            title="Open source page"
            aria-label="Open source page"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
          </a>
        )}
        <button
          className="p-2 text-blue-600 transition-colors border border-blue-500 rounded hover:bg-blue-50"
          onClick={() => downloadBlob(item.blob, downloadName(item))}
          title="Download"
        >
          <img className="w-4 h-4" src={downloadIcon} alt="Download" />
        </button>
        <button
          className="p-2 text-red-600 transition-colors border border-red-500 rounded hover:bg-red-50"
          onClick={() => onDelete(item)}
          title="Delete"
        >
          <img className="w-4 h-4" src={deleteIcon} alt="Delete" />
        </button>
      </div>
    </div>
  )
})

const MediaSection = ({ appliedId }) => {
  const [medias, setMedias] = useState([])
  const [url, setUrl] = useState('')
  const [progress, setProgress] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [granted, setGranted] = useState(false)
  const [expanded, setExpanded] = useState(true)
  const pendingDeletes = useRef(new Set())
  const deleteTimer = useRef()

  const logAndSetError = useCallback((err) => {
    const error = typeof err == 'string' ? new Error(err) : err
    setError(error)
    console.error('[NewTab]:', error)
  }, [])

  // Nothing is left to delete, so the Undo toast no longer applies
  const cancelDeleteTimer = () => {
    clearTimeout(deleteTimer.current)
    hideToast('action')
  }

  // Re-adding something that is waiting to be deleted cancels that delete
  const restoreIfPending = async (key) => {
    const existing = await db.getByIndex('urlIndex', key)
    if (!existing || !pendingDeletes.current.delete(existing.id)) return false
    if (!pendingDeletes.current.size) cancelDeleteTimer()
    return true
  }

  const fetchMedia = async () => {
    if (!url) {
      logAndSetError('No URL provided')
      return
    }
    if (!isValidURL(url)) {
      logAndSetError('Invalid URL')
      return
    }

    if (await restoreIfPending(url)) {
      fetchMedias()
      showToast('Wallpaper restored')
      return
    }
    const duplicated = await isUrlDuplicated(url)
    if (duplicated) {
      showToast('Media already exists in database')
      return
    }

    setProgress(0)
    setIsLoading(true)
    try {
      await fetchUrlAndSaveMediaBlob(url, setProgress)
      fetchMedias()
    } catch (err) {
      logAndSetError(err)
    } finally {
      setIsLoading(false)
    }
  }

  const backfillThumbs = useCallback(async (items) => {
    for (const item of items) {
      if (item.thumb !== undefined || !item.blob?.type.startsWith('image')) continue
      if (pendingDeletes.current.has(item.id)) continue
      try {
        const meta = await analyzeMedia(item.blob)
        const current = await db.get(item.id)
        if (!current || pendingDeletes.current.has(item.id)) continue
        const updated = { ...current, ...meta }
        await db.update(updated)
        setMedias((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
      } catch (err) {
        console.error('[NewTab]: Failed to create thumbnail', err)
      }
    }
  }, [])

  const fetchMedias = useCallback(() => {
    setIsLoading(true)
    db.getAll()
      .then((items) => {
        setMedias(items.filter((item) => !pendingDeletes.current.has(item.id)))
        backfillThumbs(items)
      })
      .catch(logAndSetError)
      .finally(() => setIsLoading(false))
  }, [backfillThumbs, logAndSetError])

  const commitDeletes = useCallback(async () => {
    const ids = [...pendingDeletes.current]
    pendingDeletes.current.clear()
    try {
      await deleteMediaRecords(ids)
    } catch (err) {
      logAndSetError(err)
    }
  }, [logAndSetError])

  // Hide the card now; deletes made close together share one undo window and one Undo
  const deleteMedia = useCallback(
    (item) => {
      setMedias((prev) => prev.filter((m) => m.id !== item.id))
      pendingDeletes.current.add(item.id)
      clearTimeout(deleteTimer.current)
      deleteTimer.current = setTimeout(commitDeletes, UNDO_MS)
      const count = pendingDeletes.current.size
      showToast(count === 1 ? 'Wallpaper deleted' : `${count} wallpapers deleted`, {
        duration: UNDO_MS,
        action: {
          label: 'Undo',
          onClick: () => {
            clearTimeout(deleteTimer.current)
            pendingDeletes.current.clear()
            fetchMedias()
          },
        },
      })
    },
    [commitDeletes, fetchMedias],
  )

  useEffect(() => {
    // The page may be torn down before IndexedDB finishes, so the background deletes them
    const flush = () => {
      const ids = [...pendingDeletes.current]
      if (!ids.length) return
      clearTimeout(deleteTimer.current)
      pendingDeletes.current.clear()
      chrome.runtime.sendMessage({ type: DELETE_MEDIA, ids })
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  // Applying a wallpaper elsewhere (e.g. the context menu) keeps it from being deleted
  useEffect(() => {
    if (appliedId == null || !pendingDeletes.current.delete(appliedId)) return
    if (!pendingDeletes.current.size) cancelDeleteTimer()
    fetchMedias()
    showToast('Wallpaper restored')
  }, [appliedId, fetchMedias])

  const applyMedia = useCallback(
    (newMedia) => {
      settingsStorage
        .update({ mediaId: newMedia.id, rotatedAt: Date.now() })
        .then(() => {
          showToast('Changes applied successfully')
        })
        .catch(logAndSetError)
    },
    [logAndSetError],
  )

  const reversedMedias = useMemo(() => medias.toReversed(), [medias])

  const requestPermission = () => {
    chrome.permissions.request({ origins: ['https://*/*'] }, (granted) => {
      if (granted) {
        setGranted(true)
        showToast('Permission granted')
      } else {
        showToast('Permission denied')
      }
    })
  }

  const onFiles = async (files) => {
    let skipped = 0
    let restored = 0
    try {
      for (const file of files) {
        const key = await contentKey(file)
        if (await restoreIfPending(key)) {
          restored++
          continue
        }
        if (await isUrlDuplicated(key)) {
          skipped++
          continue
        }
        await saveMediaBlob(key, file)
      }
      if (restored) {
        showToast(`Restored ${restored} wallpaper${restored === 1 ? '' : 's'}`)
      } else if (skipped) {
        showToast(`Skipped ${skipped} file${skipped === 1 ? '' : 's'} already in your library`)
      }
    } catch (err) {
      logAndSetError(err)
    } finally {
      fetchMedias()
    }
  }

  useEffect(() => {
    db.open().then(() => {
      fetchMedias()
    })
    isPermissionsGranted().then((res) => setGranted(res))
  }, [])

  if (!granted) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-4 p-8 text-center bg-white border rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold text-red-500">Permission Required</h1>
        <p className="max-w-md text-gray-600">
          This extension requires access to your data on all websites to retrieve media from URLs
          and save it for offline viewing.
        </p>
        <p className="max-w-md text-sm text-gray-500">
          It does not store user-generated content, third-party cookies, or track your activity.
        </p>
        <p className="text-sm text-gray-500">
          Open source on{' '}
          <a
            href="https://github.com/paulcoding810/new-tab"
            className="text-blue-600 underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
        </p>
        <button
          className="px-6 py-3 font-semibold text-blue-600 transition-colors bg-white border-2 border-blue-500 rounded-lg hover:bg-blue-50"
          onClick={requestPermission}
        >
          Request Permission
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Background</h2>
        <button
          onClick={() => setExpanded(!expanded)}
          className="p-2 transition-colors rounded-full hover:bg-gray-100"
        >
          {expanded ? <ExpandUp fill={colors.blue[700]} /> : <ExpandDown fill={colors.blue[700]} />}
        </button>
      </div>

      {expanded && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="p-4 bg-white border rounded-lg shadow-sm">
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 uppercase">
              Upload File
            </h3>
            <MediaUploader onFiles={onFiles} />
          </div>

          <div className="p-4 bg-white border rounded-lg shadow-sm">
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 uppercase">
              Fetch from URL
            </h3>
            <div className="flex gap-2">
              <Input
                value={url}
                setValue={(text) => {
                  if (error) setError(null)
                  setUrl(text)
                }}
                placeholder="Image, video or web page URL"
                selectOnFocus
                onPaste={(e) => e.stopPropagation()}
              />
              <button
                className={`px-4 py-2 font-semibold border rounded transition-colors ${
                  url
                    ? 'border-blue-500 text-blue-600 hover:bg-blue-50'
                    : 'border-gray-300 text-gray-400 cursor-not-allowed'
                }`}
                onClick={fetchMedia}
                disabled={!url}
              >
                {isLoading ? <img className="w-5 h-5" src={loadingIcon} alt="Loading" /> : 'Fetch'}
              </button>
            </div>
            {progress > 0 && isLoading && (
              <div className="mt-3">
                <ProgressBar progress={progress} />
              </div>
            )}
          </div>
        </div>
      )}

      {expanded && (
        <div className="p-4 text-sm text-gray-600 border border-blue-100 rounded-lg bg-blue-50">
          <h3 className="mb-2 font-semibold text-gray-800">More ways to add wallpapers</h3>
          <ul className="space-y-1 list-disc list-inside">
            <li>
              Right-click any image or video on a web page and choose{' '}
              <strong>Set as NewTab background</strong>. It's saved and applied in one step.
            </li>
            <li>
              Copy an image and press <kbd>Ctrl+V</kbd> (<kbd>⌘V</kbd> on Mac) anywhere on this
              page.
            </li>
            <li>Videos work too. They play muted and on a loop.</li>
            <li>Open these settings any time from the gear on the new tab or the toolbar icon.</li>
          </ul>
        </div>
      )}

      {error && <p className="p-3 text-sm text-red-600 rounded-lg bg-red-50">{error.message}</p>}

      <div>
        <h3 className="mb-4 text-lg font-semibold text-gray-700">
          {medias.length} {medias.length === 1 ? 'item' : 'items'}
        </h3>
        {medias.length === 0 ? (
          <p className="py-8 text-center text-gray-500">No media added yet</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reversedMedias.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                isApplied={item.id === appliedId}
                onApply={applyMedia}
                onDelete={deleteMedia}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default MediaSection
