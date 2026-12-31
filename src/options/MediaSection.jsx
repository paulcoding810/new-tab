import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import loadingIcon from '../assets/loading.svg'
import Input from '../components/Input'
import MediaUploader from '../components/MediaUploader'
import ProgressBar from '../components/ProgressBar'
import { hideToast, showToast } from '../components/Toast'
import {
  bytesToMB,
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
import { markPendingDeletes } from '../helper/pendingDeletes'
import Background from '../newtab/Background'
import { buttonClass, Card, icons } from './ui'
import { downloadBlob, downloadName } from './utils'

const UNDO_MS = 6000

const MediaCard = memo(function MediaCard({ item, isApplied, onApply, onDelete }) {
  const isVideo = item.blob?.type.startsWith('video')
  const action =
    'p-1.5 text-white rounded-md bg-black/40 hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white'

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-gray-100 group aspect-video dark:bg-gray-700 ${
        isApplied ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-gray-900' : ''
      }`}
    >
      <Background
        blob={item.thumb ?? item.blob}
        width="100%"
        height="100%"
        autoPlay={false}
        loading="lazy"
        preload="metadata"
      />
      {isVideo && (
        <span className="absolute flex items-center gap-1 px-1.5 py-0.5 text-xs font-medium text-white rounded top-2 left-2 bg-black/50">
          <icons.video className="w-3.5 h-3.5" /> Video
        </span>
      )}
      <div
        className={`absolute inset-x-0 bottom-0 flex items-center gap-1.5 p-2 bg-gradient-to-t from-black/70 to-transparent transition-opacity ${
          isApplied ? '' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        <button
          className={`flex items-center gap-1 px-2.5 py-1 mr-auto text-xs font-semibold rounded-md ${
            isApplied ? 'bg-blue-600 text-white' : 'bg-white text-gray-900 hover:bg-gray-100'
          }`}
          onClick={() => onApply(item)}
        >
          {isApplied && <icons.check className="w-3.5 h-3.5" />}
          {isApplied ? 'Applied' : 'Apply'}
        </button>
        {/^https?:\/\//.test(item.url) && (
          <a
            className={action}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            title="Open source page"
            aria-label="Open source page"
          >
            <icons.external />
          </a>
        )}
        <button
          className={action}
          onClick={() => downloadBlob(item.blob, downloadName(item))}
          title="Download"
          aria-label="Download"
        >
          <icons.download />
        </button>
        <button
          className={action}
          onClick={() => onDelete(item)}
          title="Delete"
          aria-label="Delete"
        >
          <icons.trash />
        </button>
      </div>
    </div>
  )
})

const MediaSection = forwardRef(function MediaSection({ appliedId }, ref) {
  const [medias, setMedias] = useState([])
  const [url, setUrl] = useState('')
  const [progress, setProgress] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [granted, setGranted] = useState(false)
  const pendingDeletes = useRef(new Set())
  const deleteTimer = useRef()
  const loadedIds = useRef(null)

  // The new tab reads this so it never rotates to a wallpaper that is about to be deleted
  const sharePendingDeletes = useCallback(() => {
    markPendingDeletes([...pendingDeletes.current], UNDO_MS).catch((err) =>
      console.error('[NewTab]: Failed to share pending deletes', err),
    )
  }, [])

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
    sharePendingDeletes()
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
        loadedIds.current = new Set(items.map((item) => item.id))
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
    sharePendingDeletes()
  }, [logAndSetError, sharePendingDeletes])

  // Hide the card now; deletes made close together share one undo window and one Undo
  const deleteMedia = useCallback(
    (item) => {
      setMedias((prev) => prev.filter((m) => m.id !== item.id))
      pendingDeletes.current.add(item.id)
      sharePendingDeletes()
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
            sharePendingDeletes()
            fetchMedias()
          },
        },
      })
    },
    [commitDeletes, fetchMedias, sharePendingDeletes],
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

  // A restore would skip these as already in the library, then the remount would delete them
  useImperativeHandle(
    ref,
    () => ({
      commitPendingDeletes: async () => {
        if (!pendingDeletes.current.size) return
        cancelDeleteTimer()
        await commitDeletes()
      },
    }),
    [commitDeletes],
  )

  // The context menu adds and applies a wallpaper from the background, so load it
  useEffect(() => {
    if (appliedId == null || !loadedIds.current || loadedIds.current.has(appliedId)) return
    fetchMedias()
  }, [appliedId, fetchMedias])

  // Applying a wallpaper elsewhere (e.g. the context menu) keeps it from being deleted
  useEffect(() => {
    if (appliedId == null || !pendingDeletes.current.delete(appliedId)) return
    sharePendingDeletes()
    if (!pendingDeletes.current.size) cancelDeleteTimer()
    fetchMedias()
    showToast('Wallpaper restored')
  }, [appliedId, fetchMedias, sharePendingDeletes])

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
  const librarySize = useMemo(
    () => medias.reduce((sum, item) => sum + (item.blob?.size ?? 0) + (item.thumb?.size ?? 0), 0),
    [medias],
  )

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
      <div className="flex flex-col items-center justify-center gap-4 p-8 text-center bg-white border border-gray-200 rounded-xl shadow-sm dark:bg-gray-800 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Permission needed</h3>
        <p className="max-w-md text-gray-600 dark:text-gray-300">
          This extension requires access to your data on all websites to retrieve media from URLs
          and save it for offline viewing.
        </p>
        <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">
          It does not store user-generated content, third-party cookies, or track your activity.
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Open source on{' '}
          <a
            href="https://github.com/paulcoding810/new-tab"
            className="text-blue-600 dark:text-blue-300 underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
        </p>
        <button className={buttonClass.primary} onClick={requestPermission}>
          Request Permission
        </button>
      </div>
    )
  }

  return (
    <>
      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <MediaUploader onFiles={onFiles} />
        <div className="flex flex-col justify-center gap-2">
          <label
            htmlFor="media-url"
            className="text-sm font-medium text-gray-900 dark:text-gray-100"
          >
            Add from a link
          </label>
          <div className="flex gap-2">
            <Input
              id="media-url"
              value={url}
              setValue={(text) => {
                if (error) setError(null)
                setUrl(text)
              }}
              placeholder="Image, video or web page URL"
              selectOnFocus
              onPaste={(e) => e.stopPropagation()}
            />
            <button className={buttonClass.primary} onClick={fetchMedia} disabled={!url}>
              {isLoading ? <img className="w-5 h-5" src={loadingIcon} alt="Loading" /> : 'Fetch'}
            </button>
          </div>
          {progress > 0 && isLoading && <ProgressBar progress={progress} />}
          <details className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            <summary className="font-medium text-blue-600 cursor-pointer dark:text-blue-300">
              More ways to add wallpapers
            </summary>
            <ul className="mt-2 space-y-1 list-disc list-inside">
              <li>
                Right-click any image or video on a web page and choose{' '}
                <strong>Set as NewTab background</strong>. It's saved and applied in one step.
              </li>
              <li>
                Copy an image and press <kbd>Ctrl+V</kbd> (<kbd>⌘V</kbd> on Mac) anywhere on this
                page.
              </li>
              <li>Videos work too. They play muted and on a loop.</li>
              <li>
                Open these settings any time from the gear on the new tab or the toolbar icon.
              </li>
            </ul>
          </details>
        </div>
      </Card>

      {error && (
        <p className="p-3 text-sm text-red-700 rounded-lg bg-red-50 dark:bg-red-950 dark:text-red-300">
          {error.message}
        </p>
      )}

      <div>
        <div className="flex items-baseline gap-2 mb-3">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            {medias.length} {medias.length === 1 ? 'item' : 'items'}
          </h3>
          {librarySize > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {bytesToMB(librarySize)} used
            </span>
          )}
        </div>
        {medias.length === 0 ? (
          <Card className="py-10 text-sm text-center text-gray-500 dark:text-gray-400">
            No wallpapers yet. Add one above.
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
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
    </>
  )
})

export default MediaSection
