import { Route, Routes } from 'react-router';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import Dashboard from './pages/Dashboard';
import Feed from './pages/Feed';
import ItemDetail from './pages/ItemDetail';
import NotFound from './pages/NotFound';
import Search from './pages/Search';
import Snoozed from './pages/Snoozed';

export default function App() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="p-4 min-[900px]:ml-60 min-[900px]:p-8">
        <div className="mx-auto max-w-[1200px]">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/items/:id" element={<ItemDetail />} />
            <Route path="/search" element={<Search />} />
            <Route path="/snoozed" element={<Snoozed />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
      <Toast />
    </div>
  );
}
