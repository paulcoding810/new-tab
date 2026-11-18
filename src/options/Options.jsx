import useSettings from '../helper/useSettings'
import '../index.css'
import ConfigSection from './ConfigSection'
import MediaSection from './MediaSection'

export const Options = () => {
  const [config, setConfig] = useSettings()

  if (!config) return null

  return (
    <main className="flex flex-col flex-1 w-screen h-screen px-4 py-6 md:px-[10%] bg-gray-50">
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <ConfigSection config={config} onChange={setConfig} />
        <hr className="border-gray-200" />
        <MediaSection appliedId={config.mediaId} />
      </div>
    </main>
  )
}

export default Options
