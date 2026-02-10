
import React from 'react'
import ReactDOM from 'react-dom/client'
import { keycloak } from './auth/keycloak'
import Dashboard from './Dashboard'

keycloak.init({ onLoad: 'login-required' }).then(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(<Dashboard/>)
})
