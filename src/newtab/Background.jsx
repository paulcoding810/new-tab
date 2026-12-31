import { memo, useEffect, useRef, useState } from 'react'

const MAX_BLUR_PX = 20
const MAX_DOWNSCALE = 4

// Blur a downscaled copy and scale it back up; blur cost grows with pixel area
const getStyle = (blur, width, height) => {
  const blurPx = (blur * MAX_BLUR_PX) / 100
  const scale = Math.min(MAX_DOWNSCALE, Math.max(1, Math.floor(blurPx / 4)))
  if (scale === 1) return { filter: blurPx ? `blur(${blurPx}px)` : undefined, width, height }
  return {
    filter: `blur(${blurPx / scale}px)`,
    width: `${100 / scale}%`,
    height: `${100 / scale}%`,
    transform: `scale(${scale})`,
    transformOrigin: '0 0',
  }
}

// Made and revoked in one effect, so a StrictMode remount can't leave the image on a revoked URL
const useObjectUrl = (blob) => {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!blob) return setUrl(null)
    const created = URL.createObjectURL(blob)
    setUrl(created)
    return () => URL.revokeObjectURL(created)
  }, [blob])
  return url
}

const Background = ({ blob, blur = 0, fit = 'cover', width, height, ...props }) => {
  const objectUrl = useObjectUrl(blob)

  const [loadedUrl, setLoadedUrl] = useState(null)
  const videoRef = useRef(null)
  const autoPlay = props.autoPlay ?? true

  useEffect(() => {
    if (!autoPlay) return
    const onVisibilityChange = () => {
      const video = videoRef.current
      if (!video) return
      if (document.visibilityState === 'hidden') video.pause()
      else video.play()?.catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [autoPlay])

  if (!objectUrl) return null

  const style = getStyle(blur, width, height)
  const fade = `transition-opacity duration-300 ${loadedUrl === objectUrl ? 'opacity-100' : 'opacity-0'}`
  const onLoad = () => setLoadedUrl(objectUrl)
  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover'

  if (blob.type.startsWith('image')) {
    return (
      <img
        className={`${fitClass} w-full h-full pointer-events-none ${fade}`}
        src={objectUrl}
        onLoad={onLoad}
        style={style}
        loading={props.loading}
        decoding="async"
      />
    )
  }
  if (blob.type.startsWith('video')) {
    return (
      <video
        style={style}
        className={`${fitClass} w-full h-full ${fade}`}
        src={objectUrl}
        onLoadedData={onLoad}
        ref={videoRef}
        autoPlay={autoPlay}
        controls={props.controls ?? false}
        preload={props.preload}
        loop
        muted
      />
    )
  }
  return null
}

export default memo(Background)
