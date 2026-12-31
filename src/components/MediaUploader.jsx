import { useEffect, useRef, useState } from 'react'
import { showToast } from './Toast'

export default function MediaUploader({ onFiles }) {
  const [isDragging, setIsDragging] = useState(false)

  const ref = useRef()

  const clearInput = () => {
    ref.current.value = ''
  }

  const filterMediaFiles = (files) => {
    const filteredFiles = Array.from(files).filter(
      (file) => file instanceof File && file.type.match(/^video\/.*|image\/.*/),
    )
    return filteredFiles
  }

  const handleUploadedFiles = (event) => {
    const files = filterMediaFiles(event.target.files) // spread FileList and filter media files
    if (files.length === 0) {
      showToast('No valid files were uploaded')
    } else {
      onFiles(files)
    }
    clearInput()
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    handleUploadedFiles({ target: { files: event.dataTransfer.files ?? [] } })
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    setIsDragging(true)
  }

  useEffect(() => {
    const handlePaste = (event) => {
      if (!event.clipboardData) {
        showToast('Paste not supported. Please upload the file manually.')
        return
      }
      const files = filterMediaFiles(
        Array.from(event.clipboardData.items).map((item) => item.getAsFile()),
      ) // spread ClipboardItems and filter media files
      if (files.length !== 0) {
        onFiles(files)
      } else {
        showToast('No valid files were pasted')
      }
      clearInput()
    }

    document.addEventListener('paste', handlePaste)
    return () => document.removeEventListener('paste', handlePaste)
  }, [])

  return (
    <div
      className={`flex flex-col items-center justify-center h-full gap-2 p-6 text-center border-2 border-dashed rounded-xl transition-colors ${
        isDragging
          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
          : 'border-gray-300 dark:border-gray-600'
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
    >
      <span className="flex items-center justify-center w-10 h-10 text-blue-600 bg-blue-50 rounded-full dark:bg-blue-950 dark:text-blue-300">
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
        </svg>
      </span>
      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
        Drop images or videos here, or{' '}
        <label className="text-blue-600 cursor-pointer hover:underline dark:text-blue-300">
          choose files
          <input
            type="file"
            multiple
            ref={ref}
            accept="image/*, video/*"
            onChange={handleUploadedFiles}
            className="sr-only"
          />
        </label>
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        You can also paste a copied image anywhere.
      </p>
    </div>
  )
}
