import { createRef, forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const toastRef = createRef()

const Toast = forwardRef((props, ref) => {
  const [toasts, setToasts] = useState({})
  const timers = useRef({})

  const hide = (slot) => {
    clearTimeout(timers.current[slot])
    setToasts(({ [slot]: _, ...rest }) => rest)
  }

  // Toasts with an action get their own slot so a plain message never hides an Undo
  useImperativeHandle(ref, () => ({
    hide,
    show: (message, options) => {
      const { duration = 3000, action } =
        typeof options === 'number' ? { duration: options } : (options ?? {})
      const slot = action ? 'action' : 'info'
      clearTimeout(timers.current[slot])
      setToasts((prev) => ({ ...prev, [slot]: { message, action } }))
      timers.current[slot] = setTimeout(() => hide(slot), duration)
    },
  }))

  const visible = ['action', 'info'].filter((slot) => toasts[slot])

  return createPortal(
    visible.length > 0 && (
      <div className="fixed flex flex-col items-center gap-2 transform -translate-x-1/2 bottom-5 left-1/2">
        {visible.map((slot) => (
          <div
            key={slot}
            role="status"
            className="flex items-center gap-4 px-4 py-2 text-white bg-black rounded shadow-lg"
          >
            {toasts[slot].message}
            {toasts[slot].action && (
              <button
                className="font-semibold text-blue-300 uppercase hover:text-blue-200"
                onClick={() => {
                  toasts[slot].action.onClick()
                  hide(slot)
                }}
              >
                {toasts[slot].action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    ),
    document.body,
  )
})

const showToast = (message, options) => {
  if (toastRef.current) {
    toastRef.current.show(message, options)
  } else {
    console.error('Toast component is not mounted yet!')
  }
}

const hideToast = (slot) => toastRef.current?.hide(slot)

Toast.displayName = 'Toast'

export { hideToast, showToast, Toast, toastRef }
