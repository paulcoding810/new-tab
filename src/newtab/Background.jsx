import { memo, useEffect, useMemo, useState } from 'react'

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

const Background = ({ blob, blur = 0, width, height, ...props }) => {
  const objectUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])

  const [loadedUrl, setLoadedUrl] = useState(null)

  useEffect(() => () => objectUrl && URL.revokeObjectURL(objectUrl), [objectUrl])

  if (!objectUrl) return null

  const style = getStyle(blur, width, height)
  const fade = `transition-opacity duration-300 ${loadedUrl === objectUrl ? 'opacity-100' : 'opacity-0'}`
  const onLoad = () => setLoadedUrl(objectUrl)

  if (blob.type.startsWith('image')) {
    return (
      <img
        className={`object-cover w-full h-full pointer-events-none ${fade}`}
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
        className={`object-cover w-full h-full ${fade}`}
        src={objectUrl}
        onLoadedData={onLoad}
        autoPlay={props.autoPlay ?? true}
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
