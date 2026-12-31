import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toast, toastRef } from '../components/Toast'
import { NewTab } from './NewTab'
import { applyPageColor, rememberedPageColor } from './pageColor'
import './index.css'

applyPageColor(rememberedPageColor())

ReactDOM.createRoot(document.getElementById('app')).render(
  <React.StrictMode>
    <NewTab />
    <Toast ref={toastRef} />
  </React.StrictMode>,
)
