import { useContext, useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { portfolioContentRouter, prefetchPages } from './routes/router';
import { ModeContext } from './context/ModeContext';
import ShaderBackdrop from './components/ShaderBackdrop';
import Sidebar from './components/Sidebar';
import WelcomeScreen from './components/WelcomeScreen';
import './App.css'

function App() {

  const { theme, monospace } = useContext(ModeContext);
  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowWelcome(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={theme === 'dark' ? 'dark' : ''}>
      {showWelcome && <WelcomeScreen />}
      <div className={`bg-[#e6e6e6] fixed text-black dark:bg-black dark:text-white h-screen w-full text-default ${monospace ? 'font-NeueMontrealMono' : 'font-NeueMontreal'}`}>
        <ShaderBackdrop onSettled={prefetchPages} />
        <RouterProvider router={portfolioContentRouter} future={{ v7_startTransition: true }} />
        <Sidebar />
      </div>
    </div >
  )
}

export default App
