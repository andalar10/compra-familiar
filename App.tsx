import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { FamilyProvider, useFamily } from './contexts/FamilyContext'
import Login from './pages/Login'
import FamilySetup from './pages/FamilySetup'
import ShoppingList from './pages/ShoppingList'
import ItemSets from './pages/ItemSets'
import Catalog from './pages/Catalog'
import Receipts from './pages/Receipts'
import FamilyPage from './pages/FamilyPage'
import Activity from './pages/Activity'
import './index.css'

function AppShell() {
  const { user, loading } = useAuth()
  const { currentFamily, loading: famLoading } = useFamily()

  if (loading) return <div className="loading-screen">Cargando…</div>
  if (!user) return <Login />
  if (famLoading) return <div className="loading-screen">Cargando…</div>
  if (!currentFamily) return <FamilySetup />

  return (
    <div className="app-shell">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<ShoppingList />} />
          <Route path="/sets" element={<ItemSets />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/receipts" element={<Receipts />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/family" element={<FamilyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="bottom-nav">
        <NavLink to="/" end>
          🛒<span>Lista</span>
        </NavLink>
        <NavLink to="/sets">
          📦<span>Conjuntos</span>
        </NavLink>
        <NavLink to="/catalog">
          🏷️<span>Catálogo</span>
        </NavLink>
        <NavLink to="/receipts">
          🧾<span>Facturas</span>
        </NavLink>
        <NavLink to="/activity">
          🕘<span>Historial</span>
        </NavLink>
        <NavLink to="/family">
          👨‍👩‍👧<span>Familia</span>
        </NavLink>
      </nav>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FamilyProvider>
          <AppShell />
        </FamilyProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
