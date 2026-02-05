import React, { useState } from 'react';
import SituationalAwareness from './pages/SituationalAwareness';
import C2Interface from './pages/C2Interface';

function App() {
  const [currentView, setCurrentView] = useState('map');
  const [selectedUAV, setSelectedUAV] = useState(null);

  const handleSelectUAV = (uav) => {
    setSelectedUAV(uav);
    setCurrentView('c2');
  };

  const handleBackToMap = () => {
    setCurrentView('map');
    setSelectedUAV(null);
  };

  return (
    <div className="App">
      {currentView === 'map' ? (
        <SituationalAwareness onSelectUAV={handleSelectUAV} />
      ) : (
        <C2Interface uav={selectedUAV} onBack={handleBackToMap} />
      )}
    </div>
  );
}

export default App;