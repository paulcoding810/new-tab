const Input = ({ value, setValue, selectOnFocus = false, className = '', ...props }) => (
  <input
    onFocus={(event) => selectOnFocus && event.target.select()}
    className={`block w-full h-10 px-3 text-sm bg-white border border-gray-300 rounded-lg outline-none transition-shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:bg-gray-900 dark:border-gray-600 ${className}`}
    value={value}
    onChange={(e) => setValue(e.target.value)}
    {...props}
  />
)

export default Input
