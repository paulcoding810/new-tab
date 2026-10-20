import { memo, useEffect, useMemo } from 'react'

const Background = ({ media, blur = 0, width, height, ...props }) => {
  const blob = media.blob
  const objectUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])

  useEffect(() => () => objectUrl && URL.revokeObjectURL(objectUrl), [objectUrl])

  if (!objectUrl) return null

  const style = {
    filter: `blur(${(blur * 20) / 100}px)`, // max 20px
    width,
    height,
  }

  if (blob.type.startsWith('image')) {
    return (
      <img
        className="object-cover w-full h-full pointer-events-none"
        src={objectUrl}
        style={style}
      />
    )
  }
  if (blob.type.startsWith('video')) {
    return (
      <video
        style={style}
        className="object-cover w-full h-full"
        src={objectUrl}
        autoPlay={props.autoPlay ?? true}
        controls={props.controls ?? false}
        loop
        muted
      />
    )
  }
  return null
}

export default memo(Background)
