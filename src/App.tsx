import { Route, Routes } from 'react-router';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import Dashboard from './pages/Dashboard';
import Done from './pages/Done';
import Feed from './pages/Feed';
import ItemDetail from './pages/ItemDetail';
import NotFound from './pages/NotFound';
import Search from './pages/Search';
import Snoozed from './pages/Snoozed';
import Team from './pages/Team';

export default function App() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      {/* Bottom padding leaves room for the toast, so it never covers the last links on a page. */}
      <main className="p-4 pb-28 min-[900px]:ml-60 min-[900px]:p-8 min-[900px]:pb-28">
        <div className="mx-auto max-w-[1200px]">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/items/:id" element={<ItemDetail />} />
            <Route path="/team" element={<Team />} />
            <Route path="/done" element={<Done />} />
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
