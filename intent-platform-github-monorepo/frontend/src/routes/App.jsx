
import { Routes, Route } from 'react-router-dom'
import Buyer from '../screens/Buyer'
import Seller from '../screens/Seller'
import Agent from '../screens/Agent'
import Broker from '../screens/Broker'
import Lender from '../screens/Lender'
import Title from '../screens/Title'
import Compliance from '../screens/Compliance'
import Government from '../screens/Government'

export default function App() {
  return (
    <Routes>
      <Route path="/buyer" element={<Buyer/>}/>
      <Route path="/seller" element={<Seller/>}/>
      <Route path="/agent" element={<Agent/>}/>
      <Route path="/broker" element={<Broker/>}/>
      <Route path="/lender" element={<Lender/>}/>
      <Route path="/title" element={<Title/>}/>
      <Route path="/compliance" element={<Compliance/>}/>
      <Route path="/government" element={<Government/>}/>
    </Routes>
  )
}
