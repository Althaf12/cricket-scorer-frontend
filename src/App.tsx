import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.tsx';
import Dashboard from './pages/dashboard/Dashboard.tsx';
import Teams from './pages/teams/Teams.tsx';
import Players from './pages/players/Players.tsx';
import Tournaments from './pages/tournaments/Tournaments.tsx';
import MatchSetup from './pages/matches/new/MatchSetup.tsx';
import MatchDetails from './pages/matches/match-details/MatchDetails.tsx';
import LiveScore from './pages/live/LiveScore.tsx';
import MatchHistory from './pages/matches/MatchHistory.tsx';
import SyncLocalData from './pages/sync/SyncLocalData.tsx';
import TournamentDetails from './pages/tournaments/TournamentDetails.tsx';
import SharedScorer from './pages/matches/shared/SharedScorer';

const App: React.FC = () => {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/players" element={<Players />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/tournaments/:tournamentId" element={<TournamentDetails />} />
          <Route path="/matches/new" element={<MatchSetup />} />
          <Route path="/matches/:matchId" element={<MatchDetails />} />
          <Route path="/shared/:matchId/scorer" element={<SharedScorer />} />
          <Route path="/live/:publicToken" element={<LiveScore />} />
          <Route path="/matches" element={<MatchHistory />} />
          <Route path="/sync" element={<SyncLocalData />} />
          {/* Fallback route */}
          <Route path="*" element={<div>404 Not Found</div>} />
        </Routes>
      </Layout>
    </Router>
  );
};

export default App;