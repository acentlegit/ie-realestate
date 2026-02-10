
import React from 'react'
import ReactDOM from 'react-dom/client'
import Keycloak from 'keycloak-js'

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL,
  realm: "intent",
  clientId: "intent-web"
})

keycloak.init({ onLoad: "login-required" }).then(() => {
  fetch(import.meta.env.VITE_API_URL + "/intent/make_offer", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + keycloak.token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ property_id: "p-1", offer_price: 500000 })
  })
})

ReactDOM.createRoot(document.getElementById('root')).render(<div>Intent Web UI</div>)
