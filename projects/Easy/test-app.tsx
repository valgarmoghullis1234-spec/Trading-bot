import React from 'react';

const TestApp: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-4">App is Working!</h1>
        <p className="text-lg">If you can see this, React is rendering correctly.</p>
      </div>
    </div>
  );
};

export default TestApp;
