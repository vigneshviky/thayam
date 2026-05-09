import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Game from './pages/Game';
import RoomPage from './pages/RoomPage';
import { AudioProvider } from './ui/AudioProvider';
import './styles/app.css';
import './styles/board.css';


export default function App() {
  return (
    <AudioProvider>
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/play-now" element={<Game profile={null} directMode />} />
          <Route path="/room/:id" element={<RoomPage />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/game/:gameId" element={<Game profile={null} />} />
        </Routes>
      </div>
    </AudioProvider>
  );
}
