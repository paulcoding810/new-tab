import { createRef, forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const toastRef = createRef()

const Toast = forwardRef((props, ref) => {
  const [toast, setToast] = useState(null)
  const timer = useRef()

  const hide = () => {
    clearTimeout(timer.current)
    setToast(null)
  }

  useImperativeHandle(ref, () => ({
    show: (message, options) => {
      const { duration = 3000, action } =
        typeof options === 'number' ? { duration: options } : (options ?? {})
      clearTimeout(timer.current)
      setToast({ message, action })
      timer.current = setTimeout(() => setToast(null), duration)
    },
  }))

  return createPortal(
    toast && (
      <div
        role="status"
        className="fixed flex items-center gap-4 px-4 py-2 text-white transform -translate-x-1/2 bg-black rounded shadow-lg bottom-5 left-1/2"
      >
        {toast.message}
        {toast.action && (
          <button
            className="font-semibold text-blue-300 uppercase hover:text-blue-200"
            onClick={() => {
              toast.action.onClick()
              hide()
            }}
          >
            {toast.action.label}
          </button>
        )}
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

Toast.displayName = 'Toast'

export { showToast, Toast, toastRef }
