import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Home from './components/Home';
import Navigation from './components/Navigation';
import ImageConverter from './components/SIC/App';
import TodoList from './components/2Do/App';
import EraTycoon from './components/EraTycoon/App';
import SmartSpend from './components/SmartSpend/App';

const App: React.FC = () => {
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  return (
    <Router>
      <div className="min-h-screen flex flex-col transition-colors duration-500 overflow-hidden relative">
        {/* Animated Background Blobs */}
        <div className="bg-blob blob-1"></div>
        <div className="bg-blob blob-2"></div>
        <div className="bg-blob blob-3"></div>

        <Navigation theme={theme} toggleTheme={toggleTheme} />
        
        <main className="flex-1 flex flex-col w-full mx-auto relative">
          <Routes>
            {/* Default Route: Home */}
            <Route path="/" element={
              <div className="pt-24 min-h-screen flex flex-col items-center justify-center home-gradient">
                <Home />
              </div>
            } />
            
            <Route path="/converter" element={
              <div className="pt-24 min-h-screen flex flex-col items-center justify-center">
                <ImageConverter />
              </div>
            } />
            
            <Route path="/todo" element={
              <div className="pt-24 min-h-screen flex flex-col items-center justify-center">
                <TodoList />
              </div>
            } />
            
            <Route path="/tycoon" element={
              <div className="pt-24 min-h-screen flex flex-col items-center justify-center">
                <EraTycoon />
              </div>
            } />    

            <Route path="/smartspend" element={
              <div className="pt-24 min-h-screen flex flex-col items-center justify-center">
                <SmartSpend />
              </div>
            } />          

            <Route path="/roulette" element={
              <div className="pt-24 flex-1 flex flex-col w-full">
                <iframe
                  src={`${import.meta.env.BASE_URL}roulette/index.html`}
                  title="Roulette Strategy Backtester"
                  className="w-full border-0 flex-1"
                  style={{ minHeight: 'calc(100dvh - 6rem)' }}
                />
              </div>
            } />

            <Route path="/baccarat" element={
              <div className="pt-24 flex-1 flex flex-col w-full">
                <iframe
                  src={`${import.meta.env.BASE_URL}baccarat/index.html`}
                  title="Baccarat Trainer (WIP)"
                  className="w-full border-0 flex-1"
                  style={{ minHeight: 'calc(100dvh - 6rem)' }}
                />
              </div>
            } />

            {/* Fallback to Home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
};

export default App;